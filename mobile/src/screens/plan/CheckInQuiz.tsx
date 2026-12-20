import { useState } from 'react';
import QuizShell from '../../quiz/QuizShell';
import { useQuiz, type QuizStep } from '../../quiz/useQuiz';
import { Choice, Choices, IconLabel } from '../../ui/Choice';
import { Txt } from '../../ui/Text';
import type { CheckIn } from './types';

// keep values in sync with CHECK_IN in backend/src/modules/plans/schemas.js
const CHECK_IN_QUESTIONS: { key: keyof CheckIn; title: (name: string) => string; options: { value: string; label: string; icon: string }[] }[] = [
  {
    key: 'energy',
    title: (name) => `${name} bu aralar nasıl?`,
    options: [
      { value: 'sakin', label: 'Sakin', icon: '😌' },
      { value: 'dengeli', label: 'Dengeli', icon: '🙂' },
      { value: 'hareketli', label: 'Çok hareketli', icon: '🤸' },
    ],
  },
  {
    key: 'preference',
    title: (name) => `${name} en çok hangi etkinlikleri seviyor?`,
    options: [
      { value: 'hareketli', label: 'Hareketli oyunlar', icon: '⚽' },
      { value: 'masa başı', label: 'Masa başı', icon: '🧩' },
      { value: 'sohbet ve hikâye', label: 'Sohbet ve hikâye', icon: '📚' },
      { value: 'karışık', label: 'Hepsinden biraz', icon: '🎲' },
    ],
  },
  {
    key: 'challenge',
    title: () => 'Bu hafta nasıl ilerleyelim?',
    options: [
      { value: 'kolay', label: 'Kolay başlayalım', icon: '🐢' },
      { value: 'dengeli', label: 'Dengeli', icon: '⚖️' },
      { value: 'zorlayıcı', label: 'Biraz zorlayalım', icon: '🚀' },
    ],
  },
];

export default function CheckInQuiz({ name, onClose, create }: {
  name: string; onClose: () => void; create: (checkIn: CheckIn) => Promise<string | void>;
}) {
  const [checkIn, setCheckIn] = useState<CheckIn>({});
  const steps: QuizStep[] = CHECK_IN_QUESTIONS.map(({ key, title, options }, index) => ({
    title: title(name),
    valid: !!checkIn[key],
    progress: { value: index + 1, total: CHECK_IN_QUESTIONS.length, label: 'Ön test ilerlemesi' },
    body: (
      <>
        {index === 0 && (
          <Txt variant="muted" style={{ marginBottom: 16 }}>Planı {name} için en uygun hâle getirmek üzere 3 kısa soru soracağız.</Txt>
        )}
        <Choices>
          {options.map((option) => (
            <Choice key={option.value} selected={checkIn[key] === option.value} accessibilityLabel={option.label}
              onPress={() => setCheckIn({ ...checkIn, [key]: option.value })}>
              <IconLabel icon={option.icon} label={option.label} selected={checkIn[key] === option.value} />
            </Choice>
          ))}
        </Choices>
      </>
    ),
  }));
  const quiz = useQuiz(steps, () => create(checkIn));
  return <QuizShell quiz={quiz} onClose={onClose} finishLabel={quiz.busy ? 'Plan hazırlanıyor…' : 'Planımı oluştur'} />;
}
