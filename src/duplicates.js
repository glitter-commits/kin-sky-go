/**
 * Likely-duplicate groups, plus automatic removal of incomplete copies
 * and identical copies.
 *
 * findDuplicateGroups is for the manual Duplicates panel. It does not
 * delete anyone. A year-less person still joins every same-name person
 * into one name-only group there.
 *
 * pruneIncompleteDuplicates is stricter and is the only automatic pass:
 *   1. Collate records whose biographical facts are equal and whose
 *      birth years are compatible. Keep one. Parent and partner links
 *      may differ and are moved when that does not conflict.
 *   2. Delete a strict information subset when one fuller record of the
 *      same name and a compatible birth year contains every fact it had.
 *   3. Delete a copy that is unknown where another same-name record has
 *      a real birth, death, or place, and copy any non-conflicting fact
 *      the copy still had onto that keeper. Groups where everyone is
 *      unknown for those facts are left alone. A real conflict
 *      (different birth year, death date, or place) keeps both.
 */

import { deletePerson } from './store.js';

export function normalizePersonName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** First 4-digit year in birthDate, or null when there is no birth year. */
export function birthYearOf(person) {
  const match = String(person?.birthDate || '').match(/\d{4}/);
  return match ? match[0] : null;
}

/**
 * @param {Array<object>} people
 * @returns {Array<{ nameOnly: boolean, people: object[] }>}
 */
export function findDuplicateGroups(people) {
  const byName = new Map();
  for (const person of people) {
    const key = normalizePersonName(person?.name);
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(person);
  }

  const groups = [];
  for (const list of byName.values()) {
    if (list.length < 2) continue;
    const missingYear = list.some((person) => !birthYearOf(person));
    if (missingYear) {
      groups.push({ nameOnly: true, people: list.slice() });
      continue;
    }
    const byYear = new Map();
    for (const person of list) {
      const year = birthYearOf(person);
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(person);
    }
    for (const members of byYear.values()) {
      if (members.length < 2) continue;
      groups.push({ nameOnly: false, people: members });
    }
  }

  groups.sort((a, b) => {
    const an = normalizePersonName(a.people[0]?.name);
    const bn = normalizePersonName(b.people[0]?.name);
    if (an < bn) return -1;
    if (an > bn) return 1;
    const ay = birthYearOf(a.people.find((p) => birthYearOf(p))) || '';
    const by = birthYearOf(b.people.find((p) => birthYearOf(p))) || '';
    return ay < by ? -1 : ay > by ? 1 : b.people.length - a.people.length;
  });

  return groups;
}

function textFact(value) {
  const text = String(value ?? '').trim();
  return text || null;
}

/** Null when the date is blank and precision is unknown (or absent). */
function dateParts(person, kind) {
  const date = textFact(person[`${kind}Date`]);
  const precision = textFact(person[`${kind}Precision`]) || 'unknown';
  if (!date && precision === 'unknown') return null;
  return { date: date || '', precision };
}

function datesEqual(a, b) {
  return !!a && !!b && a.date === b.date && a.precision === b.precision;
}

/** A date the record actually states. Precision "unknown" is not real. */
function realDate(person, kind) {
  const parts = dateParts(person, kind);
  if (!parts || !parts.date) return false;
  return parts.precision !== 'unknown';
}

function hasPlace(person) {
  return !!textFact(person?.birthPlace);
}

function datePieces(date) {
  const match = String(date || '').match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
  if (match) return { y: match[1], m: match[2] || null, d: match[3] || null };
  const year = String(date || '').match(/(\d{4})/);
  return year ? { y: year[1], m: null, d: null } : null;
}

/** True when both dates state something and a stated part disagrees. */
function datesConflict(a, b) {
  if (!a || !b || !a.date || !b.date) return false;
  const pa = datePieces(a.date);
  const pb = datePieces(b.date);
  if (!pa || !pb) return a.date !== b.date;
  if (pa.y !== pb.y) return true;
  if (pa.m && pb.m && pa.m !== pb.m) return true;
  if (pa.d && pb.d && pa.d !== pb.d) return true;
  return false;
}

function contradicts(full, thin) {
  if (datesConflict(dateParts(thin, 'birth'), dateParts(full, 'birth'))) return true;
  if (datesConflict(dateParts(thin, 'death'), dateParts(full, 'death'))) return true;
  const thinPlace = textFact(thin.birthPlace);
  const fullPlace = textFact(full.birthPlace);
  if (thinPlace && fullPlace && thinPlace.toLowerCase() !== fullPlace.toLowerCase()) return true;
  const thinSex = textFact(thin.sex);
  const fullSex = textFact(full.sex);
  if (thinSex && fullSex && thinSex !== fullSex) return true;
  const thinNotes = textFact(thin.notes);
  const fullNotes = textFact(full.notes);
  if (thinNotes && fullNotes && thinNotes !== fullNotes) return true;
  const thinTime = textFact(thin.birthTime);
  const fullTime = textFact(full.birthTime);
  if (thinTime && fullTime && thinTime !== fullTime) return true;
  return false;
}

/** Keeper has a real birth, death, or place that this copy leaves unknown. */
function unknownGap(full, thin) {
  if (realDate(full, 'birth') && !realDate(thin, 'birth')) return true;
  if (realDate(full, 'death') && !realDate(thin, 'death')) return true;
  if (hasPlace(full) && !hasPlace(thin)) return true;
  return false;
}

function factCount(person) {
  let facts = 0;
  if (realDate(person, 'birth')) facts += 1;
  if (realDate(person, 'death')) facts += 1;
  if (hasPlace(person)) facts += 1;
  if (textFact(person.birthTime)) facts += 1;
  if (textFact(person.sex)) facts += 1;
  if (textFact(person.notes)) facts += 1;
  if (hasPhoto(person)) facts += 1;
  if (parentList(person).length) facts += 1;
  if (person.partnerId) facts += 1;
  return facts;
}

/** Positive when a is the better keeper: full-day birth, then more facts, then earlier. */
function compareRank(a, b, indexOf) {
  const aDay = dateParts(a, 'birth')?.precision === 'day' && realDate(a, 'birth') ? 1 : 0;
  const bDay = dateParts(b, 'birth')?.precision === 'day' && realDate(b, 'birth') ? 1 : 0;
  if (aDay !== bDay) return aDay - bDay;
  const aFacts = factCount(a);
  const bFacts = factCount(b);
  if (aFacts !== bFacts) return aFacts - bFacts;
  return (indexOf.get(b.id) ?? 0) - (indexOf.get(a.id) ?? 0);
}

function parentList(person) {
  const ids = [];
  for (const id of person?.parentIds || []) {
    if (!id || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

function hasPhoto(person) {
  return !!textFact(person?.photo);
}

/** Biographical facts only. Parent and partner links are not part of equality. */
function bioSignature(person) {
  return JSON.stringify({
    birth: dateParts(person, 'birth'),
    death: dateParts(person, 'death'),
    place: textFact(person.birthPlace),
    time: textFact(person.birthTime),
    sex: textFact(person.sex),
    notes: textFact(person.notes),
    photo: hasPhoto(person) ? 1 : 0,
  });
}

/**
 * Fact names the fuller record has that the thinner one lacks.
 * Does not include the text of notes or any other fact value.
 */
function extraLabels(full, thin) {
  const labels = [];
  if (dateParts(full, 'birth') && !dateParts(thin, 'birth')) labels.push('birth date');
  if (dateParts(full, 'death') && !dateParts(thin, 'death')) labels.push('death date');
  if (textFact(full.birthPlace) && !textFact(thin.birthPlace)) labels.push('birth place');
  if (textFact(full.birthTime) && !textFact(thin.birthTime)) labels.push('birth time');
  if (textFact(full.sex) && !textFact(thin.sex)) labels.push('sex');
  if (textFact(full.notes) && !textFact(thin.notes)) labels.push('notes');
  if (hasPhoto(full) && !hasPhoto(thin)) labels.push('photo');
  const thinParents = new Set(parentList(thin));
  if (parentList(full).some((id) => !thinParents.has(id))) labels.push('parents');
  if (full.partnerId && !thin.partnerId) labels.push('partner');
  return labels;
}

/** Every non-empty fact on thin equals the same fact on full. */
function covers(full, thin) {
  const thinBirth = dateParts(thin, 'birth');
  if (thinBirth && !datesEqual(thinBirth, dateParts(full, 'birth'))) return false;
  const thinDeath = dateParts(thin, 'death');
  if (thinDeath && !datesEqual(thinDeath, dateParts(full, 'death'))) return false;
  for (const key of ['birthPlace', 'birthTime', 'sex', 'notes']) {
    const value = textFact(thin[key]);
    if (value && value !== textFact(full[key])) return false;
  }
  if (hasPhoto(thin) && !hasPhoto(full)) return false;
  const fullParents = new Set(parentList(full));
  for (const id of parentList(thin)) {
    if (!fullParents.has(id)) return false;
  }
  if (thin.partnerId && thin.partnerId !== full.partnerId) return false;
  return true;
}

function isStrictSubset(thin, full) {
  if (!thin || !full || thin.id === full.id) return false;
  if (!covers(full, thin)) return false;
  return extraLabels(full, thin).length > 0;
}

/**
 * Same birth year, or a missing year only when the name has exactly one
 * birth year among the people being considered. Zero years is not
 * "exactly one", so a year-less-only set is not auto-removed.
 */
function yearBuckets(list) {
  const years = new Set();
  for (const person of list) {
    const year = birthYearOf(person);
    if (year) years.add(year);
  }
  if (years.size === 0) return [];
  if (years.size === 1) return [list.slice()];
  const byYear = new Map();
  for (const person of list) {
    const year = birthYearOf(person);
    if (!year) continue;
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(person);
  }
  return [...byYear.values()];
}

function pickKeeper(group) {
  function score(person) {
    return (hasPhoto(person) ? 4 : 0) + parentList(person).length * 2 + (person.partnerId ? 1 : 0);
  }
  return group.slice().sort((a, b) => score(b) - score(a))[0];
}

function rewriteParents(ids, selfId, fromId, toId) {
  const next = [];
  for (const id of ids || []) {
    const mapped = id === fromId ? toId : id;
    if (!mapped || mapped === selfId || mapped === fromId) continue;
    if (next.includes(mapped)) continue;
    next.push(mapped);
    if (next.length === 2) break;
  }
  return next;
}

/**
 * Move non-conflicting family links from doomed onto keeper, and re-point
 * children and partners that referenced doomed. Photo is copied only when
 * the keeper has none.
 */
function mergeLinks(people, keeperId, doomedId) {
  const keeper = people.find((p) => p.id === keeperId);
  const doomed = people.find((p) => p.id === doomedId);
  if (!keeper || !doomed) return people;

  const parentIds = parentList(keeper);
  for (const id of parentList(doomed)) {
    if (!id || id === keeperId || parentIds.includes(id)) continue;
    if (parentIds.length >= 2) break;
    parentIds.push(id);
  }

  let photo = textFact(keeper.photo) || '';
  if (!photo && textFact(doomed.photo)) photo = doomed.photo;

  const factPatch = {};
  if (!realDate(keeper, 'birth') && realDate(doomed, 'birth')) {
    factPatch.birthDate = doomed.birthDate || '';
    factPatch.birthPrecision = doomed.birthPrecision || 'unknown';
  }
  if (!realDate(keeper, 'death') && realDate(doomed, 'death')) {
    factPatch.deathDate = doomed.deathDate || '';
    factPatch.deathPrecision = doomed.deathPrecision || 'unknown';
  }
  if (!textFact(keeper.birthPlace) && textFact(doomed.birthPlace)) {
    factPatch.birthPlace = textFact(doomed.birthPlace);
  }
  if (!textFact(keeper.birthTime) && textFact(doomed.birthTime)) {
    factPatch.birthTime = textFact(doomed.birthTime);
  }
  if (!textFact(keeper.sex) && textFact(doomed.sex)) factPatch.sex = textFact(doomed.sex);
  if (!textFact(keeper.notes) && textFact(doomed.notes)) factPatch.notes = textFact(doomed.notes);

  const partnerBackOk = (pid) => {
    if (!pid || pid === keeperId) return false;
    const partner = people.find((p) => p.id === pid);
    const back = partner?.partnerId || null;
    return !back || back === doomedId || back === keeperId;
  };

  let partnerId = keeper.partnerId || null;
  if (!partnerId && partnerBackOk(doomed.partnerId)) partnerId = doomed.partnerId;
  if (!partnerId) {
    const incoming = people.find((p) => p.id !== doomedId && p.partnerId === doomedId);
    if (incoming && partnerBackOk(incoming.id)) partnerId = incoming.id;
  }

  return people.map((person) => {
    if (person.id === doomedId) return person;
    const patch = {};
    if (person.id === keeperId) {
      patch.parentIds = rewriteParents(parentIds, keeperId, doomedId, keeperId);
      patch.partnerId = partnerId && partnerId !== keeperId ? partnerId : null;
      patch.photo = photo || '';
      Object.assign(patch, factPatch);
    } else if ((person.parentIds || []).includes(doomedId)) {
      patch.parentIds = rewriteParents(person.parentIds, person.id, doomedId, keeperId);
    }

    const currentPartner = Object.prototype.hasOwnProperty.call(patch, 'partnerId')
      ? patch.partnerId
      : (person.partnerId || null);
    if (currentPartner === doomedId || person.partnerId === doomedId) {
      if (!partnerId || partnerId === person.id) patch.partnerId = keeperId;
    }
    if (
      partnerId
      && person.id === partnerId
      && person.id !== keeperId
      && (!person.partnerId || person.partnerId === doomedId || person.partnerId === keeperId)
    ) {
      patch.partnerId = keeperId;
    }
    if (!Object.keys(patch).length) return person;
    return { ...person, ...patch };
  });
}

function removalEntry(doomed, keeper, reason) {
  return {
    name: doomed.name,
    id: doomed.id,
    keptName: keeper.name,
    keptId: keeper.id,
    reason,
  };
}

function collateBucket(people, members) {
  const groups = new Map();
  for (const member of members) {
    const person = people.find((p) => p.id === member.id);
    if (!person) continue;
    const signature = bioSignature(person);
    if (!groups.has(signature)) groups.set(signature, []);
    groups.get(signature).push(person);
  }

  const collated = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const keeper = pickKeeper(group);
    for (const other of group) {
      if (other.id === keeper.id) continue;
      if (!people.some((p) => p.id === other.id)) continue;
      people = mergeLinks(people, keeper.id, other.id);
      people = deletePerson(people, other.id);
      collated.push(removalEntry(other, keeper, 'identical copy'));
    }
  }
  return { people, collated };
}

/**
 * Drop a same-name copy that is unknown where someone else has a real
 * birth, death, or place, unless a fact the copy does have conflicts.
 * Several possible keepers: use the most complete dated record once.
 */
function dropUnknownDuplicates(people, members) {
  const indexOf = new Map(members.map((member, index) => [member.id, index]));
  const removed = [];
  let guard = 0;
  while (guard < members.length + 1) {
    guard += 1;
    const alive = members
      .map((member) => people.find((person) => person.id === member.id))
      .filter(Boolean);
    if (alive.length < 2) break;
    let plan = null;
    for (const thin of alive) {
      const candidates = alive.filter((full) => (
        full.id !== thin.id && unknownGap(full, thin) && !contradicts(full, thin)
      ));
      if (!candidates.length) continue;
      const keeper = candidates.slice().sort((a, b) => compareRank(b, a, indexOf))[0];
      if (compareRank(keeper, thin, indexOf) <= 0) continue;
      if (!plan || compareRank(plan.thin, thin, indexOf) > 0) plan = { thin, keeper };
    }
    if (!plan) break;
    const labels = [];
    if (realDate(plan.keeper, 'birth') && !realDate(plan.thin, 'birth')) labels.push('birth');
    if (realDate(plan.keeper, 'death') && !realDate(plan.thin, 'death')) labels.push('death');
    if (hasPlace(plan.keeper) && !hasPlace(plan.thin)) labels.push('birth place');
    people = mergeLinks(people, plan.keeper.id, plan.thin.id);
    people = deletePerson(people, plan.thin.id);
    const reason = labels.length ? `unknown ${labels.join(', ')}` : 'unknown detail';
    removed.push(removalEntry(plan.thin, plan.keeper, reason));
  }
  return { people, removed };
}

function subsetBucket(people, members) {
  const alive = members
    .map((member) => people.find((p) => p.id === member.id))
    .filter(Boolean);
  const planned = [];
  for (const thin of alive) {
    const candidates = alive.filter((full) => isStrictSubset(thin, full));
    const maximal = candidates.filter(
      (full) => !candidates.some((other) => other.id !== full.id && isStrictSubset(full, other)),
    );
    if (maximal.length !== 1) continue;
    planned.push({ thin, keeper: maximal[0] });
  }

  const removed = [];
  for (const { thin, keeper } of planned) {
    if (!people.some((p) => p.id === thin.id)) continue;
    if (thin.id === keeper.id) continue;
    if (!people.some((p) => p.id === keeper.id)) continue;
    const labels = extraLabels(keeper, thin);
    people = mergeLinks(people, keeper.id, thin.id);
    people = deletePerson(people, thin.id);
    const reason = labels.length ? `missing ${labels.join(', ')}` : 'thinner copy';
    removed.push(removalEntry(thin, keeper, reason));
  }
  return { people, removed };
}

/**
 * Collate identical copies, then drop strict subsets.
 * @param {Array<object>} people
 * @returns {{ people: object[], removed: object[], collated: object[] }}
 * removed — thinner strict subsets. collated — extra identical copies.
 * Each entry is { name, id, keptName, keptId, reason }.
 */
export function pruneIncompleteDuplicates(people) {
  let next = (people || []).map((person) => ({
    ...person,
    parentIds: parentList(person).slice(0, 2),
    partnerId: person?.partnerId || null,
    photo: person?.photo || '',
  }));

  const removed = [];
  const collated = [];
  const byName = new Map();
  for (const person of next) {
    const key = normalizePersonName(person?.name);
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(person);
  }

  for (const list of byName.values()) {
    if (list.length < 2) continue;
    for (const bucket of yearBuckets(list)) {
      if (bucket.length < 2) continue;
      const collatedPass = collateBucket(next, bucket);
      next = collatedPass.people;
      collated.push(...collatedPass.collated);
      const still = bucket
        .map((person) => next.find((item) => item.id === person.id))
        .filter(Boolean);
      if (still.length < 2) continue;
      const subsetPass = subsetBucket(next, still);
      next = subsetPass.people;
      removed.push(...subsetPass.removed);
    }
  }

  for (const list of byName.values()) {
    if (list.length < 2) continue;
    const unknownPass = dropUnknownDuplicates(next, list);
    next = unknownPass.people;
    removed.push(...unknownPass.removed);
  }

  // A collated copy may have been folded into a record that a later pass
  // pass then removed. Point the report at the record that survived.
  const removedById = new Map(removed.map((entry) => [entry.id, entry]));
  for (const entry of collated) {
    const seen = new Set();
    let nextKeeper = removedById.get(entry.keptId);
    while (nextKeeper && !seen.has(nextKeeper.keptId)) {
      seen.add(entry.keptId);
      entry.keptId = nextKeeper.keptId;
      entry.keptName = nextKeeper.keptName;
      nextKeeper = removedById.get(entry.keptId);
    }
  }

  return { people: next, removed, collated };
}
