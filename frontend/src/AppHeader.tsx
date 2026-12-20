import { useState, type MouseEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

type Theme = 'light' | 'dark';

function ThemeToggle() {
  // index.html sets the initial theme before React loads, so the page never flashes.
  const root = document.documentElement;
  const [theme, setTheme] = useState<Theme>(() => root.dataset.theme === 'dark' ? 'dark' : 'light');
  const next: Theme = theme === 'dark' ? 'light' : 'dark';

  function applyTheme() {
    const newTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = newTheme;
    setTheme(newTheme);
    try {
      localStorage.setItem('theme', newTheme);
    } catch {
      // The theme still works when browser storage is unavailable.
    }
  }

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyTheme();
      return;
    }

    const button = event.currentTarget.getBoundingClientRect();
    const x = button.left + button.width / 2;
    const y = button.top + button.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.style.setProperty('--theme-reveal-origin', `${x}px ${y}px`);
    root.style.setProperty('--theme-reveal-radius', `${radius}px`);

    // Commit the new icon and theme together before the browser snapshots them.
    // https://react.dev/reference/react-dom/flushSync#flushing-updates-for-third-party-integrations
    document.startViewTransition(() => flushSync(applyTheme));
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
        MinikAdım
      </div>
      <div className="ma-header__tools">
        <ThemeToggle />
        {action}
      </div>
    </header>
  );
}
