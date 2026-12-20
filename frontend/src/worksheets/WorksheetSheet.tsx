import type { Worksheet } from './worksheets';
import './worksheets.css';

// A4 in millimetres; the drawing sits in a square under the title.
const PAGE = { width: 210, height: 297 };
const AREA = { x: 20, y: 50, size: 170 };
const LABEL_OFFSET = 5;

function Dots({ dots }: { dots: [number, number][] }) {
  const cx = dots.reduce((sum, [x]) => sum + x, 0) / dots.length;
  const cy = dots.reduce((sum, [, y]) => sum + y, 0) / dots.length;
  return dots.map(([x, y], i) => {
    const px = AREA.x + x * AREA.size;
    const py = AREA.y + y * AREA.size;
    // numbers sit outside the shape so the lines never cross them
    const length = Math.hypot(x - cx, y - cy) || 1;
    return (
      <g key={i}>
        <circle cx={px} cy={py} r={i === 0 ? 2.6 : 1.6} />
        <text x={px + ((x - cx) / length) * LABEL_OFFSET} y={py + ((y - cy) / length) * LABEL_OFFSET}
          fontSize="5" textAnchor="middle" dominantBaseline="central">{i + 1}</text>
      </g>
    );
  });
}

function Maze({ maze }: { maze: NonNullable<Worksheet['maze']> }) {
  const cell = AREA.size / maze.size;
  const at = (n: number) => n * cell;
  const emoji = (text: string, x: number, y: number) => (
    <text x={AREA.x + at(x + 0.5)} y={AREA.y + at(y + 0.5)} fontSize={cell * 0.6} textAnchor="middle" dominantBaseline="central">{text}</text>
  );
  return (
    <>
      <g transform={`translate(${AREA.x} ${AREA.y})`} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        {maze.walls.map(([x1, y1, x2, y2], i) => <line key={i} x1={at(x1)} y1={at(y1)} x2={at(x2)} y2={at(y2)} />)}
      </g>
      {emoji(maze.start, 0, 0)}
      {emoji(maze.end, maze.size - 1, maze.size - 1)}
    </>
  );
}

export default function WorksheetSheet({ sheet, className }: { sheet: Worksheet; className?: string }) {
  return (
    <svg className={`ws-sheet ${className ?? ''}`} viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} role="img" aria-label={sheet.title}>
      <rect width={PAGE.width} height={PAGE.height} fill="#fff" />
      <g fill="currentColor">
        <text x={PAGE.width / 2} y="24" fontSize="9" fontWeight="700" textAnchor="middle">{sheet.title}</text>
        <text x={AREA.x} y="38" fontSize="5">Adı: ...............................................</text>
        {sheet.dots && <Dots dots={sheet.dots} />}
        {sheet.maze && <Maze maze={sheet.maze} />}
      </g>
    </svg>
  );
}

// Full-screen preview with print; only the sheet itself goes to the printer.
export function WorksheetView({ sheet, onClose }: { sheet: Worksheet; onClose: () => void }) {
  return (
    <main className="ma-main ws-view">
      <h1 className="duo-title">{sheet.title}</h1>
      <p className="duo-card ma-day__reason">💡 {sheet.note}</p>
      <div className="ws-print"><WorksheetSheet sheet={sheet} /></div>
      <button type="button" className="duo-btn duo-btn--primary duo-btn--block" onClick={() => window.print()}>🖨️ Yazdır</button>
      <button type="button" className="duo-btn duo-btn--ghost duo-btn--block ma-gap" onClick={onClose}>Kapat</button>
    </main>
  );
}
