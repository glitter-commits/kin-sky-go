/**
 * The Appwrite people table stays private and does not take the bundled family.
 */
import { readFileSync } from 'node:fs';
import { sampleFamily } from '../src/sample-family.js';
import {
  assertOwnerOnly,
  createPeopleTableArgs,
  createPersonRowArgs,
  listOnePersonArgs,
  ownerPermissions,
  peopleColumns,
} from '../src/family-book.js';

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('PASS', message);
  }
}

const source = readFileSync(new URL('../src/family-book.js', import.meta.url), 'utf8');
assert(!source.includes('imported-family') && !source.includes('known-family'), 'the book client does not import the bundled family');
assert(!source.includes('localStorage'), 'the book client does not touch the saved browser tree');
assert(!source.includes('Role.any'), 'the book client does not grant guest access');

const columns = peopleColumns();
assert(columns.some((column) => column.key === 'name' && column.type === 'varchar' && column.size === 200), 'names stay in a short indexed varchar column');
assert(columns.some((column) => column.key === 'notes' && column.type === 'text'), 'notes are text so they do not fill the row');
assert(!columns.some((column) => column.key === 'photo'), 'photos are not stored in the people row');

const table = createPeopleTableArgs();
assert(table.databaseId === 'kin-sky' && table.tableId === 'people' && table.columns.length === columns.length, 'the people table uses stable ids');

let threw = false;
try { ownerPermissions(''); } catch { threw = true; }
assert(threw, 'a row is refused without a signed-in user');

const permissions = ownerPermissions('owner_1');
assert(
  permissions.join(' ') === 'read("user:owner_1") update("user:owner_1") delete("user:owner_1")',
  'only that user can read, update, or delete the row',
);
assertOwnerOnly(permissions);
threw = false;
try { assertOwnerOnly(['read("any")']); } catch { threw = true; }
assert(threw, 'a public read permission is rejected');

const casey = sampleFamily().find((person) => person.id === 'sample_casey');
const args = createPersonRowArgs({
  userId: 'owner_1',
  person: { ...casey, photo: 'data:image/png;base64,SECRET', importedChart: { hidden: true } },
});
assert(args.rowId === 'sample_casey', 'the sample person keeps a stable row id');
assert(args.data.name === 'Casey Hale' && args.data.birthDate === '1980-06-21', 'the sample row keeps the fictional birth day');
assert(args.data.parentA === 'sample_rowan' && args.data.parentB === 'sample_june', 'parents stay on the row');
assert(!('photo' in args.data) && !('importedChart' in args.data), 'photos and chart blobs are left out of the row');

const lookup = listOnePersonArgs('sample_casey');
const equal = JSON.parse(lookup.queries[0]);
const limit = JSON.parse(lookup.queries[1]);
assert(
  equal.method === 'equal'
    && equal.attribute === 'personId'
    && equal.values[0] === 'sample_casey'
    && limit.method === 'limit'
    && limit.values[0] === 1,
  'one person is loaded with an indexed query, not the whole book',
);

if (failed) {
  console.error(`Family book tests FAILED (${failed})`);
  process.exit(1);
}
console.log('Family book tests passed.');
