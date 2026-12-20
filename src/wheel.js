/**
 * Tropical bi-wheel. 0° Aries sits at the left; longitude increases counterclockwise.
 * Glyphs use longitudes already on each chart. Nothing is filled in.
 */

import { SIGN_GLYPHS, SIGNS, PLANET_GLYPHS } from './astrology.js';

const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function polar(cx, cy, r, lon) {
  const theta = ((180 + lon) * Math.PI) / 180;
  return [cx + r * Math.cos(theta), cy - r * Math.sin(theta)];
}

export function finiteLon(body) {
  const n = Number(body?.longitude);
  return Number.isFinite(n) ? ((n % 360) + 360) % 360 : null;
}

export function firstName(person) {
  const name = String(person?.name || '').trim();
  if (!name) return '—';
  return name.split(/\s+/)[0].slice(0, 18);
}

export function ringBodies(chart) {
  if (!chart?.planets) return [];
  const list = [];
  for (const name of BODIES) {
    const lon = finiteLon(chart.planets[name]);
    if (lon == null) continue;
    list.push({ name, lon, glyph: PLANET_GLYPHS[name] || name.slice(0, 2) });
  }
  return list;
}

/** Spread glyphs that share a longitude so they do not sit on top of each other. */
function spread(bodies, baseR) {
  const sorted = bodies.slice().sort((a, b) => a.lon - b.lon);
  const placed = [];
  for (const body of sorted) {
    const near = placed.filter((other) => {
      const d = Math.abs(other.lon - body.lon);
      return Math.min(d, 360 - d) < 9 && Math.abs(other.r - baseR) < 1;
    });
    let r = baseR;
    if (near.length) {
      const step = 16;
      const slot = near.length;
      const sign = slot % 2 === 0 ? 1 : -1;
      r = baseR + sign * step * Math.ceil(slot / 2);
    }
    placed.push({ ...body, r });
  }
  return placed;
}

export function omissionNotes(person, chart) {
  const who = firstName(person);
  if (!chart) {
    return [`${who}: no chart to draw. A full birth day or an imported chart is required.`];
  }
  const notes = [];
  const missing = BODIES.filter((name) => finiteLon(chart.planets?.[name]) == null && ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].includes(name));
  if (missing.length) {
    const why = chart.imported ? 'not in the imported chart' : 'not on this chart';
    notes.push(`${who}: ${missing.join(', ')} omitted (${why}).`);
  }
  const rising = finiteLon(chart.rising);
  if (rising == null || !chart.rising?.sign) {
    if (chart.imported) notes.push(`${who}: rising omitted (not in the imported chart).`);
    else if (!person?.birthTime) notes.push(`${who}: rising omitted (birth time unknown).`);
  }
  if (chart.moon?.sign && chart.timeAssumed && !chart.imported) {
    notes.push(`${who}: Moon is the noon-local position already computed for a missing birth time.`);
  }
  return notes;
}

function starDots() {
  let seed = 47;
  const dots = [];
  for (let i = 0; i < 70; i += 1) {
    seed = (seed * 48271) % 2147483647;
    const x = (seed % 10000) / 10000;
    seed = (seed * 48271) % 2147483647;
    const y = (seed % 10000) / 10000;
    seed = (seed * 48271) % 2147483647;
    const radius = 0.35 + (seed % 80) / 100;
    const dx = x - 0.5;
    const dy = y - 0.5;
    if (dx * dx + dy * dy > 0.22) continue;
    dots.push(`<circle cx="${(40 + x * 600).toFixed(1)}" cy="${(40 + y * 600).toFixed(1)}" r="${radius.toFixed(2)}" fill="rgba(243,234,215,${(0.25 + (seed % 40) / 100).toFixed(2)})" />`);
  }
  return dots.join('');
}

/**
 * SVG bi-wheel plus plain-language notes about anything left off.
 * Person A is the outer ring, person B the inner ring.
 */
export function biWheelHtml(personA, personB, chartA, chartB, opts = {}) {
  const aspects = Array.isArray(opts.aspects) ? opts.aspects : [];
  const cx = 340;
  const cy = 340;
  const notes = [
    ...(opts.skipNotesA ? [] : omissionNotes(personA, chartA)),
    ...(opts.single ? [] : omissionNotes(personB, chartB)),
    ...(opts.extraNotes || []),
  ];
  const parts = [];
  parts.push(`<svg class="biwheel" viewBox="0 0 680 680" role="img" aria-label="${esc(opts.ariaLabel || `Synastry bi-wheel for ${personA?.name} and ${personB?.name}`)}">`);
  parts.push('<defs>');
  parts.push('<radialGradient id="wheel-sky" cx="50%" cy="42%" r="68%">');
  parts.push('<stop offset="0%" stop-color="#243256" />');
  parts.push('<stop offset="55%" stop-color="#12182a" />');
  parts.push('<stop offset="100%" stop-color="#07090f" />');
  parts.push('</radialGradient>');
  parts.push('</defs>');
  parts.push('<circle cx="340" cy="340" r="332" fill="url(#wheel-sky)" stroke="rgba(232,200,122,0.35)" stroke-width="1.2" />');
  parts.push(starDots());
  parts.push('<circle cx="340" cy="340" r="300" fill="none" stroke="rgba(232,200,122,0.28)" />');
  parts.push('<circle cx="340" cy="340" r="248" fill="none" stroke="rgba(232,200,122,0.45)" />');
  parts.push('<circle cx="340" cy="340" r="196" fill="none" stroke="rgba(232,200,122,0.22)" />');
  parts.push('<circle cx="340" cy="340" r="132" fill="none" stroke="rgba(176,206,232,0.35)" />');
  parts.push('<circle cx="340" cy="340" r="78" fill="rgba(7,9,15,0.55)" stroke="rgba(232,200,122,0.2)" />');

  for (let i = 0; i < 12; i += 1) {
    const lon = i * 30;
    const [x0, y0] = polar(cx, cy, 248, lon);
    const [x1, y1] = polar(cx, cy, 300, lon);
    parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="rgba(232,200,122,0.45)" stroke-width="1" />`);
    const mid = lon + 15;
    const [gx, gy] = polar(cx, cy, 274, mid);
    const sign = SIGNS[i];
    parts.push(`<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#f3ead7" font-size="18">${SIGN_GLYPHS[sign]}</text>`);
    for (const tick of [10, 20]) {
      const [tx0, ty0] = polar(cx, cy, 292, lon + tick);
      const [tx1, ty1] = polar(cx, cy, 300, lon + tick);
      parts.push(`<line x1="${tx0.toFixed(1)}" y1="${ty0.toFixed(1)}" x2="${tx1.toFixed(1)}" y2="${ty1.toFixed(1)}" stroke="rgba(201,191,168,0.35)" stroke-width="0.6" />`);
    }
  }

  function drawRing(chart, baseR, color) {
    if (!chart) return;
    for (const body of spread(ringBodies(chart), baseR)) {
      const [x, y] = polar(cx, cy, body.r, body.lon);
      const approx = body.name === 'Moon' && chart.timeAssumed && !chart.imported ? '~' : '';
      parts.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${color}" font-size="15">${body.glyph}${approx}</text>`);
    }
    const rising = finiteLon(chart.rising);
    if (rising != null && chart.rising?.sign) {
      const [x0, y0] = polar(cx, cy, baseR - 28, rising);
      const [x1, y1] = polar(cx, cy, baseR + 22, rising);
      const [lx, ly] = polar(cx, cy, baseR + 34, rising);
      parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${color}" stroke-width="1.2" />`);
      parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${color}" font-size="9" font-family="Segoe UI, sans-serif">AC</text>`);
    }
  }

  drawRing(chartA, 214, '#e8c87a');
  if (!opts.single) drawRing(chartB, 156, '#b7d4f0');

  if (aspects.length) {
    const rIn = opts.single ? 192 : 128;
    parts.push('<g class="asp-lines">');
    aspects.forEach((asp, i) => {
      const [x0, y0] = polar(cx, cy, rIn, asp.lonA);
      const [x1, y1] = polar(cx, cy, rIn, asp.lonB);
      const label = `${asp.a} ${asp.glyph} ${asp.b}`;
      const coords = `x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"`;
      parts.push(`<g class="asp-hit" data-asp="${i}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><line ${coords} class="asp-line asp-${asp.aspect}" /><line ${coords} class="asp-grab" /></g>`);
    });
    parts.push('</g>');
    parts.push('<circle cx="340" cy="340" r="60" class="asp-hub" />');
  }

  const nameA = esc(opts.outerName || firstName(personA));
  const nameB = esc(opts.single ? '' : (opts.innerName || firstName(personB)));
  parts.push(`<text x="340" y="328" text-anchor="middle" fill="#e8c87a" font-size="13" font-family="Palatino, Georgia, serif">${nameA}</text>`);
  parts.push('<text x="340" y="346" text-anchor="middle" fill="#8b93a7" font-size="11" font-family="Segoe UI, sans-serif">' + esc(opts.outerTag || 'outer') + '</text>');
  parts.push(`<text x="340" y="366" text-anchor="middle" fill="#b7d4f0" font-size="13" font-family="Palatino, Georgia, serif">${nameB}</text>`);
  parts.push('<text x="340" y="382" text-anchor="middle" fill="#8b93a7" font-size="11" font-family="Segoe UI, sans-serif">' + esc(opts.single ? '' : (opts.innerTag || 'inner')) + '</text>');
  parts.push('</svg>');

  const noteHtml = notes.length
    ? `<ul class="wheel-notes">${notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>`
    : '<p class="wheel-notes">Every body on the chart is drawn. Rising is shown only where that person has one.</p>';

  return `
    <figure class="biwheel-wrap">
      ${parts.join('')}
      <figcaption>
        <p class="fine-print">${opts.caption ? esc(opts.caption) : `Outer ring ${esc(personA?.name || '')} · inner ring ${esc(personB?.name || '')}`}. Tropical zodiac, 0° Aries at the left, signs counterclockwise. Positions are the ones already on each person.</p>
        ${noteHtml}
      </figcaption>
    </figure>
  `;
}
