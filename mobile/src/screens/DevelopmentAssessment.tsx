import { StyleSheet, View } from 'react-native';
import { apiRequest, jsonBody } from '../api';
import type { QuizStep } from '../quiz/useQuiz';
import { useTheme } from '../theme';
import { Choice, Choices, IconLabel } from '../ui/Choice';
import { Card } from '../ui/Form';
import { Txt } from '../ui/Text';

// keep in sync with DEVELOPMENT_GOALS in backend/src/modules/development/domain.js
export const DEVELOPMENT_GOALS = [
  { id: 1, name: 'Bilişsel Gelişim', icon: '🧠' },
  { id: 2, name: 'Dil Gelişimi', icon: '💬' },
  { id: 3, name: 'İnce Motor Gelişimi', icon: '✂️' },
  { id: 4, name: 'Kaba Motor Gelişimi', icon: '⚽' },
  { id: 5, name: 'Sosyal ve Duygusal Gelişim', icon: '🤝' },
  { id: 6, name: 'Öz Bakım Becerileri', icon: '🪥' },
];
export const iconOf = (domain: string) => DEVELOPMENT_GOALS.find((goal) => goal.name === domain)?.icon ?? '⭐';

const QUESTIONS = [
  'Oyun veya etkinlik sırasında dikkatini sürdürmekte zorlanıyor mu?',
  'Duygu, düşünce ve ihtiyaçlarını sözcüklerle ifade etmekte zorlanıyor mu?',
  'Kalem kullanma, boyama veya çizim yaparken zorlanıyor mu?',
  'Koşma ve zıplama gibi hareketlerde zorlanıyor mu?',
  'Diğer çocuklarla birlikte oyun oynamakta zorlanıyor mu?',
  'Kıyafetlerini giyip çıkarmakta zorlanıyor mu?',
  'Yapboz veya eşleştirme gibi basit problemleri çözmekte zorlanıyor mu?',
  'Basit sözlü yönergeleri anlamakta zorlanıyor mu?',
  'El ve parmak becerisi gerektiren etkinliklerde zorlanıyor mu?',
  'Hareketli oyunlarda dengesini korumakta zorlanıyor mu?',
  'Öfkelendiğinde veya üzüldüğünde yetişkin desteğiyle sakinleşmekte zorlanıyor mu?',
  'Kişisel temizlik becerilerini yerine getirmekte zorlanıyor mu?',
];

const OPTIONS = [
  { value: 0, label: 'Genellikle zorlanmıyor' },
  { value: 1, label: 'Bazen zorlanıyor' },
  { value: 2, label: 'Sık sık zorlanıyor' },
  { value: null, label: 'Henüz gözlemlemedim' },
] as const;

type Answer = typeof OPTIONS[number]['value'];
type Recommendation = 'priority' | 'recommended' | 'provisional' | 'observe';
type Recommendations = Partial<Record<string, Recommendation>>;
export type AssessmentDraft = {
  answers: (Answer | undefined)[];
  goals: string[];
  recommendations?: Recommendations;
};

function GoalTags({ status, selected }: { status?: Recommendation; selected: boolean }) {
  const { colors } = useTheme();
  const tag = (text: string, color: string) => <Txt variant="small" weight={800} style={[styles.tag, { color, borderColor: color }]}>{text}</Txt>;
  return (
    <View style={styles.tags}>
      {selected && tag('✓ Seçili', colors.greenInk)}
      {status && status !== 'observe' && tag('Önerilen', colors.blueInk)}
      {status === 'priority' && tag('🔥 Öncelikli', colors.orange)}
      {status === 'provisional' && tag('Geçici öneri', colors.textMuted)}
      {status === 'observe' && tag('👀 Gözlem gerekli', colors.textMuted)}
    </View>
  );
}

// Same steps as frontend/src/DevelopmentAssessment.tsx: 12 questions, then the suggested goals.
export function assessmentSteps(
  name: string, draft: AssessmentDraft, setDraft: (draft: AssessmentDraft) => void,
  onboarding?: { family?: boolean },
): QuizStep[] {
  const { answers, goals, recommendations } = draft;
  const questions = QUESTIONS.map((question, index): QuizStep => ({
    title: question,
    valid: answers[index] !== undefined,
    progress: { value: index + 1, total: QUESTIONS.length, label: 'Gelişim testi ilerlemesi' },
    prepare: index === QUESTIONS.length - 1 && !recommendations ? async () => {
      const response = await apiRequest('/api/development-assessment/preview', jsonBody('POST', { answers }));
      if (!response.ok) throw new Error('Preview unavailable');
      const { recommendations }: { recommendations: Recommendations } = await response.json();
      const goals = DEVELOPMENT_GOALS.filter(({ name }) =>
        recommendations[name] && recommendations[name] !== 'observe').map(({ name }) => name);
      setDraft({ answers, goals, recommendations });
    } : undefined,
    body: (
      <>
        <Txt variant="muted" style={styles.hint}>
          {name} için soru {index + 1}/{QUESTIONS.length}. Yanıtlarken çocuğunuzun yaşına uygun günlük etkinliklerini düşünün.
        </Txt>
        <Choices>
          {OPTIONS.map(({ value, label }) => (
            <Choice key={label} selected={answers[index] === value} onPress={() => {
              if (answers[index] === value) return;
              const next = [...answers];
              next[index] = value;
              setDraft({ answers: next, goals: [] });
            }}>
              {label}
            </Choice>
          ))}
        </Choices>
      </>
    ),
  }));

  const results: QuizStep = {
    title: `${name} için önerilen gelişim hedefleri`,
    valid: !!recommendations,
    progress: { value: QUESTIONS.length, total: QUESTIONS.length, label: 'Gelişim testi ilerlemesi' },
    body: (
      <>
        <Txt variant="muted" style={styles.hint}>
          Verdiğiniz cevaplara göre çocuğunuz için gelişim hedefleri önerdik. Dilerseniz bu hedefleri düzenleyebilirsiniz.
        </Txt>
        <Choices>
          {DEVELOPMENT_GOALS.map(({ id, name, icon }) => {
            const status = recommendations?.[name];
            const selected = goals.includes(name);
            return (
              <Choice key={id} selected={selected} goal onPress={() => setDraft({
                ...draft, goals: selected ? goals.filter((goal) => goal !== name) : [...goals, name],
              })}>
                <IconLabel icon={icon} label={name} selected={selected} goal />
                <GoalTags status={status} selected={selected} />
              </Choice>
            );
          })}
        </Choices>
        <Txt variant="small" style={styles.disclaimer}>Bu test klinik bir değerlendirme değildir. Gelişim hedefleri önermek için kullanılır.</Txt>
      </>
    ),
  };
  if (!onboarding) return [...questions, results];
  return [{
    title: `${name} için gelişim hedefler${onboarding.family ? 'iniz' : 'in'} neler?`,
    valid: true,
    inlineContinueLabel: answers.length > 0 ? 'Teste dön' : 'Teste başla',
    body: (
      <Card style={styles.intro}>
        <Txt importantForAccessibility="no" style={styles.introIcon}>📝</Txt>
        <Txt variant="heading">Gelişim testi</Txt>
        <Txt variant="muted" style={styles.center}>
          Çocuğunuzun yaşına uygun günlük etkinliklerini düşünerek 12 soruyu yanıtlayın. Henüz gözlemleyemediğiniz beceriler için
          “Henüz gözlemlemedim” seçeneğini kullanabilirsiniz. Önerilen hedefleri testin sonunda düzenleyebilirsiniz.
        </Txt>
      </Card>
    ),
  }, ...questions, results];
}

const styles = StyleSheet.create({
  hint: { marginBottom: 16 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, marginLeft: 36 },
  tag: { borderWidth: 2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, fontSize: 12 },
  disclaimer: { marginTop: 16 },
  intro: { alignItems: 'center', gap: 8 },
  introIcon: { fontSize: 48 },
  center: { textAlign: 'center' },
});
