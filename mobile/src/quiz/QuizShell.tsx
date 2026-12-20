import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Button } from '../ui/Button';
import { Progress } from '../ui/Form';
import { useBackHandler } from '../ui/Screen';
import { ErrorText, Txt } from '../ui/Text';
import type { Quiz } from './useQuiz';

// Lesson layout: close + progress on top, the step in the middle, back/continue in the footer.
export default function QuizShell({ quiz, onClose, finishLabel }: { quiz: Quiz; onClose: () => void; finishLabel: string }) {
  const { colors } = useTheme();
  const { current, index, count, isLast, feedback, canBack, back, submit, busy, error } = quiz;
  const label = current.check && !feedback ? 'Kontrol et' : isLast ? finishLabel : 'Devam';
  const progress = current.progress ?? { value: index, total: count, label: 'İlerleme' };
  const locked = !!feedback || busy;
  useBackHandler(busy ? () => {} : canBack ? back : onClose);

  const continueButton = (
    <Button title={current.inlineContinueLabel ?? label} variant={feedback === 'wrong' ? 'danger' : 'primary'}
      disabled={!current.valid || busy} onPress={submit} block={!!current.inlineContinueLabel} style={!current.inlineContinueLabel && styles.grow} />
  );
  const footerTone = feedback === 'correct' ? colors.greenBg : feedback === 'wrong' ? colors.redBg : colors.bg;

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <View style={styles.top}>
        <Pressable onPress={onClose} disabled={busy} accessibilityRole="button" accessibilityLabel="Kapat" hitSlop={10} style={styles.close}>
          <Txt weight={900} style={{ color: colors.disabled, fontSize: 24 }}>✕</Txt>
        </Pressable>
        <Progress value={progress.value} total={progress.total} label={progress.label} />
      </View>

      <ScrollView key={index} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <Txt variant="title" style={styles.title}>{current.title}</Txt>
          <View pointerEvents={locked ? 'none' : 'auto'} style={locked && styles.locked}>{current.body}</View>
          {error !== '' && <ErrorText>{error}</ErrorText>}
          {current.inlineContinueLabel && <View style={styles.gap}>{continueButton}</View>}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderColor: colors.border, backgroundColor: footerTone }]}>
        {feedback ? (
          <Txt variant="heading" accessibilityLiveRegion="polite" style={[styles.grow, { color: feedback === 'correct' ? colors.greenInk : colors.redInk }]}>
            {feedback === 'correct' ? '✓ Harika!' : '✕ Neredeyse oldu!'}
          </Txt>
        ) : (
          <Button title="Geri" variant="ghost" disabled={!canBack} onPress={back} block={false} />
        )}
        {!current.inlineContinueLabel && continueButton}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  title: { marginBottom: 20 },
  locked: { opacity: 0.7 },
  gap: { marginTop: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, borderTopWidth: 2 },
  grow: { flex: 1 },
});
