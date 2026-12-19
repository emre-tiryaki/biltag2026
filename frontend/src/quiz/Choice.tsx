import type { ReactNode } from 'react';

export default function Choice({ selected, onClick, children, goal = false }: {
  selected: boolean; onClick: () => void; children: ReactNode; goal?: boolean;
}) {
  return (
    <button type="button" className={`duo-choice${selected ? (goal ? ' duo-choice--correct' : ' duo-choice--selected') : ''}`}
      aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
