import { MAX_CHILD_AGE } from '../../shared/family-rules.js';
import { ASSESSMENT_LENGTH, DEVELOPMENT_GOALS } from './domain.js';

export const developmentGoals = { type: 'array', maxItems: DEVELOPMENT_GOALS.length, uniqueItems: true, items: { enum: DEVELOPMENT_GOALS } };
export const developmentAnswers = {
  type: 'array', minItems: ASSESSMENT_LENGTH, maxItems: ASSESSMENT_LENGTH, items: { enum: [0, 1, 2, null] },
};

export const assessmentPreview = {
  body: { type: 'object', required: ['answers'], additionalProperties: false, properties: { answers: developmentAnswers } },
};

export const programPreview = {
  body: {
    type: 'object', required: ['age', 'developmentGoals'], additionalProperties: false,
    properties: { age: { type: 'integer', minimum: 0, maximum: MAX_CHILD_AGE }, developmentGoals },
  },
};
