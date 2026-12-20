import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Request } from '../api';
import { shortDate } from '../dates';
import type { ChildSummary } from '../screens/Profile';
import { KIND_LABELS, requestWorksheet, withSaved, type SavedWorksheet } from '../shared';
import { Button, LinkButton } from '../ui/Button';
import { Card } from '../ui/Form';
import { Screen, useBackHandler } from '../ui/Screen';
import { ErrorText, Status, Txt } from '../ui/Text';
import { loadWorksheets, storeWorksheets } from './storage';
import { SheetPreview, WorksheetView } from './WorksheetView';

// Worksheets saved on this device for the family's children: print, make a new one in place, or delete.
export default function Resources({ request, profiles, onClose }: {
  request: Request; profiles: ChildSummary[]; onClose: () => void;
}) {
  const [saved, setSaved] = useState<SavedWorksheet[]>();
  const [viewing, setViewing] = useState<SavedWorksheet>();
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState('');
  useBackHandler(viewing ? undefined : onClose);

  useEffect(() => {
    loadWorksheets().then(setSaved);
  }, []);

  async function keep(list: SavedWorksheet[]) {
    setSaved(list);
    if (!(await storeWorksheets(list))) setError('Cihaz kağıtları kaydedemedi. Depolama dolu olabilir.');
  }

  async function change(entry: SavedWorksheet) {
    setError('');
    setBusyId(entry.id);
    const sheet = await requestWorksheet(request, entry.childId, entry.activityId, entry.difficulty);
    setBusyId(undefined);
    if (typeof sheet === 'string') return setError(sheet);
    await keep(withSaved(saved ?? [], { ...entry, sheet, createdAt: new Date().toISOString() }));
  }

  if (viewing) return <WorksheetView sheet={viewing.sheet} onClose={() => setViewing(undefined)} />;

  const groups = profiles
    .map((child) => ({ child, entries: (saved ?? []).filter((e) => e.childId === child.id) }))
    .filter((group) => group.entries.length > 0);

  return (
    <Screen>
      <LinkButton title="← Geri dön" onPress={onClose} style={styles.back} />
      <Txt variant="title">🖨️ Kaynaklar</Txt>
      <Txt variant="muted" style={styles.intro}>Hazırladığın çalışma kağıtları bu cihazda saklanır.</Txt>
      {error !== '' && <ErrorText>{error}</ErrorText>}
      {!saved && <Status>Kağıtlar yükleniyor…</Status>}
      {saved && groups.length === 0 && (
        <Card><Txt>Henüz kağıt yok. Yazdırılabilir bir etkinliğin gününden hazırlayabilirsin.</Txt></Card>
      )}
      {groups.map(({ child, entries }) => (
        <View key={child.id} style={styles.group}>
          <Txt variant="label">{child.name ?? 'Çocuğunuz'}</Txt>
          {entries.map((entry) => (
            <Card key={entry.id} style={styles.card}>
              <SheetPreview sheet={entry.sheet} width={84} />
              <View style={styles.body}>
                <Txt weight={800}>{entry.sheet.title}</Txt>
                <Txt variant="small">{KIND_LABELS[entry.sheet.kind]} · {shortDate(entry.createdAt)}</Txt>
                <Button title="Yazdır" onPress={() => setViewing(entry)} />
                <View style={styles.row}>
                  <Button title={busyId === entry.id ? 'Hazırlanıyor…' : 'Değiştir'} variant="ghost" style={styles.flex}
                    disabled={busyId === entry.id} onPress={() => change(entry)} />
                  <Button title="Sil" variant="ghost" style={styles.flex} accessibilityLabel={`${entry.sheet.title} kağıdını sil`}
                    onPress={() => keep((saved ?? []).filter((e) => e.id !== entry.id))} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', marginBottom: 8 },
  intro: { marginBottom: 16 },
  group: { gap: 8, marginBottom: 16 },
  card: { flexDirection: 'row', gap: 12 },
  body: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
