/**
 * Readable multi-generation family tree with partner pairing and SVG links.
 */

import { computeGenerations, formatWhen } from './store.js';
import { computeChart, risingText, SIGN_GLYPHS, SIGN_COLORS, sunSignClassFromSign } from './astrology.js';
import { chineseYearText, fengShui, fourPillarsText, kuaInfo, lifePathNumber, pillarsHtml } from './year-cycle.js';
import { STAR_PLACEHOLDER } from './photo.js';

/**
 * Build layout units per generation.
 * A unit is either a partner-pair or a single person.
 * Children attach to a "parent unit" when both parents form a pair, else to primary parent.
 */
export function buildTreeModel(people) {
  const gens = computeGenerations(people);
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const placed = new Set();
  const unitsByGen = {};

  const maxGen = people.length ? Math.max(...Object.values(gens)) : 0;

  function makeUnit(members) {
    return {
      id: 'u_' + members.map((m) => m.id).sort().join('_'),
      members,
      gen: Math.max(...members.map((m) => gens[m.id] || 0)),
    };
  }

  for (let g = 0; g <= maxGen; g++) {
    const inGen = people.filter((p) => gens[p.id] === g);
    const units = [];
    for (const p of inGen) {
      if (placed.has(p.id)) continue;
      const partner = p.partnerId ? byId[p.partnerId] : null;
      // Pair only mutual partners in the same generation so a second marriage cannot steal the first.
      const mutual = partner && (partner.partnerId === p.id || !partner.partnerId);
      if (mutual && !placed.has(partner.id) && gens[partner.id] === g) {
        units.push(makeUnit([p, partner]));
        placed.add(p.id);
        placed.add(partner.id);
        continue;
      }
      units.push(makeUnit([p]));
      placed.add(p.id);
    }
    unitsByGen[g] = units;
  }

  // Parent unit lookup for a child: prefer unit containing both parents
  function parentUnitId(child) {
    const pids = child.parentIds || [];
    if (!pids.length) return null;
    for (let g = 0; g <= maxGen; g++) {
      for (const u of unitsByGen[g] || []) {
        const ids = u.members.map((m) => m.id);
        if (pids.every((pid) => ids.includes(pid))) return u.id;
        if (pids.some((pid) => ids.includes(pid))) {
          // fallback candidate
        }
      }
    }
    // fallback: unit of first parent
    for (let g = 0; g <= maxGen; g++) {
      for (const u of unitsByGen[g] || []) {
        if (u.members.some((m) => m.id === pids[0])) return u.id;
      }
    }
    return null;
  }

  const links = [];
  for (const p of people) {
    if (!p.parentIds?.length) continue;
    const from = parentUnitId(p);
    if (!from) continue;
    // child's unit
    let to = null;
    for (let g = 0; g <= maxGen; g++) {
      for (const u of unitsByGen[g] || []) {
        if (u.members.some((m) => m.id === p.id)) {
          to = u.id;
          break;
        }
      }
      if (to) break;
    }
    if (to && from !== to) {
      links.push({ from, to, childId: p.id });
    }
  }

  // Deduplicate identical from-to
  const seen = new Set();
  const uniqLinks = links.filter((l) => {
    const k = l.from + '->' + l.to;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return { unitsByGen, links: uniqLinks, maxGen, gens };
}

export const TREE_ZOOM_MIN = 0.5;
export const TREE_ZOOM_MAX = 2;
export const TREE_ZOOM_STEP = 0.1;
export const TREE_TAP_SLOP = 8;

/** One finger past the slop pans. Two fingers pinch. A short touch stays a tap. */
export function gestureKind(distance, pointerCount) {
  if (pointerCount >= 2) return 'pinch';
  if (distance > TREE_TAP_SLOP) return 'pan';
  return 'tap';
}

/** Pinch scale, snapped to the same 10% steps as the buttons. */
export function pinchZoom(startZoom, startDistance, nextDistance) {
  if (!(startDistance > 0) || !(nextDistance > 0)) return clampTreeZoom(startZoom);
  return clampTreeZoom(startZoom * (nextDistance / startDistance));
}

/** Drag the tree with the finger: scroll offsets move opposite the pointer. */
export function panOffset(startScroll, startPoint, point) {
  return {
    left: startScroll.left - (point.x - startPoint.x),
    top: startScroll.top - (point.y - startPoint.y),
  };
}

/** Snap to 10% steps and clamp to 50%–200%. */
export function clampTreeZoom(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  const stepped = Math.round(n * 10) / 10;
  return Math.min(TREE_ZOOM_MAX, Math.max(TREE_ZOOM_MIN, stepped));
}

export function renderTree(container, people, { onSelect, onTimePlace, display, zoom = 1, focusId = null, onZoom } = {}) {
  container._treeRo?.disconnect();
  container._treeRo = null;
  container.innerHTML = '';
  container.dataset.focusId = focusId || '';
  if (!people.length) {
    container.innerHTML = '<p class="empty-hint">No people yet. Add someone to begin the tree.</p>';
    return;
  }

  const model = buildTreeModel(people);
  const wrap = document.createElement('div');
  wrap.className = 'tree-wrap';

  const scroll = document.createElement('div');
  scroll.className = 'tree-scroll';

  const slot = document.createElement('div');
  slot.className = 'tree-zoom-slot';

  const canvas = document.createElement('div');
  canvas.className = 'tree-canvas' + (people.length > 24 ? ' compact' : '');

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('tree-lines');
  svg.setAttribute('aria-hidden', 'true');

  const gensEl = document.createElement('div');
  gensEl.className = 'tree-gens';

  const unitEls = {};

  for (let g = 0; g <= model.maxGen; g++) {
    const row = document.createElement('div');
    row.className = 'tree-gen';
    row.dataset.gen = String(g);

    const label = document.createElement('div');
    label.className = 'tree-gen-label';
    label.textContent = generationLabel(g, model.unitsByGen[g] || []);
    row.appendChild(label);

    const rowUnits = document.createElement('div');
    rowUnits.className = 'tree-units';

    for (const unit of model.unitsByGen[g] || []) {
      const uEl = document.createElement('div');
      uEl.className = 'tree-unit';
      uEl.dataset.unitId = unit.id;

      unit.members.forEach((person, idx) => {
        if (idx > 0) {
          const bond = document.createElement('span');
          bond.className = 'partner-bond';
          bond.title = 'Partners';
          bond.textContent = '◆';
          uEl.appendChild(bond);
        }
        uEl.appendChild(personCard(person, onSelect, display, onTimePlace));
      });

      rowUnits.appendChild(uEl);
      unitEls[unit.id] = uEl;
    }

    row.appendChild(rowUnits);
    gensEl.appendChild(row);
  }

  canvas.appendChild(svg);
  canvas.appendChild(gensEl);
  slot.appendChild(canvas);
  scroll.appendChild(slot);
  wrap.appendChild(scroll);
  container.appendChild(wrap);

  const z = clampTreeZoom(zoom);
  setTreeCanvasZoom(container, z, { focusId, centerFocus: z !== 1 });

  // Draw links after layout. Coordinates are in unscaled canvas space; CSS scale zooms them with the cards.
  requestAnimationFrame(() => {
    syncTreeZoomSlot(container);
    drawLinks(svg, canvas, unitEls, model.links);
  });

  const ro = new ResizeObserver(() => {
    syncTreeZoomSlot(container);
    drawLinks(svg, canvas, unitEls, model.links);
  });
  ro.observe(canvas);
  container._treeRo = ro;
  bindTreeGestures(container, { onZoom });
}

/**
 * Touch pan and pinch on the tree scroller.
 * A short tap still opens a card. Mouse and keyboard zoom are unchanged.
 */
export function bindTreeGestures(container, { onZoom } = {}) {
  const scroll = container.querySelector('.tree-scroll');
  const canvas = container.querySelector('.tree-canvas');
  if (!scroll || !canvas || scroll.dataset.gestures === '1') return;
  scroll.dataset.gestures = '1';

  const pointers = new Map();
  let pinch = null;
  let pan = null;
  let moved = false;

  const zoomNow = () => clampTreeZoom(canvas.dataset.zoom || '1');
  const applyZoom = (next, persist) => {
    const zoom = setTreeCanvasZoom(container, next, {
      focusId: container.dataset.focusId || null,
      preserve: true,
    });
    onZoom?.(zoom, { persist });
  };

  scroll.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      pan = { x: event.clientX, y: event.clientY, left: scroll.scrollLeft, top: scroll.scrollTop };
      moved = false;
      pinch = null;
    } else if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      pinch = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        zoom: zoomNow(),
      };
      pan = null;
    }
  });

  scroll.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2 && pinch) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      applyZoom(pinchZoom(pinch.zoom, pinch.dist, dist), false);
      event.preventDefault();
      return;
    }
    if (!pan || pointers.size !== 1) return;
    const distance = Math.hypot(event.clientX - pan.x, event.clientY - pan.y);
    if (gestureKind(distance, 1) !== 'pan') return;
    moved = true;
    scroll.dataset.suppressClick = '1';
    const next = panOffset(
      { left: pan.left, top: pan.top },
      { x: pan.x, y: pan.y },
      { x: event.clientX, y: event.clientY },
    );
    scroll.scrollLeft = next.left;
    scroll.scrollTop = next.top;
    event.preventDefault();
  }, { passive: false });

  const end = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pointers.size < 2 && pinch) {
      applyZoom(zoomNow(), true);
      pinch = null;
    }
    if (pointers.size === 0) {
      pan = null;
      moved = false;
    }
  };
  scroll.addEventListener('pointerup', end);
  scroll.addEventListener('pointercancel', end);
  scroll.addEventListener('click', (event) => {
    if (scroll.dataset.suppressClick !== '1') return;
    event.preventDefault();
    event.stopPropagation();
    delete scroll.dataset.suppressClick;
  }, true);
}

/**
 * Scale the tree canvas inside its slot so cards and lines zoom together.
 * preserve keeps the focus card from jumping in the viewport.
 * centerFocus (fresh render, zoom ≠ 100%) scrolls the focus person toward the middle.
 */
export function setTreeCanvasZoom(container, zoom, { focusId = null, preserve = false, centerFocus = false } = {}) {
  const scroll = container.querySelector('.tree-scroll');
  const slot = container.querySelector('.tree-zoom-slot');
  const canvas = container.querySelector('.tree-canvas');
  if (!scroll || !slot || !canvas) return clampTreeZoom(zoom);

  const next = clampTreeZoom(zoom);
  const focusEl = focusId ? canvas.querySelector(`[data-id="${focusId}"]`) : null;
  const before = preserve && focusEl ? focusEl.getBoundingClientRect() : null;

  canvas.dataset.zoom = String(next);
  canvas.style.transformOrigin = '0 0';
  canvas.style.transform = `scale(${next})`;
  syncTreeZoomSlot(container);

  const fits = slot.offsetWidth <= scroll.clientWidth + 1;
  if (fits) {
    slot.style.marginLeft = 'auto';
    slot.style.marginRight = 'auto';
  } else {
    slot.style.marginLeft = '0px';
    slot.style.marginRight = '0px';
  }

  if (preserve && focusEl && before) {
    const after = focusEl.getBoundingClientRect();
    const dx = after.left - before.left;
    if (!fits && Math.abs(dx) > 0.5) scroll.scrollLeft += dx;
    const dy = focusEl.getBoundingClientRect().top - before.top;
    if (Math.abs(dy) > 0.5) window.scrollBy(0, dy);
  } else if (centerFocus && focusEl && !fits) {
    const box = boxWithin(focusEl, canvas);
    const center = (box.x + box.w / 2) * next;
    scroll.scrollLeft = Math.max(0, center - scroll.clientWidth / 2);
  }

  return next;
}

function syncTreeZoomSlot(container) {
  const slot = container.querySelector('.tree-zoom-slot');
  const canvas = container.querySelector('.tree-canvas');
  if (!slot || !canvas) return;
  const zoom = clampTreeZoom(canvas.dataset.zoom || '1');
  const w = canvas.offsetWidth;
  const h = canvas.offsetHeight;
  if (!w || !h) return;
  // A few extra pixels so scaled strokes are not clipped by the slot.
  slot.style.width = `${Math.ceil(w * zoom) + 4}px`;
  slot.style.height = `${Math.ceil(h * zoom) + 4}px`;
}

function generationLabel(g, units) {
  const years = [];
  for (const unit of units) {
    for (const member of unit.members) {
      const match = String(member.birthDate || '').match(/(\d{4})/);
      if (match) years.push(Number(match[1]));
    }
  }
  const title = g === 0 ? 'Earliest in view' : `Generation ${g + 1}`;
  if (!years.length) return title;
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  return lo === hi ? `${title} · ${lo}` : `${title} · ${lo}–${hi}`;
}

const DEFAULT_DISPLAY = {
  sunSign: true,
  moonSign: true,
  rising: false,
  birthDate: true,
  deathDate: true,
  birthPlace: false,
  chineseYear: true,
  kua: false,
  eastWest: false,
  goodDirections: false,
  avoidDirections: false,
  numbers: false,
  colours: false,
  lifePath: false,
};

function personCard(person, onSelect, display, onTimePlace) {
  const show = { ...DEFAULT_DISPLAY, ...(display || {}) };
  const chart = computeChart(person);
  const card = document.createElement('div');
  const signClass = chart?.sun?.sign ? sunSignClassFromSign(chart.sun.sign) : '';
  card.className = 'person-card' + (chart ? '' : ' no-chart') + (signClass ? ' ' + signClass : '');
  card.dataset.id = person.id;
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  if (chart?.sun?.sign && SIGN_COLORS[chart.sun.sign]) {
    const c = SIGN_COLORS[chart.sun.sign];
    card.style.setProperty('--sign-border', c.border);
    card.style.setProperty('--sign-tint', c.tint);
  }

  const photoSrc = person.photo || STAR_PLACEHOLDER;
  const parts = [];
  parts.push(`<span class="card-avatar" aria-hidden="true"><img src="${photoSrc}" alt="" /></span>`);
  if (show.sunSign) {
    const glyph = chart ? SIGN_GLYPHS[chart.sun.sign] : '✧';
    parts.push(`<span class="card-glyph">${glyph}</span>`);
  }
  parts.push(`<span class="card-name">${escapeHtml(person.name)}</span>`);

  if (show.sunSign) {
    const meta = chart
      ? `${chart.sun.sign} · ${chart.element}`
      : person.birthDate
        ? 'Incomplete date · no chart'
        : 'No birth date';
    parts.push(`<span class="card-meta">${escapeHtml(meta)}</span>`);
  }

  if (show.moonSign && person.birthTime && chart?.moon?.sign) {
    parts.push(
      `<span class="card-moon">${SIGN_GLYPHS[chart.moon.sign] || '☾'} ${escapeHtml(chart.moon.sign)} moon</span>`
    );
  }
  if (show.rising && person.birthTime) {
    const rising = risingText(person);
    if (rising) parts.push(`<span class="card-moon">${escapeHtml(rising)} rising</span>`);
  }

  const birth = show.birthDate ? formatWhen(person.birthDate, person.birthPrecision) : '';
  const death = show.deathDate ? formatWhen(person.deathDate, person.deathPrecision) : '';
  let when = '';
  if (show.birthDate || show.deathDate) {
    if (birth && death) when = `${birth} – ${death}`;
    else if (birth) when = birth;
    else if (death) when = `d. ${death}`;
    else if (show.birthDate) when = 'Date unknown';
  }
  if (when) parts.push(`<span class="card-year">${escapeHtml(when)}</span>`);

  if (show.birthPlace && person.birthPlace) {
    parts.push(`<span class="card-place">${escapeHtml(person.birthPlace)}</span>`);
  }

  if (show.chineseYear) {
    const yearText = chineseYearText(person);
    if (yearText) parts.push(`<span class="card-chinese">${escapeHtml(yearText)}</span>`);
  }
  if (show.kua || show.eastWest) {
    const info = kuaInfo(person);
    if (show.kua && info) parts.push(`<span class="card-kua">Kua ${info.kua}</span>`);
    if (show.eastWest && info?.group) parts.push(`<span class="card-kua">${escapeHtml(info.group)} group</span>`);
  }
  if (show.lifePath) {
    const life = lifePathNumber(person);
    if (life) parts.push(`<span class="card-life">Life path ${life}</span>`);
  }
  if (show.fourPillars) {
    const pillars = fourPillarsText(person);
    if (pillars) parts.push(pillarsHtml(pillars));
  }
  if (show.goodDirections || show.avoidDirections || show.numbers || show.colours) {
    const feng = fengShui(person);
    if (feng) {
      if (show.goodDirections) parts.push(`<span class="card-feng">Good: ${escapeHtml(feng.good)}</span>`);
      if (show.avoidDirections) parts.push(`<span class="card-feng">Avoid: ${escapeHtml(feng.avoid)}</span>`);
      if (show.numbers) parts.push(`<span class="card-feng">Numbers: ${escapeHtml(feng.numbers)}</span>`);
      if (show.colours) parts.push(`<span class="card-feng">Colours: ${escapeHtml(feng.colours)}</span>`);
    }
  }

  card.innerHTML = parts.join('\n    ');

  const tp = document.createElement('button');
  tp.type = 'button';
  tp.className = 'card-time-place';
  tp.textContent = 'Time & place';
  tp.addEventListener('click', (e) => {
    e.stopPropagation();
    onTimePlace?.(person.id, tp);
  });
  card.appendChild(tp);

  const open = () => onSelect?.(person.id);
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  });
  return card;
}

function boxWithin(el, canvas) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== canvas) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function drawLinks(svg, canvas, unitEls, links) {
  // Layout pixels, not visual pixels. The canvas CSS scale zooms the SVG with the cards.
  svg.setAttribute('width', String(canvas.offsetWidth));
  svg.setAttribute('height', String(canvas.offsetHeight));
  svg.innerHTML = '';

  for (const link of links) {
    const fromEl = unitEls[link.from];
    const toEl = unitEls[link.to];
    if (!fromEl || !toEl) continue;

    const a = boxWithin(fromEl, canvas);
    const b = boxWithin(toEl, canvas);

    const x1 = a.x + a.w / 2;
    const y1 = a.y + a.h;
    const x2 = b.x + b.w / 2;
    const y2 = b.y;
    const midY = (y1 + y2) / 2;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`
    );
    path.setAttribute('class', 'tree-link');
    svg.appendChild(path);
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
