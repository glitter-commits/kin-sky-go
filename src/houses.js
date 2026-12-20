/**
 * Placidus house cusps for a birth with a recorded time, a known zone, and a
 * birthplace the app has coordinates for. Nothing is guessed: without all
 * three there are no houses.
 */

import { approximateAscendant, birthDateTime, isChartable, meridianFrame, normLon, placeCoords } from './astrology.js';

export const HOUSE_SYSTEM = 'Placidus';

const RAD = Math.PI / 180;

function eclipticFromRa(ra, eps) {
  return normLon(Math.atan2(Math.sin(ra), Math.cos(eps) * Math.cos(ra)) / RAD);
}

/**
 * An intermediate Placidus cusp. offsetDeg is the cusp's right ascension past
 * the meridian before the ascensional difference is applied; fraction is the
 * share of that difference the cusp takes.
 */
function placidusCusp(ramc, eps, lat, offsetDeg, fraction) {
  let ra = ramc + offsetDeg * RAD;
  for (let i = 0; i < 60; i += 1) {
    const decl = Math.atan(Math.tan(eps) * Math.sin(ra));
    const x = Math.tan(lat) * Math.tan(decl);
    if (!(Math.abs(x) <= 1)) return null;
    const next = ramc + offsetDeg * RAD + fraction * Math.asin(x);
    const moved = Math.abs(next - ra);
    ra = next;
    if (moved < 1e-12) break;
  }
  return eclipticFromRa(ra, eps);
}

/**
 * Twelve cusps as ecliptic longitudes, house 1 first, or null where Placidus
 * has no answer (inside the polar circles).
 */
export function placidusCusps(date, latDeg, lonDeg) {
  const { ramc, eps } = meridianFrame(date, lonDeg);
  const lat = latDeg * RAD;
  const asc = approximateAscendant(date, latDeg, lonDeg);
  const mc = eclipticFromRa(ramc, eps);
  const c11 = placidusCusp(ramc, eps, lat, 30, 1 / 3);
  const c12 = placidusCusp(ramc, eps, lat, 60, 2 / 3);
  const c2 = placidusCusp(ramc, eps, lat, 120, 2 / 3);
  const c3 = placidusCusp(ramc, eps, lat, 150, 1 / 3);
  const cusps = [asc, c2, c3, mc + 180, c11 + 180, c12 + 180, asc + 180, c2 + 180, c3 + 180, mc, c11, c12];
  if ([c11, c12, c2, c3].some((v) => v == null) || cusps.some((v) => !Number.isFinite(v))) return null;
  return cusps.map(normLon);
}

/** House number, 1 to 12, for an ecliptic longitude. */
export function houseOf(cusps, lon) {
  for (let i = 0; i < 12; i += 1) {
    const span = normLon(cusps[(i + 1) % 12] - cusps[i]);
    if (normLon(lon - cusps[i]) < span) return i + 1;
  }
  return null;
}

/**
 * Houses for a person, or null with the reason they cannot be drawn.
 * Returns { cusps, asc, mc, system, place } or { cusps: null, reason }.
 */
export function natalHouses(person) {
  if (!isChartable(person)) return { cusps: null, reason: 'a full birth day is needed' };
  if (!String(person?.birthTime || '').trim()) return { cusps: null, reason: 'birth time unknown' };
  const { date, timeAssumed, zone } = birthDateTime(person);
  const where = zone ? placeCoords(person.birthPlace) : null;
  if (timeAssumed || !where || Number.isNaN(date.getTime())) {
    return { cusps: null, reason: 'the birthplace has no coordinates in the app' };
  }
  const cusps = placidusCusps(date, where.lat, where.lon);
  if (!cusps) return { cusps: null, reason: `${HOUSE_SYSTEM} houses cannot be worked out this close to the pole` };
  return { cusps, asc: cusps[0], mc: cusps[9], system: HOUSE_SYSTEM, place: where.label };
}
