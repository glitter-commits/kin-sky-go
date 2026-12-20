// Aspect detection checks.
import { natalBodies, natalAspects, synastryAspects, transitAspects, separation, matchAspect, orbFor, formatOrb } from '../src/aspects.js';
import { readingFor, hasHandWritten, synastryDirectional, synastryPairText, aspectMeaning, SYNASTRY_DIRECTIONAL } from '../src/delineations.js';
let ok = true;
const check = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) ok = false; };
const stephen = { name: 'Stephen Corke', birthDate: '1960-01-08', birthPrecision: 'day', birthTime: '09:03', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne', moonSign: 'Taurus' };
const kim = { name: 'Kimberly Corke', birthDate: '1991-11-20', birthPrecision: 'day', birthTime: '11:41', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne' };
const colin = { name: 'Colin Lloyd', birthDate: '1957-05-22', birthPrecision: 'day', birthTime: '', moonSign: 'Pisces' };
const S = natalBodies(stephen); const K = natalBodies(kim); const C = natalBodies(colin);
const sm = S.bodies.find((b) => b.name === 'Moon'); const km = K.bodies.find((b) => b.name === 'Moon');
check(sm && Math.abs(sm.lon - 40.85) < 0.2, `Stephen Moon ~10°51′ Taurus (${sm && formatOrb(sm.lon - 30)})`);
check(km && km.lon >= 30 && km.lon < 32.5, `Kimberly Moon ~1°40′ Taurus (${km && formatOrb(km.lon - 30)})`);
const sep = separation(sm.lon, km.lon);
check(Math.abs(sep - 9.18) < 0.2, `Moon-Moon separation ${formatOrb(sep)} (about 9°11′)`);
const syn = synastryAspects(S.bodies, K.bodies);
check(!syn.some((a) => a.a === 'Moon' && a.b === 'Moon'), 'Stephen Moon / Kimberly Moon (9°11′) is NOT a conjunction at the 8° synastry luminary orb');
check(matchAspect(7.9, 8)?.key === 'conjunction' && matchAspect(8.1, 8) === null, 'Orb edge: 7.9° in, 8.1° out');
const orbCases = [
  ['natal', 'Sun', 'Mars', 'conjunction', 10], ['natal', 'Sun', 'Mars', 'opposition', 10], ['natal', 'Moon', 'Venus', 'square', 8], ['natal', 'Moon', 'Venus', 'trine', 8], ['natal', 'Sun', 'Saturn', 'sextile', 6],
  ['natal', 'Venus', 'Mars', 'conjunction', 7], ['natal', 'Venus', 'Jupiter', 'square', 6], ['natal', 'Mars', 'Saturn', 'sextile', 4],
  ['natal', 'Uranus', 'Pluto', 'conjunction', 5], ['natal', 'Neptune', 'Pluto', 'trine', 5], ['natal', 'Uranus', 'Neptune', 'sextile', 3], ['natal', 'Venus', 'Pluto', 'conjunction', 7],
  ['natal', 'Ascendant', 'Pluto', 'conjunction', 6], ['natal', 'Ascendant', 'Neptune', 'square', 5], ['natal', 'Ascendant', 'Uranus', 'sextile', 4], ['natal', 'Sun', 'Ascendant', 'conjunction', 10],
  ['synastry', 'Sun', 'Venus', 'conjunction', 8], ['synastry', 'Venus', 'Moon', 'trine', 7], ['synastry', 'Moon', 'Saturn', 'sextile', 5],
  ['synastry', 'Venus', 'Mars', 'opposition', 6], ['synastry', 'Mars', 'Saturn', 'square', 5], ['synastry', 'Venus', 'Jupiter', 'sextile', 4], ['synastry', 'Ascendant', 'Mars', 'conjunction', 6],
  ['transit', 'Moon', 'Sun', 'conjunction', 1], ['transit', 'Moon', 'Venus', 'sextile', 1], ['transit', 'Mars', 'Sun', 'square', 2], ['transit', 'Venus', 'Saturn', 'sextile', 1],
  ['transit', 'Jupiter', 'Sun', 'opposition', 2], ['transit', 'Saturn', 'Venus', 'sextile', 1.5], ['transit', 'Pluto', 'Sun', 'conjunction', 1.5], ['transit', 'Neptune', 'Mars', 'sextile', 1],
  ['transit', 'Saturn', 'Moon', 'square', 1], ['transit', 'Pluto', 'Saturn', 'trine', 1.5],
];
const badOrbs = orbCases.filter(([m, a, b, k, want]) => orbFor(m, a, b, k) !== want).map(([m, a, b, k, want]) => `${m} ${a}-${b} ${k} got ${orbFor(m, a, b, k)} want ${want}`);
check(badOrbs.length === 0, `Aspect-dependent orb table (${orbCases.length} cases) ${badOrbs.join('; ')}`);
check(orbFor('transit', 'Mars', 'Jupiter', 'square') === orbFor('transit', 'Mars', 'Pluto', 'square'), 'Transit orb keys on the moving planet');
const fn = (k) => orbFor('natal', 'Venus', 'Mars', k);
check(matchAspect(65, fn) === null && matchAspect(63.9, fn)?.key === 'sextile' && matchAspect(6.9, fn)?.key === 'conjunction' && matchAspect(96.1, fn) === null, 'Per-aspect orb edges (sextile 4°, conjunction 7°, square 6°)');
check(matchAspect(118, 8)?.key === 'trine' && matchAspect(93, 6)?.key === 'square' && matchAspect(61, 6)?.key === 'sextile' && matchAspect(175, 8)?.key === 'opposition', 'Aspect types');
check(!C.bodies.some((b) => b.name === 'Moon') && !C.bodies.some((b) => b.name === 'Ascendant'), 'Colin: no time, so no Moon or Ascendant aspects');
check(K.bodies.some((b) => b.name === 'Ascendant'), 'Kimberly: real Rising gives Ascendant');
const nat = natalAspects(K.bodies);
check(nat.every((a, i) => i === 0 || nat[i - 1].orb <= a.orb), 'Natal list sorted by tightness');
check(nat.some((a) => a.a === 'Moon' && a.b === 'Saturn' && a.aspect === 'square'), 'Kimberly Moon square Saturn found');
const tr = transitAspects(new Date('2026-11-02T00:00:00Z'), K.bodies);
check(tr.every((a) => a.orb <= orbFor('transit', a.a, a.b, a.aspect)), `Transit orbs respected (${tr.length} found)`);
check(syn.every((a) => a.orb <= orbFor('synastry', a.a, a.b, a.aspect)) && nat.every((a) => a.orb <= orbFor('natal', a.a, a.b, a.aspect)), 'Natal and synastry orbs respected per aspect');
const text = readingFor(syn[0], { mode: 'synastry', nameA: 'Stephen', nameB: 'Kimberly' });
check(text.includes('Stephen') && text.includes('Kimberly') && !text.includes('—') && !/\{who|\{whose/.test(text), 'Synastry reading uses first names, no em dash or tokens');
// Directional synastry lookup.
const ms = { mode: 'synastry', a: 'Moon', b: 'Saturn', aspect: 'square' };
const sm2 = { mode: 'synastry', a: 'Saturn', b: 'Moon', aspect: 'square' };
const ctxSK = { mode: 'synastry', nameA: 'Stephen', nameB: 'Kimberly' };
const r1 = readingFor(ms, ctxSK); const r2 = readingFor(sm2, ctxSK);
check(r1.includes('Stephen may sometimes feel Kimberly is reserved or critical just when Stephen wants comfort.'), 'Moon>Saturn hard uses a>b text with A = first person');
check(r2.includes("Stephen's sense of duty can land on Kimberly's feelings as restraint or judgement"), 'Saturn>Moon hard uses its own a>b text');
check(readingFor({ ...ms, aspect: 'trine' }, ctxSK).includes("Kimberly gives Stephen's feelings a steady place to land.") && readingFor({ ...ms, aspect: 'sextile' }, ctxSK).includes('steady place to land') && readingFor({ ...ms, aspect: 'opposition' }, ctxSK).includes('reserved or critical'), 'Families: trine/sextile soft, square/opposition hard');
check(synastryDirectional('Sun', 'Moon', 'conjunction')?.swapped === false && synastryDirectional('Moon', 'Sun', 'conjunction')?.swapped === true && !SYNASTRY_DIRECTIONAL['Moon>Sun'].conj, 'Moon>Sun conj misses, so the reversed Sun>Moon key is used');
const swapText = synastryPairText('Moon', 'Sun', 'conjunction', 'Stephen', 'Kimberly');
check(swapText === "Kimberly's and Stephen's core selves and emotional instincts merge. There is often a strong sense of recognition and belonging here.", `Reversed key swaps names (${swapText})`);
const conjBlend = synastryPairText('Venus', 'Mars', 'conjunction', 'Stephen', 'Kimberly');
check(conjBlend.includes('Chemistry here feels natural') && conjBlend.includes('There is a strong spark'), 'Conjunction without conj text blends soft and hard');
const gen = readingFor({ mode: 'synastry', a: 'Jupiter', b: 'Uranus', aspect: 'trine' }, ctxSK);
check(gen.includes("Stephen's growth touches Kimberly's change, so each of you feels this theme in how you relate.") && !gen.includes('This contact links'), 'No directional text: generic synastry fallback');
check(r1.endsWith('This is one thread in your connection, and how you both handle it matters more than the aspect itself.') && !r1.includes('not a fixed fate'), 'Synastry closing line');
check(readingFor({ mode: 'natal', a: 'Sun', b: 'Moon', aspect: 'trine' }).includes('tend to agree') && readingFor({ mode: 'natal', a: 'Sun', b: 'Moon', aspect: 'square' }).includes('pull in different directions'), 'Natal Sun-Moon soft/hard split');
check(readingFor({ mode: 'natal', a: 'Jupiter', b: 'Saturn', aspect: 'square' }).includes('Many people born around the same time') && !readingFor({ mode: 'transit', a: 'Jupiter', b: 'Saturn', aspect: 'square' }).includes('Many people born'), 'Jupiter-Saturn generational note natal only');
check(readingFor({ mode: 'natal', a: 'Mercury', b: 'Uranus', aspect: 'trine' }).includes('This contact links thinking with change: the mind') && readingFor({ mode: 'natal', a: 'Mercury', b: 'Uranus', aspect: 'trine' }).includes('In your experience, each colours the other.'), 'Natal fallback text');
check(aspectMeaning('sextile', ctxSK).includes('Stephen and Kimberly') && !/\byour\b/.test(aspectMeaning('sextile', ctxSK)) && aspectMeaning('sextile', { mode: 'natal' }).includes('you make'), 'aspectMeaning has no hardcoded your in synastry');
const allText = JSON.stringify(SYNASTRY_DIRECTIONAL) + r1 + r2 + gen;
check(!allText.includes('—'), 'No em dashes in synastry copy');
const pairs = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Ascendant'];
let missing = [];
for (let i = 0; i < pairs.length; i += 1) {
  for (let j = i + 1; j < pairs.length; j += 1) if (!hasHandWritten(pairs[i], pairs[j])) missing.push(`${pairs[i]}-${pairs[j]}`);
  for (const x of ['Jupiter', 'Saturn']) if (!hasHandWritten(pairs[i], x)) missing.push(`${pairs[i]}-${x}`);
}
check(missing.length === 0, `Hand-written readings for all required pairs ${missing.join(', ')}`);
if (!ok) { console.error('Aspect tests FAILED'); process.exit(1); }
console.log('Aspect tests passed.');
