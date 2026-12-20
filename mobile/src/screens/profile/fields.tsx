import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Calendar from '../../quiz/Calendar';
import { MAX_PARENT_AGE } from '../../shared';
import { shortDate } from '../../dates';
import { radius, useTheme } from '../../theme';
import { Field, Input } from '../../ui/Form';
import { Txt } from '../../ui/Text';

export type Option = { value: string | null; label: string };
export type Interest = { id: number; name: string; icon: string };

export function NameField({ label, value, onChange, editable }: { label: string; value: string; onChange: (v: string) => void; editable: boolean }) {
  return (
    <Field label={label}>
      <Input value={value} onChangeText={onChange} maxLength={50} editable={editable} accessibilityLabel={label} />
    </Field>
  );
}

// Compact chips instead of a dropdown: every option stays one tap away.
export function SelectField({ label, value, options, onChange, disabled }: {
  label: string; value: string | null; options: readonly Option[]; onChange: (value: string | null) => void; disabled?: boolean;
}) {
  return (
    <Field label={label}>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => (
          <Chip key={option.value ?? ''} label={option.label} selected={value === option.value} disabled={disabled}
            onPress={() => onChange(option.value)} role="radio" />
        ))}
      </View>
    </Field>
  );
}

export function Chip({ label, selected, onPress, disabled, role = 'checkbox' }: {
  label: string; selected: boolean; onPress: () => void; disabled?: boolean; role?: 'radio' | 'checkbox';
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole={role} accessibilityState={{ checked: selected, disabled: !!disabled }}
      style={({ pressed }) => [styles.chip, {
        borderColor: selected ? colors.blueLight : colors.border, backgroundColor: selected ? colors.blueBg : colors.bg,
        borderBottomWidth: pressed ? 2 : 4,
      }, pressed && styles.pressed]}>
      <Txt weight={800} style={{ color: selected ? colors.blueInk : colors.text, fontSize: 15 }}>{label}</Txt>
    </Pressable>
  );
}

// Interests and materials as toggle chips.
export function IconChips({ label, options, isSelected, onToggle, disabled }: {
  label?: string; options: Interest[]; isSelected: (option: Interest) => boolean; onToggle: (option: Interest) => void; disabled?: boolean;
}) {
  const chips = (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip key={option.id} label={`${option.icon} ${option.name}`} selected={isSelected(option)} disabled={disabled} onPress={() => onToggle(option)} />
      ))}
    </View>
  );
  return label ? <Field label={label}>{chips}</Field> : chips;
}

// A date that opens the calendar in place; parents can reach back MAX_PARENT_AGE years.
export function DateField({ label, value, onChange, parent, disabled }: {
  label: string; value: string; onChange: (date: string) => void; parent?: boolean; disabled?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Field label={label}>
      <Pressable onPress={() => setOpen(!open)} disabled={disabled} accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? shortDate(value) + ' ' + value.slice(0, 4) : 'seçilmedi'}`}
        accessibilityState={{ expanded: open }}
        style={[styles.date, { borderColor: open ? colors.blue : colors.border, backgroundColor: colors.surface }]}>
        <Txt>{value ? `${shortDate(value)} ${value.slice(0, 4)}` : 'Tarih seç'}</Txt>
        <Txt importantForAccessibility="no">📅</Txt>
      </Pressable>
      {open && <Calendar value={value} years={parent ? MAX_PARENT_AGE + 2 : 20} onChange={(date) => { onChange(date); setOpen(false); }} />}
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 8, minHeight: 44, justifyContent: 'center' },
  pressed: { transform: [{ translateY: 2 }] },
  date: { minHeight: 52, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
