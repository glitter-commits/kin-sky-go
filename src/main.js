import './style.css';
import {
  loadPeople,
  loadSamplePeople,
  savePeople,
  upsertPerson,
  deletePerson,
  createBlankPerson,
  getPerson,
  seedFamily,
  takePruned,
  getAutoPruneSummary,
  formatWhen,
  defaultFocusId,
  peopleInBranch,
  peopleWithinGenerations,
  omitFocusSiblingBranches,
  hasChartableBirth,
  useFamilyStorageKey,
  SAMPLE_STORAGE_KEY,
} from './store.js';
import {
  computeChart,
  formatPlacement,
  SIGN_GLYPHS,
  ELEMENT_GLYPHS,
  PLANETS,
  isChartable,
  risingText,
  SIGN_COLORS,
  sunSignClassFromSign,
} from './astrology.js';
import { chineseYearText, fengShui, fourPillarsText, kuaInfo, lifePathNumber, pillarsHtml } from './year-cycle.js';
import { renderTree, setTreeCanvasZoom, clampTreeZoom, TREE_ZOOM_MIN, TREE_ZOOM_MAX, TREE_ZOOM_STEP } from './tree.js';
import { comparePeople, harmonyLabel } from './synastry.js';
import { biWheelHtml } from './wheel.js';
import { abyssWheelHtml, bindAbyssWheel, withOuterPlanets, withCalculatedMoon } from './abyss-wheel.js';
import { homeNatalId } from './known-family.js';
import { natalHouses } from './houses.js';
import { natalBodies, natalAspects, synastryAspects, transitAspects, skyBodies, chartFromBodies } from './aspects.js';
import { aspectSectionHtml, bindAspectUI } from './aspect-ui.js';
import { zonedCivilToUtc } from './astrology.js';
import { parseGedcom } from './gedcom.js';
import { fileToPhotoDataUrl, STAR_PLACEHOLDER } from './photo.js';
import { downloadFamilyPdf, downloadFamilyExcel } from './export.js';
import { findDuplicateGroups } from './duplicates.js';
import { createUpdater } from './pwa-client.js';
import { sampleFamily } from './sample-family.js';

const sampleMode = new URLSearchParams(window.location.search).get('sample') === '1';
if (sampleMode) useFamilyStorageKey(SAMPLE_STORAGE_KEY);

let people = sampleMode ? loadSamplePeople() : loadPeople();
let autoPruneCounts = getAutoPruneSummary();
let view = 'tree'; // tree | people | synastry | natal | transit
let natalId = null;
let natalOpened = false;
let natalStyle = 'abyss'; // abyss | classic, for this visit only
let stopNatalTour = null;
let transitId = null;
let transitWhen = null; // 'YYYY-MM-DDTHH:MM' in Perth time
let selectedId = null;
let synastryA = null;
let synastryB = null;
let editingId = null; // null = closed; 'new' or id
let treeScope = 'branch'; // branch | all
let treeFocusId = null;
let peopleQuery = '';
let onlyFullBirthdays = false;
let branchWidth = 'close'; // close | wider | wide
let generationDepth = 'all'; // 'all' or 2..20
let showSiblings = true;
let duplicatesOpen = false;
let duplicateConfirmId = null;
let drawWheel = false;
let toolsOpen = null;
const DISPLAY_KEY = sampleMode ? 'kin-and-sky:sample:card-display' : 'kin-and-sky:card-display';
const SORT_KEY = sampleMode ? 'kin-and-sky:sample:sort' : 'kin-and-sky:sort';
const ZOOM_KEY = sampleMode ? 'kin-and-sky:sample:zoom' : 'kin-and-sky:zoom';

function loadTreeZoom() {
  try {
    const raw = localStorage.getItem(ZOOM_KEY);
    if (raw != null && raw !== '') {
      const v = Number(raw);
      if (Number.isFinite(v)) return clampTreeZoom(v);
    }
  } catch (_) { /* ignore */ }
  if (window.innerWidth <= 480) return 0.7;
  return 1;
}

function saveTreeZoom(zoom) {
  try {
    localStorage.setItem(ZOOM_KEY, String(zoom));
  } catch (_) { /* ignore */ }
}

let treeZoom = loadTreeZoom();

function loadSortMode() {
  try {
    const v = localStorage.getItem(SORT_KEY);
    if (v === 'name' || v === 'birth' || v === 'death') return v;
  } catch (_) { /* ignore */ }
  return 'name';
}

function saveSortMode(mode) {
  try {
    localStorage.setItem(SORT_KEY, mode);
  } catch (_) { /* ignore */ }
}

let peopleSort = loadSortMode();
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
  fourPillars: false,
};

function cardToggleHtml() {
  const box = (key, label) =>
    `<label class="tool-check"><input type="checkbox" data-display="${key}"${cardDisplay[key] ? ' checked' : ''} /> ${label}</label>`;
  return [
    box('sunSign', 'Sun sign'),
    box('moonSign', 'Moon sign'),
    box('rising', 'Rising'),
    box('birthDate', 'Birth date'),
    box('deathDate', 'Death date'),
    box('birthPlace', 'Birth place'),
    box('chineseYear', 'Chinese year'),
    box('kua', 'Kua'),
    box('eastWest', 'East or West group'),
    box('goodDirections', 'Good directions'),
    box('avoidDirections', 'Directions to avoid'),
    box('numbers', 'Numbers'),
    box('colours', 'Colours'),
    box('lifePath', 'Life path'),
    box('fourPillars', 'Four pillars'),
  ].join('\n        ');
}

function loadDisplayPrefs() {
  try {
    const raw = localStorage.getItem(DISPLAY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_DISPLAY, ...parsed };
    }
  } catch (_) { /* ignore */ }
  if (sampleMode) return { ...DEFAULT_DISPLAY, fourPillars: true };
  return { ...DEFAULT_DISPLAY };
}

function saveDisplayPrefs(prefs) {
  try {
    localStorage.setItem(DISPLAY_KEY, JSON.stringify(prefs));
  } catch (_) { /* ignore */ }
}

let cardDisplay = loadDisplayPrefs();

function visiblePeople(list) {
  if (!onlyFullBirthdays) return list;
  return list.filter(hasChartableBirth);
}

const app = document.querySelector('#app');

function navButtons() {
  return `
    <button type="button" data-view="tree" class="nav-btn" role="tab">Tree</button>
    <button type="button" data-view="people" class="nav-btn" role="tab">People</button>
    <button type="button" data-view="synastry" class="nav-btn" role="tab">Synastry</button>
    <button type="button" data-view="natal" class="nav-btn" role="tab">Natal</button>
    <button type="button" data-view="transit" class="nav-btn" role="tab">Transits</button>
  `;
}

function mount() {
  app.innerHTML = `
    <div class="sky" aria-hidden="true"></div>
    <header class="site-header">
      ${sampleMode ? '<p class="sample-banner" role="status">Sample family on this screen. Your saved tree is not read or replaced.</p>' : ''}
      <p id="offline-note" class="offline-note" hidden>Offline. The saved app shell is open. Your family book stays in this browser.</p>
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">✦</div>
        <div>
          <h1 class="brand-title">Kin &amp; Sky</h1>
          <p class="brand-tag">Your family, written in the stars.</p>
        </div>
      </div>
      <nav class="nav nav-top" role="tablist" aria-label="Sections">${navButtons()}</nav>
      <div class="header-actions">
        <button type="button" class="btn btn-ghost" id="btn-upload-ged">Upload GEDCOM</button>
        <input id="ged-file" type="file" accept=".ged,.gedcom" hidden />
        <button type="button" class="btn btn-ghost" id="btn-duplicates" aria-pressed="false">Duplicates</button>
        <button type="button" class="btn btn-gold" id="btn-add">Add person</button>
      </div>
    </header>
    <main class="main" id="main"></main>
    <footer class="site-footer">
      <p>Charts use the tropical zodiac via astronomy-engine, computed in your browser. Approximations are labeled. Interpretive, not predictive. Data stays in localStorage.</p>
      <p>Home-screen installation is prepared for a later HTTPS host. A phone cannot install this copy from a plain network address.</p>
    </footer>
    <nav class="nav nav-bottom" role="tablist" aria-label="Sections">${navButtons()}</nav>
    <div id="update-banner" class="update-banner" hidden>
      <p>A newer copy of Kin &amp; Sky is ready. Your saved family stays in this browser.</p>
      <button type="button" class="btn btn-gold" id="update-apply">Update</button>
      <button type="button" class="btn btn-ghost" id="update-later">Not now</button>
    </div>
    <div id="duplicates-root"></div>
    <div id="modal-root"></div>
  `;

  app.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      view = btn.dataset.view;
      render();
    });
  });
  app.querySelector('#btn-add').addEventListener('click', () => openEditor('new'));
  app.querySelector('#btn-duplicates').addEventListener('click', () => {
    duplicatesOpen = !duplicatesOpen;
    if (!duplicatesOpen) duplicateConfirmId = null;
    render();
  });
  app.querySelector('#btn-upload-ged').addEventListener('click', () => {
    app.querySelector('#ged-file').click();
  });
  app.querySelector('#ged-file').addEventListener('change', onGedcomChosen);
  syncOfflineNote();
  window.addEventListener('online', syncOfflineNote);
  window.addEventListener('offline', syncOfflineNote);

  render();
  startPwa();
}

function syncOfflineNote() {
  const note = document.querySelector('#offline-note');
  if (note) note.hidden = navigator.onLine;
}

function startPwa() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const banner = document.querySelector('#update-banner');
  const updater = createUpdater({
    hasController: Boolean(navigator.serviceWorker.controller),
    onReady: () => {
      if (banner) banner.hidden = false;
    },
    onReload: () => window.location.reload(),
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => updater.onControllerChange());
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
    const poke = () => updater.onInstalled({
      hasControllerNow: Boolean(navigator.serviceWorker.controller),
      hasWaiting: Boolean(reg.waiting),
    });
    poke();
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', poke);
    });
    document.querySelector('#update-apply')?.addEventListener('click', () => updater.accept(reg.waiting));
    document.querySelector('#update-later')?.addEventListener('click', () => {
      if (banner) banner.hidden = true;
    });
  }).catch(() => {
    /* The app keeps working if the worker cannot register. */
  });
}

function render() {
  app.querySelectorAll('.nav-btn').forEach((btn) => {
    const on = btn.dataset.view === view;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });

  if (stopNatalTour) {
    stopNatalTour();
    stopNatalTour = null;
  }

  const main = app.querySelector('#main');
  if (view === 'tree') renderTreeView(main);
  else if (view === 'people') renderPeopleView(main);
  else if (view === 'natal') renderNatalView(main);
  else if (view === 'transit') renderTransitView(main);
  else renderSynastryView(main);

  renderModal();
  renderDuplicates();
}

function generationDepthOptions() {
  const all = `<option value="all"${generationDepth === 'all' ? ' selected' : ''}>All</option>`;
  const nums = [];
  for (let n = 2; n <= 20; n += 1) {
    nums.push(`<option value="${n}"${generationDepth === n ? ' selected' : ''}>${n}</option>`);
  }
  return all + nums.join('');
}

function renderTreeView(main) {
  if (!treeFocusId || !getPerson(people, treeFocusId)) treeFocusId = defaultFocusId(people);
  const focus = getPerson(people, treeFocusId);
  const generationLimit = generationDepth === 'all' ? null : generationDepth;
  const branch = generationLimit
    ? peopleWithinGenerations(people, treeFocusId, generationLimit, { siblings: showSiblings })
    : (treeScope === 'all'
      ? (showSiblings ? people : omitFocusSiblingBranches(people, treeFocusId))
      : peopleInBranch(people, treeFocusId, branchWidth, showSiblings));
  const shown = visiblePeople(branch);
  const options = sortedPeople(people)
    .map((p) => `<option value="${escapeAttr(p.id)}"${p.id === treeFocusId ? ' selected' : ''}>${escapeHtml(p.name)}</option>`)
    .join('');
  const widthNote = generationLimit
    ? (generationLimit === 2
      ? `focus, parents, children, and their partners${showSiblings ? ', including siblings' : ''}`
      : `focus plus ${generationLimit - 1} above and below, and their partners${showSiblings ? ', including siblings' : ''}`)
    : branchWidth === 'wide'
      ? 'close family, siblings, aunts and uncles, cousins, and grandparents\' siblings and their children'
      : branchWidth === 'wider'
        ? 'close family, siblings, and aunts and uncles — not cousins'
        : (showSiblings
          ? 'the focus person, their parents, their children, the partners of those people, and siblings of the focus (not the siblings\' children)'
          : 'the focus person, their parents, their children, and the partners of those people');
  const lede = generationLimit
    ? `${treeScope === 'all' ? 'Entire tree' : 'Branch'} around ${focus ? focus.name : 'the family'} — ${shown.length} of ${people.length} people, ${generationLimit} generations (${widthNote}).`
    : treeScope === 'all'
      ? `Entire tree — ${shown.length}${onlyFullBirthdays ? ' with full birthdays' : ''} of ${people.length} people${showSiblings ? '' : ', without siblings of the focus'}. Scroll sideways along each generation. Incomplete dates stay in the book and are not given a chart.`
      : `Branch around ${focus ? focus.name : 'the family'} — ${shown.length} of ${people.length} people (${widthNote}). Everyone else is listed under People.`;

  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>Family tree</h2>
        <p class="lede">${escapeHtml(lede)}</p>
      </div>
      <div class="tree-tools">
        <div class="tree-zoom" role="group" aria-label="Zoom">
          <button type="button" class="btn btn-ghost" id="btn-zoom-out"${treeZoom <= TREE_ZOOM_MIN ? ' disabled' : ''} title="Zoom out (Ctrl/Cmd −)">Zoom out</button>
          <span class="zoom-level" id="zoom-level" aria-live="polite">${Math.round(treeZoom * 100)}%</span>
          <button type="button" class="btn btn-ghost" id="btn-zoom-in"${treeZoom >= TREE_ZOOM_MAX ? ' disabled' : ''} title="Zoom in (Ctrl/Cmd +)">Zoom in</button>
        </div>
        <label>Focus
          <select id="tree-focus">${options}</select>
        </label>
        ${sortControlHtml()}
        <button type="button" class="btn ${treeScope === 'branch' ? 'btn-gold' : 'btn-ghost'}" id="btn-branch">Show branch</button>
        <button type="button" class="btn ${treeScope === 'all' ? 'btn-gold' : 'btn-ghost'}" id="btn-all">Entire tree</button>
      </div>
      <details class="tool-fold"${toolsFoldAttr()}>
        <summary>Filters, cards, and downloads</summary>
      <div class="tree-tools">
        <button type="button" class="btn btn-ghost" id="btn-reseed-tree">${resetTreeLabel()}</button>
        <button type="button" class="btn btn-ghost" id="btn-download-pdf">Download PDF</button>
        <button type="button" class="btn btn-ghost" id="btn-download-excel">Download Excel</button>
        <p class="gesture-hint">Drag with one finger to move the tree. Pinch, or use the buttons, to zoom. Ctrl or Cmd plus and minus zoom from a keyboard.</p>
      </div>
      <div class="tree-tools tree-filters">
        <label class="tool-check">
          <input type="checkbox" id="toggle-birthdays"${onlyFullBirthdays ? ' checked' : ''} />
          Show only people with birth dates
        </label>
        <label class="branch-width-label">How much family
          <select id="branch-width"${treeScope === 'all' || generationLimit ? ' disabled' : ''}>
            <option value="close"${branchWidth === 'close' ? ' selected' : ''}>Close</option>
            <option value="wider"${branchWidth === 'wider' ? ' selected' : ''}>Wider</option>
            <option value="wide"${branchWidth === 'wide' ? ' selected' : ''}>Wide</option>
          </select>
        </label>
        <label class="branch-width-label generation-label">Generations
          <select id="generation-depth">
            ${generationDepthOptions()}
          </select>
        </label>
        <label class="tool-check">
          <input type="checkbox" id="toggle-siblings"${showSiblings ? ' checked' : ''} />
          Siblings
        </label>
      </div>
      <div class="tree-tools tree-card-toggles" role="group" aria-label="Values on cards">
        <span class="tools-hint">On cards</span>
        ${cardToggleHtml()}
      </div>
      </details>
      <div id="tree-root" class="tree-root"></div>
    </section>
  `;
  main.querySelector('#btn-zoom-in').addEventListener('click', () => changeTreeZoom(treeZoom + TREE_ZOOM_STEP));
  main.querySelector('#btn-zoom-out').addEventListener('click', () => changeTreeZoom(treeZoom - TREE_ZOOM_STEP));
  main.querySelector('#tree-focus').addEventListener('change', (e) => {
    treeFocusId = e.target.value;
    treeScope = 'branch';
    render();
  });
  bindSortSelect(main);
  main.querySelector('#btn-branch').addEventListener('click', () => {
    treeScope = 'branch';
    render();
  });
  main.querySelector('#btn-all').addEventListener('click', () => {
    treeScope = 'all';
    render();
  });
  main.querySelector('#btn-reseed-tree').addEventListener('click', reseedImported);
  main.querySelector('#btn-download-pdf').addEventListener('click', () => downloadFamilyPdf(sortedPeople(shown)));
  main.querySelector('#btn-download-excel').addEventListener('click', () => downloadFamilyExcel(sortedPeople(shown)));
  main.querySelector('#toggle-birthdays').addEventListener('change', (e) => {
    onlyFullBirthdays = e.target.checked;
    render();
  });
  main.querySelector('#branch-width').addEventListener('change', (e) => {
    branchWidth = e.target.value;
    treeScope = 'branch';
    render();
  });
  main.querySelector('#generation-depth').addEventListener('change', (e) => {
    if (e.target.value === 'all') generationDepth = 'all';
    else {
      const n = Math.round(Number(e.target.value));
      generationDepth = n >= 2 && n <= 20 ? n : 'all';
    }
    render();
  });
  main.querySelector('#toggle-siblings').addEventListener('change', (e) => {
    showSiblings = e.target.checked;
    render();
  });
  main.querySelectorAll('[data-display]').forEach((input) => {
    input.addEventListener('change', () => {
      cardDisplay = {
        ...cardDisplay,
        [input.dataset.display]: input.checked,
      };
      saveDisplayPrefs(cardDisplay);
      render();
    });
  });
  renderTree(main.querySelector('#tree-root'), shown, {
    zoom: treeZoom,
    focusId: treeFocusId,
    display: cardDisplay,
    onSelect: (id) => {
      selectedId = id;
      editingId = id;
      render();
    },
    onTimePlace: (id, anchor) => openTimePlaceForm(id, anchor),
    onZoom: (next, { persist }) => {
      treeZoom = next;
      if (persist) saveTreeZoom(treeZoom);
      syncZoomControls();
    },
  });
  bindToolFold(main);
}

function peopleRowDetail(p) {
  const bits = [];
  const when = cardDisplay.birthDate ? formatWhen(p.birthDate, p.birthPrecision) : '';
  const death = cardDisplay.deathDate ? formatWhen(p.deathDate, p.deathPrecision) : '';
  if (when && death) bits.push(`${when} – ${death}`);
  else if (when) bits.push(p.birthTime ? `${when} · ${p.birthTime}` : when);
  else if (death) bits.push(`d. ${death}`);
  else if (cardDisplay.birthDate) bits.push('No birth date');

  const c = isChartable(p) ? computeChart(p) : null;
  if (cardDisplay.sunSign) {
    if (c) bits.push(`${c.sun.sign} sun`);
    else if (!cardDisplay.birthDate || when) bits.push('No chart without a full day');
  }
  if (cardDisplay.moonSign && p.birthTime && c?.moon?.sign) {
    bits.push(`${c.moon.sign} moon`);
  }
  if (cardDisplay.rising && p.birthTime) {
    const rising = risingText(p);
    if (rising) bits.push(`${rising} rising`);
  }
  if (cardDisplay.birthPlace && p.birthPlace) bits.push(p.birthPlace);
  if (cardDisplay.chineseYear) {
    const yearText = chineseYearText(p);
    if (yearText) bits.push(yearText);
  }
  if (cardDisplay.kua || cardDisplay.eastWest) {
    const info = kuaInfo(p);
    if (cardDisplay.kua && info) bits.push(`Kua ${info.kua}`);
    if (cardDisplay.eastWest && info?.group) bits.push(`${info.group} group`);
  }
  if (cardDisplay.lifePath) {
    const life = lifePathNumber(p);
    if (life) bits.push(`Life path ${life}`);
  }
  if (cardDisplay.goodDirections || cardDisplay.avoidDirections || cardDisplay.numbers || cardDisplay.colours) {
    const feng = fengShui(p);
    if (feng) {
      if (cardDisplay.goodDirections) bits.push(`Good: ${feng.good}`);
      if (cardDisplay.avoidDirections) bits.push(`Avoid: ${feng.avoid}`);
      if (cardDisplay.numbers) bits.push(`Numbers: ${feng.numbers}`);
      if (cardDisplay.colours) bits.push(`Colours: ${feng.colours}`);
    }
  }
  return bits.join(' · ') || '—';
}

function renderPeopleView(main) {
  const q = peopleQuery.trim().toLowerCase();
  const sorted = sortedPeople(visiblePeople(people).filter((p) => {
    if (!q) return true;
    const blob = `${p.name} ${p.birthPlace || ''} ${formatWhen(p.birthDate, p.birthPrecision)}`.toLowerCase();
    return blob.includes(q);
  }));
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head row-between">
        <div>
          <h2>People</h2>
          <p class="lede">${sorted.length} shown · ${people.length} in the family.</p>
        </div>
        <div class="panel-actions">
          <button type="button" class="btn btn-ghost" id="btn-download-pdf">Download PDF</button>
          <button type="button" class="btn btn-ghost" id="btn-download-excel">Download Excel</button>
          <button type="button" class="btn btn-ghost" id="btn-reseed">${resetTreeLabel()}</button>
        </div>
      </div>
      <details class="tool-fold"${toolsFoldAttr()}>
        <summary>Filters and card fields</summary>
      <div class="tree-tools tree-filters">
        <label class="tool-check">
          <input type="checkbox" id="toggle-birthdays"${onlyFullBirthdays ? ' checked' : ''} />
          Show only people with birth dates
        </label>
      </div>
      <div class="tree-tools tree-card-toggles" role="group" aria-label="Values on cards">
        <span class="tools-hint">On cards</span>
        ${cardToggleHtml()}
      </div>
      </details>
      <div class="people-tools">
        <label class="people-search">Find
          <input id="people-q" type="search" value="${escapeAttr(peopleQuery)}" placeholder="Name or place" />
        </label>
        ${sortControlHtml()}
      </div>
      <ul class="people-list">
        ${sorted
          .map((p) => {
            const c = isChartable(p) ? computeChart(p) : null;
            const glyph = cardDisplay.sunSign ? (c ? SIGN_GLYPHS[c.sun.sign] : '✧') : '';
            const detail = peopleRowDetail(p);
            const avatar = p.photo || STAR_PLACEHOLDER;
            const signClass = c?.sun?.sign ? sunSignClassFromSign(c.sun.sign) : '';
            const signStyle = c?.sun?.sign && SIGN_COLORS[c.sun.sign]
              ? ` style="--sign-border:${SIGN_COLORS[c.sun.sign].border};--sign-tint:${SIGN_COLORS[c.sun.sign].tint}"`
              : '';
            return `<li class="people-li">
              <button type="button" class="people-row${signClass ? ' ' + signClass : ''}" data-id="${p.id}"${signStyle}>
                <span class="row-avatar" aria-hidden="true"><img src="${avatar}" alt="" /></span>
                ${glyph ? `<span class="row-glyph">${glyph}</span>` : '<span class="row-glyph row-glyph-empty"></span>'}
                <span class="row-body">
                  <strong>${escapeHtml(p.name)}</strong>
                  <span>${escapeHtml(detail)}</span>
                  ${cardDisplay.fourPillars ? pillarsHtml(fourPillarsText(p)) : ''}
                </span>
                <span class="row-chev">›</span>
              </button>
              <button type="button" class="btn-time-place" data-time-place="${p.id}">Time &amp; place</button>
            </li>`;
          })
          .join('')}
      </ul>
    </section>
  `;
  const qInput = main.querySelector('#people-q');
  qInput.addEventListener('input', () => {
    peopleQuery = qInput.value;
    const caret = qInput.selectionStart;
    render();
    const again = app.querySelector('#people-q');
    if (again) {
      again.focus();
      const pos = Math.min(caret ?? again.value.length, again.value.length);
      again.setSelectionRange(pos, pos);
    }
  });
  main.querySelectorAll('.people-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedId = btn.dataset.id;
      editingId = btn.dataset.id;
      render();
    });
  });
  main.querySelectorAll('[data-time-place]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTimePlaceForm(btn.dataset.timePlace, btn);
    });
  });
  main.querySelector('#btn-reseed')?.addEventListener('click', reseedImported);
  main.querySelector('#btn-download-pdf')?.addEventListener('click', () => downloadFamilyPdf(sorted));
  main.querySelector('#btn-download-excel')?.addEventListener('click', () => downloadFamilyExcel(sorted));
  main.querySelector('#toggle-birthdays')?.addEventListener('change', (e) => {
    onlyFullBirthdays = e.target.checked;
    render();
  });
  main.querySelectorAll('[data-display]').forEach((input) => {
    input.addEventListener('change', () => {
      cardDisplay = {
        ...cardDisplay,
        [input.dataset.display]: input.checked,
      };
      saveDisplayPrefs(cardDisplay);
      render();
    });
  });
  bindSortSelect(main);
  bindToolFold(main);
}

function toolsFoldAttr() {
  const open = toolsOpen == null ? window.matchMedia('(min-width: 801px)').matches : toolsOpen;
  return open ? ' open' : '';
}

function bindToolFold(root) {
  const fold = root.querySelector('.tool-fold');
  if (!fold) return;
  fold.addEventListener('toggle', () => {
    toolsOpen = fold.open;
  });
}

function resetTreeLabel() {
  return sampleMode ? 'Reset sample family' : 'Reset to imported tree';
}

function reseedImported() {
  if (sampleMode) {
    if (!confirm('Replace this sample family with the original fictional sample? Your saved tree is not changed.')) return;
    people = sampleFamily();
    autoPruneCounts = { removed: 0, collated: 0 };
    savePeople(people);
    selectedId = null;
    editingId = null;
    treeFocusId = defaultFocusId(people);
    treeScope = 'branch';
    render();
    return;
  }
  if (confirm('Replace everyone with the imported family tree? Edits stored in this browser will be overwritten.')) {
    people = takePruned(seedFamily());
    autoPruneCounts = getAutoPruneSummary();
    savePeople(people);
    selectedId = null;
    editingId = null;
    treeFocusId = defaultFocusId(people);
    treeScope = 'branch';
    render();
  }
}

function sortControlHtml() {
  const opts = [
    ['name', 'Name'],
    ['birth', 'Birth date'],
    ['death', 'Death date'],
  ];
  return `<label class="sort-label">Sort
    <select data-sort>
      ${opts.map(([value, label]) => `<option value="${value}"${peopleSort === value ? ' selected' : ''}>${label}</option>`).join('')}
    </select>
  </label>`;
}

function bindSortSelect(root) {
  root.querySelectorAll('[data-sort]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const v = sel.value;
      peopleSort = v === 'birth' || v === 'death' ? v : 'name';
      saveSortMode(peopleSort);
      render();
    });
  });
}

function dateRank(date) {
  const s = String(date || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
  if (m) return `${m[1]}-${m[2] || '00'}-${m[3] || '00'}`;
  const y = s.match(/(\d{4})/);
  if (!y) return null;
  return `${y[1]}-00-00`;
}

function compareByDateField(a, b, field) {
  const ak = dateRank(a[field]);
  const bk = dateRank(b[field]);
  const byName = () => (a.name || '').localeCompare(b.name || '');
  if (ak == null && bk == null) return byName();
  if (ak == null) return 1;
  if (bk == null) return -1;
  if (ak < bk) return -1;
  if (ak > bk) return 1;
  return byName();
}

function compareBySort(a, b) {
  if (peopleSort === 'birth') return compareByDateField(a, b, 'birthDate');
  if (peopleSort === 'death') return compareByDateField(a, b, 'deathDate');
  return (a.name || '').localeCompare(b.name || '');
}

function sortedPeople(list) {
  return list.slice().sort(compareBySort);
}

async function readGedcomFile(file) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let encoding = 'utf-8';
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
  else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
  else {
    const sniffLen = Math.min(bytes.length, 4096);
    let sniff = '';
    for (let i = 0; i < sniffLen; i += 1) sniff += String.fromCharCode(bytes[i]);
    const charMatch = sniff.match(/\n1 CHAR ([^\r\n]+)/);
    const charName = (charMatch ? charMatch[1] : '').trim().toUpperCase();
    if (charName === 'ANSI' || charName === 'WINDOWS-1252' || charName === 'CP1252' || charName === 'ASCII' || charName === 'IBMPC') {
      encoding = 'windows-1252';
    }
  }
  let text = new TextDecoder(encoding).decode(bytes);
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return text;
}

async function onGedcomChosen(e) {
  const input = e.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  let text;
  try {
    text = await readGedcomFile(file);
  } catch (_) {
    alert('Could not read that file.');
    return;
  }
  let parsed;
  try {
    parsed = parseGedcom(text);
  } catch (_) {
    alert('Could not parse that GEDCOM.');
    return;
  }
  if (!parsed.length) {
    alert('No people found in that GEDCOM.');
    return;
  }
  people = takePruned(parsed);
  autoPruneCounts = getAutoPruneSummary();
  try {
    savePeople(people);
  } catch (_) {
    alert('The file was read, but this browser could not store the family.');
  }
  selectedId = null;
  editingId = null;
  synastryA = null;
  synastryB = null;
  treeFocusId = defaultFocusId(people);
  treeScope = 'branch';
  render();
}

function renderSynastryView(main) {
  const opts = people
    .map(
      (p) =>
        `<option value="${p.id}">${escapeHtml(p.name)}</option>`
    )
    .join('');

  let resultHtml = '<p class="empty-hint">Choose two people to see how their charts sit together as family.</p>';
  let wheelHtml = '';
  let synAspects = [];
  let synCtx = null;
  const pairReady = synastryA && synastryB && synastryA !== synastryB;
  const personA = pairReady ? getPerson(people, synastryA) : null;
  const personB = pairReady ? getPerson(people, synastryB) : null;

  if (personA && personB) {
    const cmp = comparePeople(personA, personB);
    if (cmp.unavailable) {
      resultHtml = `<p class="empty-hint">Both people need a Sun — a full birth day (YYYY-MM-DD), or an imported chart that includes the Sun. Incomplete dates are not charted.</p>`;
    } else resultHtml = `
        <div class="syn-result">
          <div class="syn-pair">
            <div class="syn-person">
              <span class="syn-glyph">${cmp.glyphs.a}</span>
              <strong>${escapeHtml(personA.name)}</strong>
              <span>${cmp.chartA.sun.sign} sun · ${cmp.chartA.element}</span>
            </div>
            <div class="syn-amp">⟷</div>
            <div class="syn-person">
              <span class="syn-glyph">${cmp.glyphs.b}</span>
              <strong>${escapeHtml(personB.name)}</strong>
              <span>${cmp.chartB.sun.sign} sun · ${cmp.chartB.element}</span>
            </div>
          </div>
          <dl class="syn-facts">
            <div><dt>Relationship</dt><dd>${escapeHtml(relPretty(cmp.rel))}</dd></div>
            <div><dt>Element harmony</dt><dd>${harmonyLabel(cmp.harmony)}</dd></div>
            <div><dt>Sun relationship</dt><dd>${escapeHtml(cmp.sunRel)}</dd></div>
            <div><dt>Modalities</dt><dd>${escapeHtml(cmp.modalityNote)}</dd></div>
            ${cmp.moonNote ? `<div><dt>Moon</dt><dd>${escapeHtml(cmp.moonNote)}</dd></div>` : ''}
          </dl>
          <blockquote class="syn-read">${escapeHtml(cmp.read)}</blockquote>
          <p class="fine-print">Warm interpretation only — not a prediction engine.</p>
        </div>
      `;
    if (drawWheel) {
      const natA = natalBodies(personA);
      const natB = natalBodies(personB);
      synAspects = synastryAspects(natA.bodies, natB.bodies);
      synCtx = { mode: 'synastry', nameA: firstNameOf(personA), nameB: firstNameOf(personB) };
      const extra = [...natA.notes.map((n) => `${synCtx.nameA}: ${n}`), ...natB.notes.map((n) => `${synCtx.nameB}: ${n}`)];
      wheelHtml = biWheelHtml(personA, personB, computeChart(personA), computeChart(personB), { aspects: synAspects, extraNotes: extra })
        + aspectSectionHtml(synAspects, synCtx, `Aspects between ${synCtx.nameA} and ${synCtx.nameB}`);
    }
  } else if (drawWheel) {
    wheelHtml = '<p class="empty-hint">Choose two different people, then draw the chart.</p>';
  }

  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>Family synastry</h2>
        <p class="lede">How two charts sit together — parent and child, partners, or wider kin.</p>
      </div>
      <div class="syn-pick">
        <label>Person A
          <select id="syn-a"><option value="">—</option>${opts}</select>
        </label>
        <label>Person B
          <select id="syn-b"><option value="">—</option>${opts}</select>
        </label>
      </div>
      <div class="syn-actions">
        <button type="button" class="btn btn-gold" id="btn-draw-chart">Draw chart</button>
      </div>
      ${wheelHtml}
      <div id="syn-out">${resultHtml}</div>
    </section>
  `;

  const selA = main.querySelector('#syn-a');
  const selB = main.querySelector('#syn-b');
  if (synastryA) selA.value = synastryA;
  if (synastryB) selB.value = synastryB;
  const update = () => {
    synastryA = selA.value || null;
    synastryB = selB.value || null;
    render();
  };
  selA.addEventListener('change', update);
  selB.addEventListener('change', update);
  main.querySelector('#btn-draw-chart').addEventListener('click', () => {
    drawWheel = true;
    render();
  });
  if (synCtx) bindAspectUI(main, synAspects, synCtx);
}

function firstNameOf(person) {
  return String(person?.name || '').trim().split(/\s+/)[0] || 'Unnamed';
}

function personOptions() {
  return people
    .filter((p) => isChartable(p))
    .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
    .join('');
}

function perthNowValue() {
  const parts = {};
  const dtf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Perth', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  for (const part of dtf.formatToParts(new Date())) parts[part.type] = part.value;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function renderNatalView(main) {
  if (!natalOpened) {
    natalOpened = true;
    if (!natalId) natalId = homeNatalId(people);
  }
  const abyss = natalStyle === 'abyss';
  const person = natalId ? getPerson(people, natalId) : null;
  let body = '<p class="empty-hint">Choose a person with a full birth day to draw their natal wheel.</p>';
  let aspects = [];
  let ctx = null;
  if (person) {
    const nat = natalBodies(person);
    if (!nat.chart) {
      body = '<p class="empty-hint">This person needs a full birth day (YYYY-MM-DD) for a chart.</p>';
    } else {
      aspects = natalAspects(nat.bodies);
      ctx = { mode: 'natal', nameA: firstNameOf(person) };
      const label = `Natal wheel for ${person.name}`;
      let wheel;
      if (abyss) {
        const full = withOuterPlanets(person, withCalculatedMoon(nat.chart, nat.bodies));
        const outerNote = full.added.length
          ? [`${full.added.join(', ')} are placed for the same birth moment. The aspect list below covers Sun to Saturn and the Ascendant.`]
          : [];
        wheel = abyssWheelHtml(person, full.chart, {
          aspects,
          extraNotes: [...nat.notes, ...outerNote],
          houses: natalHouses(person),
          ariaLabel: label,
          caption: label,
        });
      } else {
        wheel = biWheelHtml(person, null, nat.chart, null, {
          single: true,
          aspects,
          extraNotes: nat.notes,
          outerTag: 'natal',
          ariaLabel: label,
          caption: label,
        });
      }
      body = wheel + aspectSectionHtml(aspects, ctx, `Aspects in ${firstNameOf(person)}'s chart`);
    }
  }
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>Natal chart</h2>
        <p class="lede">One person's wheel and the aspects between their own planets.</p>
      </div>
      <div class="syn-pick natal-pick">
        <label>Person
          <select id="natal-person"><option value="">—</option>${personOptions()}</select>
        </label>
        <div class="natal-style">
          <span id="natal-style-label">Wheel</span>
          <div class="seg" role="group" aria-labelledby="natal-style-label">
            <button type="button" class="seg-btn" data-natal-style="abyss" aria-pressed="${abyss}">Abyss</button>
            <button type="button" class="seg-btn" data-natal-style="classic" aria-pressed="${!abyss}">Classic</button>
          </div>
        </div>
      </div>
      ${body}
    </section>
  `;
  const sel = main.querySelector('#natal-person');
  if (natalId) sel.value = natalId;
  sel.addEventListener('change', () => {
    natalId = sel.value || null;
    render();
  });
  main.querySelectorAll('[data-natal-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (natalStyle === btn.dataset.natalStyle) return;
      natalStyle = btn.dataset.natalStyle;
      render();
    });
  });
  if (ctx) bindAspectUI(main, aspects, ctx);
  if (ctx && abyss) stopNatalTour = bindAbyssWheel(main);
}

function renderTransitView(main) {
  if (!transitWhen) transitWhen = perthNowValue();
  const person = transitId ? getPerson(people, transitId) : null;
  let body = '<p class="empty-hint">Choose a person, then a date and time, to see the sky against their natal chart.</p>';
  let aspects = [];
  let ctx = null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(transitWhen);
  const when = m ? zonedCivilToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], 'Australia/Perth') : new Date();
  if (person) {
    const nat = natalBodies(person);
    if (!nat.chart) {
      body = '<p class="empty-hint">This person needs a full birth day (YYYY-MM-DD) for a chart.</p>';
    } else {
      aspects = transitAspects(when, nat.bodies);
      ctx = { mode: 'transit', nameA: firstNameOf(person) };
      const sky = chartFromBodies(skyBodies(when));
      body = biWheelHtml({ name: 'Transits' }, person, sky, nat.chart, {
        aspects,
        skipNotesA: true,
        extraNotes: nat.notes,
        outerName: 'Sky',
        outerTag: 'transits',
        innerTag: 'natal',
        ariaLabel: `Transits to ${person.name}`,
        caption: `Outer ring: the sky at ${transitWhen.replace('T', ' ')} Perth time (AWST) · inner ring: ${person.name} natal`,
      }) + aspectSectionHtml(aspects, ctx, `Transits to ${firstNameOf(person)}'s chart`);
    }
  }
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>Transits</h2>
        <p class="lede">The planets at a chosen moment, set around one person's natal chart. Orbs: 3°, 1° for the Moon.</p>
      </div>
      <div class="syn-pick">
        <label>Person
          <select id="transit-person"><option value="">—</option>${personOptions()}</select>
        </label>
        <label>Date and time (Perth, AWST)
          <input type="datetime-local" id="transit-when" value="${escapeHtml(transitWhen)}" />
        </label>
      </div>
      <div class="syn-actions">
        <button type="button" class="btn btn-ghost" id="transit-now">Now</button>
      </div>
      ${body}
    </section>
  `;
  const sel = main.querySelector('#transit-person');
  if (transitId) sel.value = transitId;
  sel.addEventListener('change', () => {
    transitId = sel.value || null;
    render();
  });
  main.querySelector('#transit-when').addEventListener('change', (e) => {
    if (e.target.value) transitWhen = e.target.value.slice(0, 16);
    render();
  });
  main.querySelector('#transit-now').addEventListener('click', () => {
    transitWhen = perthNowValue();
    render();
  });
  if (ctx) bindAspectUI(main, aspects, ctx);
}

function parentChoiceOptions(person, selectedId) {
  const opts = people
    .filter((p) => p.id !== person.id)
    .map(
      (p) =>
        `<option value="${escapeAttr(p.id)}"${p.id === selectedId ? ' selected' : ''}>${escapeHtml(p.name)}</option>`
    )
    .join('');
  return `<option value="">—</option>${opts}`;
}

function relPretty(rel) {
  if (rel === 'partners') return 'Partners';
  if (rel === 'parent-child') return 'Parent & child';
  return 'Family / kin';
}

function duplicateWhen(date, precision) {
  return formatWhen(date, precision) || 'unknown';
}

function autoPruneNoteHtml() {
  const removed = autoPruneCounts.removed || 0;
  const collated = autoPruneCounts.collated || 0;
  if (!removed && !collated) return '';
  const bits = [];
  if (collated) {
    bits.push(`${collated} identical ${collated === 1 ? 'copy was combined' : 'copies were combined'}`);
  }
  if (removed) {
    bits.push(`${removed} thinner ${removed === 1 ? 'copy was removed' : 'copies were removed'}`);
  }
  return `<p class="fine-print">On this load, ${bits.join(' and ')}.</p>`;
}

function renderDuplicates() {
  const root = app.querySelector('#duplicates-root');
  const btn = app.querySelector('#btn-duplicates');
  if (btn) {
    btn.setAttribute('aria-pressed', duplicatesOpen ? 'true' : 'false');
    btn.classList.toggle('dup-open', duplicatesOpen);
  }
  if (!root) return;
  if (!duplicatesOpen) {
    root.innerHTML = '';
    return;
  }
  if (duplicateConfirmId && !getPerson(people, duplicateConfirmId)) duplicateConfirmId = null;

  const prevScroll = root.querySelector('.dup-body')?.scrollTop || 0;
  const groups = findDuplicateGroups(people);
  const listHtml = groups.length
    ? groups.map(duplicateGroupHtml).join('')
    : '<p class="empty-hint">No likely duplicates.</p>';

  root.innerHTML = `
    <div class="dup-backdrop" data-dup-close="1"></div>
    <aside class="dup-panel" role="dialog" aria-modal="false" aria-labelledby="dup-title">
      <header class="modal-head">
        <h2 id="dup-title">Duplicates</h2>
        <button type="button" class="icon-btn" data-dup-close="1" aria-label="Close">✕</button>
      </header>
      <div class="dup-body modal-body">
        <p class="lede">Likely duplicates share a name, ignoring case and extra spaces. When both have a birth year, the years must match. Groups marked name only include someone with no birth year. Identical copies are combined automatically. A copy with an unknown birth, death, or place is removed when another record of that name has the real detail and nothing it does say conflicts. Conflicting records, and groups where everyone is unknown, stay for Edit or Delete.</p>
        ${autoPruneNoteHtml()}
        <p class="fine-print">${groups.length} group${groups.length === 1 ? '' : 's'}.</p>
        ${listHtml}
      </div>
    </aside>
  `;
  const body = root.querySelector('.dup-body');
  if (body) body.scrollTop = prevScroll;

  root.querySelectorAll('[data-dup-close]').forEach((el) => {
    el.addEventListener('click', () => {
      duplicatesOpen = false;
      duplicateConfirmId = null;
      render();
    });
  });
  root.querySelectorAll('[data-dup-edit]').forEach((el) => {
    el.addEventListener('click', () => openEditor(el.dataset.dupEdit));
  });
  root.querySelectorAll('[data-dup-delete]').forEach((el) => {
    el.addEventListener('click', () => {
      duplicateConfirmId = el.dataset.dupDelete;
      render();
    });
  });
  root.querySelectorAll('[data-dup-cancel]').forEach((el) => {
    el.addEventListener('click', () => {
      duplicateConfirmId = null;
      render();
    });
  });
  root.querySelectorAll('[data-dup-confirm]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.dupConfirm;
      people = deletePerson(people, id);
      if (editingId === id) editingId = null;
      if (selectedId === id) selectedId = null;
      if (synastryA === id) synastryA = null;
      if (synastryB === id) synastryB = null;
      if (treeFocusId === id) treeFocusId = defaultFocusId(people);
      duplicateConfirmId = null;
      render();
    });
  });
}

function duplicateGroupHtml(group) {
  const badge = group.nameOnly ? '<span class="dup-badge">name only</span>' : '';
  const rows = group.people.map((person) => {
    const birth = duplicateWhen(person.birthDate, person.birthPrecision);
    const death = duplicateWhen(person.deathDate, person.deathPrecision);
    const confirming = duplicateConfirmId === person.id;
    const actions = confirming
      ? `<div class="dup-confirm">
          <p>Delete this person? The others in this group stay.</p>
          <button type="button" class="btn btn-danger" data-dup-confirm="${escapeAttr(person.id)}">Delete</button>
          <button type="button" class="btn btn-ghost" data-dup-cancel="1">Cancel</button>
        </div>`
      : `<div class="dup-actions">
          <button type="button" class="btn btn-ghost" data-dup-edit="${escapeAttr(person.id)}">Edit</button>
          <button type="button" class="btn btn-danger" data-dup-delete="${escapeAttr(person.id)}">Delete</button>
        </div>`;
    return `<li class="dup-person">
      <div class="dup-who">
        <strong>${escapeHtml(person.name)}</strong>
        <span>Birth: ${escapeHtml(birth)}</span>
        <span>Death: ${escapeHtml(death)}</span>
      </div>
      ${actions}
    </li>`;
  }).join('');
  return `<section class="dup-group">
    <header class="dup-group-head">
      <span>${group.people.length} people</span>
      ${badge}
    </header>
    <ul class="dup-people">${rows}</ul>
  </section>`;
}

function renderModal() {
  const root = app.querySelector('#modal-root');
  if (!editingId) {
    root.innerHTML = '';
    return;
  }

  const isNew = editingId === 'new';
  const person = isNew
    ? createBlankPerson()
    : { ...getPerson(people, editingId) };
  if (!person || (!isNew && !person.id)) {
    editingId = null;
    root.innerHTML = '';
    return;
  }

  const chart = computeChart(person);
  const partnerOptions = people
    .filter((p) => p.id !== person.id)
    .map(
      (p) =>
        `<option value="${p.id}" ${person.partnerId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
    )
    .join('');

  root.innerHTML = `
    <div class="modal-backdrop" data-close="1"></div>
    <aside class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header class="modal-head">
        <h2 id="modal-title">${isNew ? 'Add person' : escapeHtml(person.name)}</h2>
        <button type="button" class="icon-btn" data-close="1" aria-label="Close">✕</button>
      </header>
      <div class="modal-body">
        <form id="person-form" class="person-form">
          <label>Name
            <input name="name" required value="${escapeAttr(person.name)}" placeholder="Full name" />
          </label>
          <div class="photo-field">
            <span class="photo-preview" id="photo-preview" aria-hidden="true">
              <img src="${person.photo || STAR_PLACEHOLDER}" alt="" />
            </span>
            <div class="photo-actions">
              <label class="btn btn-ghost photo-upload-label">Upload photo
                <input id="photo-file" type="file" accept="image/*" hidden />
              </label>
              ${person.photo ? '<button type="button" class="btn btn-ghost" id="btn-clear-photo">Remove photo</button>' : ''}
              <p class="hint">Stored in this browser · resized to about 256px</p>
            </div>
          </div>
          <div class="form-row">
            <label>Birth date
              <input name="birthDate" type="text" value="${escapeAttr(formatWhen(person.birthDate, person.birthPrecision))}" placeholder="YYYY-MM-DD" />
            </label>
            <label>Birth time
              <input name="birthTime" type="time" value="${escapeAttr(person.birthTime || '')}" />
            </label>
          </div>
          <p class="hint">A full day (YYYY-MM-DD) draws a chart. A year or year-month is kept and not charted. Birth time is never guessed.</p>
          <label>Death date
            <input name="deathDate" type="text" value="${escapeAttr(formatWhen(person.deathDate, person.deathPrecision))}" placeholder="YYYY-MM-DD if known" />
          </label>
          <label>Birth place
            <input name="birthPlace" value="${escapeAttr(person.birthPlace || '')}" placeholder="City, region (free text — not geocoded)" />
          </label>
          <label>Notes
            <textarea name="notes" rows="2" placeholder="Optional">${escapeHtml(person.notes || '')}</textarea>
          </label>
          <div class="form-row">
            <label>Parent
              <select name="parentA">${parentChoiceOptions(person, person.parentIds?.[0] || '')}</select>
            </label>
            <label>Other parent
              <select name="parentB">${parentChoiceOptions(person, person.parentIds?.[1] || '')}</select>
            </label>
          </div>
          <p class="hint">Up to two. On a phone, choose each parent from the list.</p>
          <label>Partner
            <select name="partnerId">
              <option value="">— none —</option>
              ${partnerOptions}
            </select>
          </label>
          <div class="form-actions">
            <button type="submit" class="btn btn-gold">${isNew ? 'Add to family' : 'Save'}</button>
            ${!isNew ? '<button type="button" class="btn btn-danger" id="btn-delete">Delete</button>' : ''}
            <button type="button" class="btn btn-ghost" data-close="1">Cancel</button>
          </div>
        </form>

        ${
          chart
            ? chartBlock(person, chart)
            : `<p class="empty-hint">${person.birthDate ? 'This date is not a full day, so no chart is drawn.' : 'Enter a full birth day (YYYY-MM-DD) to see the chart.'}</p>`
        }

        ${
          !isNew
            ? `<div class="compare-box">
                <label>Compare with
                  <select id="compare-with">
                    <option value="">— choose someone —</option>
                    ${people
                      .filter((p) => p.id !== person.id)
                      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
                      .join('')}
                  </select>
                </label>
              </div>`
            : ''
        }
      </div>
    </aside>
  `;

  root.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      editingId = null;
      render();
    });
  });

  root.querySelector('#person-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const parentIds = [...new Set([fd.get('parentA'), fd.get('parentB')].filter(Boolean))].slice(0, 2);
    const birth = parseWhen(fd.get('birthDate'));
    const death = parseWhen(fd.get('deathDate'));
    const updated = {
      ...person,
      name: fd.get('name'),
      birthDate: birth.date,
      birthPrecision: birth.precision,
      birthTime: fd.get('birthTime') || '',
      birthPlace: fd.get('birthPlace') || '',
      deathDate: death.date,
      deathPrecision: death.precision,
      notes: fd.get('notes') || '',
      photo: person.photo || '',
      parentIds,
      partnerId: fd.get('partnerId') || null,
    };
    people = upsertPerson(people, updated);
    selectedId = updated.id;
    editingId = updated.id;
    render();
  });

  let pendingPhoto = person.photo || '';
  const previewImg = root.querySelector('#photo-preview img');
  root.querySelector('#photo-file')?.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      pendingPhoto = await fileToPhotoDataUrl(file);
      if (previewImg) previewImg.src = pendingPhoto;
      person.photo = pendingPhoto;
      const clearBtn = root.querySelector('#btn-clear-photo');
      if (!clearBtn) {
        const actions = root.querySelector('.photo-actions');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-ghost';
        btn.id = 'btn-clear-photo';
        btn.textContent = 'Remove photo';
        btn.addEventListener('click', () => {
          pendingPhoto = '';
          person.photo = '';
          if (previewImg) previewImg.src = STAR_PLACEHOLDER;
          btn.remove();
        });
        actions?.insertBefore(btn, actions.querySelector('.hint'));
      }
    } catch (err) {
      alert(err?.message || 'Could not use that image.');
    }
  });
  root.querySelector('#btn-clear-photo')?.addEventListener('click', () => {
    pendingPhoto = '';
    person.photo = '';
    if (previewImg) previewImg.src = STAR_PLACEHOLDER;
    root.querySelector('#btn-clear-photo')?.remove();
  });

  root.querySelector('#btn-delete')?.addEventListener('click', () => {
    if (confirm(`Remove ${person.name} from the family book?`)) {
      people = deletePerson(people, person.id);
      editingId = null;
      selectedId = null;
      render();
    }
  });

  root.querySelector('#compare-with')?.addEventListener('change', (e) => {
    const other = e.target.value;
    if (!other) return;
    synastryA = person.id;
    synastryB = other;
    editingId = null;
    view = 'synastry';
    drawWheel = true;
    render();
  });
}



function parseWhen(input) {
  let s = String(input || '').trim();
  let forced = null;
  const prefs = [
    [/^(abt|about|circa|c\.|~)\s+/i, 'approx'],
    [/^(bef|before)\s+/i, 'before'],
    [/^(aft|after)\s+/i, 'after'],
  ];
  for (const [re, prec] of prefs) {
    if (re.test(s)) {
      forced = prec;
      s = s.replace(re, '').trim();
      break;
    }
  }
  if (!s) return { date: '', precision: 'unknown' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { date: s, precision: forced || 'day' };
  if (/^\d{4}-\d{2}$/.test(s)) return { date: s, precision: forced || 'month' };
  if (/^\d{4}$/.test(s)) return { date: s, precision: forced || 'year' };
  if (/^\d{4}\/\d{4}$/.test(s)) return { date: s, precision: 'approx' };
  return { date: s, precision: forced || 'approx' };
}

function chartBlock(person, chart) {
  const planetRows = PLANETS.map((name) => {
    const p = chart.planets?.[name];
    const cell = p?.sign
      ? `${SIGN_GLYPHS[p.sign] || ''} ${formatPlacement(p)}`
      : '— omitted';
    return `<tr><th>${name}</th><td>${cell}</td></tr>`;
  }).join('');

  const hero = chart.sun?.sign
    ? `<div class="chart-hero">
        <div class="sun-badge">
          <span class="huge-glyph">${SIGN_GLYPHS[chart.sun.sign]}</span>
          <div>
            <strong>${chart.sun.sign} Sun</strong>
            <span>${ELEMENT_GLYPHS[chart.element] || ''} ${chart.element || ''} · ${chart.modality || ''}</span>
          </div>
        </div>
        <p class="portrait">${escapeHtml(chart.portrait || '')}</p>
      </div>`
    : '<p class="empty-hint">Sun omitted: not in the imported chart.</p>';

  const risingRow = chart.rising?.sign
    ? `<div class="chip approx"><strong>Rising</strong> ${SIGN_GLYPHS[chart.rising.sign]} ${formatPlacement(chart.rising)}
        <span class="chip-note">${escapeHtml(chart.rising.note)}</span></div>`
    : `<div class="chip muted"><strong>Rising</strong> —
        <span class="chip-note">${escapeHtml(chart.rising?.note || '')}</span></div>`;

  return `
    <section class="chart-panel">
      <h3>Birth chart <span class="fine-print">${chart.imported ? 'tropical · imported' : 'tropical · local calc'}</span></h3>
      ${hero}
      <div class="chip-row">
        <div class="chip exact"><strong>Sun</strong> ${formatPlacement(chart.sun)}
          <span class="chip-note">${escapeHtml(chart.sun.note)}</span></div>
        <div class="chip ${chart.moon?.exact ? 'exact' : 'approx'}"><strong>Moon</strong> ${formatPlacement(chart.moon)}
          <span class="chip-note">${escapeHtml(chart.moon?.note || '')}</span></div>
        ${risingRow}
      </div>
      <table class="planet-table">
        <thead><tr><th>Body</th><th>Sign</th></tr></thead>
        <tbody>${planetRows}</tbody>
      </table>
      ${person.birthPlace ? `<p class="fine-print">Place on file: ${escapeHtml(person.birthPlace)} (not used for rising).</p>` : ''}
    </section>
  `;
}

function closeTimePlaceForm() {
  document.querySelector('#time-place-pop')?.remove();
  document.querySelector('#time-place-backdrop')?.remove();
}

function openTimePlaceForm(personId, anchor) {
  const person = getPerson(people, personId);
  if (!person) return;
  closeTimePlaceForm();

  const backdrop = document.createElement('div');
  backdrop.id = 'time-place-backdrop';
  backdrop.className = 'time-place-backdrop';
  backdrop.addEventListener('click', closeTimePlaceForm);

  const pop = document.createElement('div');
  pop.id = 'time-place-pop';
  pop.className = 'time-place-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Time & place');
  pop.innerHTML = `
    <header class="time-place-head">
      <strong>${escapeHtml(person.name)}</strong>
      <span>Birth time &amp; place</span>
    </header>
    <form id="time-place-form" class="time-place-form">
      <label>Time
        <input name="birthTime" type="time" value="${escapeAttr(person.birthTime || '')}" />
      </label>
      <label>Place
        <input name="birthPlace" type="text" value="${escapeAttr(person.birthPlace || '')}" placeholder="City, region (not geocoded)" />
      </label>
      <p class="hint">Empty time still uses noon-local for an approximate moon; rising needs a time. Place is free text only.</p>
      <div class="time-place-actions">
        <button type="button" class="btn btn-ghost" data-cancel="1">Cancel</button>
        <button type="submit" class="btn btn-gold">Save</button>
      </div>
    </form>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(pop);

  if (window.innerWidth <= 800) {
    pop.classList.add('time-place-sheet');
  } else if (anchor && anchor.getBoundingClientRect) {
    const r = anchor.getBoundingClientRect();
    const popW = Math.min(320, window.innerWidth - 24);
    let left = r.left;
    let top = r.bottom + 8;
    if (left + popW > window.innerWidth - 12) left = window.innerWidth - popW - 12;
    if (left < 12) left = 12;
    if (top + 280 > window.innerHeight) top = Math.max(12, r.top - 280);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pop.style.width = `${popW}px`;
  }

  pop.querySelector('[data-cancel]').addEventListener('click', closeTimePlaceForm);
  pop.querySelector('#time-place-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const updated = {
      ...person,
      birthTime: fd.get('birthTime') || '',
      birthPlace: String(fd.get('birthPlace') || '').trim(),
    };
    people = upsertPerson(people, updated);
    selectedId = updated.id;
    closeTimePlaceForm();
    render();
  });
  pop.querySelector('[name="birthTime"]').focus();
}

function openEditor(id) {
  editingId = id;
  render();
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

function syncZoomControls() {
  const out = document.querySelector('#btn-zoom-out');
  const inn = document.querySelector('#btn-zoom-in');
  const label = document.querySelector('#zoom-level');
  if (out) out.disabled = treeZoom <= TREE_ZOOM_MIN;
  if (inn) inn.disabled = treeZoom >= TREE_ZOOM_MAX;
  if (label) label.textContent = `${Math.round(treeZoom * 100)}%`;
}

function changeTreeZoom(next) {
  treeZoom = clampTreeZoom(next);
  saveTreeZoom(treeZoom);
  if (view !== 'tree') return;
  const root = document.querySelector('#tree-root');
  if (root) setTreeCanvasZoom(root, treeZoom, { focusId: treeFocusId, preserve: true });
  syncZoomControls();
}

function isTypingTarget(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return !['button', 'checkbox', 'radio', 'range', 'file', 'submit', 'reset'].includes(type);
  }
  return false;
}

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (view !== 'tree') return;
  if (isTypingTarget(e.target)) return;
  const zoomIn = e.key === '+' || e.key === '=' || e.code === 'NumpadAdd';
  const zoomOut = e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract';
  const reset = (e.key === '0' || e.code === 'Numpad0') && !e.shiftKey;
  if (!zoomIn && !zoomOut && !reset) return;
  e.preventDefault();
  if (reset) changeTreeZoom(1);
  else if (zoomIn) changeTreeZoom(treeZoom + TREE_ZOOM_STEP);
  else changeTreeZoom(treeZoom - TREE_ZOOM_STEP);
});

mount();
