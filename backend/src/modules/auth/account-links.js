import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { withTransaction } from '../../db/transaction.js';
import { AppError, badRequest, conflict, notFound } from '../../shared/errors.js';
import * as users from './repository.js';
import { hashNewPassword } from './service.js';

const validity = { invite: 24 * 60 * 60, reset: 30 * 60 };
const digestOf = (token) => createHash('sha256').update(token).digest('hex');

export async function sendAccountLink(app, userId, purpose, expectedEmail) {
  if (!app.sendAccountMail) throw new AppError(503, 'Account email unavailable');
  const token = randomBytes(32).toString('base64url');
  const digest = digestOf(token);
  const { email, previous } = await withTransaction(app.db, async (tx) => {
    const account = await users.lockAccount(tx, userId);
    if (!account || account.invitationPending !== (purpose === 'invite')
      || (expectedEmail && account.email !== expectedEmail)) {
      throw badRequest('Account link unavailable');
    }
    const previous = await users.findStoredAccountLink(tx, userId, purpose);
    if (!(await users.storeAccountLink(tx, userId, purpose, digest, validity[purpose]))) {
      throw new AppError(429, 'Wait before requesting another link');
    }
    return { email: account.email, previous };
  });
  try {
    await app.sendAccountMail({ email, purpose, token });
  } catch {
    await withTransaction(app.db, async (tx) => {
      await users.lockAccount(tx, userId);
      await users.restoreAccountLink(tx, digest, previous);
    });
    throw new AppError(503, 'Account email unavailable');
  }
}

export async function sendInitialInvitation(app, userId, expectedEmail) {
  try {
    await sendAccountLink(app, userId, 'invite', expectedEmail);
  } catch {
    // Family registration is already committed. The owner can resend from the profile.
    app.log.warn('Partner invitation email could not be sent');
  }
}

export async function sendRecoveryLink(app, email) {
  const normalized = email.toLowerCase();
  const account = await users.findRecoveryAccount(app.db, normalized);
  if (account) await sendAccountLink(app, account.id, account.purpose, normalized);
}

export async function updateInvitationEmail(app, ownerId, email) {
  const partnerId = await users.findPendingPartner(app.db, ownerId);
  const missing = () => notFound('No pending partner invitation');
  if (!partnerId) throw missing();
  const normalized = email.toLowerCase();
  try {
    await withTransaction(app.db, async (tx) => {
      const partner = await users.lockAccount(tx, partnerId);
      if (!partner?.invitationPending || partner.familyId !== ownerId) throw missing();
      if (partner.email === normalized) throw badRequest('Use a different email');
      if (!(await users.updatePendingEmail(tx, partnerId, normalized))) throw missing();
      await users.clearAccountLinks(tx, partnerId);
    });
  } catch (err) {
    if (err.code === '23505') throw conflict('Email already registered');
    throw err;
  }
  await sendInitialInvitation(app, partnerId, normalized);
  return normalized;
}

export async function useAccountLink(db, purpose, { token, password }) {
  const digest = digestOf(token);
  const userId = await users.findAccountLink(db, purpose, digest);
  const invalidLink = () => badRequest('Account link is invalid or expired');
  if (!userId) throw invalidLink();
  const passwordHash = await hashNewPassword(password);
  await withTransaction(db, async (tx) => {
    const account = await users.lockAccount(tx, userId);
    if (!account || account.invitationPending !== (purpose === 'invite')
      || !(await users.findAccountLink(tx, purpose, digest))) throw invalidLink();
    await users.savePassword(tx, userId, passwordHash, purpose);
  });
}

export async function changePassword(db, { id, email }, { currentPassword, password }) {
  const credentials = await users.findCredentials(db, email);
  const incorrect = () => badRequest('Current password is incorrect');
  if (!credentials?.passwordHash || !(await bcrypt.compare(currentPassword, credentials.passwordHash))) throw incorrect();
  const passwordHash = await hashNewPassword(password);
  await withTransaction(db, async (tx) => {
    const account = await users.lockAccount(tx, id);
    if (account?.passwordHash !== credentials.passwordHash || account.invitationPending) throw incorrect();
    await users.savePassword(tx, id, passwordHash, null);
  });
}
