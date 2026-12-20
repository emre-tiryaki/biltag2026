import type { ReactNode } from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { fonts, useTheme } from '../theme';

// textTransform ignores the Turkish locale ("giriş" would become "GIRIŞ"), so uppercase here.
export const upperTr = (text: string) => text.replace(/i/g, 'İ').toUpperCase();
const upperChildren = (children: ReactNode): ReactNode => typeof children === 'string' ? upperTr(children)
  : Array.isArray(children) ? children.map((child) => typeof child === 'string' ? upperTr(child) : child) : children;

type Variant = 'body' | 'muted' | 'title' | 'heading' | 'label' | 'error' | 'small';

// Nunito needs one family per weight on Android, so weight picks the family instead of fontWeight.
export function Txt({ variant = 'body', weight, style, children, ...props }: TextProps & { variant?: Variant; weight?: keyof typeof fonts }) {
  const { colors } = useTheme();
  const styles: Record<Variant, TextStyle> = {
    body: { fontSize: 17, lineHeight: 24, color: colors.text },
    small: { fontSize: 15, lineHeight: 20, color: colors.textMuted },
    muted: { fontSize: 17, lineHeight: 24, color: colors.textMuted },
    title: { fontSize: 28, lineHeight: 34, color: colors.text },
    heading: { fontSize: 20, lineHeight: 26, color: colors.text },
    label: { fontSize: 13, lineHeight: 18, color: colors.textMuted, letterSpacing: 0.8 },
    error: { fontSize: 15, lineHeight: 20, color: colors.redInk },
  };
  const defaultWeight = variant === 'title' || variant === 'heading' || variant === 'label' || variant === 'error' ? 800 : 700;
  return (
    <RNText
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...props}
      style={[styles[variant], { fontFamily: fonts[weight ?? defaultWeight] }, style]}
    >
      {variant === 'label' ? upperChildren(children) : children}
    </RNText>
  );
}

// Errors are announced as soon as they appear.
export function ErrorText({ children, style }: { children: string; style?: TextStyle }) {
  return <Txt variant="error" accessibilityRole="alert" accessibilityLiveRegion="polite" style={[{ marginVertical: 8 }, style]}>{children}</Txt>;
}

export function Status({ children, style }: { children: string; style?: TextStyle }) {
  return <Txt variant="muted" accessibilityLiveRegion="polite" style={[{ marginVertical: 8 }, style]}>{children}</Txt>;
}
