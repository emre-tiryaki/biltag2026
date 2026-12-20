import { useState } from 'react';
import type { apiRequest } from '../api';
import type { ChildSummary } from '../Profile';
import WorksheetSheet, { WorksheetView } from './WorksheetSheet';
import { KIND_LABELS, loadWorksheets, requestWorksheet, storeWorksheets, withSaved, type SavedWorksheet } from './worksheets';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

// Worksheets saved in this browser for the family's children: print, make a new one in place, or delete.
export default function Resources({ request, children, onClose }: {
  request: typeof apiRequest; children: ChildSummary[]; onClose: () => void;
}) {
  const [saved, setSaved] = useState(loadWorksheets);
  const [viewing, setViewing] = useState<SavedWorksheet>();
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState('');

  function keep(list: SavedWorksheet[]) {
    if (!storeWorksheets(list)) setError('Tarayıcı kağıtları kaydedemedi. Gizli pencerede olabilirsin.');
    setSaved(list);
  }

  async function change(entry: SavedWorksheet) {
    setError('');
    setBusyId(entry.id);
    const sheet = await requestWorksheet(request, entry.childId, entry.activityId, entry.difficulty);
    setBusyId(undefined);
    if (typeof sheet === 'string') return setError(sheet);
    keep(withSaved(saved, { ...entry, sheet, createdAt: new Date().toISOString() }));
  }

  if (viewing) return <WorksheetView sheet={viewing.sheet} onClose={() => setViewing(undefined)} />;

  const groups = children
    .map((child) => ({ child, entries: saved.filter((e) => e.childId === child.id) }))
    .filter((group) => group.entries.length > 0);

  return (
    <main className="ma-main">
      <button type="button" className="duo-link" onClick={onClose}>← Geri dön</button>
      <h1 className="duo-title">🖨️ Kaynaklar</h1>
      <p className="duo-muted">Hazırladığın çalışma kağıtları bu tarayıcıda saklanır.</p>
      {error && <p className="duo-error" role="alert">{error}</p>}
      {groups.length === 0 && <p className="duo-card">Henüz kağıt yok. Yazdırılabilir bir etkinliğin gününden hazırlayabilirsin.</p>}
      {groups.map(({ child, entries }) => (
        <section key={child.id}>
          <h2 className="ma-section-label">{child.name ?? 'Çocuğunuz'}</h2>
          {entries.map((entry) => (
            <article key={entry.id} className="duo-card ws-card ma-gap">
              <WorksheetSheet sheet={entry.sheet} className="ws-thumb" />
              <div className="ws-card__body">
                <strong>{entry.sheet.title}</strong>
                <p className="duo-muted">{KIND_LABELS[entry.sheet.kind]} · {shortDate(entry.createdAt)}</p>
                <div className="ws-card__actions">
                  <button type="button" className="duo-btn duo-btn--primary" onClick={() => setViewing(entry)}>Yazdır</button>
                  <button type="button" className="duo-btn duo-btn--ghost" disabled={busyId === entry.id} onClick={() => change(entry)}>
                    {busyId === entry.id ? 'Hazırlanıyor…' : 'Değiştir'}
                  </button>
                  <button type="button" className="duo-btn duo-btn--ghost" onClick={() => keep(saved.filter((e) => e.id !== entry.id))}>Sil</button>
                </div>
              </div>
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
