/**
 * Known close-family birth facts and people to merge into the tree.
 * Applied on seed and on load so existing localStorage trees gain them
 * without wiping other edits. Times and places are stored only when the
 * user supplied them. Matthew, Harlow, Amelia, Finley, Colin, Wendy,
 * and Stephen keep the moon signs the user named; reload does not
 * replace those with the astronomy-engine moon. A stored time still
 * clears an earlier hand-set moon when no named moon was given.
 * Jess and Kimberly are unchanged. Colin, Wendy, and Stephen get a
 * named moon only — no birth time is invented.
 */

/** Stable ids for people we add (not from the GEDCOM). */
export const KNOWN_IDS = {
  kimberly: 'I162811344282',
  matthew: 'I162811343401',
  harlow: 'ks_harlow',
  amelia: 'ks_amelia',
  finley: 'ks_finley',
  nanny: 'ks_nanny',
  jess: 'ks_jess',
  colin: 'I162811344805',
  wendy: 'I162811344260',
  stephen: 'I162811344504',
};

/** The person the Natal view opens on, when that person is in the loaded book. */
export function homeNatalId(people) {
  return (people || []).some((p) => p.id === KNOWN_IDS.kimberly) ? KNOWN_IDS.kimberly : null;
}

const KIMBERLY_NAMES = new Set(['kimberly corke', 'kimi lloyd']);
const MATTHEW_NAMES = new Set(['matthew lloyd']);
const COLIN_NAMES = new Set(['colin lloyd']);
const WENDY_NAMES = new Set(['wendy jarden']);
const STEPHEN_NAMES = new Set(['stephen corke']);

/** Named moons for people already on the tree. No clock is filled in. */
const NAMED_MOONS = [
  { id: KNOWN_IDS.colin, names: COLIN_NAMES, birthDate: '1957-05-22', moonSign: 'Pisces' },
  { id: KNOWN_IDS.wendy, names: WENDY_NAMES, birthDate: '1967-09-01', moonSign: 'Cancer' },
  { id: KNOWN_IDS.stephen, names: STEPHEN_NAMES, birthDate: '1960-01-08', moonSign: 'Taurus' },
];

/** Confirmed times/places. Andrea has no recorded time; her estimate is a note only. */
const CONFIRMED_BIRTHS = [
  { names: STEPHEN_NAMES, birthDate: '1960-01-08', birthPrecision: 'day', birthTime: '09:03',
    birthPlace: 'Melbourne', birthZone: 'Australia/Melbourne', moonSign: 'Taurus' },
  { names: new Set(['andrea eve']), birthDate: '1962-05-21', birthPlace: 'Carlton, Melbourne',
    notes: "Birth time not recorded. An astrologer's rectification estimates about 4:10am (Aries rising ~21°); estimate only, not used for the chart." },
  { names: new Set(['shannon lloyd']), birthDate: '1990-04-15', birthPrecision: 'day', birthTime: '06:10',
    birthPlace: 'Mount Isa', birthZone: 'Australia/Brisbane' },
];

function normName(name) {
  return String(name || '').trim().toLowerCase();
}

function isIsoDay(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s || '');
}

function findByIdOrNameDate(people, id, names, birthDate) {
  const byId = people.find((p) => p.id === id);
  if (byId) return byId;
  const nameSet = names instanceof Set ? names : new Set(names.map(normName));
  return people.find(
    (p) => nameSet.has(normName(p.name)) && p.birthDate === birthDate
  ) || null;
}

function findByNameDate(people, name, birthDate) {
  const n = normName(name);
  return people.find((p) => normName(p.name) === n && p.birthDate === birthDate) || null;
}

function blankPerson(partial) {
  const person = {
    id: partial.id,
    name: partial.name,
    sex: partial.sex || '',
    birthDate: partial.birthDate || '',
    birthPrecision: partial.birthPrecision || (isIsoDay(partial.birthDate) ? 'day' : 'unknown'),
    birthTime: partial.birthTime || '',
    birthPlace: partial.birthPlace || '',
    deathDate: partial.deathDate || '',
    deathPrecision: partial.deathPrecision || 'unknown',
    notes: partial.notes || '',
    photo: partial.photo || '',
    parentIds: [...(partial.parentIds || [])],
    partnerId: partial.partnerId || null,
  };
  if (partial.birthZone) person.birthZone = partial.birthZone;
  if (partial.moonSign) person.moonSign = partial.moonSign;
  return person;
}

/**
 * Copy known civil time, place, zone, and a named moon onto a person.
 * Does not fill blanks from guesses. A named moon stays beside the clock.
 * Without one, a real time drops an earlier hand-set moon so the chart
 * uses astronomy-engine.
 */
function applyKnownBirth(person, spec) {
  let cur = { ...person, parentIds: [...(person.parentIds || [])] };
  let touched = false;
  for (const key of ['birthDate', 'birthPrecision', 'birthTime', 'birthPlace', 'birthZone']) {
    if (spec[key] == null || spec[key] === '') continue;
    if (cur[key] !== spec[key]) {
      cur[key] = spec[key];
      touched = true;
    }
  }
  if (spec.moonSign) {
    if (cur.moonSign !== spec.moonSign) {
      cur.moonSign = spec.moonSign;
      touched = true;
    }
  } else if (spec.birthTime && cur.moonSign) {
    delete cur.moonSign;
    touched = true;
  }
  // A noon or hand-built import must not outlive the real birth time.
  if (spec.birthTime && cur.importedChart) {
    delete cur.importedChart;
    touched = true;
  }
  return { person: cur, touched };
}

/**
 * Ensure parentIds includes both parents without exceeding two.
 * Returns a new array; does not invent extra parents.
 */
function ensureTwoParents(existing, parentA, parentB) {
  const ids = [...new Set((existing || []).filter(Boolean))];
  const wanted = [parentA, parentB].filter(Boolean);
  if (!wanted.length) return ids.slice(0, 2);
  // Already has both
  if (wanted.every((id) => ids.includes(id))) return ids.slice(0, 2);
  // Empty — assign both
  if (!ids.length) return wanted.slice(0, 2);
  // Has room and at least one wanted is missing — add missing wanted ids
  const next = ids.slice();
  for (const id of wanted) {
    if (next.length >= 2) break;
    if (!next.includes(id)) next.push(id);
  }
  return next.slice(0, 2);
}

/**
 * Merge known birth facts and close-family people into a people list.
 * Returns { people, changed, summary }.
 */
export function mergeKnownFamily(people) {
  const next = people.map((p) => ({
    ...p,
    parentIds: [...(p.parentIds || [])],
  }));
  const summary = { updated: [], added: [] };
  let changed = false;

  const kim = findByIdOrNameDate(next, KNOWN_IDS.kimberly, KIMBERLY_NAMES, '1991-11-20');
  const matt = findByIdOrNameDate(next, KNOWN_IDS.matthew, MATTHEW_NAMES, '1992-08-15');

  if (kim) {
    const patch = {
      birthDate: '1991-11-20',
      birthPrecision: 'day',
      birthTime: '11:41',
      birthPlace: 'Melbourne',
      birthZone: 'Australia/Melbourne',
    };
    const needs =
      kim.birthDate !== patch.birthDate ||
      kim.birthPrecision !== patch.birthPrecision ||
      kim.birthTime !== patch.birthTime ||
      kim.birthPlace !== patch.birthPlace ||
      kim.birthZone !== patch.birthZone;
    if (needs) {
      const i = next.findIndex((p) => p.id === kim.id);
      next[i] = { ...next[i], ...patch };
      summary.updated.push({
        id: kim.id,
        name: next[i].name,
        birthDate: patch.birthDate,
        birthTime: patch.birthTime,
        birthPlace: patch.birthPlace,
      });
      changed = true;
    }
  }

  if (matt) {
    const i = next.findIndex((p) => p.id === matt.id);
    const applied = applyKnownBirth(next[i], {
      birthDate: '1992-08-15',
      birthPrecision: 'day',
      birthTime: '18:26',
      birthPlace: 'Mount Isa',
      birthZone: 'Australia/Brisbane',
      moonSign: 'Pisces',
    });
    if (applied.touched) {
      next[i] = applied.person;
      summary.updated.push({
        id: matt.id,
        name: next[i].name,
        birthDate: next[i].birthDate,
        birthTime: next[i].birthTime,
        birthPlace: next[i].birthPlace,
      });
      changed = true;
    }
  }

  // Confirmed birth facts for people already on the tree (matched by name + date).
  for (const spec of CONFIRMED_BIRTHS) {
    const person = next.find((p) => spec.names.has(normName(p.name)) && p.birthDate === spec.birthDate);
    if (!person) continue;
    const i = next.findIndex((p) => p.id === person.id);
    const applied = applyKnownBirth(next[i], spec);
    let cur = applied.person;
    let touched = applied.touched;
    if (spec.notes && !cur.notes) {
      cur = { ...cur, notes: spec.notes };
      touched = true;
    }
    if (touched) {
      next[i] = cur;
      summary.updated.push({
        id: person.id,
        name: cur.name,
        birthDate: cur.birthDate,
        birthTime: cur.birthTime,
        birthPlace: cur.birthPlace,
      });
      changed = true;
    }
  }

  for (const spec of NAMED_MOONS) {
    const person = findByIdOrNameDate(next, spec.id, spec.names, spec.birthDate);
    if (!person) continue;
    const i = next.findIndex((p) => p.id === person.id);
    const applied = applyKnownBirth(next[i], { moonSign: spec.moonSign });
    if (applied.touched) {
      next[i] = applied.person;
      summary.updated.push({
        id: person.id,
        name: next[i].name,
        birthDate: next[i].birthDate,
        moonSign: next[i].moonSign,
      });
      changed = true;
    }
  }

  const kimId = kim?.id || null;
  const mattId = matt?.id || null;
  const partners =
    kimId &&
    mattId &&
    ((kim.partnerId === mattId) || (matt.partnerId === kimId));

  const toAdd = [
    {
      id: KNOWN_IDS.harlow,
      name: 'Harlow',
      birthDate: '2013-12-14',
      birthPrecision: 'day',
      birthTime: '16:10',
      birthPlace: 'Perth',
      birthZone: 'Australia/Perth',
      moonSign: 'Taurus',
      notes: '',
      linkParents: true,
    },
    {
      id: KNOWN_IDS.amelia,
      name: 'Amelia',
      birthDate: '2012-05-23',
      birthPrecision: 'day',
      birthTime: '03:10',
      birthPlace: 'Perth',
      birthZone: 'Australia/Perth',
      moonSign: 'Gemini',
      notes: '',
      linkParents: true,
    },
    {
      id: KNOWN_IDS.finley,
      name: 'Finley',
      birthDate: '2018-02-28',
      birthPrecision: 'day',
      birthTime: '12:32',
      birthPlace: 'Perth',
      birthZone: 'Australia/Perth',
      moonSign: 'Leo',
      notes: '',
      linkParents: true,
    },
    {
      id: KNOWN_IDS.nanny,
      name: 'Nanny',
      birthDate: '1962-05-21',
      birthPrecision: 'day',
      birthTime: '',
      birthPlace: 'Carlton, Melbourne',
      notes: "Birth time not recorded. An astrologer's rectification estimates about 4:10am (Aries rising ~21°); estimate only, not used for the chart.",
      linkParents: false,
    },
    {
      id: KNOWN_IDS.jess,
      name: 'Jess',
      birthDate: '1996-07-23',
      birthPrecision: 'day',
      birthTime: '13:43',
      birthPlace: 'Long Branch, New Jersey',
      birthZone: 'America/New_York',
      notes: "Kimi's best friend (not a blood relative).",
      linkParents: false,
    },
  ];

  for (const spec of toAdd) {
    let person = next.find((p) => p.id === spec.id) || findByNameDate(next, spec.name, spec.birthDate);
    if (!person) {
      const parentIds =
        spec.linkParents && partners ? [mattId, kimId].filter(Boolean).slice(0, 2) : [];
      const created = blankPerson({
        id: spec.id,
        name: spec.name,
        birthDate: spec.birthDate,
        birthPrecision: spec.birthPrecision,
        birthTime: spec.birthTime,
        birthPlace: spec.birthPlace,
        birthZone: spec.birthZone,
        moonSign: spec.moonSign,
        notes: spec.notes,
        parentIds,
      });
      next.push(created);
      summary.added.push({
        id: created.id,
        name: created.name,
        birthDate: created.birthDate,
        parentIds: [...created.parentIds],
      });
      changed = true;
      continue;
    }

    const i = next.findIndex((p) => p.id === person.id);
    let cur = { ...next[i], parentIds: [...(next[i].parentIds || [])] };
    let touched = false;

    if (cur.birthDate !== spec.birthDate) {
      cur.birthDate = spec.birthDate;
      touched = true;
    }
    if (cur.birthPrecision !== 'day') {
      cur.birthPrecision = 'day';
      touched = true;
    }
    if (spec.birthTime && cur.birthTime !== spec.birthTime) {
      cur.birthTime = spec.birthTime;
      touched = true;
    }
    if (spec.birthPlace && cur.birthPlace !== spec.birthPlace) {
      cur.birthPlace = spec.birthPlace;
      touched = true;
    }
    if (spec.birthZone && cur.birthZone !== spec.birthZone) {
      cur.birthZone = spec.birthZone;
      touched = true;
    }
    if (spec.moonSign) {
      if (cur.moonSign !== spec.moonSign) {
        cur.moonSign = spec.moonSign;
        touched = true;
      }
    } else if (spec.birthTime && cur.moonSign) {
      delete cur.moonSign;
      touched = true;
    }
    if (spec.birthTime && cur.importedChart) {
      delete cur.importedChart;
      touched = true;
    }
    // Empty spec time/place is left alone. Only fill Jess's note when empty.
    if (spec.notes && !cur.notes) {
      cur.notes = spec.notes;
      touched = true;
    }
    if (spec.linkParents && partners) {
      const linked = ensureTwoParents(cur.parentIds, mattId, kimId);
      if (linked.join('|') !== (cur.parentIds || []).join('|')) {
        cur.parentIds = linked;
        touched = true;
      }
    }

    if (touched) {
      next[i] = cur;
      if (!summary.updated.some((u) => u.id === cur.id) && !summary.added.some((a) => a.id === cur.id)) {
        summary.updated.push({
          id: cur.id,
          name: cur.name,
          birthDate: cur.birthDate,
          parentIds: [...(cur.parentIds || [])],
        });
      }
      changed = true;
    }
  }

  return { people: next, changed, summary };
}
