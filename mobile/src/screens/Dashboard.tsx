import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { jsonBody, type Request } from '../api';
import QuizShell from '../quiz/QuizShell';
import { useQuiz } from '../quiz/useQuiz';
import { radius, useTheme } from '../theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Form';
import { AppHeader, HeaderAction, LOGO, Screen } from '../ui/Screen';
import { ErrorText, Status, Txt } from '../ui/Text';
import Resources from '../worksheets/Resources';
import { assessmentSteps, iconOf, type AssessmentDraft } from './DevelopmentAssessment';
import Profile, { type ChildSummary } from './Profile';
import WeeklyPlan from './WeeklyPlan';

const childName = (child: ChildSummary) => child.name ?? 'Çocuğunuz';
const MAX_GOALS = 3;
const FEEDBACK = { kolay: '😎 Kolay geldi', uygun: '👍 Tam kararında', zor: '😅 Zor geldi' };
const CARD_GAP = 12;

export default function Dashboard({ request, email, onLogout, logoutPending, logoutError, onPasswordChanged }: {
  request: Request; email: string; onLogout: () => void; logoutPending: boolean; logoutError: string;
  onPasswordChanged: () => void;
}) {
  const [children, setChildren] = useState<ChildSummary[]>();
  const [activeChild, setActiveChild] = useState<ChildSummary>();
  const [planChild, setPlanChild] = useState<ChildSummary>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request('/api/children', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(setChildren)
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [request, attempt]);

  function updateChild(saved: ChildSummary) {
    setChildren((profiles) => profiles?.map((child) => child.id === saved.id ? { ...child, ...saved } : child));
  }
  const reload = () => {
    setLoadError(false);
    setAttempt((value) => value + 1);
  };

  if (profileOpen) return (
    <Profile request={request} onChildSaved={updateChild} onPasswordChanged={onPasswordChanged} onClose={() => {
      setProfileOpen(false);
      reload();
    }} />
  );

  if (resourcesOpen) return <Resources request={request} profiles={children ?? []} onClose={() => setResourcesOpen(false)} />;

  if (planChild) return (
    <WeeklyPlan request={request} childId={planChild.id} name={childName(planChild)} onClose={() => {
      setPlanChild(undefined);
      setAttempt((value) => value + 1);
    }} />
  );

  if (activeChild) return (
    <Retake request={request} child={activeChild} onClose={() => setActiveChild(undefined)} onSaved={(saved) => {
      updateChild(saved);
      setActiveChild(undefined);
    }} />
  );

  return (
    <Screen header={<AppHeader actions={<>
      <HeaderAction icon="🖨️" label="Kaynaklar" onPress={() => setResourcesOpen(true)} />
      <HeaderAction icon="👤" label="Profil" onPress={() => setProfileOpen(true)} />
    </>} />}>
      <View style={styles.hero}><SvgXml xml={LOGO} width={96} height={58} /></View>
      <Txt variant="title" style={styles.center}>Hoş geldin!</Txt>
      <Txt variant="muted" style={[styles.center, styles.intro]}>{email} olarak giriş yaptın. Bugün yeni bir minik adım atalım mı?</Txt>
      {!children && !loadError && <Status>Çocuk profilleri yükleniyor…</Status>}
      {loadError && (
        <>
          <ErrorText>Çocuk profillerini getiremedik. Bağlantını kontrol edip tekrar dener misin?</ErrorText>
          <Button title="Tekrar dene" variant="ghost" onPress={reload} />
        </>
      )}
      {children && children.length > 0 && (
        <ChildRow profiles={children} onPlan={setPlanChild} onAssessment={setActiveChild} />
      )}
      {logoutError !== '' && <ErrorText>{logoutError}</ErrorText>}
      <Button title="Çıkış yap" variant="ghost" onPress={onLogout} disabled={logoutPending} style={styles.logout} />
    </Screen>
  );
}

// Children side by side, swiped horizontally; a single child takes the full width.
function ChildRow({ profiles, onPlan, onAssessment }: {
  profiles: ChildSummary[]; onPlan: (child: ChildSummary) => void; onAssessment: (child: ChildSummary) => void;
}) {
  const { width } = useWindowDimensions();
  const column = Math.min(width, 640) - 40;
  const cardWidth = profiles.length > 1 ? Math.round(column * 0.86) : column;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + CARD_GAP} decelerationRate="fast"
      accessibilityLabel="Çocuk profilleri" contentContainerStyle={styles.row} style={styles.rowScroll}>
      {profiles.map((child) => (
        <ChildCard key={child.id} child={child} width={cardWidth} onPlan={() => onPlan(child)} onAssessment={() => onAssessment(child)} />
      ))}
    </ScrollView>
  );
}

function ChildCard({ child, width, onPlan, onAssessment }: { child: ChildSummary; width: number; onPlan: () => void; onAssessment: () => void }) {
  const { colors } = useTheme();
  const extra = child.developmentGoals.slice(MAX_GOALS);
  return (
    <Card style={[styles.card, { width }]}>
      <View style={styles.head}>
        <View style={[styles.avatar, { backgroundColor: colors.blueBg }]}><Txt importantForAccessibility="no" style={styles.avatarIcon}>🧒</Txt></View>
        <View style={styles.flex}>
          <Txt variant="heading" numberOfLines={1}>{childName(child)}</Txt>
          <Txt variant="small">{child.age} yaş</Txt>
        </View>
      </View>

      <Txt variant="label">Gelişim hedefleri</Txt>
      {child.developmentGoals.length > 0 ? (
        <View style={styles.pills}>
          {child.developmentGoals.slice(0, MAX_GOALS).map((goal) => <Pill key={goal} text={goal} />)}
          {extra.length > 0 && <Pill text={`+${extra.length}`} accessibilityLabel={`${extra.length} hedef daha: ${extra.join(', ')}`} />}
        </View>
      ) : (
        <Txt variant="small">{child.assessmentCompleted ? 'Henüz hedef seçilmedi.' : 'Testi çöz, hedefleri birlikte belirleyelim!'}</Txt>
      )}

      {child.assessmentCompleted && (
        <>
          <Txt variant="label">Neler öğrendi?</Txt>
          {child.learned?.length ? child.learned.map(({ domain, count, recent }) => (
            <View key={domain} style={styles.learned}>
              <Txt importantForAccessibility="no" style={styles.learnedIcon}>{iconOf(domain)}</Txt>
              <View style={styles.flex}>
                <Txt weight={800}>{domain}<Txt variant="small"> · {count} etkinlik</Txt></Txt>
                {recent.slice(0, 1).map((activity) => (
                  <Txt key={activity.title} variant="small">{activity.title} · {FEEDBACK[activity.feedback]}</Txt>
                ))}
              </View>
            </View>
          )) : <Txt variant="small">İlk etkinliği bitirince öğrendikleri burada görünecek.</Txt>}
        </>
      )}

      <View style={styles.actions}>
        {child.assessmentCompleted && <Button title="Haftalık plan" onPress={onPlan} />}
        <Button title={child.assessmentCompleted ? 'Testi yeniden çöz' : 'Gelişim testini çöz'}
          variant={child.assessmentCompleted ? 'ghost' : 'primary'} onPress={onAssessment} />
      </View>
    </Card>
  );
}

function Pill({ text, accessibilityLabel }: { text: string; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: colors.greenBg, borderColor: colors.green }]} accessible accessibilityLabel={accessibilityLabel ?? text}>
      <Txt variant="small" weight={800} style={{ color: colors.greenInk }}>{text}</Txt>
    </View>
  );
}

function Retake({ request, child, onClose, onSaved }: {
  request: Request; child: ChildSummary; onClose: () => void; onSaved: (child: ChildSummary) => void;
}) {
  const [draft, setDraft] = useState<AssessmentDraft>({ answers: [], goals: [] });
  const quiz = useQuiz(assessmentSteps(childName(child), draft, setDraft), async () => {
    const response = await request(`/api/children/${child.id}/development-assessment`,
      jsonBody('PUT', { answers: draft.answers, developmentGoals: draft.goals }));
    if (!response.ok) return 'Gelişim hedefleri kaydedilemedi. Tekrar dener misiniz?';
    onSaved(await response.json());
  });

  return <QuizShell quiz={quiz} onClose={onClose} finishLabel="Devam" />;
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginBottom: 8 },
  center: { textAlign: 'center' },
  intro: { marginTop: 8, marginBottom: 20 },
  rowScroll: { marginHorizontal: -20, marginBottom: 16 },
  row: { paddingHorizontal: 20, gap: CARD_GAP },
  card: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  avatarIcon: { fontSize: 28 },
  flex: { flex: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  learned: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  learnedIcon: { fontSize: 22 },
  actions: { marginTop: 'auto', paddingTop: 8 },
  logout: { marginTop: 8 },
});
