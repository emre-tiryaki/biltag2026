import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { jsonBody, type Request } from '../api';
import { shortDate } from '../dates';
import { requestWorksheet, withSaved } from '../shared';
import { LIP, radius, useTheme } from '../theme';
import { Button, LinkButton } from '../ui/Button';
import { Progress } from '../ui/Form';
import { Screen, useBackHandler } from '../ui/Screen';
import { ErrorText, Status, Txt } from '../ui/Text';
import { loadWorksheets, storeWorksheets } from '../worksheets/storage';
import CheckInQuiz from './plan/CheckInQuiz';
import DayDetail from './plan/DayDetail';
import PlanPath from './plan/PlanPath';
import { finishedCount, type Plan, type PlanDay } from './plan/types';

export default function WeeklyPlan({ request, childId, name, onClose }: {
  request: Request; childId: number; name: string; onClose: () => void;
}) {
  const { colors } = useTheme();
  const [plan, setPlan] = useState<Plan | null>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [openDate, setOpenDate] = useState<string>();
  const url = `/api/children/${childId}/weekly-plan`;
  const openDay = plan?.days.find((day) => day.date === openDate);
  // the quiz and day screens handle back themselves
  useBackHandler(plan === null || openDay?.activity ? undefined : onClose);

  useEffect(() => {
    const controller = new AbortController();
    request(url, { signal: controller.signal })
      .then((response) => {
        if (response.status === 404) return null;
        return response.ok ? response.json() : Promise.reject();
      })
      .then(setPlan)
      .catch(() => {
        if (!controller.signal.aborted) setError('Planı getiremedik. Bağlantını kontrol edip tekrar dener misin?');
      });
    return () => controller.abort();
  }, [url, request, attempt]);

  if (error && plan === undefined) return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <Button title="Tekrar dene" variant="ghost" onPress={() => { setError(''); setAttempt((n) => n + 1); }} />
      <LinkButton title="Geri dön" onPress={onClose} />
    </Screen>
  );
  if (plan === undefined) return <Screen><Status>Plan yükleniyor…</Status></Screen>;
  if (plan === null) return <CheckInQuiz name={name} onClose={onClose} create={async (checkIn) => {
    const response = await request(url, jsonBody('POST', { checkIn }));
    if (!response.ok) return response.status === 422
      ? `${name} için uygun etkinlik bulamadık. Evdeki malzemeleri kontrol edip tekrar dener misin?`
      : 'Plan hazırlanamadı. Birazdan tekrar dener misin?';
    setPlan(await response.json());
  }} />;

  const replaceDay = (day: PlanDay) => setPlan({ ...plan, days: plan.days.map((d) => d.date === day.date ? day : d) });

  if (openDay?.activity) return <DayDetail day={openDay} onBack={() => setOpenDate(undefined)} rate={async (feedback) => {
    const response = await request(`${url}/days/${openDay.date}/feedback`, jsonBody('PUT', { feedback }));
    if (!response.ok) return false;
    const rated: PlanDay = await response.json();
    const days = plan.days.map((d) => d.date === rated.date ? rated : d);
    // every day done: the backend starts the next plan, after a new check-in
    setPlan(days.every((d) => finishedCount(d) > 0) ? null : { ...plan, days });
    setOpenDate(undefined);
    return true;
  }} makeWorksheet={async () => {
    const activityId = openDay.activity!.id;
    const sheet = await requestWorksheet(request, childId, activityId, openDay.difficulty);
    if (typeof sheet === 'string') return sheet;
    const entry = { id: `${Date.now()}-${Math.random()}`, childId, activityId, difficulty: openDay.difficulty, sheet, createdAt: new Date().toISOString() };
    return { sheet, saved: await storeWorksheets(withSaved(await loadWorksheets(), entry)) };
  }} plain={async () => {
    const response = await request(`${url}/days/${openDay.date}/plain-activity`, { method: 'POST' }).catch(() => undefined);
    if (response?.status === 422) return 'Bu alanda kağıtsız bir etkinlik bulamadık.';
    if (!response?.ok) return 'Başka bir etkinlik açılamadı. Tekrar dener misin?';
    replaceDay(await response.json());
  }} />;

  const done = plan.days.filter((day) => day.feedback).length;

  async function start(day: PlanDay) {
    setError('');
    if (day.activity) return setOpenDate(day.date);
    const response = await request(`${url}/days/${day.date}/activity`, { method: 'POST' }).catch(() => undefined);
    if (!response?.ok) return setError('Bu günün etkinliği açılamadı. Tekrar dener misin?');
    replaceDay(await response.json());
    setOpenDate(day.date);
  }

  async function more(day: PlanDay) {
    setError('');
    const response = await request(`${url}/days/${day.date}/next-activity`, { method: 'POST' }).catch(() => undefined);
    if (response?.status === 422) return setError('Bu alanda bugünlük yeni etkinlik kalmadı. Harika iş çıkardınız! 🌳');
    if (!response?.ok) return setError('Yeni etkinlik açılamadı. Tekrar dener misin?');
    replaceDay(await response.json());
    setOpenDate(day.date);
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <View style={styles.top}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" hitSlop={10} style={styles.close}>
          <Txt weight={900} style={{ color: colors.disabled, fontSize: 24 }}>✕</Txt>
        </Pressable>
        <Progress value={done} total={plan.days.length} label="Haftalık plan ilerlemesi" />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.column}>
          <View style={[styles.banner, { backgroundColor: colors.green, borderBottomColor: colors.greenShadow }]}>
            <Txt variant="heading" style={{ color: colors.onColor }}>{name} için haftalık plan</Txt>
            <Txt style={{ color: colors.onColor, opacity: 0.9 }}>{shortDate(plan.days[0].date)} – {shortDate(plan.days.at(-1)!.date)}</Txt>
          </View>
          {error !== '' && <ErrorText>{error}</ErrorText>}
          <PlanPath days={plan.days} onStart={start} onMore={more} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  banner: { borderRadius: radius.md, borderBottomWidth: LIP, paddingHorizontal: 20, paddingVertical: 16, marginBottom: 24, gap: 4 },
});
