export type Feedback = 'kolay' | 'uygun' | 'zor';
export type ActivityStep = { text: string; scene: string };
export type Activity = {
  id: number; title: string; instructions: string; steps: ActivityStep[]; materials: string[]; adaptationNote: string | null;
  // the family has a printer and this activity comes with a worksheet
  worksheet: boolean;
};
export type PlanDay = {
  date: string; domain: string; difficulty: number; reason: string; feedback: Feedback | null; activity: Activity | null;
  earlier: { id: number; title: string; feedback: Feedback }[];
};
export type Plan = { id: number; startDate: string; days: PlanDay[] };
export type CheckIn = { energy?: string; preference?: string; challenge?: string };

export const FEEDBACK_OPTIONS: { value: Feedback; label: string; icon: string }[] = [
  { value: 'kolay', label: 'Kolay geldi', icon: '😎' },
  { value: 'uygun', label: 'Tam kararında', icon: '👍' },
  { value: 'zor', label: 'Zor geldi', icon: '😅' },
];

export const finishedCount = (day: PlanDay) => day.earlier.length + (day.feedback ? 1 : 0);
