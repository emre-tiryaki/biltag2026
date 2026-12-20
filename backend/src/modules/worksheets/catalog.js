// The only shapes and themes a worksheet may use: Gemini picks one by name, it never draws.
// Outlines are closed polygons in a 0–1 square, y down, at most 10 corners so the
// easiest sheet (10 dots) keeps every corner.

const ring = (n, radius, inner = radius) => Array.from({ length: n }, (_, i) => {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const r = i % 2 ? inner : radius;
  return [0.5 + r * Math.cos(angle), 0.52 + r * Math.sin(angle)];
});

// tags are interest names from the interests table
export const SHAPES = [
  { name: 'kedi', tags: ['Hayvanlar'], outline: [[0.2, 0.05], [0.38, 0.3], [0.62, 0.3], [0.8, 0.05], [0.88, 0.45], [0.85, 0.75], [0.65, 0.92], [0.35, 0.92], [0.15, 0.75], [0.12, 0.45]] },
  { name: 'balık', tags: ['Hayvanlar', 'Doğa'], outline: [[0.05, 0.5], [0.25, 0.28], [0.5, 0.2], [0.72, 0.3], [0.95, 0.12], [0.88, 0.5], [0.95, 0.88], [0.72, 0.7], [0.5, 0.8], [0.25, 0.72]] },
  { name: 'ağaç', tags: ['Doğa'], outline: [[0.5, 0.03], [0.9, 0.7], [0.58, 0.7], [0.58, 0.97], [0.42, 0.97], [0.42, 0.7], [0.1, 0.7]] },
  { name: 'ev', tags: ['Oyunlar', 'Yapboz'], outline: [[0.5, 0.05], [0.95, 0.45], [0.82, 0.45], [0.82, 0.95], [0.18, 0.95], [0.18, 0.45], [0.05, 0.45]] },
  { name: 'yıldız', tags: ['Bilim', 'Oyunlar'], outline: ring(10, 0.47, 0.2) },
  { name: 'top', tags: ['Spor'], outline: ring(10, 0.45) },
  { name: 'kalp', tags: ['Resim', 'Dans'], outline: [[0.5, 0.3], [0.65, 0.12], [0.85, 0.12], [0.97, 0.32], [0.85, 0.58], [0.5, 0.92], [0.15, 0.58], [0.03, 0.32], [0.15, 0.12], [0.35, 0.12]] },
  { name: 'roket', tags: ['Bilim', 'Teknoloji'], outline: [[0.5, 0.02], [0.66, 0.25], [0.66, 0.65], [0.85, 0.88], [0.62, 0.82], [0.5, 0.95], [0.38, 0.82], [0.15, 0.88], [0.34, 0.65], [0.34, 0.25]] },
  { name: 'elma', tags: ['Yemek'], outline: [[0.5, 0.25], [0.55, 0.05], [0.6, 0.22], [0.85, 0.22], [0.95, 0.5], [0.78, 0.92], [0.5, 0.85], [0.22, 0.92], [0.05, 0.5], [0.15, 0.22]] },
  { name: 'kitap', tags: ['Kitaplar'], outline: [[0.5, 0.2], [0.75, 0.1], [0.95, 0.18], [0.95, 0.85], [0.75, 0.78], [0.5, 0.9], [0.25, 0.78], [0.05, 0.85], [0.05, 0.18], [0.25, 0.1]] },
  { name: 'nota', tags: ['Müzik'], outline: [[0.42, 0.68], [0.42, 0.05], [0.55, 0.05], [0.8, 0.25], [0.72, 0.33], [0.55, 0.2], [0.55, 0.8], [0.45, 0.95], [0.25, 0.95], [0.2, 0.82]] },
];

export const MAZE_THEMES = [
  { name: 'tavşan', start: '🐰', end: '🥕', title: 'Tavşanı havuca ulaştır', tags: ['Hayvanlar', 'Yemek'] },
  { name: 'arı', start: '🐝', end: '🌸', title: 'Arıyı çiçeğe götür', tags: ['Doğa'] },
  { name: 'kedi', start: '🐱', end: '🐟', title: 'Kedi balığını bulsun', tags: ['Hayvanlar'] },
  { name: 'roket', start: '🚀', end: '🌙', title: 'Roketi Ay’a uçur', tags: ['Bilim', 'Teknoloji'] },
  { name: 'top', start: '⚽', end: '🥅', title: 'Topu kaleye ulaştır', tags: ['Spor', 'Oyunlar'] },
  { name: 'ayı', start: '🐻', end: '🍯', title: 'Ayıyı bala götür', tags: ['Kitaplar', 'Doğa'] },
  { name: 'müzik', start: '🎤', end: '🎵', title: 'Mikrofonu şarkıya ulaştır', tags: ['Müzik', 'Dans'] },
  { name: 'araba', start: '🚗', end: '🏠', title: 'Arabayı eve götür', tags: ['Yapboz', 'Resim'] },
];
