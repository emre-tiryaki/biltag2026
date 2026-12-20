import { randomUUID } from 'node:crypto';
import { deleteSession, findSessionUser } from '../modules/auth/repository.js';
import { AppError, unauthorized } from './errors.js';

export const SESSION_COOKIE = 'biltag_session';
export const SESSION_MAX_AGE = 24 * 60 * 60;

export function checkApiWrite(req) {
  // The same-origin API does not allow CORS preflights for this custom header.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-biltag-request'] !== '1') {
    throw new AppError(403, 'Missing API request header');
  }
}

async function sessionId(req) {
  try {
    const { jti, exp } = await req.jwtVerify({ onlyCookie: true });
    if (typeof jti === 'string' && Number.isInteger(exp)) return jti;
  } catch {
    return undefined;
  }
}

// Use the current database identity for every signed-in request, including /me.
export async function readSession(req, reply) {
  reply.header('Cache-Control', 'no-store');
  const id = await sessionId(req);
  const user = id && await findSessionUser(req.server.db, id);
  if (!user) throw unauthorized();
  checkApiWrite(req);
  req.user = user;
}

export async function authenticate(req, reply) {
  await readSession(req, reply);
  if (req.user.consentRequired) throw new AppError(403, 'Partner consent is required');
}

export async function startSession(req, reply, createSession) {
  const session = { id: randomUUID(), maxAge: SESSION_MAX_AGE };
  const token = await reply.jwtSign({ jti: session.id });
  const identity = await createSession(session);
  reply.setCookie(SESSION_COOKIE, token, { ...req.server.sessionCookieOptions, maxAge: SESSION_MAX_AGE });
  return identity;
}

export async function endSession(req, reply) {
  const id = await sessionId(req);
  if (id) await deleteSession(req.server.db, id);
  return reply.clearCookie(SESSION_COOKIE, req.server.sessionCookieOptions).code(204).send();
}
