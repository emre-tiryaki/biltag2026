import { date, id } from '../../shared/schemas.js';

const childParams = { type: 'object', required: ['id'], properties: { id } };
const dayParams = { type: 'object', required: ['id', 'date'], properties: { id, date } };

export const FEEDBACK = ['kolay', 'uygun', 'zor'];

export const currentPlan = { params: childParams };
export const openDay = { params: dayParams };
export const feedbackUpdate = {
  params: dayParams,
  body: { type: 'object', required: ['feedback'], additionalProperties: false, properties: { feedback: { enum: FEEDBACK } } },
};
