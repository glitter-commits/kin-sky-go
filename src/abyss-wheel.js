/**
 * Abyss natal wheel: one chart on a black field, with a light that travels
 * from planet to planet and lights each one in its own colour.
 * Longitude runs counterclockwise. With houses the Ascendant sits at the left,
 * as on a standard chart; without them 0° Aries does, as in wheel.js.
 */

import { SIGNS, SIGN_GLYPHS, buildBirthDataChart, signFromLongitude, degreeInSign } from './astrology.js';
import { PLANET_MEANINGS } from './delineations.js';
import { esc, polar, finiteLon, firstName, ringBodies, omissionNotes } from './wheel.js';
import { houseOf } from './houses.js';

export const PLANET_COLORS = {
  Sun: '#f5c542',
  Moon: '#dfe7f5',
  Mercury: '#f08a3c',
  Venus: '#4fd08a',
  Mars: '#e5483b',
  Jupiter: '#4f7dff',
  Saturn: '#7a5cd6',
  Uranus: '#3fe0f0',
  Neptune: '#2fb8a6',
  Pluto: '#b0306e',
};

const OUTER_PLANETS = ['Uranus', 'Neptune', 'Pluto'];
const CX = 340;
const CY = 340;
const LANES = [222, 198, 174];
const ORB_R = 11;
const ASPECT_R = 140;
const HOUSE_R = 160;
const ANGLE_LABELS = { 0: 'AC', 3: 'IC', 6: 'DC', 9: 'MC' };
const DWELL_MS = 1800;
/** Keeps a glyph in text form where a phone would swap in a colour emoji. */
const TEXT_FORM = '\uFE0E';

function separation(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Degrees travelled counterclockwise from one longitude to the next. */
export function travelArc(fromLon, toLon) {
  return (((toLon - fromLon) % 360) + 360) % 360;
}

/**
 * A computed chart carries Sun to Saturn. This adds Uranus, Neptune, and Pluto
 * for the same birth moment so the abyss wheel can light them. An imported
 * chart is left as it came.
 */
export function withOuterPlanets(person, chart) {
  if (!chart?.planets || chart.imported) return { chart, added: [] };
  const missing = OUTER_PLANETS.filter((name) => finiteLon(chart.planets[name]) == null);
  if (!missing.length) return { chart, added: [] };
  let positions;
  try {
    positions = buildBirthDataChart(person).positions;
  } catch (_) {
    return { chart, added: [] };
  }
  const planets = { ...chart.planets };
  const added = [];
  for (const name of missing) {
    if (finiteLon(positions[name]) == null) continue;
    planets[name] = positions[name];
    added.push(name);
  }
  return { chart: { ...chart, planets }, added };
}

/**
 * A named Moon sits at a placeholder degree in its sign. When the birth time
 * gives a calculated Moon in that same sign (the one the aspect list uses),
 * the abyss wheel draws the Moon at the calculated degree.
 */
export function withCalculatedMoon(chart, bodies) {
  const moon = chart?.planets?.Moon;
  const hit = (bodies || []).find((body) => body.name === 'Moon');
  if (!moon?.given || !hit || !Number.isFinite(hit.lon)) return chart;
  if (signFromLongitude(hit.lon) !== moon.sign) return chart;
  const placement = { longitude: hit.lon, sign: moon.sign, degree: degreeInSign(hit.lon) };
  return { ...chart, planets: { ...chart.planets, Moon: placement } };
}

/** Bodies on the chart in zodiac order, starting at the Sun when there is one. */
export function tourStops(chart) {
  const bodies = ringBodies(chart).sort((a, b) => a.lon - b.lon);
  const start = bodies.findIndex((body) => body.name === 'Sun');
  return start > 0 ? [...bodies.slice(start), ...bodies.slice(0, start)] : bodies;
}

/** Radius for each body. Neighbours that would overlap move to an inner lane. */
export function assignLanes(bodies) {
  const placed = [];
  for (const body of bodies.slice().sort((a, b) => a.lon - b.lon)) {
    let best = null;
    for (const r of LANES) {
      const need = ((ORB_R * 2 + 3) / r) * (180 / Math.PI);
      const gaps = placed.filter((other) => other.r === r).map((other) => separation(other.lon, body.lon));
      const room = gaps.length ? Math.min(...gaps) / need : Infinity;
      if (room >= 1) {
        best = { r, room };
        break;
      }
      if (!best || room > best.room) best = { r, room };
    }
    placed.push({ ...body, r: best.r });
  }
  return placed;
}

function placeText(placement, lon, approx) {
  if (placement?.given && placement.sign) return placement.sign;
  const sign = placement?.sign || signFromLongitude(lon);
  const degree = Number.isFinite(Number(placement?.degree)) ? Number(placement.degree) : degreeInSign(lon);
  return `${approx ? 'about ' : ''}${Math.floor(degree)}° ${sign}`;
}

function layoutStops(chart) {
  const stops = tourStops(chart);
  const lanes = new Map(assignLanes(stops).map((body) => [body.name, body.r]));
  return stops.map((body) => {
    const approx = body.name === 'Moon' && !!chart.timeAssumed && !chart.imported;
    return {
      ...body,
      r: lanes.get(body.name),
      color: PLANET_COLORS[body.name] || '#f3ead7',
      sign: signFromLongitude(body.lon),
      place: placeText(chart.planets[body.name], body.lon, approx),
      approx,
    };
  });
}

function starField() {
  let seed = 9173;
  const next = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed % 100000) / 100000;
  };
  const dots = [];
  for (let i = 0; i < 190; i += 1) {
    const angle = next() * Math.PI * 2;
    const dist = Math.sqrt(next()) * 326;
    const radius = 0.3 + next() * 0.75;
    const alpha = 0.1 + next() * 0.45;
    const twinkle = i % 9 === 0;
    const x = (CX + dist * Math.cos(angle)).toFixed(1);
    const y = (CY + dist * Math.sin(angle)).toFixed(1);
    const extra = twinkle ? ` class="abyss-twinkle" style="animation-delay:${(next() * 5).toFixed(2)}s"` : '';
    dots.push(`<circle cx="${x}" cy="${y}" r="${radius.toFixed(2)}" fill="#dfe7f5" opacity="${alpha.toFixed(2)}"${extra} />`);
  }
  return dots.join('');
}

function ordinal(n) {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${tail}`;
}

function usableCusps(houses) {
  const cusps = houses?.cusps;
  return Array.isArray(cusps) && cusps.length === 12 && cusps.every((v) => Number.isFinite(v)) ? cusps : null;
}

function sectorPath(index, rot) {
  const from = index * 30 - rot;
  const to = from + 30;
  const [ax, ay] = polar(CX, CY, 300, from);
  const [bx, by] = polar(CX, CY, 300, to);
  const [cx, cy] = polar(CX, CY, 248, to);
  const [dx, dy] = polar(CX, CY, 248, from);
  const f = (n) => n.toFixed(1);
  return `M${f(ax)} ${f(ay)} A300 300 0 0 0 ${f(bx)} ${f(by)} L${f(cx)} ${f(cy)} A248 248 0 0 1 ${f(dx)} ${f(dy)} Z`;
}

function glowGradient(id, color) {
  return `<radialGradient id="${id}"><stop offset="0%" stop-color="${color}" stop-opacity="0.95" /><stop offset="32%" stop-color="${color}" stop-opacity="0.42" /><stop offset="100%" stop-color="${color}" stop-opacity="0" /></radialGradient>`;
}

function sentence(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
}

/**
 * The abyss wheel for one person, with its caption, controls, and notes.
 * Draws the bodies that are on the chart and nothing else.
 */
export function abyssWheelHtml(person, chart, opts = {}) {
  const aspects = Array.isArray(opts.aspects) ? opts.aspects : [];
  const stops = chart ? layoutStops(chart) : [];
  const who = firstName(person);
  const cusps = usableCusps(opts.houses);
  const rot = cusps ? cusps[0] : 0;
  const notes = [...omissionNotes(person, chart), ...(opts.extraNotes || [])];
  if (opts.houses && !cusps && opts.houses.reason) notes.push(`${who}: houses not drawn (${opts.houses.reason}).`);
  for (const stop of stops) stop.house = cusps ? houseOf(cusps, stop.lon) : null;
  const xy = (r, lon) => polar(CX, CY, r, lon - rot).map((n) => n.toFixed(1));
  const parts = [];

  parts.push(`<svg class="biwheel abyss-svg" viewBox="0 0 680 680" data-rot="${rot.toFixed(4)}" role="group" aria-label="${esc(opts.ariaLabel || `Natal wheel for ${person?.name || ''}`)}">`);
  parts.push('<defs>');
  parts.push('<radialGradient id="abyss-void" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000000" /><stop offset="62%" stop-color="#03040a" /><stop offset="100%" stop-color="#000000" /></radialGradient>');
  parts.push('<clipPath id="abyss-clip"><circle cx="340" cy="340" r="332" /></clipPath>');
  parts.push(glowGradient('abyss-glow-spark', '#ffffff'));
  for (const stop of stops) parts.push(glowGradient(`abyss-glow-${stop.name}`, stop.color));
  parts.push('</defs>');

  parts.push('<circle class="abyss-rim" cx="340" cy="340" r="332" fill="url(#abyss-void)" />');
  parts.push(`<g class="abyss-stars">${starField()}</g>`);
  parts.push('<g clip-path="url(#abyss-clip)"><circle class="abyss-wash" cx="340" cy="340" r="150" /></g>');

  parts.push('<g class="abyss-sectors">');
  for (let i = 0; i < 12; i += 1) {
    parts.push(`<path class="abyss-sector" data-sign="${SIGNS[i]}" d="${sectorPath(i, rot)}" />`);
  }
  parts.push('</g>');

  parts.push('<g class="abyss-frame">');
  parts.push('<circle cx="340" cy="340" r="300" fill="none" />');
  parts.push('<circle cx="340" cy="340" r="248" fill="none" />');
  parts.push(`<circle cx="340" cy="340" r="${ASPECT_R}" fill="none" />`);
  for (let i = 0; i < 12; i += 1) {
    const lon = i * 30;
    const [x0, y0] = xy(248, lon);
    const [x1, y1] = xy(300, lon);
    parts.push(`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" />`);
    for (const tick of [10, 20]) {
      const [tx0, ty0] = xy(293, lon + tick);
      const [tx1, ty1] = xy(300, lon + tick);
      parts.push(`<line x1="${tx0}" y1="${ty0}" x2="${tx1}" y2="${ty1}" />`);
    }
  }
  parts.push('</g>');
  for (let i = 0; i < 12; i += 1) {
    const [gx, gy] = xy(274, i * 30 + 15);
    parts.push(`<text class="abyss-sign" data-sign="${SIGNS[i]}" x="${gx}" y="${gy}" text-anchor="middle" dominant-baseline="central" font-size="18">${SIGN_GLYPHS[SIGNS[i]]}${TEXT_FORM}</text>`);
  }

  if (cusps) {
    parts.push('<g class="abyss-houses">');
    parts.push(`<circle class="abyss-house-ring" cx="340" cy="340" r="${HOUSE_R}" fill="none" />`);
    cusps.forEach((cusp, i) => {
      const angle = ANGLE_LABELS[i];
      const [x0, y0] = xy(ASPECT_R, cusp);
      const [x1, y1] = xy(248, cusp);
      parts.push(`<line class="abyss-cusp${angle ? ' abyss-angle' : ''}" data-cusp="${i + 1}" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" />`);
      if (angle) {
        // The angle line skips the sign band so it never crosses a sign glyph.
        const [t0x, t0y] = xy(300, cusp);
        const [t1x, t1y] = xy(308, cusp);
        parts.push(`<line class="abyss-angle-tick" x1="${t0x}" y1="${t0y}" x2="${t1x}" y2="${t1y}" />`);
        const [lx, ly] = xy(319, cusp);
        parts.push(`<text class="abyss-angle-label" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" font-size="10">${angle}</text>`);
      }
      const span = travelArc(cusp, cusps[(i + 1) % 12]);
      const [nx, ny] = xy((ASPECT_R + HOUSE_R) / 2, cusp + span / 2);
      parts.push(`<text class="abyss-house-num" data-house="${i + 1}" x="${nx}" y="${ny}" text-anchor="middle" dominant-baseline="central" font-size="11">${i + 1}</text>`);
    });
    parts.push('</g>');
  }

  const rising = finiteLon(chart?.rising);
  if (!cusps && rising != null && chart.rising?.sign) {
    const [x0, y0] = xy(ASPECT_R, rising);
    const [x1, y1] = xy(306, rising);
    const [lx, ly] = xy(318, rising);
    parts.push(`<line class="abyss-rising" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" />`);
    parts.push(`<text class="abyss-rising-label" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" font-size="10">AC</text>`);
  }

  if (aspects.length) {
    parts.push('<g class="asp-lines">');
    aspects.forEach((asp, i) => {
      const [x0, y0] = xy(ASPECT_R, asp.lonA);
      const [x1, y1] = xy(ASPECT_R, asp.lonB);
      const label = `${asp.a} ${asp.glyph} ${asp.b}`;
      const coords = `x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"`;
      parts.push(`<g class="asp-hit" data-asp="${i}" data-a="${esc(asp.a)}" data-b="${esc(asp.b)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><line ${coords} class="asp-line asp-${esc(asp.aspect)}" /><line ${coords} class="asp-grab" /></g>`);
    });
    parts.push('</g>');
  }
  parts.push('<circle class="abyss-hub" cx="340" cy="340" r="56" />');

  stops.forEach((stop, i) => {
    const [x, y] = xy(stop.r, stop.lon);
    const [l0x, l0y] = xy(stop.r + ORB_R + 2, stop.lon);
    const [l1x, l1y] = xy(254, stop.lon);
    const label = `${stop.name}, ${stop.place}${stop.house ? `, ${ordinal(stop.house)} house` : ''}`;
    const at = `cx="${x}" cy="${y}"`;
    parts.push(`<g class="abyss-body" data-body="${esc(stop.name)}" data-stop="${i}" data-lon="${stop.lon.toFixed(3)}" data-r="${stop.r}" data-color="${stop.color}" data-sign="${stop.sign}" data-place="${esc(stop.place)}" data-house="${stop.house || ''}" data-glyph="${esc(stop.glyph)}" style="--glow:${stop.color}" tabindex="0" role="button" aria-label="${esc(label)}">`);
    parts.push(`<title>${esc(label)}</title>`);
    parts.push(`<line class="abyss-lead" x1="${l0x}" y1="${l0y}" x2="${l1x}" y2="${l1y}" />`);
    parts.push(`<circle class="abyss-halo" ${at} r="36" fill="url(#abyss-glow-${stop.name})" />`);
    parts.push(`<circle class="abyss-ping" ${at} r="${ORB_R + 2}" />`);
    parts.push(`<circle class="abyss-orb" ${at} r="${ORB_R}" />`);
    parts.push(`<text class="abyss-glyph" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="14">${esc(stop.glyph)}${TEXT_FORM}${stop.approx ? '~' : ''}</text>`);
    parts.push(`<circle class="abyss-hit" ${at} r="17" />`);
    parts.push('</g>');
  });

  parts.push('<g class="abyss-spark" aria-hidden="true">');
  for (let i = 4; i >= 1; i -= 1) {
    parts.push(`<circle class="abyss-trail" data-trail="${i}" r="${(2.6 - i * 0.45).toFixed(2)}" opacity="${(0.55 - i * 0.11).toFixed(2)}" />`);
  }
  parts.push('<circle class="abyss-spark-halo" r="15" fill="url(#abyss-glow-spark)" />');
  parts.push('<circle class="abyss-spark-core" r="2.8" />');
  parts.push('</g>');

  parts.push('<text class="abyss-core-glyph" x="340" y="330" text-anchor="middle" dominant-baseline="central" font-size="42" aria-hidden="true"></text>');
  parts.push(`<text class="abyss-core-name" x="340" y="${stops.length ? 372 : 344}" text-anchor="middle" font-size="12">${esc(who)}</text>`);
  parts.push('</svg>');

  const first = stops[0];
  const intro = first
    ? `${stops.length} ${stops.length === 1 ? 'light' : 'lights'}, one at a time, starting at the ${first.name}.`
    : 'No planets on this chart to light.';
  const controls = stops.length
    ? `<div class="abyss-controls">
        <button type="button" class="btn btn-ghost" data-abyss-act="prev">Previous</button>
        <button type="button" class="btn btn-ghost" data-abyss-act="play">Pause</button>
        <button type="button" class="btn btn-ghost" data-abyss-act="next">Next</button>
      </div>`
    : '';
  const noteHtml = notes.length
    ? `<ul class="wheel-notes">${notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>`
    : '<p class="wheel-notes">Every body on the chart is drawn. Rising is shown only where that person has one.</p>';

  return `
    <figure class="biwheel-wrap abyss">
      ${parts.join('')}
      <figcaption>
        <div class="abyss-now" aria-live="off">
          <p class="abyss-now-title"><span class="abyss-now-name">${esc(who)}</span><span class="abyss-now-place"></span></p>
          <p class="abyss-now-mean">${esc(intro)}</p>
        </div>
        ${controls}
        <p class="fine-print">${esc(opts.caption || `Natal wheel for ${person?.name || ''}`)}. Tropical zodiac, ${cusps ? `${esc(opts.houses.system || 'Placidus')} houses, Ascendant at the left` : '0° Aries at the left'}, signs counterclockwise. The light moves counterclockwise through the signs. Tap a planet to jump to it.</p>
        ${noteHtml}
      </figcaption>
    </figure>
  `;
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

/**
 * Runs the tour on an abyss wheel inside container. Returns a function that
 * stops it and removes its listeners.
 */
export function bindAbyssWheel(container, opts = {}) {
  const root = container?.matches?.('.abyss') ? container : container?.querySelector?.('.abyss');
  if (!root) return () => {};
  const svg = root.querySelector('.abyss-svg');
  const stops = Array.from(root.querySelectorAll('.abyss-body'))
    .sort((a, b) => Number(a.dataset.stop) - Number(b.dataset.stop))
    .map((el) => ({
      el,
      name: el.dataset.body,
      lon: Number(el.dataset.lon),
      r: Number(el.dataset.r),
      color: el.dataset.color,
      sign: el.dataset.sign,
      place: el.dataset.place,
      house: Number(el.dataset.house) || null,
      glyph: el.dataset.glyph,
    }));
  if (!svg || !stops.length) return () => {};

  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const reduced = opts.reducedMotion ?? !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const count = stops.length;
  const spark = svg.querySelector('.abyss-spark');
  const sparkHead = [svg.querySelector('.abyss-spark-halo'), svg.querySelector('.abyss-spark-core')];
  const trail = Array.from(svg.querySelectorAll('.abyss-trail'));
  const wash = svg.querySelector('.abyss-wash');
  const coreGlyph = svg.querySelector('.abyss-core-glyph');
  const sectors = Array.from(svg.querySelectorAll('.abyss-sector'));
  const signs = Array.from(svg.querySelectorAll('.abyss-sign'));
  const houseNums = Array.from(svg.querySelectorAll('.abyss-house-num'));
  const rot = Number(svg.dataset.rot) || 0;
  const lines = Array.from(svg.querySelectorAll('.asp-hit'));
  const now = root.querySelector('.abyss-now');
  const nowName = root.querySelector('.abyss-now-name');
  const nowPlace = root.querySelector('.abyss-now-place');
  const nowMean = root.querySelector('.abyss-now-mean');
  const playBtn = root.querySelector('[data-abyss-act="play"]');
  const abort = new AbortController();
  const listen = { signal: abort.signal };

  let lit = -1;
  const visited = new Set();
  let travel = null;
  let playing = !reduced && opts.autoplay !== false;
  let dwellStart = 0;
  let raf = 0;
  let hiddenAt = null;
  let stopped = false;

  if (reduced && playBtn) playBtn.hidden = true;

  function paint() {
    const cur = lit >= 0 ? stops[lit] : null;
    stops.forEach((stop, i) => {
      stop.el.classList.toggle('is-lit', i === lit);
      stop.el.classList.toggle('is-ember', i !== lit && visited.has(i));
    });
    svg.classList.toggle('has-lit', !!cur);
    if (cur) svg.style.setProperty('--glow', cur.color);
    for (const el of sectors) el.classList.toggle('is-on', !!cur && el.dataset.sign === cur.sign);
    for (const el of signs) el.classList.toggle('is-on', !!cur && el.dataset.sign === cur.sign);
    for (const el of houseNums) el.classList.toggle('is-on', !!cur && Number(el.dataset.house) === cur.house);
    for (const el of lines) {
      el.classList.toggle('is-tour', !!cur && (el.dataset.a === cur.name || el.dataset.b === cur.name));
    }
    if (cur) {
      const [x, y] = polar(CX, CY, cur.r, cur.lon - rot);
      wash.setAttribute('cx', x.toFixed(1));
      wash.setAttribute('cy', y.toFixed(1));
      wash.setAttribute('fill', `url(#abyss-glow-${cur.name})`);
      coreGlyph.textContent = `${cur.glyph}${TEXT_FORM}`;
      nowName.textContent = cur.name;
      nowName.style.color = cur.color;
      nowPlace.textContent = cur.house ? `${cur.place}, ${ordinal(cur.house)} house` : cur.place;
      nowMean.textContent = sentence(PLANET_MEANINGS[cur.name]);
    }
    if (now) now.setAttribute('aria-live', playing ? 'off' : 'polite');
    if (playBtn) playBtn.textContent = playing ? 'Pause' : 'Play';
  }

  function drawSpark(raw) {
    const at = (t) => {
      const p = easeInOut(Math.max(0, Math.min(1, t)));
      return polar(CX, CY, travel.fromR + (travel.toR - travel.fromR) * p, travel.fromLon + travel.arc * p - rot);
    };
    const [x, y] = at(raw);
    for (const el of sparkHead) {
      el.setAttribute('cx', x.toFixed(1));
      el.setAttribute('cy', y.toFixed(1));
    }
    for (const el of trail) {
      const [tx, ty] = at(raw - Number(el.dataset.trail) * 0.035);
      el.setAttribute('cx', tx.toFixed(1));
      el.setAttribute('cy', ty.toFixed(1));
    }
  }

  function arrive(index) {
    if (travel?.wrap) visited.clear();
    travel = null;
    lit = index;
    visited.delete(index);
    spark.classList.remove('is-on');
    const el = stops[index].el;
    el.classList.remove('is-arriving');
    if (!reduced) {
      void el.getBoundingClientRect();
      el.classList.add('is-arriving');
    }
    dwellStart = win.performance.now();
    paint();
  }

  function depart(index, from) {
    const to = stops[index];
    const fromLon = from ? from.lon : to.lon - 50;
    const arc = from ? (from === to ? 360 : travelArc(from.lon, to.lon)) : 50;
    if (lit >= 0) visited.add(lit);
    travel = {
      to: index,
      wrap: lit >= 0 && index <= lit,
      fromLon,
      arc,
      fromR: from ? from.r : to.r,
      toR: to.r,
      t0: win.performance.now(),
      dur: Math.max(520, Math.min(1900, 520 + arc * 6.5)),
    };
    lit = -1;
    spark.style.setProperty('--glow', to.color);
    drawSpark(0);
    spark.classList.add('is-on');
    paint();
  }

  function tick(time) {
    raf = 0;
    if (stopped) return;
    if (!root.isConnected) {
      stop();
      return;
    }
    if (travel) {
      const raw = Math.min(1, (time - travel.t0) / travel.dur);
      drawSpark(raw);
      if (raw >= 1) arrive(travel.to);
    } else if (playing && time - dwellStart >= DWELL_MS) {
      depart((lit + 1) % count, stops[lit]);
    }
    run();
  }

  function run() {
    if (!raf && !stopped && (travel || playing)) raf = win.requestAnimationFrame(tick);
  }

  function settle() {
    if (travel) arrive(travel.to);
  }

  function step(delta) {
    if (lit < 0) {
      arrive(0);
      return;
    }
    const target = (lit + delta + count) % count;
    if (delta > 0) {
      visited.add(lit);
      if (target <= lit) visited.clear();
    } else if (target > lit) {
      visited.clear();
      for (let i = 0; i < target; i += 1) visited.add(i);
    } else {
      visited.delete(lit);
    }
    arrive(target);
  }

  function jump(index) {
    travel = null;
    if (lit >= 0 && lit !== index) visited.add(lit);
    arrive(index);
  }

  function pause() {
    playing = false;
    settle();
    paint();
  }

  /** Next while the light is in flight lands it; otherwise move one stop. */
  function manualStep(delta) {
    const landing = !!travel && delta > 0;
    pause();
    if (!landing) step(delta);
  }

  function play() {
    if (reduced) return;
    playing = true;
    dwellStart = win.performance.now();
    if (lit < 0 && !travel) depart(0, null);
    paint();
    run();
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    if (raf) win.cancelAnimationFrame(raf);
    raf = 0;
    abort.abort();
  }

  root.addEventListener('click', (event) => {
    const act = event.target.closest?.('[data-abyss-act]')?.dataset.abyssAct;
    if (act === 'play') {
      if (playing) pause();
      else play();
      return;
    }
    if (act === 'prev' || act === 'next') {
      manualStep(act === 'next' ? 1 : -1);
      return;
    }
    const body = event.target.closest?.('.abyss-body');
    if (body) {
      playing = false;
      jump(Number(body.dataset.stop));
    }
  }, listen);

  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      manualStep(event.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    const body = event.target.closest?.('.abyss-body');
    if (body && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      playing = false;
      jump(Number(body.dataset.stop));
    }
  }, listen);

  // Opening an aspect reading holds the light where it is.
  container.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-asp]')) pause();
  }, listen);

  doc.addEventListener('visibilitychange', () => {
    const t = win.performance.now();
    if (doc.hidden) {
      hiddenAt = t;
      return;
    }
    if (hiddenAt == null) return;
    const away = t - hiddenAt;
    hiddenAt = null;
    dwellStart += away;
    if (travel) travel.t0 += away;
  }, listen);

  if (playing) play();
  else arrive(0);

  return stop;
}
