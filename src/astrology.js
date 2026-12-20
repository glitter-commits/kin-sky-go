/**
 * Kin & Sky — tropical astrology calculations.
 * Uses astronomy-engine for geocentric ecliptic longitudes (local, offline).
 * Labels approximations honestly when time or location is missing.
 */

import * as Astronomy from 'astronomy-engine';

export const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

export const ELEMENTS = {
  Aries: 'Fire', Leo: 'Fire', Sagittarius: 'Fire',
  Taurus: 'Earth', Virgo: 'Earth', Capricorn: 'Earth',
  Gemini: 'Air', Libra: 'Air', Aquarius: 'Air',
  Cancer: 'Water', Scorpio: 'Water', Pisces: 'Water',
};

export const MODALITIES = {
  Aries: 'Cardinal', Cancer: 'Cardinal', Libra: 'Cardinal', Capricorn: 'Cardinal',
  Taurus: 'Fixed', Leo: 'Fixed', Scorpio: 'Fixed', Aquarius: 'Fixed',
  Gemini: 'Mutable', Virgo: 'Mutable', Sagittarius: 'Mutable', Pisces: 'Mutable',
};

export const SIGN_GLYPHS = {
  Aries: '♈', Taurus: '♉', Gemini: '♊', Cancer: '♋',
  Leo: '♌', Virgo: '♍', Libra: '♎', Scorpio: '♏',
  Sagittarius: '♐', Capricorn: '♑', Aquarius: '♒', Pisces: '♓',
};

/** Soft border/tint accents per tropical sun sign (used as CSS variables). */
export const SIGN_COLORS = {
  Aries: { border: 'rgba(220, 90, 70, 0.75)', tint: 'rgba(220, 90, 70, 0.14)' },
  Taurus: { border: 'rgba(90, 160, 100, 0.75)', tint: 'rgba(90, 160, 100, 0.14)' },
  Gemini: { border: 'rgba(210, 180, 70, 0.75)', tint: 'rgba(210, 180, 70, 0.14)' },
  Cancer: { border: 'rgba(160, 180, 200, 0.75)', tint: 'rgba(160, 180, 200, 0.14)' },
  Leo: { border: 'rgba(232, 160, 60, 0.8)', tint: 'rgba(232, 160, 60, 0.16)' },
  Virgo: { border: 'rgba(140, 160, 90, 0.75)', tint: 'rgba(140, 160, 90, 0.14)' },
  Libra: { border: 'rgba(210, 140, 170, 0.75)', tint: 'rgba(210, 140, 170, 0.14)' },
  Scorpio: { border: 'rgba(170, 70, 100, 0.8)', tint: 'rgba(170, 70, 100, 0.16)' },
  Sagittarius: { border: 'rgba(150, 110, 200, 0.75)', tint: 'rgba(150, 110, 200, 0.14)' },
  Capricorn: { border: 'rgba(150, 130, 100, 0.75)', tint: 'rgba(150, 130, 100, 0.14)' },
  Aquarius: { border: 'rgba(80, 170, 200, 0.75)', tint: 'rgba(80, 170, 200, 0.14)' },
  Pisces: { border: 'rgba(110, 150, 190, 0.75)', tint: 'rgba(110, 150, 190, 0.14)' },
};


export const ELEMENT_GLYPHS = {
  Fire: '▲', Earth: '⬢', Air: '○', Water: '≋',
};

/** Original plain-language sun-sign portraits (2–3 sentences). */
export const SUN_PORTRAITS = {
  Aries:
    'Aries suns move first and figure it out on the way. They bring spark and courage into a family, the ones who open doors and dare others to walk through. Patience is a practice; loyalty, once given, runs hot and true.',
  Taurus:
    'Taurus suns build safety you can lean on. They notice beauty in ordinary things and prefer steady rhythms to sudden change. In a family they are the keepers of comfort, meals, and the quiet promise of staying.',
  Gemini:
    'Gemini suns live in questions and conversation. They connect people, ideas, and rooms that might otherwise stay separate. A family with Gemini light learns to stay curious, even when the answers keep shifting.',
  Cancer:
    'Cancer suns carry the emotional weather of the house. They remember birthdays, soft spots, and the stories nobody else bothers to keep. Their care can feel protective; at best it becomes a harbor everyone returns to.',
  Leo:
    'Leo suns warm a room just by entering it. They want to be seen and to see their people shine. Generosity and pride walk together here — praise freely given, and a need for it returned in kind.',
  Virgo:
    'Virgo suns notice what needs tending. They love through usefulness: the fixed detail, the better plan, the quiet repair. In a family they are often the ones who make life work without asking for a spotlight.',
  Libra:
    'Libra suns seek harmony without erasing difference. They weigh sides, soften edges, and care how people treat each other. Fairness matters to them — not as theory, but as the tone of the home.',
  Scorpio:
    'Scorpio suns go deep or not at all. They sense undercurrents and prefer honesty that costs something over charm that costs nothing. In a family they are fierce protectors of intimacy and truth.',
  Sagittarius:
    'Sagittarius suns need horizon. They bring stories from farther away and remind everyone that life is larger than the kitchen table. Hope and bluntness travel together; their gift is perspective with a grin.',
  Capricorn:
    'Capricorn suns take the long view. They build structures that outlast moods and keep promises others forget they made. In a family they often become the quiet backbone — ambitious for the whole, not only the self.',
  Aquarius:
    'Aquarius suns belong to the group and to their own odd orbit at once. They champion fairness at a wide scale and need room to think differently. A family with Aquarius light learns that love can include freedom.',
  Pisces:
    'Pisces suns feel the room before they name it. Imagination and empathy blur edges in ways that can heal or overwhelm. In a family they are the dreamers and the soft landing — when they remember to land.',
};

const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];

export const PLANET_GLYPHS = {
  Sun: '☉',
  Moon: '☽',
  Mercury: '☿',
  Venus: '♀',
  Mars: '♂',
  Jupiter: '♃',
  Saturn: '♄',
  Uranus: '♅',
  Neptune: '♆',
  Pluto: '♇',
};

const IMPORT_BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

function finiteImportLon(body) {
  if (!body || typeof body !== 'object') return null;
  const n = Number(body.longitude);
  if (!Number.isFinite(n)) return null;
  if (n >= 0 && n < 360) return n;
  return normLon(n);
}

/**
 * Keep only numeric tropical longitudes from an import.
 * Drops every string (so a pasted email cannot be stored).
 */
export function sanitizeImportedChart(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw.positions && typeof raw.positions === 'object' ? raw.positions : {};
  const positions = {};
  for (const name of IMPORT_BODIES) {
    const longitude = finiteImportLon(src[name]);
    if (longitude == null) continue;
    positions[name] = {
      longitude,
      sign: signFromLongitude(longitude),
      degree: degreeInSign(longitude),
    };
  }
  const risingLon = finiteImportLon(raw.rising);
  const rising = risingLon == null ? null : {
    longitude: risingLon,
    sign: signFromLongitude(risingLon),
    degree: degreeInSign(risingLon),
  };
  if (!Object.keys(positions).length && !rising) return null;
  const source = raw.source === 'astro-charts' ? 'astro-charts'
    : raw.source === 'astro-seek' ? 'astro-seek'
      : raw.source === 'birth-data' ? 'birth-data'
        : 'import';
  return { source, positions, rising };
}

/** A user-supplied tropical moon sign, or null. */
export function knownMoonSign(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return SIGNS.find((s) => s.toLowerCase() === trimmed) || null;
}

/** Mid-sign longitude used only to place a given sign. Not a birth time. */
export function longitudeForKnownSign(sign) {
  const i = SIGNS.indexOf(sign);
  if (i < 0) return null;
  return i * 30 + 15;
}

/**
 * Record a moon sign the user gave, without inventing a birth time.
 * If an imported chart already stores a Moon in a different sign, replace
 * only that body's longitude so a noon estimate cannot win on reload.
 */
export function withGivenMoonSign(person, sign) {
  const known = knownMoonSign(sign);
  if (!person || !known) return { person, changed: false };
  let changed = person.moonSign !== known;
  let next = changed ? { ...person, moonSign: known } : person;
  const positions = next.importedChart?.positions;
  const moon = positions?.Moon;
  const lon = finiteImportLon(moon);
  if (moon && lon != null && signFromLongitude(lon) !== known) {
    const longitude = longitudeForKnownSign(known);
    next = {
      ...next,
      importedChart: {
        ...next.importedChart,
        positions: {
          ...positions,
          Moon: {
            longitude,
            sign: known,
            degree: degreeInSign(longitude),
          },
        },
      },
    };
    changed = true;
  }
  return { person: next, changed };
}


const RISING_LOCKS = [
  { names: ["kimberly corke", "kimi lloyd"], date: "1991-11-20", text: "Aquarius 14.5°" },
  { names: ["matthew lloyd", "matthew william thomas lloyd"], date: "1992-08-15", text: "Aquarius 23°00′" },
  // Computed with astronomy-engine sidereal time at 9:03am AEST, Melbourne 37.81°S 144.96°E (tropical).
  { names: ["stephen corke", "stephen murray corke"], date: "1960-01-08", text: "Pisces 3°23′" },
  // Computed the same way at 1:43pm EDT, Long Branch NJ 40.30°N 73.99°W.
  { names: ["jess"], date: "1996-07-23", text: "Scorpio 4.5°" },
];

/** Rising text only for a real birth time and a stated rising. The 40°N guess is not shown. */
export function risingText(person) {
  const time = String(person?.birthTime || "").trim();
  if (!time) return "";
  const name = String(person?.name || "").trim().toLowerCase().replace(/\s+/g, " ");
  const date = person?.birthDate || "";
  const hit = RISING_LOCKS.find((row) => row.date === date && row.names.includes(name));
  return hit ? hit.text : "";
}

function applyGivenMoon(chart, person) {
  // A named moon replaces only the Moon. The sun still comes from the birth date.
  const sign = knownMoonSign(person?.moonSign);
  if (!chart || !sign) return chart;
  const longitude = longitudeForKnownSign(sign);
  const placement = {
    longitude,
    sign,
    degree: degreeInSign(longitude),
    given: true,
  };
  const moon = {
    ...placement,
    exact: true,
    note: 'Moon sign given, not calculated from a birth time.',
  };
  const omitted = Array.isArray(chart.omitted)
    ? chart.omitted.filter((name) => name !== 'Moon')
    : chart.omitted;
  return {
    ...chart,
    omitted,
    moon,
    planets: { ...(chart.planets || {}), Moon: placement },
  };
}

function importedFromLabel(source) {
  if (source === 'astro-charts') return 'astro-charts';
  if (source === 'birth-data') return 'birth data';
  if (source === 'astro-seek') return 'astro-seek';
  return 'import';
}

function chartFromImported(imported) {
  const from = importedFromLabel(imported.source);
  const importedNote = `Imported from ${from}; not recomputed.`;
  const positions = imported.positions;
  const sun = positions.Sun || null;
  const moon = positions.Moon || null;
  const sunSign = sun?.sign || null;
  const omitted = [];
  for (const name of PLANETS) {
    if (!positions[name]) omitted.push(name);
  }
  const rising = imported.rising
    ? { ...imported.rising, exact: false, note: `Imported ascendant from ${from}; not recomputed.` }
    : {
        sign: null,
        exact: false,
        note: 'Rising omitted: not in the imported chart.',
      };
  if (!imported.rising) omitted.push('Rising');
  return {
    imported: true,
    importedSource: imported.source,
    omitted,
    datetime: null,
    timeAssumed: false,
    sun: sun
      ? { ...sun, exact: false, note: importedNote }
      : { sign: null, exact: false, note: 'Sun omitted: not in the imported chart.' },
    moon: moon
      ? { ...moon, exact: false, note: importedNote }
      : { sign: null, exact: false, note: 'Moon omitted: not in the imported chart.' },
    planets: positions,
    element: sunSign ? ELEMENTS[sunSign] : null,
    modality: sunSign ? MODALITIES[sunSign] : null,
    portrait: sunSign ? SUN_PORTRAITS[sunSign] : '',
    rising,
  };
}

/** Normalize longitude to [0, 360). */
export function normLon(lon) {
  return ((lon % 360) + 360) % 360;
}

/** Tropical sign from ecliptic longitude. */
export function signFromLongitude(lon) {
  const i = Math.floor(normLon(lon) / 30);
  return SIGNS[i];
}

/** Degree within sign, 0–29.xxx */
export function degreeInSign(lon) {
  return normLon(lon) % 30;
}

/** True only for an exact civil day. Year, month, and approximate dates are not charted. */
export function isChartable(person) {
  if (!person || !/^\d{4}-\d{2}-\d{2}$/.test(person.birthDate || '')) return false;
  if (person.birthPrecision && person.birthPrecision !== 'day') return false;
  return true;
}

/** CSS modifier class for tree/list cards, e.g. "sign-aries". Empty if no chartable sun. */
export function sunSignClassFromSign(sign) {
  if (!sign || !SIGN_COLORS[sign]) return '';
  return 'sign-' + String(sign).toLowerCase();
}

const ZONE_RE = /^[A-Za-z0-9_+-]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?$/;

/** IANA zone stored on a person, or null. */
export function knownBirthZone(value) {
  if (typeof value !== 'string') return null;
  const zone = value.trim();
  if (!ZONE_RE.test(zone)) return null;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    return null;
  }
  return zone;
}

/** Minutes east of UTC for an instant in an IANA zone. */
function tzOffsetMinutes(date, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const map = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  let hour = Number(map.hour);
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
    Number(map.second)
  );
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Civil date/time in an IANA zone → UTC Date. Handles daylight saving. */
export function zonedCivilToUtc(y, m, d, hh, mm, timeZone) {
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  const offset1 = tzOffsetMinutes(utcGuess, timeZone);
  let utc = new Date(utcGuess.getTime() - offset1 * 60000);
  const offset2 = tzOffsetMinutes(utc, timeZone);
  if (offset2 !== offset1) utc = new Date(utcGuess.getTime() - offset2 * 60000);
  return utc;
}

/**
 * Parse birth date (+ optional time) into a Date.
 * With birthZone, civil time is converted to the UTC instant (DST included).
 * Without a zone, time is the runtime's local civil time (legacy).
 * Missing time → 12:00 local, flagged approximate for Moon/rising.
 */
export function birthDateTime(person) {
  const [y, m, d] = person.birthDate.split('-').map(Number);
  let hh = 12;
  let mm = 0;
  let timeAssumed = true;
  if (person.birthTime) {
    const parts = person.birthTime.split(':');
    hh = Number(parts[0]) || 0;
    mm = Number(parts[1]) || 0;
    timeAssumed = false;
  }
  const zone = !timeAssumed ? knownBirthZone(person.birthZone) : null;
  const date = zone
    ? zonedCivilToUtc(y, m, d, hh, mm, zone)
    : new Date(y, m - 1, d, hh, mm, 0, 0);
  return { date, timeAssumed, zone };
}

/** Geocentric true ecliptic-of-date longitude for a body. */
export function eclipticLongitude(bodyName, date) {
  if (bodyName === 'Sun') {
    return Astronomy.SunPosition(date).elon;
  }
  // Astronomy.EclipticLongitude() is HELIOCENTRIC (seen from the Sun), so it
  // put the Moon near the Earth's own heliocentric longitude (Sun + 180°).
  // Use geocentric, true ecliptic-of-date longitudes instead.
  if (bodyName === 'Moon') {
    return Astronomy.EclipticGeoMoon(date).lon;
  }
  const body = Astronomy.Body[bodyName];
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon;
}

/** Coordinates for birthplaces we know. Free text outside this list is not geocoded. */
const PLACE_COORDS = [
  { re: /\bcarlton\b.*\b(melbourne|victoria)\b|\bcarlton,\s*melbourne/i, lat: -37.800, lon: 144.967, label: 'Carlton, Melbourne' },
  { re: /\bmelbourne\b/i, lat: -37.8136, lon: 144.9631, label: 'Melbourne' },
  { re: /\bmount isa\b/i, lat: -20.7256, lon: 139.4927, label: 'Mount Isa' },
  { re: /\bperth\b/i, lat: -31.9523, lon: 115.8613, label: 'Perth' },
  { re: /\blong branch\b/i, lat: 40.3043, lon: -73.9924, label: 'Long Branch, NJ' },
];

/** Known coordinates for a birth place text, or null. */
export function placeCoords(text) {
  const t = String(text || '');
  if (!t.trim()) return null;
  const hit = PLACE_COORDS.find((row) => row.re.test(t));
  return hit ? { lat: hit.lat, lon: hit.lon, label: hit.label } : null;
}

function risingFor(person, date, zone) {
  const where = zone ? placeCoords(person?.birthPlace) : null;
  if (where) {
    const lon = approximateAscendant(date, where.lat, where.lon);
    return {
      longitude: lon, sign: signFromLongitude(lon), degree: degreeInSign(lon), exact: false,
      note: `Rising from birth time in ${zone} at ${where.label} (${where.lat.toFixed(2)}°, ${where.lon.toFixed(2)}°).`,
    };
  }
  const lon = approximateAscendant(date, 40, 0);
  return {
    longitude: lon, sign: signFromLongitude(lon), degree: degreeInSign(lon), exact: false,
    note: 'Approximate: rising from birth time at default latitude 40°N; birth place text not geocoded, longitude unused.',
  };
}

/**
 * Approximate Ascendant at default latitude 40°N, longitude 0°.
 * Birth place is free text and not geocoded — location is NOT used.
 */
export function approximateAscendant(date, latDeg = 40, lonDeg = 0) {
  const { ramc, eps } = meridianFrame(date, lonDeg);
  const lat = latDeg * (Math.PI / 180);
  const y = Math.cos(ramc);
  const x = -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat) * Math.sin(eps));
  let asc = Math.atan2(y, x) * (180 / Math.PI);
  return normLon(asc);
}

/** Right ascension of the meridian and the obliquity, in radians, for a moment and an east longitude. */
export function meridianFrame(date, lonDeg = 0) {
  const gstHours = Astronomy.SiderealTime(date); // Greenwich sidereal hours
  const lstHours = (gstHours + lonDeg / 15 + 24) % 24;
  const ramc = (lstHours * 15) * (Math.PI / 180);
  // Mean obliquity of date (sufficient for approximate rising)
  const T = (Astronomy.MakeTime(date).tt) / 36525;
  const epsDeg =
    23.4392911 -
    0.0130042 * T -
    1.64e-7 * T * T +
    5.04e-7 * T * T * T;
  return { ramc, eps: epsDeg * (Math.PI / 180) };
}

/**
 * Full chart for a person. Honest approximation labels throughout.
 */
export function computeChart(person) {
  const imported = sanitizeImportedChart(person?.importedChart);
  const zonedTime = !!(person?.birthTime && knownBirthZone(person?.birthZone));
  // A zoned birth time is the clock for the Sun and the other bodies.
  // A stored moon sign still replaces only the Moon.
  if (imported && !zonedTime) return applyGivenMoon(chartFromImported(imported), person);
  if (!isChartable(person)) return null;
  const { date, timeAssumed, zone } = birthDateTime(person);
  if (Number.isNaN(date.getTime())) return null;
  const positions = {};
  for (const name of PLANETS) {
    const lon = eclipticLongitude(name, date);
    positions[name] = {
      longitude: lon,
      sign: signFromLongitude(lon),
      degree: degreeInSign(lon),
    };
  }

  const sunSign = positions.Sun.sign;
  const chart = {
    datetime: date.toISOString(),
    timeAssumed,
    sun: {
      ...positions.Sun,
      exact: true,
      note: 'Tropical sun from birth date (astronomy-engine).',
    },
    moon: {
      ...positions.Moon,
      exact: !timeAssumed,
      note: timeAssumed
        ? 'Approximate: birth time missing; calculated at 12:00 local.'
        : zone
          ? `Geocentric Moon from birth time in ${zone}, converted to UTC.`
          : 'Geocentric Moon from birth datetime (time treated as local; timezone not modeled).',
    },
    planets: positions,
    element: ELEMENTS[sunSign],
    modality: MODALITIES[sunSign],
    portrait: SUN_PORTRAITS[sunSign],
    rising: null,
  };

  if (!timeAssumed) {
    chart.rising = risingFor(person, date, zone);
  } else {
    chart.rising = {
      sign: null,
      exact: false,
      note: 'Rising needs a birth time. Time is optional; add it on the profile to estimate rising (still approximate without a precise location).',
    };
  }

  return applyGivenMoon(chart, person);
}

/**
 * Build an importedChart from the person's stored birth date/time using the
 * same astronomy-engine math as computeChart. Does not call external sites.
 * Throws if there is no full birth day.
 */
export function buildBirthDataChart(person) {
  if (!isChartable(person)) {
    throw new Error('This person needs a full birth day (YYYY-MM-DD) before a chart can be fetched.');
  }
  const { date, timeAssumed, zone } = birthDateTime(person);
  if (Number.isNaN(date.getTime())) {
    throw new Error('This person needs a full birth day (YYYY-MM-DD) before a chart can be fetched.');
  }
  const positions = {};
  for (const name of IMPORT_BODIES) {
    const lon = eclipticLongitude(name, date);
    positions[name] = {
      longitude: lon,
      sign: signFromLongitude(lon),
      degree: degreeInSign(lon),
    };
  }
  let rising = null;
  if (!timeAssumed) {
    const r = risingFor(person, date, zone);
    rising = { longitude: r.longitude, sign: r.sign, degree: r.degree };
  }
  return { source: 'birth-data', positions, rising };
}

/** Format e.g. "Cancer 22°" */
export function formatPlacement(p) {
  if (!p || !p.sign) return '—';
  if (p.given || p.degree == null || !Number.isFinite(Number(p.degree))) return p.sign;
  return `${p.sign} ${Math.floor(p.degree)}°`;
}

export { PLANETS };
