// Pure worksheet rules: Gemini picks the kind, shape or theme and the texts; the drawing data is computed here.
import { GEMINI_TIMEOUT_MS, withTimeout } from '../plans/planner.js';
import { MAZE_THEMES, SHAPES } from './catalog.js';

export const KINDS = ['nokta-birlestir', 'labirent'];
const DOT_COUNT = { 1: 10, 2: 20, 3: 30 };
const MAZE_SIZE = { 1: 5, 2: 8, 3: 12 };
const MAX_TITLE_LENGTH = 60;
const MAX_NOTE_LENGTH = 200;
const YOUNG_AGE = 4;
const DOTS_TITLE = 'Noktaları birleştir, bakalım ne çıkacak?';
const DEFAULT_NOTE = 'Kağıdı yazdırıp çocuğunuza verin. Takıldığında ipucu verin ama onun yerine çizmeyin.';

const optionsOf = (kind) => (kind === 'labirent' ? MAZE_THEMES : SHAPES);
const names = (list) => JSON.stringify(list.map((item) => item.name));
const round = (n) => Math.round(n * 1000) / 1000;

const KIND_TEXT = {
  'nokta-birlestir': `"nokta-birlestir": numaralı noktalar sırayla birleştirilince bir şekil çıkar. Şekiller (yalnızca bunlar): ${names(SHAPES)}`,
  labirent: `"labirent": başlangıçtan bitişe yol bulunur. Temalar (yalnızca bunlar): ${names(MAZE_THEMES)}`,
};

// input: what Gemini may see about the child, and the activity's kind when it fixes one.
// Never add the name, birth date or disability.
export function buildPrompt({ age, interests, parentInterests = [], difficulty, kind }) {
  const kinds = kind ? [kind] : KINDS;
  return `Bir çocuk için yazdırılabilir bir çalışma kağıdı seç.

Çocuğun yaşı: ${age}
Çocuğun ilgi alanları (öncelikli): ${JSON.stringify(interests)}
Ebeveynlerin ilgi alanları: ${JSON.stringify(parentInterests)}
Zorluk (1 kolay, 3 zor): ${difficulty}

Türler (yalnızca bunlar):
${kinds.map((k) => `- ${KIND_TEXT[k]}`).join('\n')}

Kurallar:
${kind ? '' : `- ${YOUNG_AGE} yaş ve altı için "nokta-birlestir" daha uygundur.\n`}- Şekli ya da temayı önce çocuğun ilgi alanlarına göre seç; uyan yoksa ebeveynlerin ilgi alanlarına göre seç.
- Başlık çocuğa hitap eden, en fazla ${MAX_TITLE_LENGTH} karakterlik Türkçe bir cümle olmalı. "nokta-birlestir" başlığında şeklin adını söyleme.
- Not ebeveyne kağıdı nasıl kullanacağını anlatan, en fazla ${MAX_NOTE_LENGTH} karakterlik Türkçe bir metin olmalı.

Yalnızca şu biçimde JSON döndür, başka metin yazma:
{"kind":"<tür>","shape":"<şekil ya da tema adı>","title":"<başlık>","note":"<not>"}`;
}

const text = (value, max) => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined;
};

// The reply may wrap the JSON in a code fence or prose; take the outermost object.
function parseChoice(reply, kind) {
  const choice = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1));
  const title = text(choice.title, MAX_TITLE_LENGTH);
  const note = text(choice.note, MAX_NOTE_LENGTH);
  if (!(kind ? [kind] : KINDS).includes(choice.kind) || !optionsOf(choice.kind).some((o) => o.name === choice.shape) || !title || !note)
    throw new Error('Gemini worksheet rejected: unknown kind or shape, or bad title or note');
  return { kind: choice.kind, shape: choice.shape, title, note };
}

export function fallbackChoice({ age, interests, parentInterests = [], kind: fixed }) {
  const kind = fixed ?? (age <= YOUNG_AGE ? 'nokta-birlestir' : 'labirent');
  const options = optionsOf(kind);
  const matching = (list) => options.find((o) => o.tags.some((tag) => list.includes(tag)));
  const pick = matching(interests) ?? matching(parentInterests) ?? options[0];
  return { kind, shape: pick.name, title: pick.title ?? DOTS_TITLE, note: DEFAULT_NOTE };
}

// Every corner of the outline plus extra dots spread over the edges by length, `count` in all
// (more when the outline has more corners than that).
export function dotsFor(outline, count) {
  const edges = outline.map((from, i) => [from, outline[(i + 1) % outline.length]]);
  const lengths = edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const total = lengths.reduce((sum, l) => sum + l, 0);
  const extra = Math.max(0, count - outline.length);
  const shares = lengths.map((l) => (extra * l) / total);
  const split = shares.map(Math.floor);
  // largest remainder, so the extra dots add up exactly
  const left = extra - split.reduce((sum, n) => sum + n, 0);
  shares.map((share, i) => [share - split[i], i]).sort((x, y) => y[0] - x[0]).slice(0, left).forEach(([, i]) => { split[i] += 1; });
  return edges.flatMap(([a, b], i) => Array.from({ length: split[i] + 1 }, (_, j) => {
    const t = j / (split[i] + 1);
    return [round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t)];
  }));
}

// mulberry32: a seed always gives the same maze
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const passage = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;

// Depth-first carving: exactly one path between any two cells. Returns the open passages.
export function carveMaze(size, seed) {
  const random = seededRandom(seed);
  const visited = new Set([0]);
  const stack = [0];
  const open = new Set();
  while (stack.length) {
    const cell = stack.at(-1);
    const x = cell % size;
    const y = Math.floor(cell / size);
    const options = [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]]
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < size && ny < size && !visited.has(ny * size + nx));
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, ny] = options[Math.floor(random() * options.length)];
    const to = ny * size + nx;
    visited.add(to);
    open.add(passage(cell, to));
    stack.push(to);
  }
  return open;
}

// Wall segments [x1, y1, x2, y2] in cell units: each cell's top and left wall, plus the bottom and right border.
export function mazeWalls(size, open) {
  const walls = [[0, size, size, size], [size, 0, size, size]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cell = y * size + x;
      if (y === 0 || !open.has(passage(cell - size, cell))) walls.push([x, y, x + 1, y]);
      if (x === 0 || !open.has(passage(cell - 1, cell))) walls.push([x, y, x, y + 1]);
    }
  }
  return walls;
}

export function worksheetFrom({ kind, shape, title, note }, difficulty, seed) {
  if (kind === 'labirent') {
    const theme = MAZE_THEMES.find((t) => t.name === shape);
    const size = MAZE_SIZE[difficulty];
    return { kind, title, note, maze: { size, walls: mazeWalls(size, carveMaze(size, seed)), start: theme.start, end: theme.end } };
  }
  return { kind, title, note, dots: dotsFor(SHAPES.find((s) => s.name === shape).outline, DOT_COUNT[difficulty]) };
}

// Gemini's choice when it is valid and in time, else the fallback. Failures are logged, never thrown.
export async function draftWorksheet({ ask, input, seed, log, timeoutMs = GEMINI_TIMEOUT_MS }) {
  let choice;
  try {
    choice = parseChoice(await withTimeout(ask(buildPrompt(input)), timeoutMs), input.kind);
  } catch (err) {
    log.warn({ err }, 'worksheet: Gemini unavailable, using fallback choice');
    choice = fallbackChoice(input);
  }
  return worksheetFrom(choice, input.difficulty, seed);
}
