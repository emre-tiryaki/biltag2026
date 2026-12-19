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

export function recommendDevelopmentGoals(answers) {
  const recommendations = {};
  DEVELOPMENT_GOALS.forEach((goal, index) => {
    const first = answers[index];
    const second = answers[index + DEVELOPMENT_GOALS.length];
    if (first === null || second === null) {
      recommendations[goal] = first === 2 || second === 2 ? 'provisional' : 'observe';
      return;
    }
    const score = first + second;
    if (score >= 3) recommendations[goal] = 'priority';
    else if (score === 2) recommendations[goal] = 'recommended';
  });
  return recommendations;
}
