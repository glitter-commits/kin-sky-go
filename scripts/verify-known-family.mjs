/**
 * Verify known-family merge updates Kimberly/Matthew and adds close family.
 * Does not touch localStorage.
 */
import { importedPeople } from '../src/imported-family.js';
import { mergeKnownFamily, KNOWN_IDS } from '../src/known-family.js';
import { computeChart, SIGN_GLYPHS } from '../src/astrology.js';

const base = importedPeople.map((p) => ({
  ...p,
  parentIds: [...(p.parentIds || [])],
}));

const { people, changed, summary } = mergeKnownFamily(base);

console.log('changed:', changed);
console.log('updated:', JSON.stringify(summary.updated, null, 2));
console.log('added:', JSON.stringify(summary.added, null, 2));

const kim = people.find((p) => p.id === KNOWN_IDS.kimberly);
const matt = people.find((p) => p.id === KNOWN_IDS.matthew);
const kids = [KNOWN_IDS.harlow, KNOWN_IDS.amelia, KNOWN_IDS.finley].map((id) =>
  people.find((p) => p.id === id)
);
const nanny = people.find((p) => p.id === KNOWN_IDS.nanny);
const jess = people.find((p) => p.id === KNOWN_IDS.jess);

function check(cond, msg) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  return cond;
}

let ok = true;
ok = check(kim?.birthDate === '1991-11-20' && kim?.birthTime === '11:41' && kim?.birthPlace === 'Melbourne', 'Kimberly birth data') && ok;
ok = check(
  matt?.birthDate === '1992-08-15' && matt?.birthTime === '18:26' && matt?.birthPlace === 'Mount Isa' && matt?.birthZone === 'Australia/Brisbane' && matt?.moonSign === 'Pisces',
  'Matthew 18:26 Mount Isa, Pisces moon'
) && ok;
ok = check(kids.every((k) => k && k.birthPrecision === 'day'), 'Harlow/Amelia/Finley present') && ok;
ok = check(
  kids.every((k) => k.parentIds.includes(KNOWN_IDS.matthew) && k.parentIds.includes(KNOWN_IDS.kimberly)),
  'Kids linked to Matthew + Kimberly'
) && ok;
ok = check(nanny?.name === 'Nanny' && nanny?.birthDate === '1962-05-21' && !(nanny.parentIds || []).length, 'Nanny present, no guessed parents') && ok;
ok = check(jess?.name === 'Jess' && jess?.birthDate === '1996-07-23' && jess?.birthTime === '13:43' && jess?.birthPlace === 'Long Branch, New Jersey' && jess?.birthZone === 'America/New_York' && !(jess.parentIds || []).length, 'Jess 13:43 Long Branch, no parents') && ok;
ok = check(/best friend/i.test(jess?.notes || ''), 'Jess note about best friend') && ok;

// Second merge is idempotent
const again = mergeKnownFamily(people);
ok = check(!again.changed, 'second merge is a no-op') && ok;

ok = check(kim?.birthTime === '11:41' && kim?.birthPlace === 'Melbourne' && kim?.birthZone === 'Australia/Melbourne', 'Kimberly 11:41 Melbourne, Australia/Melbourne zone (AEDT, UTC+11)') && ok;
const harlow = kids[0];
const amelia = kids[1];
const finley = kids[2];
ok = check(harlow?.birthTime === '16:10' && harlow?.birthPlace === 'Perth' && harlow?.birthZone === 'Australia/Perth' && harlow?.moonSign === 'Taurus', 'Harlow 16:10 Perth, Taurus moon') && ok;
ok = check(amelia?.birthTime === '03:10' && amelia?.birthPlace === 'Perth' && amelia?.birthZone === 'Australia/Perth' && amelia?.moonSign === 'Gemini', 'Amelia 03:10 Perth, Gemini moon') && ok;
ok = check(finley?.birthTime === '12:32' && finley?.birthPlace === 'Perth' && finley?.birthZone === 'Australia/Perth' && finley?.moonSign === 'Leo', 'Finley 12:32 Perth, Leo moon') && ok;
ok = check(!kim?.moonSign && !jess?.moonSign, 'Jess and Kimberly have no named moon') && ok;

const colin = people.find((p) => p.id === KNOWN_IDS.colin);
const wendy = people.find((p) => p.id === KNOWN_IDS.wendy);
const stephen = people.find((p) => p.id === KNOWN_IDS.stephen);
ok = check(colin?.name === 'Colin Lloyd' && colin?.birthDate === '1957-05-22' && colin?.birthTime === '' && colin?.moonSign === 'Pisces', 'Colin Lloyd 1957-05-22 Pisces moon, no invented time') && ok;
ok = check(wendy?.name === 'Wendy Jarden' && wendy?.birthDate === '1967-09-01' && wendy?.birthTime === '' && wendy?.moonSign === 'Cancer', 'Wendy Jarden 1967-09-01 Cancer moon, no invented time') && ok;
ok = check(stephen?.name === 'Stephen Corke' && stephen?.birthDate === '1960-01-08' && stephen?.birthTime === '09:03' && stephen?.birthZone === 'Australia/Melbourne' && stephen?.moonSign === 'Taurus', 'Stephen Corke 1960-01-08 09:03 Melbourne, Taurus moon kept') && ok;

function cardMoon(person) {
  const chart = computeChart(person);
  const approx = chart.moon.exact ? '' : ' ~';
  return {
    sun: chart.sun.sign,
    moon: chart.moon.sign,
    card: `${SIGN_GLYPHS[chart.moon.sign] || '☾'} ${chart.moon.sign} moon${approx}`,
    utc: chart.datetime,
  };
}
for (const person of [matt, finley, harlow, amelia, jess, colin, wendy, stephen]) {
  const row = cardMoon(person);
  console.log(`${person.name}: sun ${row.sun}, moon ${row.moon}, card "${row.card}", utc ${row.utc}`);
}

// Reload keeps the named moons and the clocks. Astronomy must not win.
const poisoned = people.map((p) => {
  if (p.id === KNOWN_IDS.matthew) {
    return {
      ...p,
      moonSign: 'Aquarius',
      birthTime: '',
      importedChart: {
        source: 'birth-data',
        positions: { Moon: { longitude: 310, sign: 'Aquarius', degree: 10 } },
        rising: null,
      },
    };
  }
  if (p.id === KNOWN_IDS.finley || p.id === KNOWN_IDS.harlow || p.id === KNOWN_IDS.amelia) {
    const { moonSign, ...rest } = p;
    return rest;
  }
  if (p.id === KNOWN_IDS.jess) {
    return { ...p, moonSign: 'Pisces' };
  }
  if (p.id === KNOWN_IDS.colin || p.id === KNOWN_IDS.wendy || p.id === KNOWN_IDS.stephen) {
    const { moonSign, ...rest } = p;
    return rest;
  }
  return p;
});
const repaired = mergeKnownFamily(poisoned);
const mattFixed = repaired.people.find((p) => p.id === KNOWN_IDS.matthew);
const fixedChart = computeChart(mattFixed);
const sunFromDate = computeChart({ ...mattFixed, moonSign: undefined }).sun.sign;
ok = check(
  mattFixed.birthTime === '18:26' && mattFixed.birthPlace === 'Mount Isa' && mattFixed.moonSign === 'Pisces' && !mattFixed.importedChart && !fixedChart.imported && fixedChart.datetime === '1992-08-15T08:26:00.000Z' && fixedChart.moon.sign === 'Pisces' && fixedChart.sun.sign === sunFromDate && fixedChart.planets.Moon.given === true,
  'reload keeps Mount Isa clock and the named Pisces moon'
) && ok;
const expectMoon = {
  [KNOWN_IDS.finley]: 'Leo',
  [KNOWN_IDS.harlow]: 'Taurus',
  [KNOWN_IDS.amelia]: 'Gemini',
  [KNOWN_IDS.stephen]: 'Taurus',
};
for (const [id, sign] of Object.entries(expectMoon)) {
  const person = repaired.people.find((p) => p.id === id);
  const chart = computeChart(person);
  const dated = computeChart({ ...person, moonSign: undefined });
  ok = check(
    person.moonSign === sign && person.birthTime && chart.moon.sign === sign && chart.sun.sign === dated.sun.sign && chart.planets.Moon.given === true,
    `${person.name} reload keeps ${sign} moon and birth-date sun`
  ) && ok;
}
const jessFixed = repaired.people.find((p) => p.id === KNOWN_IDS.jess);
const kimFixed = repaired.people.find((p) => p.id === KNOWN_IDS.kimberly);
ok = check(!jessFixed.moonSign && jessFixed.birthTime === '13:43' && !computeChart(jessFixed).planets.Moon.given, 'reload does not name Jess a moon') && ok;
ok = check(!kimFixed.moonSign && kimFixed.birthTime === '11:41' && kimFixed.birthPlace === 'Melbourne', 'reload does not change Kimberly') && ok;
const namedNoClock = {
  [KNOWN_IDS.colin]: 'Pisces',
  [KNOWN_IDS.wendy]: 'Cancer',
};
for (const [id, sign] of Object.entries(namedNoClock)) {
  const person = repaired.people.find((p) => p.id === id);
  const chart = computeChart(person);
  const dated = computeChart({ ...person, moonSign: undefined, importedChart: undefined });
  const noon = computeChart({ ...person, moonSign: undefined });
  ok = check(
    person.moonSign === sign && person.birthTime === '' && chart.moon.sign === sign && chart.sun.sign === dated.sun.sign && chart.planets.Moon.given === true && chart.moon.exact === true && (noon.moon.sign !== sign || noon.planets.Moon.given !== true),
    `${person.name} reload keeps ${sign} moon over the noon calculation and invents no time`
  ) && ok;
}
ok = check(!mergeKnownFamily(repaired.people).changed, 'merge after moon repair is a no-op') && ok;

if (!ok) process.exit(1);
console.log('\nKnown-family merge verified.');
