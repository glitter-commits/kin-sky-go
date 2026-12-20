/**
 * Browser GEDCOM parser. Same date, name, parent, and partner rules as
 * scripts/build_imported_family.py. Contact tags (email, phone, address,
 * web) are never copied onto a person.
 */

import { fixNameCapitalisation } from './names.js';


const MONTHS = {
  jan: 1, january: 1, janvier: 1,
  feb: 2, february: 2, fevrier: 2, février: 2, fev: 2,
  mar: 3, march: 3, mars: 3,
  apr: 4, april: 4, avril: 4,
  may: 5, mai: 5,
  jun: 6, june: 6, juin: 6,
  jul: 7, july: 7, juillet: 7,
  aug: 8, august: 8, aout: 8, août: 8,
  sep: 9, sept: 9, september: 9, septembre: 9,
  oct: 10, october: 10, octobre: 10,
  nov: 11, november: 11, novembre: 11,
  dec: 12, december: 12, decembre: 12, décembre: 12,
};

const LINE_RE = /^(\d+)\s+(?:(@[^@]+@)\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$/;

function stripChars(s, chars) {
  let i = 0;
  let j = s.length;
  while (i < j && chars.includes(s[i])) i += 1;
  while (j > i && chars.includes(s[j - 1])) j -= 1;
  return s.slice(i, j);
}

function parseRecords(text) {
  const records = [];
  let rec = null;
  let stack = [];
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '');
    if (!line.trim()) continue;
    const m = line.match(LINE_RE);
    if (!m) continue;
    const level = Number(m[1]);
    const xref = m[2];
    const tag = m[3];
    const val = m[4] || '';
    if (tag === 'CONC' || tag === 'CONT') {
      if (stack.length) {
        const prev = stack[stack.length - 1][1];
        prev.value = (prev.value || '') + (tag === 'CONT' ? '\n' : '') + val;
      }
      continue;
    }
    const node = { tag, value: val, xref, children: [] };
    if (level === 0) {
      rec = node;
      records.push(rec);
      stack = [[0, rec]];
    } else {
      while (stack.length && stack[stack.length - 1][0] >= level) stack.pop();
      if (stack.length) stack[stack.length - 1][1].children.push(node);
      stack.push([level, node]);
    }
  }
  return records;
}

function xid(xref) {
  if (!xref) return null;
  return stripChars(String(xref).trim(), '@');
}

function validYmd(y, mo, d) {
  if (!Number.isInteger(y) || !Number.isInteger(mo) || !Number.isInteger(d)) return false;
  if (y < 1 || y > 9999 || mo < 1 || mo > 12 || d < 1) return false;
  const md = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const dim = mo === 2 && leap ? 29 : md[mo];
  return d <= dim;
}

function monthNum(token) {
  const t = String(token || '').trim().replace(/\.+$/, '').toLowerCase();
  return MONTHS[t];
}

function applyQual(base, qual) {
  if (!qual) return base;
  if (qual === 'BEF' || qual === 'BEFORE' || qual === 'TO') return 'before';
  if (qual === 'AFT' || qual === 'AFTER' || qual === 'FROM') return 'after';
  return 'approx';
}

function pad(n, w = 2) {
  return String(n).padStart(w, '0');
}

/**
 * @returns {{ date: string, precision: string, skipped: boolean }}
 * precision day is the only chartable case. Times are never invented here.
 */
function parseDate(raw) {
  if (raw == null) return { date: '', precision: 'unknown', skipped: false };
  const original = String(raw).replace(/\n/g, ' ').trim().replace(/\s+/g, ' ');
  if (!original || original === '?' || original === 'UNKNOWN' || original === 'Unknown') {
    return { date: '', precision: 'unknown', skipped: false };
  }
  let s = original;
  let qual = null;
  const qm = s.match(/^(ABT|ABOUT|BEF|BEFORE|AFT|AFTER|EST|CAL|FROM|TO|CIRCA|CA|C)\.?\s+/i);
  if (qm) {
    qual = qm[1].toUpperCase().replace(/\.+$/, '');
    s = s.slice(qm[0].length).trim();
  } else {
    const circa = s.match(/^(circa|abt|about|ca|c)\.?\s*(\d{4})$/i);
    if (circa) return { date: circa[2], precision: 'approx', skipped: false };
  }

  if (/^BET\b/i.test(original)) {
    const years = original.match(/\d{4}/g);
    if (years && years.length) {
      const canon = years[0] + (years.length > 1 ? `/${years[1]}` : '');
      return { date: canon, precision: 'approx', skipped: false };
    }
    return { date: '', precision: 'unknown', skipped: true };
  }

  let m = s.match(/^-\/-(\d{4})$/) || s.match(/^0{1,2}\/0{1,2}\/(\d{4})$/);
  if (m) return { date: m[1], precision: applyQual('year', qual), skipped: false };

  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) {
    let d = Number(m[1]);
    let mo = Number(m[2]);
    const y = Number(m[3]);
    if (!(mo >= 1 && mo <= 12) && d >= 1 && d <= 12) {
      d = Number(m[2]);
      mo = Number(m[1]);
    }
    if (mo >= 1 && mo <= 12 && validYmd(y, mo, d)) {
      return { date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, precision: applyQual('day', qual), skipped: false };
    }
    if (mo >= 1 && mo <= 12) {
      return { date: `${pad(y, 4)}-${pad(mo)}`, precision: applyQual('month', qual), skipped: false };
    }
    return { date: pad(y, 4), precision: applyQual('year', qual), skipped: false };
  }

  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s*[,\-]?\s*([A-Za-zÀ-ÿ]{3,12})\.?\s*[,\-]?\s*(\d{4})$/i);
  if (m) {
    const d = Number(m[1]);
    const mo = monthNum(m[2]);
    const y = Number(m[3]);
    if (mo && validYmd(y, mo, d)) {
      return { date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, precision: applyQual('day', qual), skipped: false };
    }
    if (mo) {
      return { date: `${pad(y, 4)}-${pad(mo)}`, precision: applyQual('month', qual), skipped: false };
    }
  }

  m = s.match(/^([A-Za-zÀ-ÿ]{3,12})\.?\s+Q(?:tr|uarter)?\s+(\d{4})$/i);
  if (m) {
    const mo = monthNum(m[1]);
    const y = Number(m[2]);
    if (mo) return { date: `${pad(y, 4)}-${pad(mo)}`, precision: 'approx', skipped: false };
    return { date: pad(y, 4), precision: 'approx', skipped: false };
  }

  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+Qtr\s+(\d{4})$/i);
  if (m) return { date: m[2], precision: 'approx', skipped: false };

  m = s.match(/^([A-Za-zÀ-ÿ]{3,12})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mo = monthNum(m[1]);
    const d = Number(m[2]);
    const y = Number(m[3]);
    if (mo && validYmd(y, mo, d)) {
      return { date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, precision: applyQual('day', qual), skipped: false };
    }
    if (mo) {
      return { date: `${pad(y, 4)}-${pad(mo)}`, precision: applyQual('month', qual), skipped: false };
    }
  }

  m = s.match(/^([A-Za-zÀ-ÿ]{3,12})\.?,?\s+(\d{4})$/);
  if (m) {
    const mo = monthNum(m[1]);
    const y = Number(m[2]);
    if (mo) {
      return { date: `${pad(y, 4)}-${pad(mo)}`, precision: applyQual('month', qual), skipped: false };
    }
  }

  m = s.match(/^(\d{4})$/);
  if (m) return { date: m[1], precision: applyQual('year', qual), skipped: false };

  const years = s.match(/\d{4}/g);
  if (years && years.length && qual) {
    return { date: years[0], precision: applyQual('year', qual), skipped: false };
  }
  return { date: '', precision: 'unknown', skipped: true };
}

function displayName(raw) {
  const collapsed = String(raw || '').replace(/\n/g, ' ').trim().replace(/\s+/g, ' ');
  const m = collapsed.match(/^(.*)\/(.*)\/(.*)$/);
  let name;
  if (m) {
    name = [m[1], m[2], m[3]].map((p) => p.trim()).filter(Boolean).join(' ');
  } else {
    name = stripChars(collapsed, ' /');
  }
  name = name.replace(/\s+/g, ' ').trim();
  return fixNameCapitalisation(name) || 'Unnamed';
}

function scrubContact(s) {
  if (!s) return '';
  let out = String(s).replace(/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/gi, '');
  out = out.replace(/(?:\+\d[\d\s().-]{6,}\d)|(?:\(?\d{2,4}\)?[\s.-]\d{3,4}[\s.-]\d{3,4})/g, '');
  return out.trim();
}

function firstEvent(indi, eventTag) {
  for (const ch of indi.children) {
    if (ch.tag !== eventTag) continue;
    let date = null;
    let place = null;
    let time = null;
    for (const sub of ch.children) {
      if (sub.tag === 'DATE' && date === null) date = sub.value;
      else if (sub.tag === 'PLAC' && place === null) place = sub.value;
      else if (sub.tag === 'TIME' && time === null) time = sub.value;
    }
    if (date || place || time) return { date, place, time };
  }
  return { date: null, place: null, time: null };
}

function normalizeTime(raw) {
  if (!raw) return '';
  const m = String(raw).trim().match(/(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh > 23 || mm > 59) return '';
  return `${pad(hh)}:${pad(mm)}`;
}

function sameList(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

/** Parse GEDCOM text into people. No emails, phones, or other contact fields. */
export function parseGedcom(text) {
  const records = parseRecords(text);
  const indis = new Map();
  const fams = new Map();
  for (const rec of records) {
    if (rec.tag === 'INDI' && rec.xref) indis.set(rec.xref, rec);
    else if (rec.tag === 'FAM' && rec.xref) fams.set(rec.xref, rec);
  }

  const famParsed = new Map();
  for (const [xref, rec] of fams) {
    let husb = null;
    let wife = null;
    const chil = [];
    for (const ch of rec.children) {
      if (ch.tag === 'HUSB' && husb === null) husb = ch.value.trim();
      else if (ch.tag === 'WIFE' && wife === null) wife = ch.value.trim();
      else if (ch.tag === 'CHIL' && ch.value.trim()) chil.push(ch.value.trim());
    }
    famParsed.set(xref, { husb, wife, chil });
  }

  const peopleRaw = new Map();
  for (const [xref, rec] of indis) {
    const names = rec.children.filter((c) => c.tag === 'NAME').map((c) => c.value);
    let sex = '';
    const famc = [];
    const famsIds = [];
    for (const c of rec.children) {
      if (c.tag === 'SEX' && !sex) {
        sex = (c.value || '').trim().toUpperCase().slice(0, 1);
        if (sex !== 'M' && sex !== 'F') sex = '';
      } else if (c.tag === 'FAMC' && c.value.trim()) famc.push(c.value.trim());
      else if (c.tag === 'FAMS' && c.value.trim()) famsIds.push(c.value.trim());
    }
    const birt = firstEvent(rec, 'BIRT');
    const deat = firstEvent(rec, 'DEAT');
    let birth = parseDate(birt.date);
    if (birth.skipped) birth = { date: '', precision: 'unknown', skipped: true };
    let death = parseDate(deat.date);
    if (death.skipped) death = { date: '', precision: 'unknown', skipped: true };
    const primary = names.length ? displayName(names[0]) : 'Unnamed';
    const akas = [];
    for (const n of names.slice(1)) {
      const alt = displayName(n);
      if (alt && alt !== primary && !akas.includes(alt)) akas.push(alt);
    }
    const place = scrubContact(
      String(birt.place || '').replace(/\n/g, ' ').trim().replace(/\s+/g, ' '),
    );
    peopleRaw.set(xref, {
      id: xid(xref),
      name: scrubContact(primary) || 'Unnamed',
      sex,
      birthDate: birth.date,
      birthPrecision: birth.precision,
      birthTime: normalizeTime(birt.time),
      birthPlace: place,
      deathDate: death.date,
      deathPrecision: death.date ? death.precision : 'unknown',
      notes: '',
      parentIds: [],
      partnerId: null,
      akas,
      famc,
      fams: famsIds,
      _bestPartner: null,
    });
  }

  function parentsOfFam(fx) {
    const fam = famParsed.get(fx);
    if (!fam) return [];
    const out = [];
    for (const x of [fam.husb, fam.wife]) {
      if (x && peopleRaw.has(x) && !out.includes(x)) out.push(x);
    }
    return out;
  }

  const otherParentNotes = new Map();
  for (const [xref, p] of peopleRaw) {
    const sets = [];
    for (const fc of p.famc) {
      const pars = parentsOfFam(fc);
      if (pars.length) {
        const nchild = (famParsed.get(fc)?.chil || []).length;
        sets.push([pars, nchild]);
      }
    }
    if (!sets.length) continue;
    const allIds = [];
    for (const [pars] of sets) {
      for (const i of pars) if (!allIds.includes(i)) allIds.push(i);
    }
    if (allIds.length <= 2) {
      p.parentIds = allIds.map(xid);
    } else {
      sets.sort((a, b) => b[0].length - a[0].length || b[1] - a[1]);
      const chosen = sets[0][0];
      p.parentIds = chosen.map(xid);
      const extra = [];
      for (const [pars] of sets.slice(1)) {
        if (sameList(pars, chosen)) continue;
        const label = pars.map((i) => peopleRaw.get(i).name).join(' & ');
        if (label && !extra.includes(label)) extra.push(label);
      }
      if (extra.length) otherParentNotes.set(xref, extra);
    }
  }

  for (const [xref, p] of peopleRaw) {
    let best = null;
    let bestScore = -1;
    let bestIdx = -1;
    p.fams.forEach((fid, idx) => {
      const fam = famParsed.get(fid);
      if (!fam) return;
      const sps = [fam.husb, fam.wife].filter((x) => x && x !== xref && peopleRaw.has(x));
      if (sps.length !== 1) return;
      const score = fam.chil.length;
      if (score > bestScore || (score === bestScore && idx >= bestIdx)) {
        best = sps[0];
        bestScore = score;
        bestIdx = idx;
      }
    });
    p._bestPartner = best;
  }

  for (const [, p] of peopleRaw) {
    if (p._bestPartner) p.partnerId = xid(p._bestPartner);
  }

  for (const [xref, p] of peopleRaw) {
    const notes = [];
    if (p.akas.length) notes.push(`Also known as: ${p.akas.join('; ')}`);
    if (otherParentNotes.has(xref)) {
      notes.push(`Also recorded with parents: ${otherParentNotes.get(xref).join('; ')}`);
    }
    const others = [];
    const seen = new Set();
    for (const fid of p.fams) {
      const fam = famParsed.get(fid);
      if (!fam) continue;
      for (const x of [fam.husb, fam.wife]) {
        if (x && x !== xref && peopleRaw.has(x) && x !== p._bestPartner && !seen.has(x)) {
          seen.add(x);
          others.push(peopleRaw.get(x).name);
        }
      }
    }
    if (others.length) notes.push(`Also partnered with: ${others.join('; ')}`);
    p.notes = scrubContact(notes.join(' '));
  }

  const people = [];
  for (const [, p] of peopleRaw) {
    const pid = p.id;
    const parents = [];
    for (const i of p.parentIds) {
      if (i && i !== pid && !parents.includes(i)) parents.push(i);
    }
    const partner = p.partnerId !== pid ? p.partnerId : null;
    people.push({
      id: pid,
      name: p.name,
      sex: p.sex,
      birthDate: p.birthDate,
      birthPrecision: p.birthPrecision,
      birthTime: p.birthTime || '',
      birthPlace: p.birthPlace,
      deathDate: p.deathDate,
      deathPrecision: p.deathPrecision,
      notes: p.notes,
      parentIds: parents.slice(0, 2),
      partnerId: partner,
    });
  }
  return people;
}
