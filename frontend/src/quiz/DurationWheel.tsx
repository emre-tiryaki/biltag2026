import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

type Props = {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
};

export default function DurationWheel({ label, max, value, onChange, disabled, autoFocus }: Props) {
  const id = useId();
  const wheel = useRef<HTMLDivElement>(null);
  const firstOption = useRef<HTMLDivElement>(null);
  const scrollSelection = useRef<number>(null);
  const settleTimer = useRef<number>(undefined);
  const dragStart = useRef<{ y: number; top: number }>(null);
  const options = disabled ? ['0'] : ['', ...Array.from({ length: max + 1 }, (_, n) => String(n))];
  const selected = disabled || value === '' ? 0 : Number(value) + 1;

  useLayoutEffect(() => {
    const viewport = wheel.current;
    const rowHeight = firstOption.current?.offsetHeight;
    const fromScroll = scrollSelection.current === selected;
    scrollSelection.current = null;
    if (!viewport || !rowHeight || fromScroll) return;
    viewport.scrollTop = selected * rowHeight;
    viewport.style.setProperty('--duration-position', String(selected));
  }, [selected, disabled]);

  useEffect(() => () => window.clearTimeout(settleTimer.current), [disabled]);

  useEffect(() => {
    if (autoFocus) wheel.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  function settle(viewport: HTMLDivElement, rowHeight: number) {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const offset = Math.round(viewport.scrollTop / rowHeight) * rowHeight;
      if (Math.abs(viewport.scrollTop - offset) < 1) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      viewport.scrollTo({ top: offset, behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 120);
  }

  function select(index: number) {
    const viewport = wheel.current;
    const rowHeight = firstOption.current?.offsetHeight;
    if (disabled || !viewport || !rowHeight) return;
    window.clearTimeout(settleTimer.current);
    viewport.scrollTop = index * rowHeight;
    onChange(options[index]);
  }

  function dragWithMouse(event: PointerEvent<HTMLDivElement>) {
    const viewport = event.currentTarget;
    const start = dragStart.current;
    if (event.pointerType !== 'mouse' || !start || event.buttons !== 1) return;
    const distance = start.y - event.clientY;
    if (!viewport.hasPointerCapture(event.pointerId)) {
      if (Math.abs(distance) < 5) return;
      viewport.setPointerCapture(event.pointerId);
      window.clearTimeout(settleTimer.current);
    }
    viewport.scrollTop = start.top + distance;
  }

  function selectWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    const last = options.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowUp': next = Math.max(0, selected - 1); break;
      case 'ArrowDown': next = Math.min(last, selected + 1); break;
      case 'Home': next = 1; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    select(next);
  }

  return (
    <div>
      <div id={`${id}-label`} className="ma-duration__label">{label}</div>
      <div className="ma-duration__track">
        <div ref={wheel} className="ma-duration__wheel" role="listbox" tabIndex={disabled ? -1 : 0}
          aria-labelledby={`${id}-label`} aria-activedescendant={`${id}-${selected}`} aria-disabled={disabled} aria-required={!disabled}
          onKeyDown={selectWithKeyboard} onPointerMove={dragWithMouse}
          onPointerDown={(event) => {
            if (!disabled && event.pointerType === 'mouse' && event.button === 0) {
              dragStart.current = { y: event.clientY, top: event.currentTarget.scrollTop };
            }
          }}
          onPointerUp={() => { dragStart.current = null; }}
          onLostPointerCapture={(event) => {
            dragStart.current = null;
            const rowHeight = firstOption.current?.offsetHeight;
            if (!disabled && rowHeight) settle(event.currentTarget, rowHeight);
          }}
          onPointerLeave={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) dragStart.current = null;
          }}
          onScroll={(event) => {
            const viewport = event.currentTarget;
            const rowHeight = firstOption.current?.offsetHeight;
            if (!rowHeight) return;
            const position = viewport.scrollTop / rowHeight;
            viewport.style.setProperty('--duration-position', String(position));
            if (disabled) return;
            const index = Math.round(position);
            const next = options[index];
            if (next !== undefined && next !== value) {
              scrollSelection.current = index;
              onChange(next);
            }
            if (!dragStart.current) settle(viewport, rowHeight);
          }}>
          {options.map((option, index) => (
            <div key={option} id={`${id}-${index}`} ref={index === 0 ? firstOption : undefined}
              role="option" aria-selected={selected === index} aria-label={option === '' ? 'Seçilmedi' : undefined}
              className="ma-duration__option" style={{ '--duration-index': index } as CSSProperties} onClick={() => {
                if (disabled) return;
                wheel.current?.focus({ preventScroll: true });
                select(index);
              }}>
              <span>{option === '' ? '—' : option.padStart(2, '0')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
