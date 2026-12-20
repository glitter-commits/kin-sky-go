/**
 * Assert tropical sun signs using the same astrology module as the app.
 */
import { computeChart, signFromLongitude, eclipticLongitude } from '../src/astrology.js';

const cases = [
  { birthDate: '1990-07-15', expect: 'Cancer' },
  { birthDate: '2000-01-05', expect: 'Capricorn' },
  { birthDate: '1985-03-21', expect: 'Aries' },
  { birthDate: '1992-11-22', expect: 'Sagittarius' },
];

let failed = 0;

for (const c of cases) {
  const person = {
    name: 'Test',
    birthDate: c.birthDate,
    birthTime: '12:00',
    birthPlace: '',
    notes: '',
    parentIds: [],
    partnerId: null,
  };
  const chart = computeChart(person);
  const lon = eclipticLongitude('Sun', new Date(
    ...c.birthDate.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))),
    12, 0, 0, 0
  ));
  const fromLon = signFromLongitude(lon);
  const ok = chart.sun.sign === c.expect && fromLon === c.expect;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${c.birthDate} → ${chart.sun.sign} (lon ${lon.toFixed(2)}°) expected ${c.expect}`
  );
  if (!ok) failed += 1;
}

if (failed) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}

console.log('\nAll sun-sign assertions passed.');
