// Regression: geocentric Moon/Rising for confirmed family births (Swiss Ephemeris cross-check for Stephen).
import { computeChart, birthDateTime } from '../src/astrology.js';
let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) ok = false; return cond; };
const cases = [
  { name: 'Stephen', birthDate: '1960-01-08', birthTime: '09:03', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne',
    utc: '1960-01-07T23:03:00.000Z', moon: 'Taurus', moonDeg: [10.85, 0.2], rising: 'Pisces', risingDeg: [3.38, 0.3] },
  { name: 'Kimberly', birthDate: '1991-11-20', birthTime: '11:41', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne',
    utc: '1991-11-20T00:41:00.000Z', moon: 'Taurus', rising: 'Aquarius', risingDeg: [14.5, 0.5] },
  { name: 'Matthew', birthDate: '1992-08-15', birthTime: '18:26', birthZone: 'Australia/Brisbane', birthPlace: 'Mount Isa',
    utc: '1992-08-15T08:26:00.000Z', moon: 'Pisces', rising: 'Aquarius', risingDeg: [23.0, 0.5] },
  { name: 'Jess', birthDate: '1996-07-23', birthTime: '13:43', birthZone: 'America/New_York', birthPlace: 'Long Branch, New Jersey',
    utc: '1996-07-23T17:43:00.000Z', moon: 'Scorpio', rising: 'Scorpio' },
];
for (const c of cases) {
  const person = { ...c, birthPrecision: 'day' };
  check(birthDateTime(person).date.toISOString() === c.utc, `${c.name} UTC ${c.utc}`);
  const chart = computeChart(person);
  const m = chart.moon;
  check(m.sign === c.moon, `${c.name} Moon ${m.sign} ${m.degree.toFixed(2)}° (expect ${c.moon})`);
  if (c.moonDeg) check(Math.abs(m.degree - c.moonDeg[0]) <= c.moonDeg[1], `${c.name} Moon degree ~${c.moonDeg[0]}°`);
  const r = chart.rising;
  check(r.sign === c.rising, `${c.name} Rising ${r.sign} ${r.degree.toFixed(2)}° (expect ${c.rising})`);
  if (c.risingDeg) check(Math.abs(r.degree - c.risingDeg[0]) <= c.risingDeg[1], `${c.name} Rising degree ~${c.risingDeg[0]}°`);
}
// No time: Moon is flagged approximate and no Rising is given.
const noTime = computeChart({ name: 'Colin', birthDate: '1957-05-22', birthPrecision: 'day', birthTime: '' });
check(noTime.timeAssumed && !noTime.moon.exact && noTime.rising.sign === null, 'No birth time: approximate Moon, no Rising');
if (!ok) { console.error('Moon regression FAILED'); process.exit(1); }
console.log('Moon regression passed.');
