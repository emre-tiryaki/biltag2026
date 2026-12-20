import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { shortDate, weekday } from '../../dates';
import ActivityScene from '../../scenes/ActivityScene';
import type { Worksheet } from '../../shared';
import { radius, useTheme } from '../../theme';
import { Button } from '../../ui/Button';
import { Choice, Choices, IconLabel } from '../../ui/Choice';
import { Card, Progress } from '../../ui/Form';
import { useReducedMotion } from '../../ui/motion';
import { useBackHandler } from '../../ui/Screen';
import { ErrorText, Txt } from '../../ui/Text';
import { WorksheetView } from '../../worksheets/WorksheetView';
import { iconOf } from '../DevelopmentAssessment';
import { FEEDBACK_OPTIONS, type Activity, type ActivityStep, type Feedback, type PlanDay } from './types';

// Older activities without steps fall back to one step per sentence of the summary.
const stepsOf = (activity: Activity): ActivityStep[] => activity.steps.length > 0
  ? activity.steps
  : activity.instructions.split(/(?<=[.!?])\s+/).filter(Boolean).map((text) => ({ text, scene: 'guess' }));

type MadeSheet = { sheet: Worksheet; saved: boolean };

// Lesson-style walkthrough: overview, then one step per screen with its animation, then feedback.
export default function DayDetail({ day, onBack, rate, makeWorksheet, plain }: {
  day: PlanDay; onBack: () => void; rate: (feedback: Feedback) => Promise<boolean>;
  makeWorksheet: () => Promise<MadeSheet | string>; plain: () => Promise<string | void>;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [feedback, setFeedback] = useState(day.feedback);
  const [sheet, setSheet] = useState<MadeSheet>();
  const [showSheet, setShowSheet] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [pausedChoice, setPaused] = useState<boolean>();
  const paused = pausedChoice ?? reduced;
  const activity = day.activity!;
  const steps = stepsOf(activity);
  const pages = steps.length + 2; // overview, steps, feedback
  const step = page >= 1 && page <= steps.length ? steps[page - 1] : undefined;
  const isFeedback = page === pages - 1;

  const next = () => setPage((p) => Math.min(p + 1, pages - 1));
  const back = () => (page === 0 ? onBack() : setPage((p) => p - 1));
  useBackHandler(showSheet ? undefined : busy ? () => {} : back);

  async function save() {
    if (!feedback) return;
    setBusy(true);
    setError('');
    const ok = await rate(feedback).catch(() => false);
    setBusy(false);
    if (!ok) setError('Geri bildirimin kaydedilemedi. Tekrar dener misin?');
  }

  async function prepareSheet() {
    if (sheet) return setShowSheet(true);
    setSheetBusy(true);
    setSheetError('');
    const made = await makeWorksheet();
    setSheetBusy(false);
    if (typeof made === 'string') return setSheetError(made);
    setSheet(made);
    setShowSheet(true);
  }

  async function swapForPlain() {
    setSheetBusy(true);
    setSheetError('');
    const problem = await plain();
    setSheetBusy(false);
    if (problem) setSheetError(problem);
  }

  if (sheet && showSheet) return <WorksheetView sheet={sheet.sheet} onClose={() => setShowSheet(false)} />;

  const nextLabel = page === 0 ? 'Başlayalım' : page === steps.length ? 'Bitirdik!' : 'Devam';

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <View style={styles.top}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Plana dön" hitSlop={10} style={styles.close}>
          <Txt weight={900} style={{ color: colors.disabled, fontSize: 24 }}>✕</Txt>
        </Pressable>
        <Progress value={page} total={pages - 1} label="Etkinlik ilerlemesi" />
        <Txt accessibilityLabel={day.domain} style={styles.chip}>{iconOf(day.domain)}</Txt>
      </View>

      <ScrollView key={page} contentContainerStyle={styles.body}>
        <View style={styles.column}>
          {page === 0 && (
            <>
              <Txt variant="label">{weekday(day.date)} · {shortDate(day.date)}</Txt>
              <Txt variant="title" style={styles.title}>{activity.title}</Txt>
              <Card style={styles.card}><Txt>💡 {day.reason}</Txt></Card>
              <Card style={styles.card}>
                <Txt variant="label">Neler yapacağız?</Txt>
                {steps.map((s, i) => (
                  <View key={i} style={styles.previewRow}>
                    <View style={[styles.num, { backgroundColor: colors.blueBg }]}><Txt weight={800} style={{ color: colors.blueInk }}>{i + 1}</Txt></View>
                    <Txt style={styles.flex}>{s.text}</Txt>
                  </View>
                ))}
                {activity.materials.length > 0 && (
                  <>
                    <Txt variant="label" style={styles.gapTop}>Malzemeler</Txt>
                    <View style={styles.pills}>
                      {activity.materials.map((m) => (
                        <Txt key={m} variant="small" weight={800} style={[styles.pill, { borderColor: colors.border, color: colors.text }]}>{m}</Txt>
                      ))}
                    </View>
                  </>
                )}
                {activity.adaptationNote && <Txt variant="small" style={styles.gapTop}>🤝 {activity.adaptationNote}</Txt>}
              </Card>
              {activity.worksheet && !day.feedback && (
                <Card style={styles.card}>
                  <Txt variant="label">🖨️ Çalışma kağıdı</Txt>
                  <Txt>Bu etkinliğin kağıdını çocuğuna göre biz hazırlayabiliriz. Yazdırıp vermen yeterli.</Txt>
                  {sheet && <Txt variant="small">{sheet.saved ? '✓ Kağıt Kaynaklar’a kaydedildi.' : 'Kağıt hazır ama cihaz kaydedemedi; şimdi yazdırmayı unutma.'}</Txt>}
                  {sheetError !== '' && <ErrorText>{sheetError}</ErrorText>}
                  <Button title={sheet ? 'Kağıdı göster' : sheetBusy ? 'Hazırlanıyor…' : 'Kağıdı hazırla'} disabled={sheetBusy} onPress={prepareSheet} />
                  {!sheet && <Button title="Kağıtsız bir etkinlik ver" variant="ghost" disabled={sheetBusy} onPress={swapForPlain} />}
                </Card>
              )}
            </>
          )}

          {step && (
            <>
              <Txt variant="label" style={styles.center}>Adım {page} / {steps.length}</Txt>
              <View style={[styles.stage, { borderColor: colors.border }]}>
                <ActivityScene scene={step.scene} label={`Adım ${page} canlandırması`} paused={paused} />
                <Pressable onPress={() => setPaused(!paused)} accessibilityRole="button" hitSlop={8}
                  accessibilityLabel={paused ? 'Animasyonu oynat' : 'Animasyonu durdur'}
                  style={[styles.pause, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                  <Svg viewBox="0 0 16 16" width={16} height={16} fill={colors.text}>
                    {paused ? <Path d="M4 2.5 L13 8 L4 13.5Z" /> : <><Rect x={3} y={2.5} width={3.5} height={11} rx={1.2} /><Rect x={9.5} y={2.5} width={3.5} height={11} rx={1.2} /></>}
                  </Svg>
                </Pressable>
              </View>
              <Txt variant="heading" style={styles.stepText}>{step.text}</Txt>
              {page === 1 && activity.adaptationNote && <Txt variant="small">🤝 {activity.adaptationNote}</Txt>}
              <View style={styles.dots} importantForAccessibility="no-hide-descendants">
                {steps.map((_, i) => (
                  <View key={i} style={[styles.dot, {
                    backgroundColor: i < page - 1 ? colors.green : i === page - 1 ? colors.blue : colors.border,
                    width: i === page - 1 ? 24 : 10,
                  }]} />
                ))}
              </View>
            </>
          )}

          {isFeedback && (
            <>
              <Txt importantForAccessibility="no" style={styles.party}>🎉</Txt>
              <Txt variant="title" style={styles.center}>Harika, bitirdiniz!</Txt>
              <Txt variant="label" style={[styles.center, styles.gapTop]}>Etkinlik nasıl geçti?</Txt>
              <View style={styles.gapTop}>
                <Choices>
                  {FEEDBACK_OPTIONS.map((option) => (
                    <Choice key={option.value} selected={feedback === option.value} accessibilityLabel={option.label} onPress={() => setFeedback(option.value)}>
                      <IconLabel icon={option.icon} label={option.label} selected={feedback === option.value} />
                    </Choice>
                  ))}
                </Choices>
              </View>
              {error !== '' && <ErrorText>{error}</ErrorText>}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderColor: colors.border }]}>
        <Button title={page === 0 ? 'Plana dön' : 'Geri'} variant="ghost" block={false} onPress={back} />
        {isFeedback
          ? <Button title={busy ? 'Kaydediliyor…' : 'Tamamla'} disabled={!feedback || busy} onPress={save} block={false} style={styles.flex} />
          : <Button title={nextLabel} onPress={next} block={false} style={styles.flex} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { fontSize: 24 },
  body: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  title: { marginTop: 4, marginBottom: 16 },
  card: { gap: 10, marginBottom: 16 },
  previewRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  gapTop: { marginTop: 8 },
  center: { textAlign: 'center' },
  stage: { marginTop: 12, borderWidth: 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#ffffff' },
  pause: { position: 'absolute', right: 8, bottom: 8, width: 44, height: 44, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepText: { marginTop: 20, marginBottom: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 16 },
  dot: { height: 10, borderRadius: radius.pill },
  party: { fontSize: 72, textAlign: 'center', marginTop: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, borderTopWidth: 2 },
});
