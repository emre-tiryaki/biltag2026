import type { Worksheet } from '../shared';

// Same drawing as frontend/src/worksheets/WorksheetSheet.tsx, as an SVG string so one markup
// serves both the on-screen preview (SvgXml) and the printed page (expo-print).
// A4 in millimetres; the drawing sits in a square under the title.
const PAGE = { width: 210, height: 297 };
const AREA = { x: 20, y: 50, size: 170 };
const LABEL_OFFSET = 5;
const INK = '#4b4b4b';

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function dots(points: [number, number][]) {
  const cx = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const cy = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
  return points.map(([x, y], i) => {
    const px = AREA.x + x * AREA.size;
    const py = AREA.y + y * AREA.size;
    // numbers sit outside the shape so the lines never cross them
    const length = Math.hypot(x - cx, y - cy) || 1;
    const lx = px + ((x - cx) / length) * LABEL_OFFSET;
    const ly = py + ((y - cy) / length) * LABEL_OFFSET;
    return `<circle cx="${px}" cy="${py}" r="${i === 0 ? 2.6 : 1.6}"/>`
      + `<text x="${lx}" y="${ly + 1.8}" font-size="5" text-anchor="middle">${i + 1}</text>`;
  }).join('');
}

function maze({ size, walls, start, end }: NonNullable<Worksheet['maze']>) {
  const cell = AREA.size / size;
  const at = (n: number) => n * cell;
  const emoji = (text: string, x: number, y: number) =>
    `<text x="${AREA.x + at(x + 0.5)}" y="${AREA.y + at(y + 0.5) + cell * 0.2}" font-size="${cell * 0.6}" text-anchor="middle">${escape(text)}</text>`;
  const lines = walls.map(([x1, y1, x2, y2]) => `<line x1="${at(x1)}" y1="${at(y1)}" x2="${at(x2)}" y2="${at(y2)}"/>`).join('');
  return `<g transform="translate(${AREA.x} ${AREA.y})" stroke="${INK}" stroke-width="1.2" stroke-linecap="round">${lines}</g>`
    + emoji(start, 0, 0) + emoji(end, size - 1, size - 1);
}

export function sheetSvg(sheet: Worksheet) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.width} ${PAGE.height}">`
    + `<rect width="${PAGE.width}" height="${PAGE.height}" fill="#fff"/>`
    + `<g fill="${INK}" font-family="Nunito, sans-serif">`
    + `<text x="${PAGE.width / 2}" y="24" font-size="9" font-weight="700" text-anchor="middle">${escape(sheet.title)}</text>`
    + `<text x="${AREA.x}" y="38" font-size="5">Adı: ...............................................</text>`
    + (sheet.dots ? dots(sheet.dots) : '')
    + (sheet.maze ? maze(sheet.maze) : '')
    + '</g></svg>';
}

// One A4 page holding only the sheet.
export const printableHtml = (sheet: Worksheet) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>@page{size:A4;margin:0}html,body{margin:0}svg{width:210mm;height:297mm;display:block}</style>
</head><body>${sheetSvg(sheet)}</body></html>`;
