import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { LIP, radius, useTheme, type Colors } from '../theme';
import { Txt, upperTr } from './Text';

type Look = { face: string; lip: string; border: string; ink: string };

// The tactile 3D edge: a darker lip under the face; pressing moves the face onto it.
export function Lip({ look, children, disabled, style, faceStyle, ...props }: PressableProps & {
  look: Look; children: ReactNode; style?: StyleProp<ViewStyle>; faceStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable disabled={disabled} accessibilityState={{ disabled: !!disabled }} hitSlop={4} style={[styles.wrap, style]} {...props}>
      {({ pressed }) => (
        <>
          <View style={[styles.lip, { backgroundColor: look.lip }]} />
          <View style={[styles.face, { backgroundColor: look.face, borderColor: look.border },
            pressed && !disabled && { transform: [{ translateY: LIP }] }, faceStyle]}>
            {children}
          </View>
        </>
      )}
    </Pressable>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

function looks(colors: Colors): Record<Variant | 'disabled', Look> {
  return {
    primary: { face: colors.green, lip: colors.greenShadow, border: colors.green, ink: colors.onColor },
    secondary: { face: colors.blue, lip: colors.blueShadow, border: colors.blue, ink: colors.onColor },
    danger: { face: colors.red, lip: colors.redShadow, border: colors.red, ink: colors.onColor },
    ghost: { face: colors.bg, lip: colors.border, border: colors.border, ink: colors.blue },
    disabled: { face: colors.border, lip: colors.border, border: colors.border, ink: colors.disabled },
  };
}

export function Button({ title, onPress, variant = 'primary', disabled, block = true, style, accessibilityLabel, icon }: {
  title: string; onPress: () => void; variant?: Variant; disabled?: boolean; block?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string; icon?: string;
}) {
  const { colors } = useTheme();
  const look = looks(colors)[disabled ? 'disabled' : variant];
  return (
    <Lip look={look} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
      style={[block ? styles.block : styles.inline, style]} faceStyle={styles.buttonFace}>
      {icon && <Txt importantForAccessibility="no" style={styles.icon}>{icon}</Txt>}
      <Txt weight={800} style={[styles.title, { color: look.ink }]}>{upperTr(title)}</Txt>
    </Lip>
  );
}

// Blue uppercase text action, like .duo-link.
export function LinkButton({ title, onPress, disabled, style }: {
  title: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }} hitSlop={8} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }, style]}>
      <Txt weight={800} style={[styles.title, { color: disabled ? colors.disabled : colors.blue }]}>{upperTr(title)}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: LIP, marginBottom: 8 },
  lip: { ...StyleSheet.absoluteFill, top: LIP, borderRadius: radius.md },
  face: { borderRadius: radius.md, borderWidth: 2 },
  buttonFace: { minHeight: 50, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  block: { alignSelf: 'stretch' },
  inline: { alignSelf: 'flex-start' },
  title: { fontSize: 15, letterSpacing: 0.8, textAlign: 'center' },
  icon: { fontSize: 18 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
});
