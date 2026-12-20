import { date, id, interestIds, name } from '../../shared/schemas.js';
import { developmentAnswers, developmentGoals } from '../development/schemas.js';

export const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];

// What the parent may add about a disability; the planner uses it (activity_disability_details).
// A disability not listed here has no detail. Keep in sync with frontend/src/profileOptions.ts.
export const DISABILITY_DETAILS = {
  İşitme: ['Hafif ya da orta düzey', 'İleri düzey'],
  Görme: ['Az görüyor', 'Hiç görmüyor'],
  Fiziksel: ['Kollarını ve ellerini kullanmakta zorlanıyor', 'Yürümekte zorlanıyor'],
  Otizm: ['Konuşarak iletişim kuruyor', 'Az konuşuyor ya da hiç konuşmuyor'],
  'Dikkat eksikliği': ['Dikkatini toplamakta zorlanıyor', 'Yerinde duramıyor', 'İkisi birden'],
  'Öğrenme güçlüğü': ['Okuma (disleksi)', 'Yazma (disgrafi)', 'Matematik (diskalkuli)'],
};

// A detail is valid only under its own disability.
export const detailMismatch = (disability, detail) =>
  detail != null && !DISABILITY_DETAILS[disability]?.includes(detail);

export const childProfileFields = {
  name,
  gender: { enum: ['kiz', 'erkek'] },
  birthDate: date,
  school: { enum: [null, 'anaokulu', 'ilkokul'] },
  disability: { enum: [null, ...DISABILITIES] },
  disabilityDetail: { enum: [null, ...Object.values(DISABILITY_DETAILS).flat()] },
  interests: interestIds,
};

// One child in the registration body.
export const childInput = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'gender', 'birthDate', 'school', 'disability', 'interests'],
  properties: {
    ...childProfileFields,
    developmentGoals,
    developmentAnswers,
  },
};

export const assessmentUpdate = {
  params: { type: 'object', required: ['id'], properties: { id } },
  body: {
    type: 'object', required: ['answers', 'developmentGoals'], additionalProperties: false,
    properties: { answers: developmentAnswers, developmentGoals },
  },
};
