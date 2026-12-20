import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { fonts, radius, useTheme } from '../theme';
import { Txt } from './Text';

export function Input({ error, style, ...props }: TextInputProps & { error?: boolean }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.disabled}
      {...props}
      onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
      style={[styles.input, {
        color: colors.text, backgroundColor: props.editable === false ? colors.border : colors.surface,
        borderColor: error ? colors.red : focused ? colors.blue : colors.border,
      }, style]}
    />
  );
}

// A visible label over its control, like .duo-field.
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt variant="small" weight={800}>{label}</Txt>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.bg }, style]}>{children}</View>;
}

// A titled group of fields, like the web's fieldset + legend cards.
export function Section({ title, children, style }: { title: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={[styles.section, style]}>
      <Txt variant="heading">{title}</Txt>
      {children}
    </Card>
  );
}

export function Checkbox({ checked, onChange, label, disabled }: {
  checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => onChange(!checked)} disabled={disabled} accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }} accessibilityLabel={label} style={styles.check}>
      <View style={[styles.box, { borderColor: checked ? colors.green : colors.border, backgroundColor: checked ? colors.green : colors.bg }]}>
        {checked && <Txt weight={900} style={{ color: colors.onColor, fontSize: 16, lineHeight: 20 }}>✓</Txt>}
      </View>
      <Txt style={styles.checkLabel}>{label}</Txt>
    </Pressable>
  );
}

// Collapsible text, like <details>.
export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.disclosure, { borderColor: colors.border }]}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.summary}>
        <Txt weight={800} style={{ color: colors.blue }}>{open ? '▾' : '▸'} {title}</Txt>
      </Pressable>
      {open && <View style={styles.details}>{children}</View>}
    </View>
  );
}

export function Progress({ value, total, label, color }: { value: number; total: number; label: string; color?: string }) {
  const { colors } = useTheme();
  const ratio = total > 0 ? Math.min(Math.max(value / total, 0), 1) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: value }}
      style={[styles.track, { backgroundColor: colors.border }]}>
      <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color ?? colors.green }]}>
        <View style={styles.shine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 16, fontSize: 17, fontFamily: fonts[700], marginBottom: 12 },
  field: { gap: 6 },
  card: { borderWidth: 2, borderRadius: radius.md, padding: 16 },
  section: { gap: 12, marginBottom: 16 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8, minHeight: 44 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkLabel: { flex: 1 },
  disclosure: { borderWidth: 2, borderRadius: radius.sm, marginBottom: 8 },
  summary: { padding: 12, minHeight: 44, justifyContent: 'center' },
  details: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  track: { height: 16, borderRadius: radius.pill, overflow: 'hidden', flex: 1 },
  fill: { height: '100%', borderRadius: radius.pill },
  shine: { position: 'absolute', top: 4, left: 8, right: 8, height: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.3)' },
});

// Inline result banner, like the profile's duo-feedback boxes.
export function Notice({ tone, children }: { tone: 'correct' | 'wrong' | 'neutral'; children: string }) {
  const { colors } = useTheme();
  const palette = {
    correct: { bg: colors.greenBg, fg: colors.greenInk },
    wrong: { bg: colors.redBg, fg: colors.redInk },
    neutral: { bg: colors.surface, fg: colors.textMuted },
  }[tone];
  return (
    <View style={[noticeStyle, { backgroundColor: palette.bg }]} accessibilityLiveRegion="polite"
      accessibilityRole={tone === 'wrong' ? 'alert' : undefined}>
      <Txt weight={800} style={{ color: palette.fg }}>{children}</Txt>
    </View>
  );
}

const noticeStyle = { borderRadius: radius.sm, padding: 12 } as const;
