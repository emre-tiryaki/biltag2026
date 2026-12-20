import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, useTheme } from '../theme';
import { Lip } from './Button';
import { Txt } from './Text';

// A selectable card; `goal` marks it green like a confirmed goal instead of blue.
export function Choice({ selected, onPress, children, goal = false, disabled, accessibilityLabel }: {
  selected: boolean; onPress: () => void; children: ReactNode; goal?: boolean; disabled?: boolean; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const look = selected
    ? goal
      ? { face: colors.greenBg, lip: colors.green, border: colors.green, ink: colors.greenInk }
      : { face: colors.blueBg, lip: colors.blueLight, border: colors.blueLight, ink: colors.blueInk }
    : { face: colors.bg, lip: colors.border, border: colors.border, ink: colors.text };
  return (
    <Lip look={look} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled: !!disabled }} faceStyle={styles.face} style={disabled && styles.dim}>
      {typeof children === 'string' ? <Txt style={{ color: look.ink }}>{children}</Txt> : children}
    </Lip>
  );
}

// Emoji + label row used for interests, materials and quiz answers.
export function IconLabel({ icon, label, selected, goal }: { icon: string; label: string; selected?: boolean; goal?: boolean }) {
  const { colors } = useTheme();
  const ink = selected ? (goal ? colors.greenInk : colors.blueInk) : colors.text;
  return (
    <View style={styles.row}>
      <Txt importantForAccessibility="no" style={styles.icon}>{icon}</Txt>
      <Txt style={[styles.label, { color: ink }]}>{label}</Txt>
    </View>
  );
}

export function Choices({ children }: { children: ReactNode }) {
  return <View style={styles.list}>{children}</View>;
}

const styles = StyleSheet.create({
  face: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center', borderRadius: radius.md },
  dim: { opacity: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { fontSize: 24 },
  label: { flexShrink: 1 },
  list: { gap: 4 },
});
