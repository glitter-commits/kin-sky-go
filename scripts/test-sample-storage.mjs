/**
 * Sample mode must not read or replace the saved family book.
 */
import { importedPeople } from '../src/imported-family.js';
import { sampleFamily } from '../src/sample-family.js';
import {
  FAMILY_STORAGE_KEY,
  SAMPLE_STORAGE_KEY,
  activeFamilyStorageKey,
  loadPeople,
  loadSamplePeople,
  savePeople,
  useFamilyStorageKey,
} from '../src/store.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: (key) => (mem.has(key) ? mem.get(key) : null),
  setItem: (key, value) => { mem.set(key, String(value)); },
  removeItem: (key) => { mem.delete(key); },
};

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('PASS', message);
  }
}

const saved = {
  people: [{
    id: 'kept_person',
    name: 'Kept Example',
    sex: '',
    birthDate: '1930-01-02',
    birthPrecision: 'day',
    birthTime: '',
    birthPlace: '',
    deathDate: '',
    deathPrecision: 'unknown',
    notes: 'do not replace',
    photo: '',
    parentIds: [],
    partnerId: null,
  }],
};
const savedRaw = JSON.stringify(saved);
localStorage.setItem(FAMILY_STORAGE_KEY, savedRaw);

const sample = sampleFamily();
assert(sample.length >= 4 && sample.every((person) => person.sample === true && person.id.startsWith('sample_')), 'sample people are marked and id-prefixed');
const realNames = new Set(importedPeople.map((person) => person.name));
const realDates = new Set(importedPeople.map((person) => person.birthDate).filter(Boolean));
assert(sample.every((person) => !realNames.has(person.name)), 'sample names do not copy the bundled family');
assert(sample.every((person) => !realDates.has(person.birthDate)), 'sample birth dates do not copy the bundled family');

useFamilyStorageKey(SAMPLE_STORAGE_KEY);
assert(activeFamilyStorageKey() === SAMPLE_STORAGE_KEY, 'sample mode switches the active key');
let refused = false;
try { loadPeople(); } catch { refused = true; }
assert(refused, 'the saved-tree loader refuses the sample key');

const loaded = loadSamplePeople();
assert(loaded.some((person) => person.id === 'sample_casey'), 'sample loader returns the fictional family');
assert(localStorage.getItem(FAMILY_STORAGE_KEY) === savedRaw, 'loading the sample does not change the saved tree');
const samplePayload = JSON.parse(localStorage.getItem(SAMPLE_STORAGE_KEY));
assert(samplePayload.sample === true && Array.isArray(samplePayload.people), 'sample payload is stored under its own key');

savePeople(loaded.map((person) => person.id === 'sample_quinn' ? { ...person, notes: 'edited sample' } : person));
assert(localStorage.getItem(FAMILY_STORAGE_KEY) === savedRaw, 'saving the sample does not change the saved tree');
assert(JSON.parse(localStorage.getItem(SAMPLE_STORAGE_KEY)).people.some((person) => person.notes === 'edited sample'), 'sample edits stay on the sample key');

useFamilyStorageKey(FAMILY_STORAGE_KEY);
refused = false;
try { loadSamplePeople(); } catch { refused = true; }
assert(refused, 'sample loader refuses the saved-tree key');
assert(localStorage.getItem(FAMILY_STORAGE_KEY) === savedRaw, 'refused sample load still leaves the saved tree untouched');

if (failed) {
  console.error(`Sample storage tests FAILED (${failed})`);
  process.exit(1);
}
console.log('Sample storage tests passed.');
