import { useState } from 'react';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const today = new Date().toLocaleDateString('sv'); // local YYYY-MM-DD, not UTC
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// years: how many years back the year select reaches (children: 20, parents: 102: the oldest allowed birthday can fall one year further back)
export default function Calendar({ value, onChange, years: span = 20 }: { value: string; onChange: (date: string) => void; years?: number }) {
  const now = new Date();
  const start = value ? new Date(`${value}T00:00`) : now;
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const atMax = year === now.getFullYear() && month === now.getMonth();
  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const years = Array.from({ length: span }, (_, k) => now.getFullYear() - k);

  return (
    <div className="ma-cal duo-card">
      <div className="ma-cal__head">
        <button type="button" className="duo-btn duo-btn--ghost ma-cal__nav" aria-label="Önceki ay" onClick={() => shift(-1)}>‹</button>
        <div className="ma-cal__title">
          <select className="ma-cal__select" aria-label="Ay" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, k) => (
              <option key={m} value={k} disabled={year === now.getFullYear() && k > now.getMonth()}>{m}</option>
            ))}
          </select>
          <select className="ma-cal__select" aria-label="Yıl" value={year}
            onChange={(e) => { const y = Number(e.target.value); setYear(y); if (y === now.getFullYear()) setMonth((m) => Math.min(m, now.getMonth())); }}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button type="button" className="duo-btn duo-btn--ghost ma-cal__nav" aria-label="Sonraki ay" disabled={atMax} onClick={() => shift(1)}>›</button>
      </div>
      <div className="ma-cal__grid">
        {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => <span key={d} className="ma-cal__dow">{d}</span>)}
        {Array.from({ length: offset }, (_, k) => <span key={`x${k}`} />)}
        {Array.from({ length: days }, (_, k) => {
          const date = iso(year, month, k + 1);
          const selected = date === value;
          return (
            <button key={date} type="button" className={`ma-cal__day${selected ? ' ma-cal__day--selected' : ''}${date === today ? ' ma-cal__day--today' : ''}`}
              aria-pressed={selected} aria-label={`${k + 1} ${MONTHS[month]} ${year}`} disabled={date > today} onClick={() => onChange(date)}>
              {k + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
