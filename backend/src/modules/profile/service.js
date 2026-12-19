import { withTransaction } from '../../db/transaction.js';
import { badRequest, notFound } from '../../shared/errors.js';
import { childTooCloseInAge, invalidChildAge, invalidParentAge } from '../../shared/family-rules.js';
import { replaceInterests as replaceParentInterests } from '../auth/repository.js';
import { replaceInterests as replaceChildInterests } from '../children/repository.js';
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
  return { parent, children: await profiles.listChildren(db, familyId) };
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

export async function saveChild(db, userId, childId, changes, today) {
  return editProfile(db, userId, async (tx, familyId) => {
    const child = (await profiles.listChildren(tx, familyId)).find(({ id }) => id === childId);
    if (!child) throw notFound('Child not found');
    const updated = { ...child, ...changes };
    if (changes.name !== undefined) updated.name = changes.name.trim();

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
