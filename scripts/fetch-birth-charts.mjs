/**
 * Confirm buildBirthDataChart returns a sun sign for known family members.
 * Does not touch localStorage or the browser.
 */
import { importedPeople } from '../src/imported-family.js';
import { buildBirthDataChart, sanitizeImportedChart, computeChart } from '../src/astrology.js';

function findByNameAndDate(names, birthDate) {
  const nameSet = new Set(names.map((n) => n.toLowerCase()));
  return importedPeople.find(
    (p) => nameSet.has(String(p.name || '').toLowerCase()) && p.birthDate === birthDate
  ) || null;
}

const cases = [
  {
    label: 'Kimberly Corke / Kimi Lloyd',
    names: ['Kimberly Corke', 'Kimi Lloyd'],
    birthDate: '1991-11-20',
    // User-provided time/place when missing on the seeded person
    birthTime: '11:41',
    birthPlace: 'Melbourne',
  },
  {
    label: 'Matthew Lloyd',
    names: ['Matthew Lloyd'],
    birthDate: '1992-08-15',
    birthTime: '',
    birthPlace: '',
  },
];

let failed = 0;

for (const c of cases) {
  const found = findByNameAndDate(c.names, c.birthDate);
  const person = {
    id: found?.id || 'script',
    name: found?.name || c.names[0],
    birthDate: c.birthDate,
    birthPrecision: 'day',
    birthTime: found?.birthTime || c.birthTime || '',
    birthPlace: found?.birthPlace || c.birthPlace || '',
    notes: '',
    parentIds: [],
    partnerId: null,
  };
  // Prefer explicit time from the task when the seed has none
  if (!person.birthTime && c.birthTime) person.birthTime = c.birthTime;

  try {
    const chart = buildBirthDataChart(person);
    const cleaned = sanitizeImportedChart(chart);
    const sun = cleaned?.positions?.Sun?.sign || null;
    const viaCompute = computeChart({ ...person, importedChart: cleaned });
    const ok = Boolean(sun) && viaCompute?.sun?.sign === sun && cleaned?.source === 'birth-data';
    console.log(
      `${ok ? 'PASS' : 'FAIL'} ${c.label} (${person.name}, ${person.birthDate}` +
        `${person.birthTime ? ' ' + person.birthTime : ''}` +
        `${found ? ', in tree' : ', not in tree — used task birth data'})` +
        ` → Sun ${sun || '—'}` +
        ` source=${cleaned?.source}`
    );
    if (!ok) failed += 1;
  } catch (err) {
    console.log(`FAIL ${c.label}: ${err?.message || err}`);
    failed += 1;
  }
}

if (failed) {
  console.error(`\n${failed} case(s) failed`);
  process.exit(1);
}
console.log('\nBirth-data chart sun signs confirmed.');
