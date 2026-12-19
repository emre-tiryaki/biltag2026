import type { ReactNode } from 'react';

export default function AppHeader({ action }: { action?: ReactNode }) {
  return (
    <header className={action ? 'ma-header ma-header--with-action' : 'ma-header'}>
      <div className="ma-brand">
        <img src="/logo.svg" alt="" />
        minik adımlar
      </div>
      {action}
    </header>
  );
}
