/**
 * Chinese year (animal + element) and kua from the lunar year.
 * Life path uses the civil day. Directions, numbers, and colours
 * are only the four lists YingYang supplied. Amelia and Harlow stay blank.
 * Lunar new year dates are the published civil dates, 1645–2099.
 */
const LNY_BASE = 1645;
const LNY = "01280216020501250211020101210209012902170206012602130202012302110130021802080128021502040124021202010121020901300217020601260214020201230211013102180207012702150203012402120202012102090129021702050125021302030123021101310219020801280216020501250213020301230210013002170207012602140204012402110131021902080128021602050126021302020122021001290217020701270214020401240212013102190208012902160205012602130201012202090130021702070127021502030123021101310218020801290217020501250213020201210209013002180207012702150204012302110131021902080128021602050124021202020122020901300218020701260214020301240211013101210209012802160205012502130203012302110131021802070128021402040125021302010121020901290216020501260214020301230211013102180207012702150204012502130202022002090129021702050126021402030123021001300218020701270215020501240212020102200208012902170206012602140203012302100130021802080127021502050125021101310219020901290217020601260213020201220210013002180208012802150204012402120131012102090130021702060126021302020122021001310219020801290216020401250213020201220210013002180206012602140203012302110201022002080128021602050124021302020123021001300217020601260214020401240211013102190208012702150205012502130202012202100129021702060127021402030124021201310218020801280215020501250213020201210209013002170206012702150203012302110131021802070128021602050125021302020220020901290217020601270215020401230210013102190207012802160205012402120201012202090129021802070126021402030123021001310219020801280216020501250212020101220210012902170206012602130203012302110131021902080128021502040124021202010122021001300217020601260214020201230211020102190208012802150204012402120202012102090129021702050126021402030123021101310219020701270215020501240212020201220209012902170206012602140203012402100130021802070127021502050125021202010121";

const ANIMALS = ["rat","ox","tiger","rabbit","dragon","snake","horse","goat","monkey","rooster","dog","pig"];
const ELEMENTS = ["metal","metal","water","water","wood","wood","fire","fire","earth","earth"];

const LOCKS = [
  { names: ["kimberly corke", "kimi lloyd"], date: "1991-11-20", year: "metal goat", pillars: "Metal Goat, Earth Pig, Wood Horse, Earth Snake", kua: 6, group: "West", life: 6,
    good: "west for wealth, northeast for health, southwest for relationships, northwest for stability",
    avoid: "southeast, north, east, and south is the worst",
    numbers: "6 and 7, with 2, 5, and 8 in support",
    colours: "white, gold, silver, yellow, beige, and brown. Skip red, orange, pink, and purple" },
  { names: ["matthew lloyd", "matthew william thomas lloyd"], date: "1992-08-15", year: "water monkey", pillars: "Water Monkey, Earth Monkey, Water Pig, Metal Rooster", kua: 8, group: "West", life: 8,
    good: "southwest for wealth, northwest for health, west for relationships, northeast for stability",
    avoid: "south, east, north, and southeast is the worst",
    numbers: "2, 5, and 8",
    colours: "yellow, beige, and brown, with red, orange, and purple in support. Skip green" },
  { names: ["jess"], date: "1996-07-23", year: "fire rat", pillars: "Fire Rat, Wood Goat, Metal Rooster, Wood Horse", kua: 2, group: "West", life: 1,
    good: "northeast for wealth, west for health, northwest for relationships, southwest for stability",
    avoid: "east, south, southeast, and north is the worst",
    numbers: "2, 5, and 8",
    colours: "yellow, beige, and brown, with red, orange, and purple in support. Skip green" },
  { names: ["amelia"], date: "2012-05-23", year: "water dragon", pillars: "Water Dragon, Wood Snake, Wood Monkey, Fire Tiger", kua: null, group: "", life: 6 },
  { names: ["harlow"], date: "2013-12-14", year: "water snake", pillars: "Water Snake, Wood Rat, Wood Tiger, Water Monkey", kua: null, group: "", life: 5 },
  { names: ["finley"], date: "2018-02-28", year: "earth dog", pillars: "Earth Dog, Wood Tiger, Metal Rabbit, Wood Horse", kua: 9, group: "East", life: 5,
    good: "east for wealth, southeast for health, north for relationships, south for stability",
    avoid: "northeast, southwest, west, and northwest is the worst",
    numbers: "9, with 3 and 4 in support",
    colours: "red, orange, pink, purple, and green. Skip black and blue" },
];

function normName(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function lockOf(person) {
  if (!person) return null;
  const n = normName(person.name);
  const date = person.birthDate || "";
  return LOCKS.find((row) => row.date === date && row.names.includes(n)) || null;
}

export function lunarNewYear(year) {
  const i = year - LNY_BASE;
  if (i < 0 || (i + 1) * 4 > LNY.length) return null;
  const chunk = LNY.slice(i * 4, i * 4 + 4);
  return { month: Number(chunk.slice(0, 2)), day: Number(chunk.slice(2, 4)) };
}

/** Full civil day only. Year, month, approximate, and incomplete dates return null. */
export function fullBirth(person) {
  if (!person) return null;
  const prec = person.birthPrecision || "";
  if (prec && prec !== "day") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(person.birthDate || "");
  if (!m) return null;
  const y = Number(m[1]);
  const month = Number(m[2]);
  const d = Number(m[3]);
  if (month < 1 || month > 12 || d < 1 || d > 31) return null;
  return { y, m: month, d };
}

/**
 * Gregorian year whose lunar new year has already fallen.
 * January and February before that year's new year belong to the previous lunar year.
 * An unknown new year stays blank.
 */
export function zodiacYear(y, m, d) {
  if (!y || !m || !d) return null;
  if (m === 1 || m === 2) {
    const ny = lunarNewYear(y);
    if (!ny) return null;
    if (m < ny.month || (m === ny.month && d < ny.day)) return y - 1;
  }
  return y;
}

function yearLabel(year) {
  const idx = ((year - 4) % 12 + 12) % 12;
  return `${ELEMENTS[year % 10]} ${ANIMALS[idx]}`;
}

export function chineseYearText(person) {
  const hit = lockOf(person);
  if (hit) return hit.year;
  const b = fullBirth(person);
  if (!b) return "";
  const y = zodiacYear(b.y, b.m, b.d);
  return y ? yearLabel(y) : "";
}

function reduceDigits(n) {
  let x = Math.abs(Number(n) || 0);
  while (x > 9) {
    let s = 0;
    while (x > 0) {
      s += x % 10;
      x = Math.floor(x / 10);
    }
    x = s;
  }
  return x;
}

/** Four pillars (year, month, day, hour) from the locked list only. Others stay blank. */
export function fourPillarsText(person) {
  const hit = lockOf(person);
  if (hit?.pillars) return hit.pillars;
  if (person?.sample === true && typeof person.samplePillars === "string") return person.samplePillars;
  return "";
}

const PILLAR_ANIMALS = {
  rat: "🐀", ox: "🐂", tiger: "🐅", rabbit: "🐇", dragon: "🐉", snake: "🐍",
  horse: "🐴", goat: "🐐", monkey: "🐒", rooster: "🐓", dog: "🐕", pig: "🐖",
};
const PILLAR_ELEMENTS = ["wood", "fire", "earth", "metal", "water"];
const PILLAR_SLOTS = ["Year", "Month", "Day", "Hour"];

function escPillar(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Parse "Metal Goat, Earth Pig, ..." into [{slot, element, animal, label}]. */
export function parsePillars(text) {
  return String(text || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4).map((label, i) => {
    const words = label.toLowerCase().split(/\s+/);
    const element = PILLAR_ELEMENTS.includes(words[0]) ? words[0] : "";
    const animal = words[words.length - 1];
    return { slot: PILLAR_SLOTS[i], element, animal, label };
  });
}

/** Four small animal tiles, coloured by element, in year, month, day, hour order. */
export function pillarsHtml(text) {
  const list = parsePillars(text);
  if (!list.length) return "";
  const full = list.map((p) => `${p.slot}: ${p.label}`).join(", ");
  const tiles = list.map((p) => {
    const emoji = PILLAR_ANIMALS[p.animal] || "?";
    const cls = p.element ? ` pillar-${p.element}` : " pillar-none";
    const title = `${p.slot}: ${p.label}`;
    return `<span class="pillar-tile${cls}" title="${escPillar(title)}" role="img" aria-label="${escPillar(title)}">${emoji}</span>`;
  }).join("");
  return `<span class="pillar-row" role="group" aria-label="Four pillars. ${escPillar(full)}">${tiles}</span>`;
}

export function kuaInfo(person) {
  const hit = lockOf(person);
  if (hit) {
    if (!hit.kua) return null;
    return { kua: hit.kua, group: hit.group };
  }
  const b = fullBirth(person);
  if (!b) return null;
  const y = zodiacYear(b.y, b.m, b.d);
  if (!y) return null;
  const sex = person.sex === "M" || person.sex === "F" ? person.sex : "";
  if (!sex) return null;
  const n = reduceDigits(y % 100);
  let k;
  if (y >= 2000) {
    if (sex === "M") {
      k = 9 - n;
      if (k === 0) k = 9;
      if (k === 5) k = 2;
    } else {
      k = reduceDigits(n + 6);
      if (k === 5) k = 8;
    }
  } else if (sex === "M") {
    k = 10 - n;
    if (k === 5) k = 2;
  } else {
    k = reduceDigits(n + 5);
    if (k === 5) k = 8;
  }
  const group = [1, 3, 4, 9].includes(k) ? "East" : [2, 6, 7, 8].includes(k) ? "West" : "";
  if (!group) return null;
  return { kua: k, group };
}

export function lifePathNumber(person) {
  const hit = lockOf(person);
  if (hit) return hit.life;
  const b = fullBirth(person);
  if (!b) return null;
  const digits = `${b.y}${b.m}${b.d}`;
  let s = 0;
  for (const ch of digits) s += Number(ch);
  const n = reduceDigits(s);
  return n || null;
}

export function fengShui(person) {
  const hit = lockOf(person);
  if (!hit?.good) return null;
  return { good: hit.good, avoid: hit.avoid, numbers: hit.numbers, colours: hit.colours };
}
