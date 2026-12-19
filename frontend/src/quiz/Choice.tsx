import type { ReactNode } from 'react';

export default function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`duo-choice${selected ? ' duo-choice--selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
