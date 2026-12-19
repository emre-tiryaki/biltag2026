import { ACTIVITIES } from './activities.js';

export const DEVELOPMENT_GOALS = [
  'Bilişsel Gelişim',
  'Dil Gelişimi',
  'İnce Motor Gelişimi',
  'Kaba Motor Gelişimi',
  'Sosyal ve Duygusal Gelişim',
  'Öz Bakım Becerileri',
];
// Answers come in two rounds of one question per goal (12 = 2 × 6).
export const ASSESSMENT_LENGTH = DEVELOPMENT_GOALS.length * 2;

// Stored per child: raw answers, per-goal score (null when an answer is missing) and recommendation.
export function evaluateDevelopment(answers) {
  const scores = {};
  const recommendations = {};
  DEVELOPMENT_GOALS.forEach((goal, index) => {
    const first = answers[index];
    const second = answers[index + DEVELOPMENT_GOALS.length];
    if (first === null || second === null) {
      scores[goal] = null;
      recommendations[goal] = first === 2 || second === 2 ? 'provisional' : 'observe';
      return;
    }
    const score = first + second;
    scores[goal] = score;
    if (score >= 3) recommendations[goal] = 'priority';
    else if (score === 2) recommendations[goal] = 'recommended';
  });
  return { answers, scores, recommendations };
}

export function activityProgram(age, developmentGoals) {
  let ageGroup = 'teen';
  if (age < 3) ageGroup = 'underThree';
  else if (age <= 4) ageGroup = 'younger';
  else if (age <= 6) ageGroup = 'older';
  else if (age <= 11) ageGroup = 'schoolAge';

  const activities = developmentGoals.length
    ? ACTIVITIES.filter(({ goal }) => developmentGoals.includes(goal))
    : ACTIVITIES;
  return activities.map((activity) => ({
    goal: activity.goal, title: activity.title, instructions: activity[ageGroup],
  }));
}
