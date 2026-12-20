// Abyss natal wheel checks: colours, tour order, markup, and the opening person.
import { PLANET_COLORS, tourStops, assignLanes, travelArc, withOuterPlanets, withCalculatedMoon, abyssWheelHtml } from '../src/abyss-wheel.js';
import { natalBodies, natalAspects } from '../src/aspects.js';
import { biWheelHtml } from '../src/wheel.js';
import { homeNatalId, KNOWN_IDS } from '../src/known-family.js';
import { sampleFamily } from '../src/sample-family.js';

let ok = true;
const check = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) ok = false; };

const TEN = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const colours = TEN.map((name) => PLANET_COLORS[name]);
check(colours.every((c) => /^#[0-9a-f]{6}$/.test(c || '')), 'All ten bodies have a colour');
check(new Set(colours).size === 10, 'No two bodies share a colour');

const timed = { name: 'Test Person', birthDate: '1991-11-20', birthPrecision: 'day', birthTime: '11:41', birthZone: 'Australia/Melbourne', birthPlace: 'Melbourne' };
const nat = natalBodies(timed);
const full = withOuterPlanets(timed, nat.chart);
check(Object.keys(nat.chart.planets).length === 7, 'A computed chart still carries Sun to Saturn only');
check(full.added.join(',') === 'Uranus,Neptune,Pluto' && Object.keys(full.chart.planets).length === 10, 'The abyss chart adds Uranus, Neptune, Pluto for the same birth moment');
check(TEN.slice(0, 7).every((name) => full.chart.planets[name] === nat.chart.planets[name]), 'Sun to Saturn are the positions already on the chart');
const imported = { imported: true, planets: { Sun: { longitude: 100 }, Mars: { longitude: 40 } }, rising: { sign: null } };
check(withOuterPlanets(timed, imported).chart === imported && withOuterPlanets(timed, imported).added.length === 0, 'An imported chart is left as it came');

const stops = tourStops(full.chart);
check(stops.length === 10 && new Set(stops.map((s) => s.name)).size === 10, 'The tour visits each drawn body once');
check(stops[0].name === 'Sun', 'The tour starts at the Sun');
const arcs = stops.map((s, i) => travelArc(s.lon, stops[(i + 1) % stops.length].lon));
check(Math.abs(arcs.reduce((a, b) => a + b, 0) - 360) < 1e-6, 'One lap is one counterclockwise turn through the zodiac');
check(travelArc(350, 10) === 20 && travelArc(10, 350) === 340, 'Arcs run forward through 0° Aries');

const partial = { planets: { Mars: { longitude: 200 }, Moon: { longitude: 20 }, Venus: { longitude: 'x' } }, rising: { sign: null } };
check(tourStops(partial).map((s) => s.name).join(',') === 'Moon,Mars', 'Missing bodies are skipped; without a Sun the tour starts at the first body');
check(tourStops({ planets: {} }).length === 0 && tourStops(null).length === 0, 'A chart with no bodies has an empty tour');

const lanes = assignLanes(stops);
const clash = lanes.some((a, i) => lanes.some((b, j) => {
  if (j <= i || a.r !== b.r) return false;
  const d = Math.abs(a.lon - b.lon) % 360;
  return (Math.min(d, 360 - d) * Math.PI / 180) * a.r < 22;
}));
check(!clash, 'Neighbouring planets do not sit on top of each other');

const aspects = natalAspects(nat.bodies);
const html = abyssWheelHtml({ name: '<b>Ada</b> "Q" Person' }, full.chart, { aspects });
const bodyGroups = html.match(/class="abyss-body"/g) || [];
check(bodyGroups.length === stops.length, `One planet group per stop (${bodyGroups.length})`);
check(stops.every((s, i) => html.includes(`data-body="${s.name}" data-stop="${i}"`)), 'Planet groups carry the tour order');
check(TEN.every((name) => html.includes(`--glow:${PLANET_COLORS[name]}`)), 'Each planet carries its own colour');
check(/<svg class="biwheel abyss-svg" viewBox="0 0 680 680"/.test(html), 'The drawing keeps the biwheel class and the 680 view box');
check(!html.includes('<b>Ada</b>') && html.includes('&lt;b&gt;Ada&lt;/b&gt;'), "The person's name is escaped");
check((html.match(/class="asp-hit"/g) || []).length === aspects.length && aspects.every((a, i) => html.includes(`data-asp="${i}" data-a="${a.a}" data-b="${a.b}"`)), 'Aspect lines keep their index and name both ends');
check(html.includes('class="abyss-rising"'), 'A rising from a known birthplace is drawn');
check(!html.includes('data-body="Ascendant"'), 'The Ascendant is not a tour stop');

const untimed = { name: 'No Clock', birthDate: '1957-05-22', birthPrecision: 'day', birthTime: '' };
const natU = natalBodies(untimed);
const htmlU = abyssWheelHtml(untimed, withOuterPlanets(untimed, natU.chart).chart, {});
check(!htmlU.includes('class="abyss-rising"') && htmlU.includes('rising omitted (birth time unknown)'), 'No birth time: no rising line, and the note says so');
check(/data-body="Moon"[^>]*data-place="about /.test(htmlU) && /class="abyss-glyph"[^>]*>[^<]*~<\/text>/.test(htmlU), 'A noon-assumed Moon keeps its ~ mark');
const empty = abyssWheelHtml({ name: 'Nobody' }, { planets: {}, rising: { sign: null } }, {});
check(!empty.includes('class="abyss-body"') && !empty.includes('data-abyss-act') && empty.includes('No planets on this chart to light.'), 'A chart with no bodies draws no stops and no controls');

const named = { name: 'Named Moon', birthDate: '1992-08-15', birthPrecision: 'day', birthTime: '18:26', birthPlace: 'Mount Isa', birthZone: 'Australia/Brisbane', moonSign: 'Pisces' };
const natN = natalBodies(named);
const moonBody = natN.bodies.find((b) => b.name === 'Moon');
const fixed = withCalculatedMoon(natN.chart, natN.bodies);
check(natN.chart.planets.Moon.given && natN.chart.planets.Moon.longitude === 345, 'A named Moon still sits at its placeholder degree on the chart itself');
check(fixed.planets.Moon.longitude === moonBody.lon && fixed.planets.Moon.sign === 'Pisces' && !fixed.planets.Moon.given, 'With a birth time, the abyss wheel draws a named Moon at its calculated degree in the same sign');
const htmlN = abyssWheelHtml(named, withOuterPlanets(named, fixed).chart, { aspects: natalAspects(natN.bodies) });
check(htmlN.includes(`data-body="Moon"`) && htmlN.includes(`data-lon="${moonBody.lon.toFixed(3)}"`) && /data-body="Moon"[^>]*data-place="13° Pisces"/.test(htmlN), 'The Moon stop and its aspect lines share one longitude');
const wrongSign = { planets: { Moon: { longitude: 345, sign: 'Pisces', degree: 15, given: true } } };
check(withCalculatedMoon(wrongSign, [{ name: 'Moon', lon: 10 }]) === wrongSign, 'A calculated Moon in another sign does not move a named Moon');
check(withCalculatedMoon(natU.chart, natU.bodies) === natU.chart && withCalculatedMoon(nat.chart, nat.bodies) === nat.chart, 'Charts without a named Moon, or without a birth time, are left alone');

const classic = biWheelHtml(timed, null, nat.chart, null, { single: true, aspects, outerTag: 'natal' });
check(classic.includes('class="biwheel"') && !classic.includes('abyss'), 'The classic wheel is still its own drawing');

check(homeNatalId([{ id: 'x' }, { id: KNOWN_IDS.kimberly }]) === KNOWN_IDS.kimberly, 'Natal opens on the home person when she is in the book');
check(homeNatalId([{ id: 'x' }]) === null && homeNatalId([]) === null, 'Natal opens empty when she is not in the book');
check(homeNatalId(sampleFamily()) === null, 'Natal opens empty on the sample family');

if (!ok) {
  console.error('Abyss wheel tests failed.');
  process.exit(1);
}
console.log('Abyss wheel tests passed.');
