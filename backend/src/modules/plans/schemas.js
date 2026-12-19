import { date, id } from '../../shared/schemas.js';

const childParams = { type: 'object', required: ['id'], properties: { id } };
const dayParams = { type: 'object', required: ['id', 'date'], properties: { id, date } };

export const FEEDBACK = ['kolay', 'uygun', 'zor'];

// Parent's pre-plan check-in; optional so a plan can still be made without it.
export const CHECK_IN = {
  energy: ['sakin', 'dengeli', 'hareketli'],
  preference: ['hareketli', 'masa başı', 'sohbet ve hikâye', 'karışık'],
  challenge: ['kolay', 'dengeli', 'zorlayıcı'],
};

export const findPlan = { params: childParams };
export const currentPlan = {
  params: childParams,
  body: {
    type: ['object', 'null'],
    additionalProperties: false,
    properties: {
      checkIn: {
        type: 'object',
        required: Object.keys(CHECK_IN),
        additionalProperties: false,
        properties: Object.fromEntries(Object.entries(CHECK_IN).map(([key, values]) => [key, { enum: values }])),
      },
    },
  },
};
export const openDay = { params: dayParams };
export const feedbackUpdate = {
  params: dayParams,
  body: { type: 'object', required: ['feedback'], additionalProperties: false, properties: { feedback: { enum: FEEDBACK } } },
};
