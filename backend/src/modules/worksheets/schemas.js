import { id } from '../../shared/schemas.js';

export const createWorksheet = {
  params: { type: 'object', required: ['id'], properties: { id } },
  body: {
    type: 'object',
    required: ['activityId', 'difficulty'],
    additionalProperties: false,
    properties: { activityId: id, difficulty: { enum: [1, 2, 3] } },
  },
};
