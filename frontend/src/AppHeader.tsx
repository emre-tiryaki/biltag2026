import { useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';

function ThemeToggle() {
  // index.html sets the initial theme before React loads, so the page never flashes.
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme as Theme);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  function toggle() {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    setTheme(next);
  }
  return (
    <button
      type="button"
      className="duo-btn duo-btn--ghost ma-header__action ma-theme-toggle"
      aria-label={next === 'dark' ? 'Karanlık moda geç' : 'Aydınlık moda geç'}
      title={next === 'dark' ? 'Karanlık mod' : 'Aydınlık mod'}
      onClick={toggle}
    >
      <span aria-hidden="true">{next === 'dark' ? '🌙' : '☀️'}</span>
    </button>
  );
}

export default function AppHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="ma-header ma-header--with-action">
      <div className="ma-brand">
        <img src="/logo.svg" alt="" />
        minik adımlar
      </div>
      <div className="ma-header__tools">
        <ThemeToggle />
        {action}
      </div>
    </header>
  );
}
