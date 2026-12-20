/**
 * Private Appwrite table for the family book.
 * The page does not import this module, so the installed shell never calls Appwrite.
 * Rows are readable only by the signed-in user. Photos stay out of the row.
 */
import { Permission, Query, Role } from 'appwrite';

export const BOOK_DATABASE_ID = 'kin-sky';
export const PEOPLE_TABLE_ID = 'people';

/** Short indexed fields stay varchar. Notes are text so they sit off the row. */
export function peopleColumns() {
  return [
    { key: 'personId', type: 'varchar', size: 64, required: true },
    { key: 'name', type: 'varchar', size: 200, required: true },
    { key: 'sex', type: 'varchar', size: 1, required: false },
    { key: 'birthDate', type: 'varchar', size: 32, required: false },
    { key: 'birthTime', type: 'varchar', size: 16, required: false },
    { key: 'birthPlace', type: 'varchar', size: 200, required: false },
    { key: 'parentA', type: 'varchar', size: 64, required: false },
    { key: 'parentB', type: 'varchar', size: 64, required: false },
    { key: 'partnerId', type: 'varchar', size: 64, required: false },
    { key: 'notes', type: 'text', required: false },
  ];
}

export function createPeopleTableArgs() {
  return {
    databaseId: BOOK_DATABASE_ID,
    tableId: PEOPLE_TABLE_ID,
    name: 'People',
    columns: peopleColumns(),
  };
}

export function assertOwnerOnly(permissions) {
  const joined = (permissions || []).join(' ');
  if (/\bany\b|\bguests\b/.test(joined)) {
    throw new Error('Family rows must stay private to the signed-in user');
  }
  return true;
}

/** Read, update, and delete for one user. Guests are not included. */
export function ownerPermissions(userId) {
  const id = String(userId || '').trim();
  if (!id) throw new Error('A signed-in Appwrite user is required');
  const permissions = [
    Permission.read(Role.user(id)),
    Permission.update(Role.user(id)),
    Permission.delete(Role.user(id)),
  ];
  assertOwnerOnly(permissions);
  return permissions;
}

export function rowIdFor(personId) {
  const clean = String(personId || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 36);
  if (!clean) throw new Error('Person id cannot be stored');
  return clean;
}

/** Allow-list of book fields. Photos and chart blobs are dropped. */
export function personToRow(person) {
  if (!person?.id || !person?.name) throw new Error('A person needs an id and a name');
  return {
    personId: String(person.id).slice(0, 64),
    name: String(person.name).slice(0, 200),
    sex: person.sex === 'M' || person.sex === 'F' ? person.sex : '',
    birthDate: String(person.birthDate || '').slice(0, 32),
    birthTime: String(person.birthTime || '').slice(0, 16),
    birthPlace: String(person.birthPlace || '').slice(0, 200),
    parentA: String(person.parentIds?.[0] || '').slice(0, 64),
    parentB: String(person.parentIds?.[1] || '').slice(0, 64),
    partnerId: String(person.partnerId || '').slice(0, 64),
    notes: String(person.notes || ''),
  };
}

/** One indexed lookup instead of reading every person in the book. */
export function onePersonQueries(personId) {
  return [Query.equal('personId', personId), Query.limit(1)];
}

export function createPersonRowArgs({ userId, person }) {
  return {
    databaseId: BOOK_DATABASE_ID,
    tableId: PEOPLE_TABLE_ID,
    rowId: rowIdFor(person.id),
    data: personToRow(person),
    permissions: ownerPermissions(userId),
  };
}

export function listOnePersonArgs(personId) {
  return {
    databaseId: BOOK_DATABASE_ID,
    tableId: PEOPLE_TABLE_ID,
    queries: onePersonQueries(personId),
  };
}
