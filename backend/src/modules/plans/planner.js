// Pure planning rules: Gemini prompt, plan validation and the AI-free fallback.

export const PLAN_LENGTH = 7;
export const GEMINI_TIMEOUT_MS = 10_000;
const MIN_GOAL_DAYS = 4;
const MAX_REASON_LENGTH = 300;
const DEFAULT_DIFFICULTY = 2;
const DIFFICULTY_STEP = { kolay: 1, uygun: 0, zor: -1 };

const clampDifficulty = (n) => Math.min(3, Math.max(1, n));
// Most days one non-goal domain may take: the 3 non-goal days spread over the other domains.
const maxOtherDays = (others) => Math.ceil((PLAN_LENGTH - MIN_GOAL_DAYS) / others.length);
const isDay = (day, allowed) => day !== null && typeof day === 'object'
  && allowed.includes(day.domain)
  && [1, 2, 3].includes(day.difficulty)
  && typeof day.reason === 'string' && day.reason.trim().length > 0 && day.reason.length <= MAX_REASON_LENGTH;

// rules: { allowed: domains with a suitable activity, targets: selected goals among them }
// Returns why days break the rules, or null when the plan is valid.
export function planProblem(days, rules) {
  const { allowed, targets } = rules;
  if (!Array.isArray(days) || days.length !== PLAN_LENGTH) return `expected ${PLAN_LENGTH} days`;
  if (!days.every((day) => isDay(day, allowed))) return 'bad day: unknown domain, difficulty or reason';
  if (allowed.length > 1 && days.some((day, i) => i > 0 && day.domain === days[i - 1].domain))
    return 'same domain on consecutive days';
  const missing = targets.filter((goal) => !days.some((day) => day.domain === goal));
  if (missing.length) return `goal missing: ${missing.join(', ')}`;
  if (targets.length && days.filter((day) => targets.includes(day.domain)).length < MIN_GOAL_DAYS)
    return `goals on fewer than ${MIN_GOAL_DAYS} days`;
  const others = allowed.filter((domain) => !targets.includes(domain));
  const crowded = targets.length ? others.filter((o) => days.filter((day) => day.domain === o).length > maxOtherDays(others)) : [];
  if (crowded.length) return `non-goal domain on too many days: ${crowded.join(', ')}`;
  return null;
}

// feedback: [{ date, domain, difficulty, feedback }] oldest first.
export function fallbackPlan({ allowed, targets }, feedback) {
  const last = feedback.at(-1);
  const difficulty = last ? clampDifficulty(last.difficulty + DIFFICULTY_STEP[last.feedback]) : DEFAULT_DIFFICULTY;
  const others = allowed.filter((domain) => !targets.includes(domain));
  // one goal alternates with the other domains (4 goal days); several goals rotate; no goals: every domain rotates
  let cycle = targets.length ? targets : allowed;
  if (targets.length === 1 && others.length) cycle = others.flatMap((other) => [targets[0], other]);
  return Array.from({ length: PLAN_LENGTH }, (_, i) => {
    const domain = cycle[i % cycle.length];
    const reason = targets.includes(domain)
      ? `Seçtiğiniz "${domain}" hedefi üzerinde çalışmak için.`
      : `Gelişimi dengeli desteklemek için "${domain}" alanına yer verildi.`;
    return { domain, difficulty, reason };
  });
}

const WORKSHEET_FIRST_REASON = 'Haftaya, hazırlayacağımız çalışma kağıdıyla başlamak için.';
const swapped = (days, i) => days.map((day, k) => (k === 0 ? days[i] : k === i ? days[0] : day));

// Puts a domain with a worksheet activity on day 1 when the plan stays valid: by swapping day 1
// with a later day of such a domain, else by changing day 1's domain. Otherwise the plan is kept.
export function worksheetFirst(days, rules, domains) {
  if (domains.includes(days[0].domain)) return days;
  const candidates = [
    ...days.flatMap((day, i) => (i > 0 && domains.includes(day.domain) ? [swapped(days, i)] : [])),
    ...domains.map((domain) => [{ ...days[0], domain, reason: WORKSHEET_FIRST_REASON }, ...days.slice(1)]),
  ];
  return candidates.find((plan) => !planProblem(plan, rules)) ?? days;
}

// The goal rule spelled out per case: with one goal and no repeats, the goal days are forced.
function goalRule(allowed, targets) {
  if (!targets.length) return 'Hedef seçilmemiş: alanları dengeli dağıt.';
  const others = allowed.filter((domain) => !targets.includes(domain));
  const spread = others.length ? ` Hedef dışı bir alan en fazla ${maxOtherDays(others)} gün olabilir.` : '';
  if (targets.length === 1 && allowed.length > 1)
    return `"${targets[0]}" 1., 3., 5. ve 7. günlerde olmalı (7 günün 4'ü); 2., 4. ve 6. günlere diğer alanlardan koy.${spread}`;
  return `Her hedef en az bir kez yer almalı; hedef alanlarındaki günler toplamda en az ${MIN_GOAL_DAYS} olmalı.${spread}`;
}

// input: what Gemini may see about the child. Never add the name, birth date or disability.
export function buildPrompt({ age, feedback, checkIn }, { allowed, targets }) {
  const checkInText = checkIn ? `
Ebeveynin bu haftaki gözlemi:
- Çocuğun enerjisi: ${checkIn.energy}
- En çok sevdiği etkinlik türü: ${checkIn.preference}
- İstenen zorluk: ${checkIn.challenge} (gerekçelerde ve zorluk seçiminde bunu dikkate al)
` : '';
  return `Okul öncesi bir çocuğun ebeveyni için 7 günlük gelişim planı hazırla.
Etkinlik önerme ve etkinlik yazma: yalnızca her gün için gelişim alanı, zorluk ve kısa gerekçe belirle.

Çocuğun yaşı: ${age}
Kullanılabilecek gelişim alanları (yalnızca bunlar): ${JSON.stringify(allowed)}
Ebeveynin seçtiği hedefler: ${JSON.stringify(targets)}
Son 14 gündeki ebeveyn geri bildirimleri (kolay / uygun / zor): ${JSON.stringify(feedback)}
${checkInText}
Kurallar:
- Tam 7 gün olmalı.
- Her gün yalnızca yukarıdaki alanlardan birini kullan.
- ${goalRule(allowed, targets)}
- Birden fazla alan varsa aynı alan iki gün üst üste gelmemeli.
- Zorluk 1, 2 veya 3 olmalı. "kolay" geri bildirimi alan alanlarda zorluğu artır, "zor" alanlarda azalt.
- Gerekçe ebeveyne gösterilecek, en fazla bir cümlelik Türkçe metin olmalı.

Yalnızca şu biçimde JSON döndür, başka metin yazma:
{"days":[{"domain":"<alan>","difficulty":1,"reason":"<gerekçe>"}]}`;
}

// The reply may wrap the JSON in a code fence or prose; take the outermost object.
function parseDays(text) {
  const { days } = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!Array.isArray(days)) return days;
  // keep only the fields that are stored
  return days.map((day) => day && {
    domain: day.domain,
    difficulty: day.difficulty,
    reason: typeof day.reason === 'string' ? day.reason.trim() : day.reason,
  });
}

export async function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Gemini did not answer within ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Gemini's plan when it is valid and in time, else the fallback. Failures are logged, never thrown.
export async function draftPlan({ ask, input, rules, log, timeoutMs = GEMINI_TIMEOUT_MS }) {
  try {
    const days = parseDays(await withTimeout(ask(buildPrompt(input, rules)), timeoutMs));
    const problem = planProblem(days, rules);
    if (problem) throw new Error(`Gemini plan rejected: ${problem}`);
    return days;
  } catch (err) {
    log.warn({ err }, 'weekly plan: Gemini unavailable, using fallback plan');
    return fallbackPlan(rules, input.feedback);
  }
}
