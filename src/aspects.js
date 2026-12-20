/**
 * Aspect detection for natal, synastry, and transit charts.
 * Uses the geocentric tropical longitudes from astrology.js. Nothing is guessed:
 * the Moon needs a real birth time (a named Moon keeps its degree only when the
 * computed Moon is in the same sign), and the Ascendant needs a real Rising
 * computed from a known birthplace.
 */
import { computeChart, eclipticLongitude, signFromLongitude, degreeInSign } from './astrology.js';

export const ASPECTS = [
  { key: 'conjunction', name: 'conjunction', angle: 0, glyph: '☌' },
  { key: 'sextile', name: 'sextile', angle: 60, glyph: '⚹' },
  { key: 'square', name: 'square', angle: 90, glyph: '□' },
  { key: 'trine', name: 'trine', angle: 120, glyph: '△' },
  { key: 'opposition', name: 'opposition', angle: 180, glyph: '☍' },
];

export const BODY_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Ascendant'];
const LUMINARIES = new Set(['Sun', 'Moon']);
export const TRANSIT_BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

function norm(lon) {
  return ((lon % 360) + 360) % 360;
}

/** Shortest angular distance, 0..180. */
export function separation(a, b) {
  const d = Math.abs(norm(a) - norm(b));
  return d > 180 ? 360 - d : d;
}

// Orb tables per aspect: [conjunction/opposition, square/trine, sextile].
const ORB_TABLE = {
  natal: { luminary: [10, 8, 6], personal: [7, 6, 4], outer: [5, 5, 3], angle: [6, 5, 4] },
  synastry: { luminary: [8, 7, 5], other: [6, 5, 4], angle: [6, 5, 4] },
  transit: { Moon: [1, 1, 1], fast: [2, 2, 1], social: [2, 2, 1.5], outer: [1.5, 1.5, 1] },
};
const OUTERS = new Set(['Uranus', 'Neptune', 'Pluto']);

function orbColumn(aspectKey) {
  if (aspectKey === 'sextile') return 2;
  if (aspectKey === 'square' || aspectKey === 'trine') return 1;
  return 0; // conjunction, opposition
}

function bodyRow(mode, body) {
  const t = ORB_TABLE[mode];
  if (mode === 'transit') {
    if (body === 'Moon') return t.Moon;
    if (body === 'Jupiter' || body === 'Saturn') return t.social;
    if (OUTERS.has(body)) return t.outer;
    return t.fast;
  }
  if (LUMINARIES.has(body)) return t.luminary;
  if (body === 'Ascendant') return t.angle;
  if (mode === 'synastry') return t.other;
  return OUTERS.has(body) ? t.outer : t.personal;
}

/**
 * Orb in degrees for a pair, chart type and aspect.
 * Natal and synastry use the larger orb class of the two bodies.
 * Transits key on the moving planet (bodyA); a natal Moon target also gets 1°.
 */
export function orbFor(mode, bodyA, bodyB, aspectKey = 'conjunction') {
  const col = orbColumn(aspectKey);
  if (mode === 'transit') {
    const orb = bodyRow('transit', bodyA)[col];
    return bodyB === 'Moon' ? Math.min(orb, 1) : orb;
  }
  const m = mode === 'synastry' ? 'synastry' : 'natal';
  return Math.max(bodyRow(m, bodyA)[col], bodyRow(m, bodyB)[col]);
}

/** Orb function for matchAspect: aspect key -> orb. */
export function orbsFor(mode, bodyA, bodyB) {
  return (aspectKey) => orbFor(mode, bodyA, bodyB, aspectKey);
}

/** "2°14′" from decimal degrees. */
export function formatOrb(deg) {
  let d = Math.floor(deg);
  let m = Math.round((deg - d) * 60);
  if (m === 60) { d += 1; m = 0; }
  return `${d}°${String(m).padStart(2, '0')}′`;
}

/** The aspect a separation falls into, or null. orb is a number or a function of the aspect key. */
export function matchAspect(sep, orb) {
  let best = null;
  for (const asp of ASPECTS) {
    const off = Math.abs(sep - asp.angle);
    const limit = typeof orb === 'function' ? orb(asp.key) : orb;
    if (off <= limit && (!best || off < best.orb)) best = { ...asp, orb: off };
  }
  return best;
}

/**
 * Natal body positions usable for aspects, with honest flags.
 * Returns { bodies: [{name, lon}], notes: [] }.
 */
export function natalBodies(person) {
  const notes = [];
  const chart = computeChart(person);
  if (!chart) return { bodies: [], notes: ['No chart: a full birth day is needed.'], chart: null };
  const hasTime = !!String(person?.birthTime || '').trim();
  // Computed positions without the named Moon, so the Moon degree is real when a time exists.
  const raw = person?.moonSign ? computeChart({ ...person, moonSign: undefined }) : chart;
  const bodies = [];
  for (const name of BODY_ORDER) {
    if (name === 'Ascendant' || name === 'Moon') continue;
    const lon = Number(chart.planets?.[name]?.longitude);
    if (Number.isFinite(lon)) bodies.push({ name, lon: norm(lon) });
  }
  const rawMoon = raw?.planets?.Moon;
  const rawLon = Number(rawMoon?.longitude);
  const givenSign = chart.planets?.Moon?.given ? chart.planets.Moon.sign : null;
  if (!hasTime) {
    notes.push('Moon aspects left out: no recorded birth time, so the Moon degree is not known.');
  } else if (!Number.isFinite(rawLon) || rawMoon?.given) {
    notes.push('Moon aspects left out: no calculated Moon degree.');
  } else if (givenSign && signFromLongitude(rawLon) !== givenSign) {
    notes.push(`Moon aspects left out: the named ${givenSign} Moon has no degree, and the calculated Moon is in another sign.`);
  } else {
    bodies.push({ name: 'Moon', lon: norm(rawLon) });
  }
  const rising = chart.rising;
  const realRising = hasTime && rising?.sign && Number.isFinite(Number(rising.longitude))
    && !/^Approximate/.test(String(rising.note || '')) && !chart.imported;
  if (realRising) bodies.push({ name: 'Ascendant', lon: norm(Number(rising.longitude)) });
  else if (hasTime) notes.push('Ascendant aspects left out: no Rising from a known birthplace.');
  bodies.sort((a, b) => BODY_ORDER.indexOf(a.name) - BODY_ORDER.indexOf(b.name));
  return { bodies, notes, chart };
}

/** Sky positions for a moment (Earth-based, tropical). */
export function skyBodies(date) {
  return TRANSIT_BODIES.map((name) => ({ name, lon: norm(eclipticLongitude(name, date)) }));
}

/** Chart-like object for the wheel from a body list. */
export function chartFromBodies(bodies) {
  const planets = {};
  let rising = null;
  for (const b of bodies) {
    const placement = { longitude: b.lon, sign: signFromLongitude(b.lon), degree: degreeInSign(b.lon) };
    if (b.name === 'Ascendant') rising = placement;
    else planets[b.name] = placement;
  }
  return { planets, rising };
}

function sortAspects(list) {
  return list.sort((a, b) => a.orb - b.orb);
}

export function natalAspects(bodies) {
  const out = [];
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const a = bodies[i];
      const b = bodies[j];
      const asp = matchAspect(separation(a.lon, b.lon), orbsFor('natal', a.name, b.name));
      if (asp) out.push({ mode: 'natal', a: a.name, b: b.name, lonA: a.lon, lonB: b.lon, aspect: asp.key, glyph: asp.glyph, angle: asp.angle, orb: asp.orb });
    }
  }
  return sortAspects(out);
}

/** A's bodies to B's bodies. */
export function synastryAspects(bodiesA, bodiesB) {
  const out = [];
  for (const a of bodiesA) {
    for (const b of bodiesB) {
      const asp = matchAspect(separation(a.lon, b.lon), orbsFor('synastry', a.name, b.name));
      if (asp) out.push({ mode: 'synastry', a: a.name, b: b.name, lonA: a.lon, lonB: b.lon, aspect: asp.key, glyph: asp.glyph, angle: asp.angle, orb: asp.orb });
    }
  }
  return sortAspects(out);
}

/** Transiting bodies (A) to natal bodies (B). Applying when the orb shrinks over the next hour. */
export function transitAspects(date, natal) {
  const sky = skyBodies(date);
  const later = new Date(date.getTime() + 3600 * 1000);
  const skyLater = Object.fromEntries(skyBodies(later).map((b) => [b.name, b.lon]));
  const out = [];
  for (const t of sky) {
    for (const n of natal) {
      const asp = matchAspect(separation(t.lon, n.lon), orbsFor('transit', t.name, n.name));
      if (!asp) continue;
      const orb = orbFor('transit', t.name, n.name, asp.key);
      const offLater = Math.abs(separation(skyLater[t.name], n.lon) - asp.angle);
      const speed = Math.abs(offLater - asp.orb) * 24; // degrees of orb change per day
      const applying = offLater < asp.orb;
      let timing = '';
      if (speed > 1e-6) {
        const days = applying ? asp.orb / speed : (orb - asp.orb) / speed;
        timing = applying ? `exact in about ${roughDays(days)}` : `fading over about ${roughDays(days)}`;
      }
      out.push({ mode: 'transit', a: t.name, b: n.name, lonA: t.lon, lonB: n.lon, aspect: asp.key, glyph: asp.glyph, angle: asp.angle, orb: asp.orb, applying, timing });
    }
  }
  return sortAspects(out);
}

function roughDays(days) {
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} hours`;
  if (days < 14) return `${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}
