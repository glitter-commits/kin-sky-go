// Placidus house checks. Reference cusps are from the Swiss Ephemeris (swe_houses, system P).
import { natalHouses, placidusCusps, houseOf, HOUSE_SYSTEM } from '../src/houses.js';
import { computeChart, zonedCivilToUtc } from '../src/astrology.js';
import { natalBodies, natalAspects } from '../src/aspects.js';
import { abyssWheelHtml, withOuterPlanets, withCalculatedMoon } from '../src/abyss-wheel.js';

let ok = true;
const check = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) ok = false; };
const off = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const worst = (mine, ref) => Math.max(...mine.map((v, i) => off(v, ref[i])));

const south = { name: 'South Birth', birthDate: '1991-11-20', birthPrecision: 'day', birthTime: '11:41', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne' };
const north = { name: 'North Birth', birthDate: '1996-07-23', birthPrecision: 'day', birthTime: '13:43', birthZone: 'America/New_York', birthPlace: 'Long Branch, New Jersey' };
const SOUTH_REF = [314.55, 336.74, 3.68, 36.07, 71.44, 105.03, 134.55, 156.74, 183.68, 216.07, 251.44, 285.03];
const NORTH_REF = [214.46, 243.03, 275.83, 311.04, 344.02, 11.80, 34.46, 63.03, 95.83, 131.04, 164.02, 191.80];
const OSLO_REF = [76.30, 91.00, 103.16, 116.77, 136.56, 177.41, 256.30, 271.00, 283.16, 296.77, 316.56, 357.41];

const hs = natalHouses(south);
const hn = natalHouses(north);
check(hs.cusps?.length === 12 && worst(hs.cusps, SOUTH_REF) < 0.02, `Southern birth matches the reference cusps (worst ${worst(hs.cusps, SOUTH_REF).toFixed(3)}°)`);
check(hn.cusps?.length === 12 && worst(hn.cusps, NORTH_REF) < 0.02, `Northern birth matches the reference cusps (worst ${worst(hn.cusps, NORTH_REF).toFixed(3)}°)`);
const oslo = placidusCusps(zonedCivilToUtc(2001, 6, 21, 3, 15, 'Europe/Oslo'), 59.91, 10.75);
check(worst(oslo, OSLO_REF) < 0.02, `A 60°N birth with very uneven houses matches the reference (worst ${worst(oslo, OSLO_REF).toFixed(3)}°)`);
check(hs.system === HOUSE_SYSTEM && HOUSE_SYSTEM === 'Placidus', 'The house system is named');
check(off(hs.cusps[0], computeChart(south).rising.longitude) < 1e-9 && hs.asc === hs.cusps[0], 'Cusp 1 is the Rising already on the chart');
check(hs.mc === hs.cusps[9], 'Cusp 10 is the Midheaven');
check([0, 1, 2, 3, 4, 5].every((i) => off(hs.cusps[i] + 180, hs.cusps[i + 6]) < 1e-9), 'Opposite cusps are 180° apart');
check(placidusCusps(zonedCivilToUtc(2001, 6, 21, 3, 15, 'Europe/Oslo'), 78, 15) === null, 'Inside the polar circle there are no Placidus houses');

check(houseOf(hs.cusps, 237.19) === 10 && houseOf(hs.cusps, 31.66) === 3 && houseOf(hs.cusps, 301.9) === 12, 'Planets fall in the right houses (Sun 10th, Moon 3rd, Saturn 12th)');
check(houseOf(hs.cusps, hs.cusps[0]) === 1 && houseOf(hs.cusps, hs.cusps[0] - 0.01) === 12, 'A house starts on its cusp');
check(houseOf(hn.cusps, 5) === 5 && houseOf(hn.cusps, 355) === 5, 'A house that spans 0° Aries holds both sides of it');
const all = new Set();
for (let lon = 0; lon < 360; lon += 0.5) all.add(houseOf(hn.cusps, lon));
check(all.size === 12 && !all.has(null), 'Every longitude is in exactly one of twelve houses');

check(natalHouses({ ...south, birthTime: '' }).cusps === null && /birth time unknown/.test(natalHouses({ ...south, birthTime: '' }).reason), 'No birth time: no houses');
check(natalHouses({ ...south, birthPlace: 'Somewhere Unlisted' }).cusps === null, 'A birthplace without coordinates: no houses');
check(natalHouses({ ...south, birthZone: '' }).cusps === null, 'No known zone: no houses');
check(natalHouses({ name: 'Year Only', birthDate: '1898', birthPrecision: 'year' }).cusps === null, 'No full birth day: no houses');

const nat = natalBodies(south);
const chart = withOuterPlanets(south, withCalculatedMoon(nat.chart, nat.bodies)).chart;
const html = abyssWheelHtml(south, chart, { aspects: natalAspects(nat.bodies), houses: hs });
const num = (re) => Number((html.match(re) || [])[1]);
check(html.includes(`data-rot="${hs.asc.toFixed(4)}"`), 'The wheel is turned by the Ascendant');
check(Math.abs(num(/class="abyss-angle-label" x="([\d.]+)" y="[\d.]+"[^>]*>AC</) - 21) < 0.2 && Math.abs(num(/class="abyss-angle-label" x="[\d.]+" y="([\d.]+)"[^>]*>AC</) - 340) < 0.2, 'AC sits at the left of the wheel');
check(Math.abs(num(/class="abyss-angle-label" x="([\d.]+)" y="[\d.]+"[^>]*>DC</) - 659) < 0.2, 'DC sits at the right of the wheel');
check(num(/class="abyss-angle-label" x="[\d.]+" y="([\d.]+)"[^>]*>MC</) < 60 && num(/class="abyss-angle-label" x="[\d.]+" y="([\d.]+)"[^>]*>IC</) > 620, 'MC is in the upper half and IC in the lower half');
check((html.match(/class="abyss-cusp/g) || []).length === 12 && (html.match(/class="abyss-house-num"/g) || []).length === 12, 'Twelve cusps and twelve house numbers are drawn');
check(/data-body="Sun"[^>]*data-house="10"[^>]*aria-label="Sun, 27° Scorpio, 10th house"/.test(html), 'Each planet carries its house');
check(!html.includes('class="abyss-rising"') && html.includes('Placidus houses, Ascendant at the left'), 'The angles replace the single rising line, and the caption says how the wheel is turned');

const natT = natalBodies({ ...south, birthTime: '' });
const plain = abyssWheelHtml({ ...south, birthTime: '' }, natT.chart, { houses: natalHouses({ ...south, birthTime: '' }) });
check(plain.includes('data-rot="0.0000"') && !plain.includes('abyss-cusp') && plain.includes('0° Aries at the left'), 'Without houses the wheel keeps 0° Aries at the left');
check(plain.includes('houses not drawn (birth time unknown)') && /data-body="Sun"[^>]*data-house=""/.test(plain), 'Without houses the note says why and no planet is given a house');

if (!ok) {
  console.error('House tests failed.');
  process.exit(1);
}
console.log('House tests passed.');
