import { withTransaction } from '../../db/transaction.js';
import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { childTooCloseInAge, invalidChildAge, invalidParentAge } from '../../shared/family-rules.js';
import { replaceInterests as replaceParentInterests } from '../auth/repository.js';
import { createParent } from '../auth/service.js';
import { countKnownMaterials } from '../catalog/repository.js';
import { replaceInterests as replaceChildInterests } from '../children/repository.js';
import { detailMismatch } from '../children/schemas.js';
import { childProfile } from '../children/service.js';
import * as profiles from './repository.js';

async function getParent(q, userId) {
  const record = await profiles.findParent(q, userId);
  if (!record) throw notFound('Profile not found');
  const { familyId, ...parent } = record;
  return { familyId, parent };
}

export async function getProfile(db, userId) {
  const { familyId, parent } = await getParent(db, userId);
  const [partner, children, materials] = await Promise.all([
    profiles.findPartner(db, familyId, userId), profiles.listChildren(db, familyId), profiles.findMaterials(db, familyId),
  ]);
  return { parent, partner, children, materials };
}

async function editProfile(db, userId, edit) {
  try {
    return await withTransaction(db, async (tx) => {
      const familyId = await profiles.lockFamily(tx, userId);
      if (!familyId) throw notFound('Profile not found');
      return edit(tx, familyId);
    });
  } catch (err) {
    if (err.code === '23503') throw badRequest('Unknown interest');
    throw err;
  }
}

export async function saveParent(db, userId, changes, today) {
  return editProfile(db, userId, async (tx, familyId) => {
    const { parent } = await getParent(tx, userId);
    const updated = { ...parent, ...changes };
    if (changes.firstName !== undefined) updated.firstName = changes.firstName.trim();
    if (changes.lastName !== undefined) updated.lastName = changes.lastName.trim();

    if (updated.birthDate !== parent.birthDate) {
      if (invalidParentAge(updated.birthDate, today)) throw badRequest('Parent age out of range');
      const children = await profiles.listChildren(tx, familyId);
      if (children.some((child) => childTooCloseInAge(child.birthDate, updated.birthDate))) {
        throw badRequest('Child too close in age to a parent');
      }
    }

    await profiles.updateParent(tx, userId, updated);
    if (changes.interests !== undefined) await replaceParentInterests(tx, userId, changes.interests);
    return updated;
  });
}

// Either parent may change the family's home materials.
export async function saveMaterials(db, userId, materials) {
  if ((await countKnownMaterials(db, materials)) !== materials.length) throw badRequest('Unknown material');
  return editProfile(db, userId, async (tx, familyId) => {
    await profiles.updateMaterials(tx, familyId, materials);
    return { materials };
  });
}

// Adds the second parent to a family registered without one.
export async function addPartner(db, userId, partner, today) {
  if (invalidParentAge(partner.birthDate, today)) throw badRequest('Parent age out of range');
  return editProfile(db, userId, async (tx, familyId) => {
    if ((await profiles.listParentBirthDates(tx, familyId)).length > 1) throw conflict('Family already has two parents');
    const children = await profiles.listChildren(tx, familyId);
    if (children.some((child) => childTooCloseInAge(child.birthDate, partner.birthDate))) {
      throw badRequest('Child too close in age to a parent');
    }
    const { parent } = await getParent(tx, userId);
    const role = { anne: 'baba', baba: 'anne' }[parent.role] ?? null;
    const id = await createParent(tx, partner, { passwordHash: null, role, materials: [], familyId });
    if (!id) throw conflict('Email already registered');
    return { id, email: partner.email.toLowerCase(), firstName: partner.firstName.trim(),
      lastName: partner.lastName.trim(), role, invitationPending: true };
  });
}

export async function saveChild(db, userId, childId, changes, today) {
  return editProfile(db, userId, async (tx, familyId) => {
    const child = (await profiles.listChildren(tx, familyId)).find(({ id }) => id === childId);
    if (!child) throw notFound('Child not found');
    const updated = { ...child, ...changes };
    if (changes.name !== undefined) updated.name = changes.name.trim();
    // a detail belongs to one disability: changing the disability alone drops it
    if (changes.disabilityDetail === undefined && updated.disability !== child.disability) updated.disabilityDetail = null;
    if (detailMismatch(updated.disability, updated.disabilityDetail)) throw badRequest('Disability detail does not match disability');

    if (updated.birthDate !== child.birthDate) {
      if (invalidChildAge(updated.birthDate, today)) throw badRequest('Child age out of range');
      const parentBirthDates = await profiles.listParentBirthDates(tx, familyId);
      if (parentBirthDates.some((birthDate) => childTooCloseInAge(updated.birthDate, birthDate))) {
        throw badRequest('Child too close in age to a parent');
      }
    }

    const saved = await profiles.updateChild(tx, familyId, childId, updated);
    if (!saved) throw notFound('Child not found');
    if (changes.interests !== undefined) await replaceChildInterests(tx, childId, changes.interests);
    return childProfile(saved, today);
  });
}
