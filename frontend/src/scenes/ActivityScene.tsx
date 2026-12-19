import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import './scenes.css';

// Animated illustrations for activity steps. Each key is a short looping scene; steps in
// backend/src/db/migrations/010_activity_steps.sql name one. Every moving part is drawn around
// its own pivot at (0, 0) inside a positioned <g>, so CSS rotations need no transform-origin.

const GROUND = 140;

type PersonProps = { x: number; y?: number; s?: number; adult?: boolean; cls?: string; hand?: ReactNode; children?: ReactNode };

function Person({ x, y = GROUND, s = 1, adult = false, cls = '', hand, children }: PersonProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${adult ? s * 1.3 : s})`}>
      <g className={`fig ${adult ? 'fig--adult' : 'fig--kid'} ${cls}`}>
        <g transform="translate(-6 -24)"><line className="fig__leg fig__leg--l" x2={0} y2={22} /></g>
        <g transform="translate(6 -24)"><line className="fig__leg fig__leg--r" x2={0} y2={22} /></g>
        <rect className="fig__shirt" x={-13} y={-50} width={26} height={30} rx={11} />
        <g transform="translate(-15 -45)">
          <g className="fig__arm fig__arm--l"><line y2={19} /><circle className="fig__hand" cy={21} r={4.5} /></g>
        </g>
        <g transform="translate(15 -45)">
          <g className="fig__arm fig__arm--r"><line y2={19} /><circle className="fig__hand" cy={21} r={4.5} />{hand}</g>
        </g>
        <g transform="translate(0 -50)">
          <g className="fig__head">
            <circle className="fig__skin" cy={-14} r={14} />
            <path className="fig__hair" d={adult ? 'M-14 -16 Q-13 -31 0 -31 Q13 -31 14 -16 Q6 -24 -14 -16Z' : 'M-14 -14 Q-14 -30 0 -30 Q14 -30 14 -14 Q8 -22 0 -21 Q-8 -22 -14 -14Z'} />
            <g className="fig__eyes"><circle cx={-5} cy={-14} r={2.2} /><circle cx={5} cy={-14} r={2.2} /></g>
            <circle className="fig__cheek" cx={-9} cy={-9} r={2.4} /><circle className="fig__cheek" cx={9} cy={-9} r={2.4} />
            <path className="fig__smile" d="M-4.5 -8 Q0 -4.5 4.5 -8" />
            <g transform="translate(0 -7)"><ellipse className="fig__mouth" rx={3} ry={2.6} /></g>
          </g>
        </g>
        {children}
      </g>
    </g>
  );
}

// A big face for close-up scenes; `mouth` picks the expression.
function Face({ cls = '', children }: { cls?: string; children?: ReactNode }) {
  return (
    <g transform="translate(120 80)" className={cls}>
      <circle className="fig__skin" r={44} />
      <path className="fig__hair" d="M-44 -6 Q-44 -50 0 -50 Q44 -50 44 -6 Q24 -30 0 -28 Q-24 -30 -44 -6Z" />
      <g transform="translate(0 -8)"><g className="face__eyes"><circle cx={-15} r={5} /><circle cx={15} r={5} /></g></g>
      <circle className="fig__cheek" cx={-26} cy={8} r={6} /><circle className="fig__cheek" cx={26} cy={8} r={6} />
      {children}
    </g>
  );
}

function BigHand({ cls = '' }: { cls?: string }) {
  return (
    <g className={cls}>
      {[-27, -9, 9, 27].map((fx, i) => (
        <g key={fx} transform={`translate(${fx} -30)`}>
          <rect className={`hand__finger hand__finger--${i + 1} fig__skin`} x={-7.5} y={-34 + Math.abs(fx) / 3} width={15} height={40} rx={7.5} />
        </g>
      ))}
      <rect className="fig__skin" x={-36} y={-34} width={72} height={66} rx={24} />
      <g transform="translate(-34 4)"><rect className="hand__thumb fig__skin" x={-34} y={-8} width={38} height={16} rx={8} /></g>
    </g>
  );
}

const Ground = () => <ellipse className="sc-ground" cx={120} cy={GROUND + 4} rx={100} ry={8} />;
const Block = ({ x, y, c, size = 18 }: { x: number; y: number; c: string; size?: number }) => (
  <rect className={`sc-block f-${c}`} x={x - size / 2} y={y - size / 2} width={size} height={size} rx={4} />
);
const Ball = ({ r = 9, c = 'red' }: { r?: number; c?: string }) => (
  <g><circle className={`f-${c}`} r={r} /><path className="sc-ball-stripe" d={`M${-r} 0 Q0 ${r * 0.6} ${r} 0`} /></g>
);
const Note = ({ x, y, d }: { x: number; y: number; d: number }) => (
  <g transform={`translate(${x} ${y})`}><text className="sc-note" style={{ animationDelay: `${d}s` }}>♪</text></g>
);
const Bubble = ({ x, y, children, cls = '' }: { x: number; y: number; children: ReactNode; cls?: string }) => (
  <g transform={`translate(${x} ${y})`} className={cls}>
    <rect className="sc-bubble" x={-30} y={-15} width={60} height={28} rx={14} />
    <path className="sc-bubble" d="M-6 12 L0 20 L6 12Z" />
    <text className="sc-bubble__text" y={4}>{children}</text>
  </g>
);
const Sparkles = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><g className="sc-sparkles">
    {[0, 60, 120, 180, 240, 300].map((a) => <line key={a} transform={`rotate(${a})`} x1={0} y1={-10} x2={0} y2={-17} />)}
  </g></g>
);
const Paper = ({ x = 60, y = 30, w = 120, h = 100 }) => <rect className="sc-paper" x={x} y={y} width={w} height={h} rx={8} />;
const Motion = ({ path, dur, begin = '0s', keyPoints, keyTimes }: { path: string; dur: string; begin?: string; keyPoints?: string; keyTimes?: string }) => (
  <animateMotion path={path} dur={dur} begin={begin} repeatCount="indefinite" keyPoints={keyPoints} keyTimes={keyTimes} calcMode="linear" />
);

// Draw-in path: stroke length normalized to 1, revealed by .sc-draw's animation.
const DrawPath = ({ d, cls = '' }: { d: string; cls?: string }) => <path className={`sc-draw ${cls}`} d={d} pathLength={1} />;

const SCENES: Record<string, () => ReactNode> = {
  // ---------- body ----------
  walk: () => (<><Ground /><g className="sc-track"><Person x={120} cls="fig--walk" /></g></>),
  jump: () => (<><Ground /><ellipse className="sc-shadow sc-shadow--jump" cx={120} cy={GROUND + 2} rx={18} ry={4} /><Person x={120} cls="fig--jump" /></>),
  balance: () => (
    <><Ground /><Person x={120} cls="fig--balance" />
      {[1, 2, 3, 4, 5].map((n) => <text key={n} className="sc-count" x={172} y={60} style={{ animationDelay: `${(n - 1) * 0.6}s` }}>{n}</text>)}</>
  ),
  dance: () => (<><Ground /><Person x={120} cls="fig--dance" /><Note x={80} y={60} d={0} /><Note x={160} y={50} d={0.7} /><Note x={150} y={80} d={1.4} /></>),
  freeze: () => (
    <><Ground /><Person x={120} cls="fig--freeze" />
      <g transform="translate(168 52)" className="sc-freeze-flake">
        {[0, 60, 120].map((a) => <line key={a} transform={`rotate(${a})`} y1={-12} y2={12} />)}
      </g>
      <Bubble x={72} y={40} cls="sc-freeze-bubble">Dur!</Bubble></>
  ),
  crawl: () => (
    <><Ground />
      <g className="sc-track sc-track--slow">
        <g transform={`translate(110 ${GROUND})`}>
          <g className="crawler">
            <g transform="translate(-14 -18)"><line className="crawler__limb crawler__limb--a" y2={18} /></g>
            <g transform="translate(14 -18)"><line className="crawler__limb crawler__limb--b" y2={18} /></g>
            <ellipse className="fig__shirt" cy={-24} rx={22} ry={11} />
            <g transform="translate(-10 -18)"><line className="crawler__limb crawler__limb--b" y2={18} /></g>
            <g transform="translate(18 -18)"><line className="crawler__limb crawler__limb--a" y2={18} /></g>
            <circle className="fig__skin" cx={30} cy={-32} r={11} />
            <path className="fig__hair" d="M20 -36 Q24 -46 36 -42 Q30 -38 20 -36Z" />
            <circle className="fig__eye" cx={34} cy={-33} r={1.8} />
          </g>
        </g>
      </g></>
  ),
  throw: () => (
    <><Ground /><Person x={60} cls="fig--throw" />
      <g transform="translate(190 128)"><g className="sc-box-bump"><rect className="f-gold" x={-20} y={-16} width={40} height={28} rx={5} /><rect className="f-gold-dark" x={-22} y={-18} width={44} height={6} rx={3} /></g></g>
      <g className="sc-throw-ball"><Ball r={7} /><Motion path="M78 74 Q130 10 190 108" dur="2s" keyPoints="0;0;1;1" keyTimes="0;0.35;0.8;1" /></g></>
  ),
  roll: () => (
    <><Ground /><Person x={40} adult s={0.85} cls="fig--reach-r" /><Person x={200} cls="fig--reach-l" />
      <g><g className="sc-spin"><Ball r={10} c="blue" /></g><Motion path={`M62 ${GROUND - 9} L178 ${GROUND - 9} L62 ${GROUND - 9}`} dur="3s" /></g></>
  ),
  mirror: () => (
    <><Ground /><line className="sc-mirror" x1={120} y1={30} x2={120} y2={GROUND} />
      <Person x={70} adult cls="fig--mirror-a" /><Person x={170} cls="fig--mirror-b" /></>
  ),
  jumprope: () => (
    <><Ground /><ellipse className="sc-shadow sc-shadow--jump" cx={120} cy={GROUND + 2} rx={18} ry={4} />
      <g transform="translate(120 111)"><path className="sc-rope" d="M-28 0 Q0 -96 28 0" /></g><Person x={120} cls="fig--rope" /></>
  ),
  clap: () => (<><Ground /><Person x={120} cls="fig--clap" /><Sparkles x={120} y={82} /></>),
  breathe: () => (
    <><Ground />
      <g transform="translate(55 115)"><line className="sc-stem" y2={25} />
        <g className="sc-flower">{[0, 72, 144, 216, 288].map((a) => <circle key={a} className="f-purple" transform={`rotate(${a}) translate(0 -8)`} r={6} />)}<circle className="f-gold" r={5} /></g></g>
      <Person x={120} cls="fig--breathe" />
      <g transform="translate(185 140)"><rect className="f-swan" x={-6} y={-30} width={12} height={30} rx={3} />
        <g transform="translate(0 -32)"><path className="sc-flame f-orange" d="M0 -14 Q8 -4 0 2 Q-8 -4 0 -14Z" /></g></g>
      <text className="sc-label sc-breathe-in" x={70} y={34}>Kokla</text>
      <text className="sc-label sc-breathe-out" x={170} y={34}>Üfle</text></>
  ),
  linewalk: () => (<><Ground /><line className="sc-floor-line" x1={30} y1={GROUND + 2} x2={210} y2={GROUND + 2} /><g className="sc-track"><Person x={120} cls="fig--walk fig--arms-out" /></g></>),
  obstacle: () => (
    <><Ground /><rect className="f-purple" x={104} y={GROUND - 14} width={32} height={16} rx={8} />
      <g className="sc-track sc-track--once"><g className="sc-hop"><Person x={120} cls="fig--walk" /></g></g></>
  ),
  slowfast: () => (
    <><Ground /><Person x={120} cls="fig--slowfast" />
      <text className="sc-label sc-slow" x={120} y={28}>Yavaş</text><text className="sc-label sc-fast" x={120} y={28}>Hızlı</text></>
  ),
  footsteps: () => (
    <>{[0, 1, 2, 3, 4].map((i) => (
      <g key={i} transform={`translate(${40 + i * 40} ${i % 2 ? 112 : 128})`} ><g className={`sc-pop-${i}`}>
        <ellipse className="f-blue" rx={8} ry={12} /><circle className="f-blue" cx={-5} cy={-16} r={3} /><circle className="f-blue" cx={1} cy={-18} r={3} /><circle className="f-blue" cx={6} cy={-15} r={2.6} />
        <text className="sc-count sc-count--static" y={-30}>{i + 1}</text>
      </g></g>))}</>
  ),
  // ---------- hands ----------
  fingers: () => (<g transform="translate(130 100)"><BigHand cls="hand--fingers" /></g>),
  palm: () => (
    <g transform="translate(120 105)"><BigHand />
      <DrawPath cls="sc-trail" d="M0 -16 A14 14 0 1 1 -0.1 -16" />
      <g><circle className="f-blue sc-tip" r={5} /><Motion path="M0 -16 A14 14 0 1 1 -0.1 -16" dur="2.4s" /></g></g>
  ),
  airdraw: () => (
    <><Ground /><Person x={90} cls="fig--point-up" />
      <DrawPath cls="sc-trail" d="M150 30 A22 22 0 1 1 149.9 30" />
      <g><circle className="f-gold sc-tip" r={5} /><Motion path="M150 30 A22 22 0 1 1 149.9 30" dur="2.4s" /></g></>
  ),
  draw: () => (
    <><Paper /><DrawPath cls="sc-ink" d="M80 110 L80 75 L120 50 L160 75 L160 110 Z M110 110 L110 90 L130 90 L130 110" />
      <g><g transform="rotate(30)"><rect className="f-gold" x={-3} y={-26} width={6} height={22} rx={2} /><path className="f-eel" d="M-3 -4 L0 3 L3 -4Z" /></g>
        <Motion path="M80 110 L80 75 L120 50 L160 75 L160 110 Z M110 110 L110 90 L130 90 L130 110" dur="4s" /></g></>
  ),
  trace: () => (
    <><Paper x={30} y={40} w={180} h={80} /><path className="sc-dashed" d="M45 95 L75 60 L105 95 L135 60 L165 95 L195 60" />
      <DrawPath cls="sc-ink" d="M45 95 L75 60 L105 95 L135 60 L165 95 L195 60" />
      <g><g transform="rotate(30)"><rect className="f-blue" x={-3} y={-26} width={6} height={22} rx={2} /><path className="f-eel" d="M-3 -4 L0 3 L3 -4Z" /></g>
        <Motion path="M45 95 L75 60 L105 95 L135 60 L165 95 L195 60" dur="4s" /></g></>
  ),
  write: () => (
    <><Paper />{[60, 85, 110].map((y) => <line key={y} className="sc-rule" x1={70} y1={y} x2={170} y2={y} />)}
      {['A', 'B', 'C'].map((l, i) => <text key={l} className={`sc-letter sc-pop-${i}`} x={88 + i * 32} y={83}>{l}</text>)}
      <g className="sc-pencil-steps"><g transform="translate(100 72) rotate(30)"><rect className="f-gold" x={-3} y={-26} width={6} height={22} rx={2} /><path className="f-eel" d="M-3 -4 L0 3 L3 -4Z" /></g></g></>
  ),
  clay: () => (
    <><rect className="f-swan" x={30} y={118} width={180} height={10} rx={5} />
      <g transform="translate(120 106)"><ellipse className="f-green sc-clay" rx={13} ry={12} /></g>
      <g className="sc-roll-hands"><g transform="translate(120 82)"><rect className="fig__skin" x={-22} y={-10} width={44} height={20} rx={10} /></g></g></>
  ),
  cut: () => (
    <><g className="sc-cut-left"><rect className="f-blue-light" x={30} y={50} width={90} height={60} rx={4} /></g>
      <g className="sc-cut-right"><rect className="f-blue-light" x={120} y={50} width={90} height={60} rx={4} /></g>
      <line className="sc-dashed" x1={120} y1={40} x2={120} y2={122} />
      <g className="sc-scissors-move"><g transform="translate(120 40)">
        <g className="sc-blade sc-blade--a"><path className="f-eel" d="M0 0 L-3 26 L3 26Z" /><circle className="sc-ring" cx={-6} cy={-8} r={6} /></g>
        <g className="sc-blade sc-blade--b"><path className="f-eel" d="M0 0 L-3 26 L3 26Z" /><circle className="sc-ring" cx={6} cy={-8} r={6} /></g></g></g></>
  ),
  tear: () => (
    <><g transform="translate(120 128)">
      <g className="sc-tear-l"><path className="f-gold" d="M0 -80 L-50 -80 L-50 0 L0 0 L5 -20 L-4 -40 L6 -60Z" /></g>
      <g className="sc-tear-r"><path className="f-gold" d="M0 -80 L50 -80 L50 0 L0 0 L5 -20 L-4 -40 L6 -60Z" /></g></g>
      {[60, 110, 170].map((x, i) => <rect key={x} className="f-gold sc-confetti" x={x} y={20} width={8} height={8} rx={2} style={{ animationDelay: `${i * 0.4}s` }} />)}</>
  ),
  fold: () => (
    <><g className="sc-fold-paper"><rect className="f-blue-light" x={80} y={70} width={80} height={50} rx={3} />
      <g transform="translate(120 70)"><g className="sc-flap"><path className="f-blue" d="M-40 0 L40 0 L0 -40Z" /></g></g></g>
      <g className="sc-boat"><g transform="translate(120 112)">
        <path className="sc-wave" d="M-70 18 Q-52 10 -35 18 T0 18 T35 18 T70 18" />
        <path className="f-blue" d="M-44 -6 L44 -6 L30 14 L-30 14Z" /><path className="f-blue-light" d="M0 -48 L0 -8 L-28 -8Z" /></g></g></>
  ),
  spoon: () => (
    <><g transform="translate(60 124)"><path className="f-blue" d="M-32 -16 L32 -16 Q28 14 0 14 Q-28 14 -32 -16Z" /></g>
      <g transform="translate(180 124)"><path className="f-green" d="M-32 -16 L32 -16 Q28 14 0 14 Q-28 14 -32 -16Z" /></g>
      {[48, 60, 72].map((x) => <rect key={x} className="f-gold" x={x - 4} y={102} width={8} height={5} rx={2} />)}
      <g><rect className="f-swan" x={0} y={-3} width={34} height={6} rx={3} /><ellipse className="f-swan" cx={-6} rx={10} ry={7} />
        <rect className="f-gold sc-carried" x={-10} y={-8} width={8} height={5} rx={2} />
        <Motion path="M66 96 Q120 30 186 96" dur="2.5s" /></g></>
  ),
  grasp: () => (
    <><g transform="translate(170 126)"><path className="f-green" d="M-30 -14 L30 -14 Q26 12 0 12 Q-26 12 -30 -14Z" /></g>
      <g><Ball r={8} c="gold" /><Motion path="M70 112 L70 60 Q120 20 170 70 L170 104" dur="3s" /></g>
      <g><g className="sc-claw"><path className="fig__skin" d="M-12 -22 Q0 -30 12 -22 L12 -12 L-12 -12Z" /><rect className="fig__skin" x={-14} y={-14} width={7} height={14} rx={3.5} /><rect className="fig__skin" x={7} y={-14} width={7} height={14} rx={3.5} /></g>
        <Motion path="M70 112 L70 60 Q120 20 170 70 L170 104" dur="3s" /></g></>
  ),
  stack: () => (
    <><Ground />{(['red', 'blue', 'gold', 'green'] as const).map((c, i) => (
      <g key={c} className={`sc-drop-${i}`}><Block x={120} y={GROUND - 11 - i * 22} c={c} size={22} /></g>))}
      {[1, 2, 3, 4].map((n) => <text key={n} className={`sc-count sc-count--static sc-pop-${n - 1}`} x={160} y={GROUND - 4 - (n - 1) * 22}>{n}</text>)}</>
  ),
  sort: () => (
    <><rect className="sc-zone sc-zone--red" x={20} y={70} width={70} height={60} rx={12} />
      <rect className="sc-zone sc-zone--blue" x={150} y={70} width={70} height={60} rx={12} />
      {([['red', -58], ['blue', 58], ['red', -62], ['blue', 62]] as const).map(([c, dx], i) => (
        <g key={i} transform={`translate(${112 + (i % 2) * 14} ${60 + i * 8})`}>
          <g className={`sc-sort-${i}`} style={{ '--dx': `${dx}px`, '--dy': `${48 - i * 8 - (i > 1 ? 18 : 0)}px` } as CSSProperties}>
            <Block x={0} y={0} c={c} />
          </g>
        </g>))}</>
  ),
  pattern: () => (
    <>{(['red', 'blue', 'red', 'blue'] as const).map((c, i) => <Block key={i} x={45 + i * 36} y={95} c={c} size={26} />)}
      <rect className="sc-slot" x={176} y={82} width={26} height={26} rx={4} />
      <text className="sc-qmark" x={189} y={102}>?</text>
      <g className="sc-pattern-fill"><Block x={189} y={95} c="red" size={26} /></g></>
  ),
  puzzle: () => (
    <><rect className="f-blue" x={70} y={40} width={50} height={40} rx={4} /><rect className="f-green" x={120} y={40} width={50} height={40} rx={4} />
      <rect className="f-gold" x={70} y={80} width={50} height={40} rx={4} /><rect className="sc-slot" x={120} y={80} width={50} height={40} rx={4} />
      <g className="sc-puzzle-piece"><rect className="f-red" x={120} y={80} width={50} height={40} rx={4} /><circle className="f-red" cx={120} cy={100} r={7} /></g></>
  ),
  // ---------- mind & talk ----------
  talk: () => (
    <><Ground /><Person x={70} adult cls="fig--talk-a" /><Person x={170} cls="fig--talk-b" />
      <Bubble x={95} y={36} cls="sc-talk-a">• • •</Bubble><Bubble x={170} y={50} cls="sc-talk-b">• • •</Bubble></>
  ),
  guess: () => (
    <><Ground /><Person x={100} cls="fig--think" />
      <circle className="sc-bubble" cx={128} cy={58} r={4} /><circle className="sc-bubble" cx={138} cy={46} r={6} />
      <g transform="translate(165 30)"><circle className="sc-bubble" r={22} />
        <text className="sc-think sc-think--q" y={9}>?</text><text className="sc-think sc-think--a" y={9}>!</text></g></>
  ),
  book: () => (
    <g transform="translate(120 100)">
      <path className="f-blue" d="M-74 -46 L0 -40 L74 -46 L74 34 L0 40 L-74 34Z" />
      <path className="sc-paper" d="M-68 -40 L0 -34 L0 34 L-68 28Z" /><path className="sc-paper" d="M68 -40 L0 -34 L0 34 L68 28Z" />
      <circle className="f-gold" cx={-34} cy={-8} r={12} /><path className="f-green" d="M18 18 L36 -14 L54 18Z" />
      <g className="sc-page"><path className="sc-paper sc-paper--turn" d="M0 -34 L66 -40 L66 28 L0 34Z" /></g>
    </g>
  ),
  sing: () => (<><Ground /><Person x={110} cls="fig--sing" /><Note x={140} y={70} d={0} /><Note x={150} y={60} d={0.6} /><Note x={135} y={66} d={1.2} /></>),
  count: () => (
    <>{[1, 2, 3].map((n) => (
      <g key={n} transform={`translate(${60 * n} 80)`}><g className={`sc-pop-${n - 1}`}>
        <circle className="f-gold" r={24} /><text className="sc-number" y={10}>{n}</text></g></g>))}</>
  ),
  peekaboo: () => (
    <Face><path className="fig__smile fig__smile--big" d="M-14 18 Q0 30 14 18" />
      <g className="sc-peek-l"><rect className="fig__skin sc-palm" x={-48} y={-36} width={48} height={60} rx={22} /></g>
      <g className="sc-peek-r"><rect className="fig__skin sc-palm" x={0} y={-36} width={48} height={60} rx={22} /></g>
      <text className="sc-label sc-peek-text" y={-62}>Ce-ee!</text></Face>
  ),
  hide: () => (
    <><Ground /><g transform={`translate(120 ${GROUND})`}>
      <circle className="f-orange" cx={-9} cy={-34} r={6} /><circle className="f-orange" cx={9} cy={-34} r={6} />
      <circle className="f-orange" cy={-24} r={13} /><circle className="f-orange" cy={-6} r={10} />
      <circle className="fig__eye" cx={-4} cy={-26} r={1.8} /><circle className="fig__eye" cx={4} cy={-26} r={1.8} /></g>
      <g transform={`translate(120 ${GROUND})`}><g className="sc-blanket"><path className="f-purple" d="M-40 2 Q-36 -50 0 -52 Q36 -50 40 2Z" /></g></g></>
  ),
  eyes: () => (<Face cls="face--blink"><path className="fig__smile fig__smile--big" d="M-12 18 Q0 26 12 18" /></Face>),
  faces: () => (
    <><Face>
      <path className="fig__smile fig__smile--big sc-mood sc-mood--1" d="M-16 14 Q0 30 16 14" />
      <path className="fig__smile fig__smile--big sc-mood sc-mood--2" d="M-14 24 Q0 12 14 24" />
      <ellipse className="fig__mouth-open sc-mood sc-mood--3" cy={20} rx={8} ry={10} /></Face>
      <text className="sc-label sc-mood sc-mood--1" x={120} y={152}>Mutlu</text>
      <text className="sc-label sc-mood sc-mood--2" x={120} y={152}>Üzgün</text>
      <text className="sc-label sc-mood sc-mood--3" x={120} y={152}>Şaşkın</text></>
  ),
  compare: () => (
    <><Ground /><rect className="f-purple" x={40} y={84} width={70} height={56} rx={16} /><rect className="f-swan" x={160} y={122} width={40} height={10} rx={5} />
      <ellipse className="sc-ring-hl sc-ring-hl--a" cx={75} cy={112} rx={48} ry={40} /><ellipse className="sc-ring-hl sc-ring-hl--b" cx={180} cy={127} rx={30} ry={18} />
      <text className="sc-label sc-ring-hl--a" x={75} y={40}>Büyük</text><text className="sc-label sc-ring-hl--b" x={180} y={90}>Küçük</text></>
  ),
  shop: () => (
    <><Ground /><Person x={50} cls="fig--reach-r" />
      <g transform="translate(170 140)"><rect className="f-swan" x={-48} y={-50} width={96} height={50} rx={6} />
        <path className="f-red" d="M-54 -78 L54 -78 L48 -60 L-48 -60Z" />
        <circle className="f-red" cx={-24} cy={-62} r={9} /><rect className="f-gold" x={4} y={-70} width={26} height={14} rx={6} />
        <g transform="translate(0 -32)"><rect className="sc-tag" x={-22} y={-10} width={44} height={20} rx={6} /><text className="sc-tag__text" y={5}>5 ₺</text></g></g>
      <g><circle className="f-gold sc-coin" r={7} /><text className="sc-coin__text" y={3}>₺</text><Motion path="M70 92 Q115 40 150 98" dur="2.2s" /></g></>
  ),
  heart: () => (
    <><Ground /><Person x={85} adult cls="fig--lean-r" /><Person x={155} cls="fig--lean-l" />
      <g transform="translate(120 44)"><path className="f-red sc-heart" d="M0 12 C-22 -4 -14 -22 0 -12 C14 -22 22 -4 0 12Z" /></g>
      {[0, 1, 2].map((i) => <g key={i} transform={`translate(${110 + i * 10} 70)`}><path className="f-red sc-float" style={{ animationDelay: `${i * 0.7}s` }} d="M0 5 C-9 -2 -6 -9 0 -5 C6 -9 9 -2 0 5Z" /></g>)}</>
  ),
  turns: () => (
    <><Ground /><ellipse className="sc-turn-ring sc-turn-ring--a" cx={70} cy={GROUND + 2} rx={30} ry={7} />
      <ellipse className="sc-turn-ring sc-turn-ring--b" cx={170} cy={GROUND + 2} rx={24} ry={6} />
      <Person x={70} adult cls="fig--turn-a" /><Person x={170} cls="fig--turn-b" />
      <Bubble x={70} y={14} cls="sc-turn-ring--a">Sıra bende</Bubble><Bubble x={170} y={44} cls="sc-turn-ring--b">Sıra bende</Bubble></>
  ),
  cheer: () => (
    <><Ground /><Person x={120} cls="fig--cheer" />
      {[[-50, -40, 'gold'], [50, -46, 'blue'], [-36, -70, 'red'], [40, -78, 'green'], [0, -90, 'purple']].map(([dx, dy, c], i) => (
        <g key={i} transform="translate(120 70)"><path className={`f-${c} sc-burst`} style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${i * 0.1}s` } as CSSProperties}
          d="M0 -6 L1.8 -1.8 L6 0 L1.8 1.8 L0 6 L-1.8 1.8 L-6 0 L-1.8 -1.8Z" /></g>))}</>
  ),
  safety: () => (
    <><Ground /><Person x={90} adult cls="fig--protect" /><Person x={150} />
      <g transform="translate(176 40)"><g className="sc-pulse"><path className="f-green" d="M0 -20 L18 -13 Q18 10 0 20 Q-18 10 -18 -13Z" />
        <path className="sc-check" d="M-8 0 L-2 6 L9 -6" /></g></g></>
  ),
  prepare: () => (
    <><rect className="f-swan" x={30} y={118} width={180} height={14} rx={7} />
      {([[70, 'red'], [120, 'blue'], [170, 'gold']] as const).map(([x, c], i) => (
        <g key={x} transform={`translate(${x} 104)`}><g className={`sc-pop-${i}`}>
          {i === 2 ? <Ball r={12} c={c} /> : <rect className={`f-${c}`} x={-14} y={-14} width={28} height={28} rx={5} />}</g></g>))}
      <Sparkles x={120} y={58} /></>
  ),
  evening: () => (
    <><circle className="f-gold" cx={200} cy={30} r={14} /><circle className="sc-sky" cx={207} cy={25} r={12} />
      {[[40, 24], [80, 40], [150, 20]].map(([x, y], i) => <circle key={x} className="f-gold sc-twinkle" cx={x} cy={y} r={3} style={{ animationDelay: `${i * 0.5}s` }} />)}
      <rect className="f-blue" x={28} y={78} width={184} height={40} rx={14} />
      <Person x={88} y={128} adult s={0.85} cls="fig--talk-a" /><Person x={150} y={130} cls="fig--talk-b" />
      <rect className="f-blue-dark" x={22} y={112} width={196} height={28} rx={12} /></>
  ),
  checklist: () => (
    <><rect className="sc-paper" x={70} y={20} width={100} height={124} rx={10} /><rect className="f-swan" x={100} y={14} width={40} height={12} rx={6} />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(88 ${52 + i * 32})`}>
          <rect className="sc-checkbox" x={-8} y={-8} width={16} height={16} rx={4} />
          <path className={`sc-check sc-dash-${i}`} d="M-5 0 L-1 4 L6 -5" pathLength={1} />
          <line className="sc-rule" x1={16} x2={68} />
        </g>))}</>
  ),
  mail: () => (
    <><path className="sc-dashed" d="M30 130 Q90 120 120 80 T210 30" />
      <g><g transform="rotate(-15)"><rect className="sc-paper" x={-22} y={-15} width={44} height={30} rx={4} /><path className="sc-env" d="M-22 -15 L0 3 L22 -15" />
        <path className="f-red" d="M0 4 C-6 -1 -4 -6 0 -3 C4 -6 6 -1 0 4Z" /></g><Motion path="M30 130 Q90 120 120 80 T210 30" dur="3s" /></g></>
  ),
  // ---------- self care ----------
  wash: () => (
    <><path className="f-swan" d="M90 20 L150 20 Q160 20 160 30 L160 36 L140 36 L140 30 L90 30Z" />
      {[0, 1, 2].map((i) => <circle key={i} className="f-blue-light sc-drip" cx={148} cy={44} r={3} style={{ animationDelay: `${i * 0.33}s` }} />)}
      <g className="sc-rub-a"><g transform="translate(130 100)"><rect className="fig__skin" x={-26} y={-16} width={44} height={30} rx={14} /></g></g>
      <g className="sc-rub-b"><g transform="translate(110 108)"><rect className="fig__skin sc-palm" x={-18} y={-14} width={44} height={30} rx={14} /></g></g>
      {[[96, 80], [150, 86], [120, 72]].map(([x, y], i) => <circle key={x} className="sc-soap sc-float" cx={x} cy={y} r={6} style={{ animationDelay: `${i * 0.5}s` }} />)}</>
  ),
  wipe: () => (
    <><Face><path className="fig__smile fig__smile--big" d="M-12 18 Q0 26 12 18" /></Face>
      <g className="sc-wipe"><g transform="translate(120 90)"><rect className="f-blue-light" x={-22} y={-16} width={44} height={32} rx={8} /><line className="sc-towel-line" x1={-16} y1={-6} x2={16} y2={-6} /></g></g>
      <Sparkles x={170} y={40} /></>
  ),
  brush: () => (
    <><Face><rect className="sc-teeth" x={-18} y={14} width={36} height={12} rx={5} /><line className="sc-teeth-line" x1={0} y1={14} x2={0} y2={26} /></Face>
      <g className="sc-brush"><g transform="translate(120 100)"><rect className="f-blue" x={4} y={-3} width={52} height={7} rx={3.5} /><rect className="sc-paper" x={-10} y={-8} width={16} height={9} rx={2} /></g></g>
      {[[98, 108], [146, 104]].map(([x, y], i) => <circle key={x} className="sc-soap sc-float" cx={x} cy={y} r={4} style={{ animationDelay: `${i * 0.6}s` }} />)}</>
  ),
  dress: () => (
    <><Ground /><Person x={120} />
      <g className="sc-dress"><g transform="translate(120 92)">
        <path className="f-green" d="M-16 -2 L-6 -6 Q0 -2 6 -6 L16 -2 L24 10 L16 14 L14 8 L14 28 L-14 28 L-14 8 L-16 14 L-24 10Z" /></g></g></>
  ),
  sock: () => (
    <g transform="translate(120 100)">
      <path className="fig__skin" d="M-50 -30 L-20 -30 L-20 10 Q20 4 50 18 Q56 30 44 32 L-50 32Z" />
      <g className="sc-sock"><path className="f-red" d="M-54 -34 L-16 -34 L-16 8 Q22 2 54 16 Q60 34 44 36 L-54 36Z" /><rect className="f-red-dark" x={-56} y={-38} width={42} height={10} rx={4} /></g>
    </g>
  ),
  shoes: () => (
    <g transform="translate(120 100)">
      <path className="fig__skin" d="M-40 -50 L-14 -50 L-14 6 Q14 2 40 14 Q46 26 34 28 L-40 28Z" />
      <g className="sc-shoe"><path className="f-blue" d="M-44 -4 L-12 -4 Q20 -6 44 10 Q52 30 36 32 L-44 32Z" /><rect className="f-swan" x={-44} y={28} width={90} height={6} rx={3} /><line className="sc-strap" x1={-10} y1={-2} x2={10} y2={14} /></g>
    </g>
  ),
  table: () => (
    <><rect className="f-orange" x={30} y={92} width={180} height={12} rx={6} /><rect className="f-orange-dark" x={44} y={104} width={10} height={36} rx={4} /><rect className="f-orange-dark" x={186} y={104} width={10} height={36} rx={4} />
      {[70, 120, 170].map((x, i) => (
        <g key={x} transform={`translate(${x} 86)`}><g className={`sc-drop-${i}`}>
          <ellipse className="sc-plate" rx={18} ry={5} /><rect className="f-swan" x={22} y={-4} width={4} height={10} rx={2} /></g></g>))}</>
  ),
  tidy: () => (
    <><g transform="translate(180 132)"><rect className="f-orange" x={-30} y={-26} width={60} height={34} rx={6} /><rect className="f-orange-dark" x={-34} y={-30} width={68} height={8} rx={4} /></g>
      {(['red', 'blue', 'gold'] as const).map((c, i) => (
        <g key={c}><g className="sc-toy" style={{ animationDelay: `${i}s` }}>{i === 1 ? <Ball r={9} c={c} /> : <rect className={`f-${c}`} x={-9} y={-9} width={18} height={18} rx={4} />}</g>
          <Motion path={`M${40 + i * 30} 130 Q${110 + i * 10} 30 180 110`} dur="3s" begin={`${i}s`} /></g>))}</>
  ),
  bed: () => (
    <><rect className="f-blue-dark" x={30} y={60} width={14} height={80} rx={5} /><rect className="sc-paper" x={36} y={110} width={174} height={20} rx={6} />
      <g transform="translate(70 104)"><g className="sc-pillow"><rect className="sc-pillow-fill" x={-24} y={-12} width={48} height={22} rx={10} /></g></g>
      <g transform="translate(100 108)"><g className="sc-blanket-smooth"><rect className="f-purple" x={0} y={-12} width={106} height={26} rx={8} /></g></g></>
  ),
  sandwich: () => (
    <>{([['bread', 128], ['gold', 116], ['red', 106], ['green', 98], ['bread', 86]] as const).map(([c, y], i) => (
      <g key={i} transform={`translate(120 ${y})`}><g className={`sc-drop-${i}`}>
        {c === 'red' ? <><circle className="f-red" cx={-18} r={9} /><circle className="f-red" cx={18} r={9} /></>
          : c === 'bread' ? <rect className="sc-bread" x={-48} y={-7} width={96} height={14} rx={7} />
            : <rect className={`f-${c}`} x={-44} y={-4} width={88} height={8} rx={3} />}</g></g>))}</>
  ),
  bag: () => (
    <><g transform="translate(120 130)">
      <rect className="f-blue" x={-40} y={-54} width={80} height={62} rx={16} /><rect className="f-blue-dark" x={-28} y={-24} width={56} height={22} rx={6} /></g>
      {([['red', 104], ['gold', 120], ['green', 136]] as const).map(([c, x], i) => (
        <g key={c} transform={`translate(${x} 70)`}><g className={`sc-drop-${i}`}><rect className={`f-${c}`} x={-6} y={-20} width={12} height={40} rx={3} /></g></g>))}</>
  ),
  eat: () => (
    <><Ground /><Person x={110} cls="fig--eat" hand={<g><rect className="f-swan" x={-2} y={18} width={4} height={14} rx={2} /><ellipse className="f-swan" cy={34} rx={5} ry={4} /></g>} />
      <g transform="translate(150 132)"><path className="f-green" d="M-22 -12 L22 -12 Q20 10 0 10 Q-20 10 -22 -12Z" /></g></>
  ),
  body: () => (
    <><Ground /><Person x={120} s={1.35} />
      {([[120, 50, 'Burun'], [138, 46, 'Kulak'], [146, 108, 'El'], [128, 136, 'Ayak']] as const).map(([x, y, l], i) => (
        <g key={l} className={`sc-body-hl--${i}`}>
          <circle className="sc-ring-hl" cx={x} cy={y} r={8} /><text className="sc-label" x={x > 130 ? 196 : 50} y={y + 5}>{l}</text></g>))}</>
  ),
};

export const SCENE_KEYS = Object.keys(SCENES);

export default function ActivityScene({ scene, label, paused }: { scene: string; label: string; paused: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (paused) svg?.pauseAnimations();
    else svg?.unpauseAnimations();
  }, [paused]);
  const draw = SCENES[scene] ?? SCENES.guess;
  return (
    <svg ref={ref} className={`scene scene--${SCENES[scene] ? scene : 'guess'}${paused ? ' is-paused' : ''}`}
      viewBox="0 0 240 160" role="img" aria-label={label}>
      {draw()}
    </svg>
  );
}
