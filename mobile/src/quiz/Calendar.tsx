import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MONTHS, todayIso } from '../dates';
import { radius, useTheme } from '../theme';
import { Card } from '../ui/Form';
import { Txt } from '../ui/Text';

const DOW = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Month grid with no future days. The title opens a year list, then a month list, so a parent's
// birth year decades back is two taps away (the web uses two selects for this).
// years: how many years back the year list reaches (children: 20, parents: 102).
export default function Calendar({ value, onChange, years: span = 20 }: { value: string; onChange: (date: string) => void; years?: number }) {
  const { colors } = useTheme();
  const now = new Date();
  const today = todayIso();
  const start = value ? new Date(`${value}T00:00`) : now;
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const [mode, setMode] = useState<'days' | 'years' | 'months'>('days');
  const atMax = year === now.getFullYear() && month === now.getMonth();
  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const yearList = Array.from({ length: span }, (_, k) => now.getFullYear() - k);

  const cell = (key: string, label: string, opts: { selected?: boolean; today?: boolean; disabled?: boolean; onPress?: () => void; a11y?: string; wide?: boolean }) => (
    <Pressable key={key} onPress={opts.onPress} disabled={opts.disabled || !opts.onPress} accessibilityRole="button"
      accessibilityLabel={opts.a11y ?? label} accessibilityState={{ selected: !!opts.selected, disabled: !!opts.disabled }}
      style={[opts.wide ? styles.wideCell : styles.cell, opts.selected && { backgroundColor: colors.blue },
        opts.today && !opts.selected && { borderColor: colors.blue, borderWidth: 2 }]}>
      <Txt weight={800} style={{ color: opts.selected ? colors.onColor : opts.disabled ? colors.disabled : colors.text }}>{label}</Txt>
    </Pressable>
  );

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <NavButton label="Önceki ay" text="‹" disabled={mode !== 'days'} onPress={() => shift(-1)} />
        <Pressable onPress={() => setMode(mode === 'days' ? 'years' : 'days')} accessibilityRole="button"
          accessibilityLabel={`${MONTHS[month]} ${year}, yıl ve ay seç`} style={[styles.title, { backgroundColor: colors.surface }]}>
          <Txt weight={800}>{MONTHS[month]} {year} ▾</Txt>
        </Pressable>
        <NavButton label="Sonraki ay" text="›" disabled={atMax || mode !== 'days'} onPress={() => shift(1)} />
      </View>

      {mode === 'years' && (
        <ScrollView style={styles.picker} nestedScrollEnabled>
          <View style={styles.wrap}>
            {yearList.map((y) => cell(String(y), String(y), { wide: true, selected: y === year, onPress: () => {
              setYear(y);
              if (y === now.getFullYear()) setMonth((m) => Math.min(m, now.getMonth()));
              setMode('months');
            } }))}
          </View>
        </ScrollView>
      )}

      {mode === 'months' && (
        <View style={styles.wrap}>
          {MONTHS.map((m, k) => cell(m, m.slice(0, 3), { wide: true, a11y: m, selected: k === month,
            disabled: year === now.getFullYear() && k > now.getMonth(), onPress: () => { setMonth(k); setMode('days'); } }))}
        </View>
      )}

      {mode === 'days' && (
        <View style={styles.wrap}>
          {DOW.map((d) => <View key={d} style={styles.cell}><Txt variant="small" weight={800}>{d}</Txt></View>)}
          {Array.from({ length: offset }, (_, k) => <View key={`x${k}`} style={styles.cell} />)}
          {Array.from({ length: days }, (_, k) => {
            const date = iso(year, month, k + 1);
            return cell(date, String(k + 1), {
              selected: date === value, today: date === today, disabled: date > today,
              a11y: `${k + 1} ${MONTHS[month]} ${year}`, onPress: () => onChange(date),
            });
          })}
        </View>
      )}
    </Card>
  );
}

function NavButton({ label, text, disabled, onPress }: { label: string; text: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled }} style={[styles.nav, { borderColor: colors.border }]}>
      <Txt weight={900} style={{ fontSize: 24, color: disabled ? colors.disabled : colors.blue }}>{text}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { flex: 1, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  nav: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, maxHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  wideCell: { width: '25%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  picker: { maxHeight: 280 },
});
