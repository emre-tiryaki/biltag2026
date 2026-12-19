import { unauthorized } from './errors.js';

// onRequest hook for routes that need a signed-in parent; sets req.user from the JWT.
export async function authenticate(req) {
  try {
    await req.jwtVerify();
  } catch {
    throw unauthorized();
  }
}

// Children belong to the family owner. Tokens issued before family accounts have no familyId.
export const familyIdOf = (user) => user.familyId ?? user.id;
