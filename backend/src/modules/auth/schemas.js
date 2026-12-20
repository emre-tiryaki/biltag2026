import { date, email, interestIds, name, password } from '../../shared/schemas.js';
import { childInput } from '../children/schemas.js';
import { consentFields } from './consent.js';

export const credentials = {
  body: { type: 'object', required: ['email', 'password'], properties: { email, password } },
};

export const materialNames = { type: 'array', maxItems: 30, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 50 } };

export const parentProfileFields = {
  firstName: name,
  lastName: name,
  role: { enum: ['anne', 'baba'] },
  interests: interestIds,
  birthDate: date,
};

// second parent: own login, same children; also added later from the profile page
export const partnerInput = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'firstName', 'lastName', 'birthDate', 'interests'],
  properties: { email, firstName: name, lastName: name, birthDate: date, interests: interestIds },
};

const body = (properties) => ({
  body: { type: 'object', additionalProperties: false, required: Object.keys(properties), properties },
});

export const emailRequest = body({ email });
export const linkPassword = body({ token: { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' }, password });
export const passwordChange = body({ currentPassword: password, password });

export const registration = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['email', 'password', 'firstName', 'lastName', 'role', 'birthDate', 'interests', 'materials', 'dailyMinutes', 'children', ...Object.keys(consentFields)],
    properties: {
      email,
      password,
      ...parentProfileFields,
      ...consentFields,
      dailyMinutes: { type: 'integer', minimum: 0, maximum: 1440 },
      // optional second parent who logs in separately but sees the same children
      partner: partnerInput,
      materials: materialNames,
      children: { type: 'array', minItems: 1, maxItems: 10, items: childInput },
    },
  },
};
