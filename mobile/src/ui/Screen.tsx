import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { useTheme } from '../theme';
import { Txt } from './Text';

export const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 18 60 36">
<path d="M10 46C7 36 9 22 20 22C27 22 29 26 31 29C36 33 46 32 53 35C59 37.5 60.5 42 59.5 46Z" fill="#58cc02"/>
<ellipse cx="20" cy="24.5" rx="7.5" ry="2.6" fill="#46a302"/>
<rect x="14" y="31" width="25" height="5" rx="2.5" fill="#fff"/>
<circle cx="35.5" cy="33.5" r="2.4" fill="#ffc800"/>
<ellipse cx="51" cy="39.5" rx="4.5" ry="1.8" fill="#fff" opacity=".35"/>
<path d="M6 46H62C62 49.5 59.5 52 56 52H12C8.5 52 6 49.5 6 46Z" fill="#58a700"/>
</svg>`;

// Android's back button runs the screen's own "back" action; screens without one keep the default.
export function useBackHandler(onBack: (() => void) | undefined) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  const enabled = !!onBack;
  useEffect(() => {
    if (!enabled) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current?.();
      return true;
    });
    return () => subscription.remove();
  }, [enabled]);
}

function ThemeToggle() {
  const { name, toggle, colors } = useTheme();
  const toDark = name === 'light';
  return (
    <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={toDark ? 'Karanlık moda geç' : 'Aydınlık moda geç'}
      hitSlop={6} style={({ pressed }) => [styles.tool, { borderColor: colors.border, backgroundColor: colors.bg }, pressed && styles.pressed]}>
      <Txt importantForAccessibility="no" style={styles.toolIcon}>{toDark ? '🌙' : '☀️'}</Txt>
    </Pressable>
  );
}

// Small outlined header action with an emoji, like the web header's nav buttons.
export function HeaderAction({ icon, label, onPress, disabled }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [styles.tool, { borderColor: colors.border, backgroundColor: colors.bg }, pressed && styles.pressed]}>
      <Txt importantForAccessibility="no" style={styles.toolIcon}>{icon}</Txt>
    </Pressable>
  );
}

export function AppHeader({ actions }: { actions?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.header, { borderColor: colors.border }]}>
      <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="MinikAdım">
        <SvgXml xml={LOGO} width={44} height={26} />
        <Txt weight={900} style={[styles.brandText, { color: colors.green }]}>MinikAdım</Txt>
      </View>
      <View style={styles.tools}>
        <ThemeToggle />
        {actions}
      </View>
    </View>
  );
}

// Safe-area page with the header on top and a centered, scrollable column.
export function Screen({ children, header = <AppHeader />, footer, scroll = true }: {
  children: ReactNode; header?: ReactNode | null; footer?: ReactNode; scroll?: boolean;
}) {
  const { colors } = useTheme();
  const body = <View style={styles.column}>{children}</View>;
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {header}
        {scroll
          ? <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">{body}</ScrollView>
          : <View style={[styles.fill, styles.scroll]}>{body}</View>}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 2 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontSize: 22 },
  tools: { flexDirection: 'row', gap: 8 },
  tool: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  toolIcon: { fontSize: 20 },
  pressed: { opacity: 0.7 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 24 },
  column: { width: '100%', maxWidth: 600, alignSelf: 'center', flexGrow: 1 },
});
