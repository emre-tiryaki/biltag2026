import bcrypt from 'bcryptjs';
import { withTransaction } from '../../db/transaction.js';
import { badRequest, conflict, unauthorized } from '../../shared/errors.js';
import { implausibleDates } from '../../shared/family-rules.js';
import { countKnownMaterials } from '../catalog/repository.js';
import * as children from '../children/repository.js';
import { detailMismatch } from '../children/schemas.js';
import * as users from './repository.js';

const BCRYPT_ROUNDS = 10;
const FK_VIOLATION = '23503'; // Postgres: an interest id that does not exist
// compared against when the email is unknown, so response time does not reveal registered emails
const DUMMY_HASH = bcrypt.hashSync('timing-dummy', BCRYPT_ROUNDS);

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

export function hashNewPassword(password) {
  if (bcrypt.truncates(password)) throw badRequest('Password must be at most 72 bytes');
  return hashPassword(password);
}

// Returns the new user's id, or undefined when the email is taken.
export async function createParent(tx, parent, { passwordHash, role, materials, familyId, dailyMinutes = null, consentVersion = null }) {
  const id = await users.insert(tx, {
    email: parent.email.toLowerCase(),
    passwordHash,
    firstName: parent.firstName.trim(),
    lastName: parent.lastName.trim(),
    birthDate: parent.birthDate,
    role,
    materials,
    familyId,
    dailyMinutes,
    consentVersion,
  });
  if (id) await users.addInterests(tx, id, parent.interests);
  return id;
}

// Creates the owner, the optional partner and all children atomically.
// The owner's session is stored in the same transaction as the family.
export async function registerFamily(db, body, today, session) {
  const { role, materials, dailyMinutes, children: kids, partner } = body;
  const email = body.email.toLowerCase();
  if (partner?.email.toLowerCase() === email) throw badRequest('Partner email must differ');
  const implausible = implausibleDates(body, today);
  if (implausible) throw badRequest(implausible);
  if (kids.some((kid) => detailMismatch(kid.disability, kid.disabilityDetail))) throw badRequest('Disability detail does not match disability');
  if ((await countKnownMaterials(db, materials)) !== materials.length) throw badRequest('Unknown material');

  // hash before taking a pool connection: bcrypt is slow
  const hash = await hashNewPassword(body.password);

  try {
    return await withTransaction(db, async (tx) => {
      let partnerId;
      const ownerId = await createParent(tx, body, {
        passwordHash: hash, role, materials, familyId: null, dailyMinutes, consentVersion: body.consentVersion,
      });
      if (!ownerId) throw conflict('Email already registered');
      if (partner) {
        // home materials live on the owner row only; shortcut: partner always gets the other role, add partner.role if same-role parents must be supported
        const partnerRole = role === 'anne' ? 'baba' : 'anne';
        partnerId = await createParent(tx, partner, { passwordHash: null, role: partnerRole, materials: [], familyId: ownerId });
        if (!partnerId) throw conflict('Email already registered');
      }
      for (const kid of kids) {
        const childId = await children.insert(tx, ownerId, {
          name: kid.name.trim(),
          gender: kid.gender,
          birthDate: kid.birthDate,
          school: kid.school,
          disability: kid.disability,
          disabilityDetail: kid.disabilityDetail ?? null,
          developmentGoals: kid.developmentGoals ?? [],
          assessmentCompleted: kid.developmentAnswers !== undefined,
        });
        await children.addInterests(tx, childId, kid.interests);
      }
      await users.insertSession(tx, ownerId, session);
      return { email, partnerId };
    });
  } catch (err) {
    if (err.code === FK_VIOLATION) throw badRequest('Unknown interest');
    throw err;
  }
}

export async function login(db, { email, password }, session) {
  const normalized = email.toLowerCase();
  const user = await users.findCredentials(db, normalized);
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.passwordHash || !valid) throw unauthorized('Invalid email or password');
  await withTransaction(db, async (tx) => {
    // Serialize session creation with password updates so an old password cannot create a fresh session.
    const current = await users.lockAccount(tx, user.id);
    if (current?.passwordHash !== user.passwordHash || current.invitationPending) {
      throw unauthorized('Invalid email or password');
    }
    await users.insertSession(tx, user.id, session);
  });
  return { email: normalized, ...(user.consentRequired && { consentRequired: true }) };
}
