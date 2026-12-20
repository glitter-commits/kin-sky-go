/**
 * Automatic duplicate pruning: identical copies collapse, strict subsets drop.
 */
import { pruneIncompleteDuplicates, findDuplicateGroups } from '../src/duplicates.js';
import { importedPeople } from '../src/imported-family.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: (key) => (mem.has(key) ? mem.get(key) : null),
  setItem: (key, value) => { mem.set(key, String(value)); },
  removeItem: (key) => { mem.delete(key); },
};

let failed = 0;

function person(over) {
  const birthDate = over.birthDate ?? '';
  const deathDate = over.deathDate ?? '';
  return {
    id: over.id,
    name: over.name,
    sex: over.sex ?? '',
    birthDate,
    birthPrecision: over.birthPrecision ?? (birthDate ? 'day' : 'unknown'),
    birthTime: over.birthTime ?? '',
    birthPlace: over.birthPlace ?? '',
    deathDate,
    deathPrecision: over.deathPrecision ?? (deathDate ? 'day' : 'unknown'),
    notes: over.notes ?? '',
    photo: over.photo ?? '',
    parentIds: over.parentIds ? [...over.parentIds] : [],
    partnerId: over.partnerId ?? null,
  };
}

function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('ok', message);
  }
}

function ids(list) {
  return list.map((p) => p.id).sort();
}

// 1. Same name+year, thinner record missing death date is removed.
{
  const input = [
    person({ id: 'a', name: 'Ada Lloyd', birthDate: '1900-01-02', deathDate: '1970-05-01', birthPlace: 'Perth' }),
    person({ id: 'b', name: 'ada   lloyd', birthDate: '1900-01-02', birthPlace: 'Perth' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(ids(result.people).join() === 'a', 'thinner death-date copy removed');
  assert(result.removed.length === 1 && result.removed[0].id === 'b' && result.removed[0].keptId === 'a', 'thinner removal names the keeper');
  assert(result.collated.length === 0, 'thinner case is not counted as a collation');
  assert(result.people[0].deathDate === '1970-05-01', 'keeper keeps the death date');
}

// 2. Same name+year but different death dates: both stay.
{
  const input = [
    person({ id: 'a', name: 'Bea Lloyd', birthDate: '1901-02-02', deathDate: '1970-01-01' }),
    person({ id: 'b', name: 'Bea Lloyd', birthDate: '1901-02-02', deathDate: '1980-01-01' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(ids(result.people).join() === 'a,b', 'conflicting death dates both stay');
  assert(result.removed.length === 0 && result.collated.length === 0, 'conflict removes nobody');
}

// 3. Year-less copy is removed even when several birth years exist.
// Different years stay. Links attach to the fuller dated record once.
{
  const input = [
    person({ id: 'a', name: 'Cara Lloyd', birthDate: '1900-01-01', deathDate: '1950-01-01' }),
    person({ id: 'b', name: 'Cara Lloyd', birthDate: '1910-01-01' }),
    person({ id: 'c', name: 'Cara Lloyd' }),
    person({ id: 'child', name: 'Cara Child', birthDate: '1930-01-01', parentIds: ['c'] }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(ids(result.people).join() === 'a,b,child', 'year-less copy removed; different birth years stay');
  const child = result.people.find((p) => p.id === 'child');
  assert(child.parentIds.join() === 'a', 'year-less parent link moves to the most complete dated record');
  assert(result.removed.some((entry) => entry.id === 'c' && entry.keptId === 'a'), 'keeper is the dated record with more facts');
}

// 4. Identical name+year+facts become one, and a child of the deleted copy points at the keeper.
{
  const input = [
    person({ id: 'a', name: 'Dan Lloyd', birthDate: '1900-03-03', birthPlace: 'Fremantle', sex: 'M' }),
    person({ id: 'b', name: 'Dan Lloyd', birthDate: '1900-03-03', birthPlace: 'Fremantle', sex: 'M' }),
    person({ id: 'c', name: 'Child Lloyd', birthDate: '1922-04-04', parentIds: ['b'] }),
  ];
  const result = pruneIncompleteDuplicates(input);
  const dans = result.people.filter((p) => p.name === 'Dan Lloyd');
  const child = result.people.find((p) => p.id === 'c');
  assert(dans.length === 1, 'identical copies become one');
  assert(result.collated.length === 1 && result.removed.length === 0, 'identical case is a collation, not a thinner removal');
  assert(child && child.parentIds.length === 1 && child.parentIds[0] === dans[0].id, 'child of the deleted copy lists the keeper');
  assert(!child.parentIds.includes('b') || dans[0].id === 'b', 'deleted parent id is not left on the child');
}

// 5. Year-less person removed only when exactly one birth year exists and the dated record covers every fact.
{
  const covered = [
    person({ id: 'a', name: 'Eve Lloyd', birthDate: '1888-08-08', birthPlace: 'Albany', sex: 'F' }),
    person({ id: 'b', name: 'Eve Lloyd', birthPlace: 'Albany', sex: 'F' }),
  ];
  const yes = pruneIncompleteDuplicates(covered);
  assert(ids(yes.people).join() === 'a' && yes.removed.length === 1, 'year-less subset removed when one birth year exists');

  const richerYearless = [
    person({ id: 'a', name: 'Eve Lloyd', birthDate: '1888-08-08', sex: 'F' }),
    person({ id: 'b', name: 'Eve Lloyd', birthPlace: 'Albany', sex: 'F' }),
  ];
  const no = pruneIncompleteDuplicates(richerYearless);
  assert(ids(no.people).join() === 'a', 'year-less copy with an extra place is removed after the place is copied');
  assert(no.people[0].birthPlace === 'Albany' && no.people[0].birthDate === '1888-08-08', 'non-conflicting place is copied onto the dated keeper');

  const noYear = [
    person({ id: 'a', name: 'Eve Lloyd', sex: 'F' }),
    person({ id: 'b', name: 'Eve Lloyd', sex: 'F' }),
  ];
  const none = pruneIncompleteDuplicates(noYear);
  assert(ids(none.people).join() === 'a,b', 'both unknown birth, death, and place means nobody is removed');

  const conflictPlace = [
    person({ id: 'a', name: 'Eve Lloyd', birthDate: '1716-02-13', birthPlace: 'Huntington, Suffolk, New York', sex: 'F' }),
    person({ id: 'b', name: 'Eve Lloyd', birthPlace: 'Limerick, Ireland', sex: 'F' }),
  ];
  const stay = pruneIncompleteDuplicates(conflictPlace);
  assert(ids(stay.people).join() === 'a,b', 'year-less copy with a different place conflicts and stays');
}

// 6. Equally complete but not identical (different places) stay. Photo-only fullness is a subset.
{
  const input = [
    person({ id: 'a', name: 'Fay Lloyd', birthDate: '1930-01-01', birthPlace: 'Perth' }),
    person({ id: 'b', name: 'Fay Lloyd', birthDate: '1930-01-01', birthPlace: 'Sydney' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(result.people.length === 2 && result.collated.length === 0, 'same completeness with different places stays');

  const photos = [
    person({ id: 'a', name: 'Fay Lloyd', birthDate: '1930-01-01', birthPlace: 'Perth', photo: 'data:image/png;base64,aaa' }),
    person({ id: 'b', name: 'Fay Lloyd', birthDate: '1930-01-01', birthPlace: 'Perth', photo: 'data:image/png;base64,bbb' }),
  ];
  const same = pruneIncompleteDuplicates(photos);
  assert(same.people.length === 1 && same.collated.length === 1, 'both-present photos count as the same fact');
}

// 7. Unknown death or place collapses into the fuller record, copying the other fact.
{
  const input = [
    person({ id: 'full-death', name: 'Gil Lloyd', birthDate: '1940-01-01', deathDate: '2000-01-01' }),
    person({ id: 'full-place', name: 'Gil Lloyd', birthDate: '1940-01-01', birthPlace: 'Perth' }),
    person({ id: 'thin', name: 'Gil Lloyd', birthDate: '1940-01-01' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(result.people.length === 1 && result.people[0].id === 'full-death', 'unknown death and place copies collapse to one keeper');
  assert(result.people[0].deathDate === '2000-01-01' && result.people[0].birthPlace === 'Perth', 'place is copied onto the death record');
}

// 7b. Everyone unknown for birth and death stays, even when places match and parents differ.
{
  const input = [
    person({ id: 'a', name: 'Annie Grogan', birthPlace: 'Roscommon, Ireland', sex: 'F', parentIds: ['p1', 'p2'] }),
    person({ id: 'b', name: 'Annie Grogan', birthPlace: 'Roscommon, Ireland', sex: 'F', parentIds: ['p3', 'p4'] }),
    person({ id: 'c', name: 'Annie Grogan', birthPlace: 'Roscommon, Ireland', sex: 'F', parentIds: ['p3', 'p5'] }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(ids(result.people).join() === 'a,b,c', 'all-unknown birth and death are not deleted');
}

// 8. Partner pointer at the deleted identical copy moves to the keeper.
{
  const input = [
    person({ id: 'a', name: 'Hal Lloyd', birthDate: '1950-06-06', sex: 'M' }),
    person({ id: 'b', name: 'Hal Lloyd', birthDate: '1950-06-06', sex: 'M', partnerId: 'p' }),
    person({ id: 'p', name: 'Pat Lloyd', birthDate: '1951-06-06', sex: 'F', partnerId: 'b' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  const hal = result.people.find((p) => p.name === 'Hal Lloyd');
  const pat = result.people.find((p) => p.id === 'p');
  assert(result.people.filter((p) => p.name === 'Hal Lloyd').length === 1, 'partnered identical copies collapse');
  assert(pat.partnerId === hal.id && hal.partnerId === 'p', 'partner link follows the keeper');
}

// 9. Identical thin copies folded into a record that is itself a subset
// report the surviving keeper, not the intermediate copy.
{
  const input = [
    person({ id: 'full', name: 'Jo Lloyd', birthDate: '1900-01-01', notes: 'kept', sex: 'F' }),
    person({ id: 'mid', name: 'Jo Lloyd', birthDate: '1900-01-01', sex: 'F' }),
    person({ id: 'copy', name: 'Jo Lloyd', birthDate: '1900-01-01', sex: 'F' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(result.people.length === 1 && result.people[0].id === 'full', 'thin identical pair collapses into the fuller record');
  assert(result.collated.length === 1 && result.collated[0].keptId === 'full', 'collated keeper is the record that survived');
  assert(result.removed.length === 1 && result.removed[0].keptId === 'full', 'subset keeper is the fuller record');
}

// 10. Different birth years are never collapsed even if one is otherwise thinner.
{
  const input = [
    person({ id: 'a', name: 'Ivy Lloyd', birthDate: '1900-01-01', deathDate: '1960-01-01', birthPlace: 'Perth' }),
    person({ id: 'b', name: 'Ivy Lloyd', birthDate: '1905-01-01', birthPlace: 'Perth' }),
  ];
  const result = pruneIncompleteDuplicates(input);
  assert(result.people.length === 2 && result.removed.length === 0, 'different birth years are not pruned');
}

function redact(value) {
  return String(value ?? '').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]');
}

const lloyd = pruneIncompleteDuplicates(importedPeople.map((p) => ({
  ...p,
  parentIds: [...(p.parentIds || [])],
})));
const groups = findDuplicateGroups(lloyd.people);
console.log('--- Lloyd import ---');
console.log('input', importedPeople.length);
console.log('output', lloyd.people.length);
const unknown = lloyd.removed.filter((entry) => String(entry.reason).startsWith('unknown'));
const thinner = lloyd.removed.filter((entry) => !String(entry.reason).startsWith('unknown'));
console.log('thinnerRemoved', thinner.length);
console.log('unknownRemoved', unknown.length);
console.log('identicalCollated', lloyd.collated.length);
console.log('duplicateGroupsRemaining', groups.length);
console.log('nameOnlyGroups', groups.filter((g) => g.nameOnly).length);
console.log('unknown removals:');
for (const entry of unknown) {
  console.log(`- ${redact(entry.name)} (${entry.id}) ${redact(entry.reason)}; kept ${redact(entry.keptName)} (${entry.keptId})`);
}
console.log('thinner examples:');
for (const entry of thinner.slice(0, 8)) {
  console.log(`- ${redact(entry.name)} (${entry.id}) ${redact(entry.reason)}; kept ${redact(entry.keptName)} (${entry.keptId})`);
}
console.log('collated examples:');
for (const entry of lloyd.collated.slice(0, 5)) {
  console.log(`- ${redact(entry.name)} (${entry.id}) ${redact(entry.reason)}; kept ${redact(entry.keptName)} (${entry.keptId})`);
}

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log('all tests passed');
