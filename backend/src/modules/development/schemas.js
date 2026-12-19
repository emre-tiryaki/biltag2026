import { ASSESSMENT_LENGTH, DEVELOPMENT_GOALS } from './domain.js';

export const developmentGoals = { type: 'array', maxItems: DEVELOPMENT_GOALS.length, uniqueItems: true, items: { enum: DEVELOPMENT_GOALS } };
export const developmentAnswers = {
  type: 'array', minItems: ASSESSMENT_LENGTH, maxItems: ASSESSMENT_LENGTH, items: { enum: [0, 1, 2, null] },
};

export const assessmentPreview = {
  body: { type: 'object', required: ['answers'], additionalProperties: false, properties: { answers: developmentAnswers } },
};
