import { date, id, interestIds, name } from '../../shared/schemas.js';
import { developmentAnswers, developmentGoals } from '../development/schemas.js';

export const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];

export const childProfileFields = {
  name,
  gender: { enum: ['kiz', 'erkek'] },
  birthDate: date,
  school: { enum: [null, 'anaokulu', 'ilkokul'] },
  disability: { enum: [null, ...DISABILITIES] },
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
