/**
 * People + relationships persisted in localStorage.
 * parentIds: up to 2. partnerId: optional link (tree pairs only mutual partners).
 * The built-in family is the imported GEDCOM, not the old sample.
 */

import { importedPeople } from './imported-family.js';
import { fixNameCapitalisation } from './names.js';
import { pruneIncompleteDuplicates } from './duplicates.js';
import { sanitizeImportedChart, knownBirthZone, knownMoonSign } from './astrology.js';
import { mergeKnownFamily } from './known-family.js';
import { sampleFamily } from './sample-family.js';

export const FAMILY_STORAGE_KEY = 'kin-and-sky:v2';
export const SAMPLE_STORAGE_KEY = 'kin-and-sky:sample';

let activeStorageKey = FAMILY_STORAGE_KEY;

export function activeFamilyStorageKey() {
  return activeStorageKey;
}

/**
 * Point load and save at the saved tree or the fictional sample.
 * Does not copy, merge, or delete the other key.
 */
export function useFamilyStorageKey(key) {
  if (key !== FAMILY_STORAGE_KEY && key !== SAMPLE_STORAGE_KEY) {
    throw new Error('Unknown family storage key');
  }
  activeStorageKey = key;
}

/** Counts from the last load or import prune. Not recomputed on render. */
let autoPruneSummary = { removed: 0, collated: 0 };

export function getAutoPruneSummary() {
  return { ...autoPruneSummary };
}

/** Run the automatic duplicate pass and remember the counts. Does not save. */
export function takePruned(people) {
  const result = pruneIncompleteDuplicates(people);
  autoPruneSummary = {
    removed: result.removed.length,
    collated: result.collated.length,
  };
  return result.people;
}

function uid() {
  return 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/** Imported GEDCOM family. Deep copy so edits do not mutate the module. */
export function seedFamily() {
  const base = importedPeople.map((p) => ({
    ...p,
    name: fixNameCapitalisation(p.name || ''),
    parentIds: [...(p.parentIds || [])],
  }));
  return mergeKnownFamily(base).people;
}

export function loadPeople() {
  if (activeStorageKey !== FAMILY_STORAGE_KEY) {
    throw new Error('Refusing to load the saved tree from another storage key');
  }
  try {
    const raw = localStorage.getItem(activeStorageKey);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.people) && data.people.length) {
        let changed = false;
        const people = data.people.map((p) => {
          const fixed = fixNameCapitalisation(p.name || '');
          if (fixed !== p.name) {
            changed = true;
            return { ...p, name: fixed };
          }
          return p;
        });
        const merged = mergeKnownFamily(people);
        if (merged.changed) changed = true;
        const pruned = takePruned(merged.people);
        if (changed || autoPruneSummary.removed || autoPruneSummary.collated) savePeople(pruned);
        return pruned;
      }
    }
  } catch (_) {
    /* fall through to seed */
  }
  const people = takePruned(seedFamily());
  savePeople(people);
  return people;
}

export function loadSamplePeople() {
  if (activeStorageKey !== SAMPLE_STORAGE_KEY) {
    throw new Error('Refusing to load the sample family into the saved tree');
  }
  try {
    const raw = localStorage.getItem(SAMPLE_STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data?.sample === true && Array.isArray(data.people) && data.people.length) {
        return data.people;
      }
    }
  } catch (_) {
    /* write a fresh fictional sample below */
  }
  const people = sampleFamily();
  savePeople(people);
  return people;
}

export function savePeople(people) {
  const payload = { people, savedAt: new Date().toISOString() };
  if (activeStorageKey === SAMPLE_STORAGE_KEY) payload.sample = true;
  localStorage.setItem(activeStorageKey, JSON.stringify(payload));
}

export function getPerson(people, id) {
  return people.find((p) => p.id === id) || null;
}

export function upsertPerson(people, person) {
  const next = people.slice();
  const i = next.findIndex((p) => p.id === person.id);
  const cleaned = normalizePerson(person);

  const old = i >= 0 ? next[i] : null;
  if (old?.partnerId && old.partnerId !== cleaned.partnerId) {
    const ex = next.find((p) => p.id === old.partnerId);
    if (ex && ex.partnerId === old.id) {
      const j = next.findIndex((p) => p.id === ex.id);
      next[j] = { ...ex, partnerId: null };
    }
  }
  if (cleaned.partnerId) {
    const partner = next.find((p) => p.id === cleaned.partnerId);
    if (partner) {
      if (partner.partnerId && partner.partnerId !== cleaned.id) {
        const other = next.find((p) => p.id === partner.partnerId);
        if (other) {
          const k = next.findIndex((p) => p.id === other.id);
          next[k] = { ...other, partnerId: null };
        }
      }
      const j = next.findIndex((p) => p.id === partner.id);
      next[j] = { ...next[j], partnerId: cleaned.id };
    }
  }

  if (i >= 0) next[i] = cleaned;
  else next.push(cleaned);

  savePeople(next);
  return next;
}

export function deletePerson(people, id) {
  let next = people.filter((p) => p.id !== id);
  next = next.map((p) => ({
    ...p,
    partnerId: p.partnerId === id ? null : p.partnerId,
    parentIds: (p.parentIds || []).filter((pid) => pid !== id),
  }));
  savePeople(next);
  return next;
}

export function createBlankPerson() {
  return {
    id: uid(),
    name: '',
    sex: '',
    birthDate: '',
    birthPrecision: 'unknown',
    birthTime: '',
    birthPlace: '',
    deathDate: '',
    deathPrecision: 'unknown',
    notes: '',
    photo: '',
    parentIds: [],
    partnerId: null,
  };
}

function normalizePerson(p) {
  const parentIds = [...new Set((p.parentIds || []).filter(Boolean))].slice(0, 2);
  const birthPrecision = p.birthPrecision || (isIsoDay(p.birthDate) ? 'day' : 'unknown');
  const deathPrecision = p.deathPrecision || (p.deathDate ? 'day' : 'unknown');
  const rawName = (p.name || '').trim();
  const photo = typeof p.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : '';
  const base = {
    id: p.id || uid(),
    name: fixNameCapitalisation(rawName) || 'Unnamed',
    sex: p.sex === 'M' || p.sex === 'F' ? p.sex : '',
    birthDate: (p.birthDate || '').trim(),
    birthPrecision,
    birthTime: p.birthTime || '',
    birthPlace: (p.birthPlace || '').trim(),
    deathDate: (p.deathDate || '').trim(),
    deathPrecision,
    notes: (p.notes || '').trim(),
    photo,
    parentIds,
    partnerId: p.partnerId || null,
  };
  const birthZone = knownBirthZone(p.birthZone);
  if (birthZone) base.birthZone = birthZone;
  const moonSign = knownMoonSign(p.moonSign);
  // Named moons stay even when a birth time is stored.
  if (moonSign) base.moonSign = moonSign;
  const importedChart = sanitizeImportedChart(p.importedChart);
  if (importedChart) base.importedChart = importedChart;
  if (p.sample === true) {
    base.sample = true;
    if (typeof p.samplePillars === 'string' && p.samplePillars) base.samplePillars = p.samplePillars;
  }
  return base;
}

function isIsoDay(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s || '');
}

/** Full civil day, not approximate. Charts are not invented for anything else. */
export function hasChartableBirth(p) {
  if (!p || !isIsoDay(p.birthDate)) return false;
  if (p.birthPrecision && p.birthPrecision !== 'day') return false;
  return true;
}

const WHEN_PREFIX = { approx: 'abt ', before: 'bef ', after: 'aft ' };

export function formatWhen(date, precision) {
  if (!date) return '';
  return (WHEN_PREFIX[precision] || '') + date;
}

/** Latest exact birth day — a leaf of the living line, used as the default branch. */
export function defaultFocusId(people) {
  const chartable = people.filter(hasChartableBirth);
  chartable.sort((a, b) => (b.birthDate || '').localeCompare(a.birthDate || '') || a.name.localeCompare(b.name));
  return chartable[0]?.id || people[0]?.id || null;
}

/**
 * Focused branch around a person.
 * width: 'close' | 'wider' | 'wide'
 *   close — the focus person, their parents, their children, and the
 *            partners of those people. Not siblings, grandparents,
 *            grandchildren, aunts, uncles, or cousins. When includeSiblings
 *            is set, siblings of the focus are added, and so are their
 *            partners, but not the siblings' descendants.
 *   wider — close, plus the focus person's siblings (always, even when
 *            includeSiblings is off), plus parents' siblings (aunts and
 *            uncles). Not descendants of aunts and uncles.
 *   wide  — wider, plus children of aunts and uncles (cousins), plus
 *            siblings of grandparents and their children.
 */
export function peopleInBranch(people, focusId, width = 'close', includeSiblings = true) {
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  if (!focusId || !byId[focusId]) return people.slice();
  const ids = new Set();
  const level = width === 'wide' || width === 'wider' ? width : 'close';
  const focus = byId[focusId];
  ids.add(focusId);
  for (const pid of focus.parentIds || []) {
    if (byId[pid]) ids.add(pid);
  }
  for (const child of people) {
    if ((child.parentIds || []).includes(focusId)) ids.add(child.id);
  }
  const focusParents = new Set(focus.parentIds || []);
  // Close: siblings only when the checkbox is on. Wider/Wide: always.
  if ((level !== 'close' || includeSiblings) && focusParents.size) {
    for (const person of people) {
      if (person.id === focusId) continue;
      if ((person.parentIds || []).some((pid) => focusParents.has(pid))) ids.add(person.id);
    }
  }
  if (level === 'wider' || level === 'wide') {
    const grandparentIds = new Set();
    for (const pid of focusParents) {
      for (const gpid of byId[pid]?.parentIds || []) grandparentIds.add(gpid);
    }
    const auntsUncles = [];
    for (const person of people) {
      if (focusParents.has(person.id)) continue;
      if ((person.parentIds || []).some((gpid) => grandparentIds.has(gpid))) {
        auntsUncles.push(person.id);
        ids.add(person.id);
      }
    }
    if (level === 'wide') {
      for (const au of auntsUncles) {
        for (const child of people) {
          if ((child.parentIds || []).includes(au)) ids.add(child.id);
        }
      }
      const greatGrandparentIds = new Set();
      for (const gpid of grandparentIds) {
        for (const gg of byId[gpid]?.parentIds || []) greatGrandparentIds.add(gg);
      }
      const gpSiblings = [];
      for (const person of people) {
        if (grandparentIds.has(person.id)) continue;
        if ((person.parentIds || []).some((id) => greatGrandparentIds.has(id))) {
          gpSiblings.push(person.id);
          ids.add(person.id);
        }
      }
      for (const id of gpSiblings) {
        for (const child of people) {
          if ((child.parentIds || []).includes(id)) ids.add(child.id);
        }
      }
    }
  }
  const core = [...ids];
  for (const id of core) {
    const partnerId = byId[id].partnerId;
    if (partnerId && byId[partnerId]) ids.add(partnerId);
  }
  for (const person of people) {
    if (person.partnerId && core.includes(person.partnerId)) ids.add(person.id);
  }
  return people.filter((person) => ids.has(person.id));
}

/**
 * Focus person, one generation above (parents), one generation below (children),
 * plus partners of those people when the link already exists, and the other
 * parent of each child when that person is already in the book.
 * Does not include siblings, cousins, or further ancestors.
 */
export function peopleWithinTwoGenerations(people, focusId) {
  return peopleWithinGenerations(people, focusId, 2, { siblings: false });
}

/**
 * Generations around the focus person. The focus generation counts as one;
 * each step up (parents, grandparents) or down (children, grandchildren)
 * counts as the next. depth 2 is focus + parents + children. Capped at 20.
 * Partners of shown people stay. Siblings of the focus are included only when
 * siblings is true, and their own branches are not pulled in.
 */
export function peopleWithinGenerations(people, focusId, depth, { siblings = true } = {}) {
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  if (!focusId || !byId[focusId]) return people.slice();
  const capped = Math.min(20, Math.max(2, Math.round(Number(depth)) || 2));
  const maxSteps = capped - 1;
  const ids = new Set();

  function walk(startSteps, nextIds) {
    const best = new Map();
    const queue = [[focusId, startSteps]];
    let qi = 0;
    const origin = new Set();
    while (qi < queue.length) {
      const [id, steps] = queue[qi++];
      if (!id || !byId[id]) continue;
      const prev = best.get(id);
      if (prev != null && prev >= steps) continue;
      best.set(id, steps);
      ids.add(id);
      origin.add(id);
      if (steps === 0) continue;
      for (const nid of nextIds(byId[id], id)) queue.push([nid, steps - 1]);
    }
    return origin;
  }

  walk(maxSteps, (person) => person.parentIds || []);
  const downIds = walk(maxSteps, (person, id) => (
    people.filter((child) => (child.parentIds || []).includes(id)).map((child) => child.id)
  ));

  if (siblings) {
    const focusParents = new Set(byId[focusId].parentIds || []);
    if (focusParents.size) {
      for (const person of people) {
        if ((person.parentIds || []).some((pid) => focusParents.has(pid))) ids.add(person.id);
      }
    }
  }

  for (const id of downIds) {
    if (id === focusId) continue;
    for (const pid of byId[id].parentIds || []) {
      if (byId[pid]) ids.add(pid);
    }
  }

  const core = [...ids];
  for (const id of core) {
    const partnerId = byId[id].partnerId;
    if (partnerId && byId[partnerId]) ids.add(partnerId);
  }
  for (const person of people) {
    if (person.partnerId && core.includes(person.partnerId)) ids.add(person.id);
  }

  return people.filter((person) => ids.has(person.id)).map((person) => {
    const parentIds = (person.parentIds || []).filter((id) => ids.has(id));
    if (parentIds.length === (person.parentIds || []).length) return person;
    return { ...person, parentIds };
  });
}

/**
 * Drop the focus person's siblings and anyone reachable from the focus
 * only by passing through those siblings (their partners, children, and
 * the branches that exist only because of them). People with another path,
 * and anyone not connected to the focus, stay. Partners of people who are
 * still shown stay via that other path.
 */
export function omitFocusSiblingBranches(people, focusId) {
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const focus = byId[focusId];
  if (!focus) return people.slice();
  const parentSet = new Set(focus.parentIds || []);
  const siblings = new Set();
  if (parentSet.size) {
    for (const person of people) {
      if (person.id === focusId) continue;
      if ((person.parentIds || []).some((id) => parentSet.has(id))) siblings.add(person.id);
    }
  }
  if (!siblings.size) return people.slice();

  const adj = new Map(people.map((person) => [person.id, new Set()]));
  function link(a, b) {
    if (!adj.has(a) || !adj.has(b) || a === b) return;
    adj.get(a).add(b);
    adj.get(b).add(a);
  }
  for (const person of people) {
    for (const pid of person.parentIds || []) link(person.id, pid);
    if (person.partnerId) link(person.id, person.partnerId);
  }

  function reachable(blocked) {
    const seen = new Set();
    const queue = [focusId];
    let qi = 0;
    while (qi < queue.length) {
      const id = queue[qi++];
      if (!id || seen.has(id) || blocked.has(id)) continue;
      seen.add(id);
      for (const next of adj.get(id) || []) {
        if (!seen.has(next) && !blocked.has(next)) queue.push(next);
      }
    }
    return seen;
  }

  const avoiding = reachable(siblings);
  const full = reachable(new Set());
  return people.filter((person) => {
    if (siblings.has(person.id)) return false;
    if (full.has(person.id) && !avoiding.has(person.id)) return false;
    return true;
  });
}

/** Generation index: roots = 0. In-laws (no parents in tree) share their partner's generation. */
export function computeGenerations(people) {
  const gens = {};
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));

  function gen(id, stack = new Set()) {
    if (gens[id] != null) return gens[id];
    if (stack.has(id)) return 0;
    stack.add(id);
    const p = byId[id];
    if (!p || !p.parentIds?.length) {
      gens[id] = 0;
      return 0;
    }
    const known = p.parentIds.filter((pid) => byId[pid]);
    if (!known.length) {
      gens[id] = 0;
      return 0;
    }
    const g = Math.max(...known.map((pid) => gen(pid, stack))) + 1;
    gens[id] = g;
    return g;
  }

  people.forEach((p) => gen(p.id));

  let changed = true;
  while (changed) {
    changed = false;
    for (const p of people) {
      if (!p.partnerId || (p.parentIds && p.parentIds.length)) continue;
      const pg = gens[p.partnerId];
      if (pg != null && gens[p.id] !== pg) {
        gens[p.id] = pg;
        changed = true;
      }
    }
  }

  return gens;
}

export function childrenOf(people, id) {
  return people.filter((p) => (p.parentIds || []).includes(id));
}

export function relationshipLabel(a, b) {
  if (!a || !b) return 'family';
  if (a.partnerId === b.id || b.partnerId === a.id) return 'partners';
  if ((a.parentIds || []).includes(b.id)) return 'parent-child';
  if ((b.parentIds || []).includes(a.id)) return 'parent-child';
  return 'family';
}

export { fixNameCapitalisation } from './names.js';
