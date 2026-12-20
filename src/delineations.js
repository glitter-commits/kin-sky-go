/**
 * Original interpretive library for aspects. Interpretive, not predictive.
 * Tokens filled per context: {who} (natal and transit: "you"; synastry: "they"),
 * {whose} (natal and transit: "your"; synastry: "their").
 * Both forms take plural verbs, so sentences read well either way.
 * aspectMeaning() fills {who} with the two first names in synastry ("Stephen and Kimberly").
 * Synastry directional texts use {A} (the person whose planet is listed first) and {B} (the other person).
 */

export const PLANET_MEANINGS = {
  Sun: 'the core self: purpose, vitality, and what makes a person feel most alive',
  Moon: 'feelings, needs, and the instinct for comfort and belonging',
  Mercury: 'the mind: how a person thinks, listens, and puts things into words',
  Venus: 'affection, taste, and what a person values and enjoys',
  Mars: 'drive and courage: how a person goes after things and stands their ground',
  Jupiter: 'growth, generosity, and faith that things can open up',
  Saturn: 'structure, patience, and the lessons that build lasting strength',
  Uranus: 'the urge for freedom, surprise, and doing things a new way',
  Neptune: 'imagination, compassion, and the pull toward something larger',
  Pluto: 'depth and renewal: the power to let go and begin again',
  Ascendant: 'the way a person meets the world and the first impression they give',
};

export const PLANET_SHORT = {
  Sun: 'identity', Moon: 'feelings', Mercury: 'thinking', Venus: 'affection', Mars: 'drive',
  Jupiter: 'growth', Saturn: 'steadiness', Uranus: 'change', Neptune: 'imagination', Pluto: 'depth',
  Ascendant: 'outward style',
};

export const ASPECT_MEANINGS = {
  conjunction: 'A conjunction blends two energies into one strong note. It is intense and personal, neither easy nor hard on its own.',
  sextile: 'A sextile is a friendly opening. The two energies help each other when {who} make a little effort to use it.',
  square: 'A square creates friction that asks for growth. It can feel like tension, and it is often where the most motivation lives.',
  trine: 'A trine is an easy flow. The two energies support each other naturally, which can be a quiet gift that is easy to take for granted.',
  opposition: 'An opposition sets two energies across from each other. It invites balance and awareness, like two ends of a seesaw learning to work together.',
};

const TONE = {
  conjunction: 'Here they are fused, so the theme is strong and hard to miss.',
  sextile: 'The sextile makes this a gentle, workable strength.',
  trine: 'The trine lets this flow with little effort.',
  square: 'The square adds friction. It can feel like effort, and it is also where real growth and motivation come from.',
  opposition: 'The opposition is about finding a middle ground rather than swinging between extremes.',
};

/** Hand-written pair readings. Key is the two bodies sorted by BODY_ORDER, joined with "|". */
export const PAIR_READINGS = {
  'Sun|Moon': {
    soft: 'What you want and what you need tend to agree, which brings a feeling of being at home in your own skin.',
    hard: 'What you want and what you need can pull in different directions. Making room for both the head and the heart turns this into a richer, more whole life.',
  },
  'Sun|Mercury': 'Thinking and identity sit close together, so {whose} words carry a lot of personal meaning. Ideas feel like an extension of who {who} are. Listening as well as speaking keeps this lively and open.',
  'Sun|Venus': 'Warmth and self-expression mix, giving {who} a natural charm and an eye for what is pleasing. Affection is easy to show. The gift is generosity of spirit, and the lesson is not to trade honesty for harmony.',
  'Sun|Mars': 'Energy and purpose work hand in hand here. There is a strong will to act and a real spark of courage. Channelled well, this is drive that gets things done. When it runs hot, a pause before reacting helps.',
  'Sun|Ascendant': 'How {who} come across is closely tied to who {who} really are. People tend to see the genuine article quickly. This is a sign of authenticity, with a reminder to rest when the spotlight feels like a lot.',
  'Moon|Mercury': 'Feelings and thoughts talk to each other easily here, so {who} often know what {who} feel by putting it into words. Conversation can be soothing. The care point is not to overthink moods that simply need to pass.',
  'Moon|Venus': 'This is one of the softest, kindest contacts. Comfort and affection blend, bringing tenderness and a love of beauty and ease. It supports caring for others and accepting care in return.',
  'Moon|Mars': 'Feelings and action are linked, so emotions move quickly into doing. There is protective strength and honest passion here. Naming feelings early keeps small sparks from becoming big ones.',
  'Moon|Ascendant': 'Feelings show readily on the surface, and {who} often respond to the mood of a room. This brings warmth and approachability. Quiet time helps {who} sort out which feelings belong to {who} and which belong to others.',
  'Mercury|Venus': 'Words and warmth go together, giving {who} a gracious way of speaking and a feel for language, music, or design. Kind words come naturally. It helps to say the hard thing gently instead of not at all.',
  'Mercury|Mars': 'The mind is quick and direct. Ideas want to become action, and debate can be energising. The strength is decisive thinking, and the care point is letting others finish their sentence.',
  'Mercury|Ascendant': 'Communication is a big part of how {who} meet the world. Curiosity and conversation open doors. This suits teaching, writing, or simply being the person who explains things clearly.',
  'Venus|Mars': 'Attraction and action meet here, the classic pairing of receiving and pursuing. It brings passion, creativity, and a lively sense of what {who} want. Balance comes from giving both tenderness and initiative a turn.',
  'Venus|Ascendant': 'Grace shows on the surface, and others often find {who} easy to like. There is a natural sense of style and hospitality. The gift is kindness that people feel straight away.',
  'Mars|Ascendant': 'Energy is visible and direct, so {who} tend to come across as active and ready to go. This brings courage and initiative. A softer first step can help in gentle situations.',
  'Sun|Jupiter': 'Optimism and identity meet, bringing confidence, generosity, and a big-picture outlook. Opportunities tend to come through goodwill. The care point is to keep promises sized to what is truly possible.',
  'Moon|Jupiter': 'Feelings are warm and expansive, with a generous heart and a hopeful emotional outlook. Comfort comes from sharing and from wide horizons. It helps to notice when enough is enough.',
  'Mercury|Jupiter': 'The mind loves big ideas, stories, and learning. There is a gift for seeing meaning and explaining it with enthusiasm. Details are worth a second look before a grand plan takes off.',
  'Venus|Jupiter': 'Affection is generous and pleasures are wide, bringing warmth, sociability, and an appreciation of good things. Kindness tends to come back around. Moderation keeps the good times good.',
  'Mars|Jupiter': 'Drive meets confidence, giving bold energy for big goals and adventures. Enthusiasm is contagious. Pacing matters, because this energy can promise more than one day holds.',
  'Jupiter|Ascendant': 'An open, friendly manner tends to welcome others in. People often sense goodwill and optimism straight away. This is a natural gift for encouraging and uplifting.',
  'Sun|Saturn': 'Identity meets responsibility, bringing seriousness, self-discipline, and staying power. Confidence may build slowly and then last. Being as patient with {whose} own pace as with anyone else matters here.',
  'Moon|Saturn': 'Feelings are taken seriously and handled with care, sometimes held back until it feels safe. This brings loyalty and emotional maturity. Gentle routines and trusted company help soft feelings come through.',
  'Mercury|Saturn': 'The mind is careful, thorough, and practical. Words are chosen with thought, and plans tend to be realistic. The lesson is to trust that {whose} ideas are worth sharing before they are perfect.',
  'Venus|Saturn': 'Love is steady, loyal, and built to last, often opens up gradually, once trust is there. Commitment and quality matter more than flash. Warmth grows with time and shared trust.',
  'Mars|Saturn': 'Drive meets discipline, giving endurance and the ability to work steadily toward hard goals. There can be moments of feeling slowed down. They often mark the point where patience turns effort into mastery. Steady, patient effort turns this into real strength.',
  'Saturn|Ascendant': 'A reserved, capable first impression is common here, and others may see {who} as dependable. Many people with this contact grew capable early. Letting people see the warmth behind the composure helps connection.',
  'Jupiter|Saturn': 'Growth and structure balance each other, the urge to expand meeting the wish to build carefully. This supports wise planning and long-range goals. The rhythm is to dream big and then lay one brick at a time.',
};

/** Note appended to natal Jupiter|Saturn, because the contact is partly generational. */
const JUPITER_SATURN_NATAL_NOTE = 'Many people born around the same time share this contact, so it shows most through how it ties into the rest of your chart.';

/**
 * Directional synastry texts. Key is `${planetA}>${planetB}`, where {A} owns the first planet.
 * Families: soft (trine, sextile), hard (square, opposition), conj (conjunction; if absent, soft and hard are blended).
 * Lookup: a>b first, then b>a with {A} and {B} swapped, then SYNASTRY_READINGS, then PAIR_READINGS.
 */
export const SYNASTRY_DIRECTIONAL = {
  'Moon>Saturn': {
    soft: "{B} gives {A}'s feelings a steady place to land. {A} may feel safe, held and taken seriously around {B}, and this bond can deepen over years.",
    hard: '{A} may sometimes feel {B} is reserved or critical just when {A} wants comfort. {B} usually means care, not coldness. Saying out loud what reassurance looks like, and {B} offering warmth along with advice, turns this into lasting security.',
  },
  'Saturn>Moon': {
    soft: "{A} is a natural steadying presence for {B}'s moods. {A} shows love through reliability, and {B} feels it.",
    hard: "{A}'s sense of duty can land on {B}'s feelings as restraint or judgement, even when {A} is trying to help. Leading with empathy before solutions lets {B} feel supported, not managed.",
  },
  'Sun>Moon': {
    soft: "{A}'s way of being naturally comforts {B}, and {B} helps {A} feel truly seen. This is a classic contact for ease and companionship.",
    hard: "{A}'s goals and {B}'s needs can pull in different directions, so {B} may sometimes feel overlooked and {A} may feel slowed down. Checking in on how {B} feels before charging ahead keeps the two of you a team.",
    conj: "{A}'s and {B}'s core selves and emotional instincts merge. There is often a strong sense of recognition and belonging here.",
  },
  'Moon>Sun': {
    soft: "{B}'s confidence and warmth help {A} feel at home. {A} instinctively supports who {B} is becoming.",
    hard: "{A} may feel {B}'s plans take up the room where {A}'s feelings need space. Naming needs early and honouring {B}'s direction lets both shine.",
  },
  'Venus>Mars': {
    soft: "{B}'s initiative delights {A}, and {A}'s affection encourages {B}. Chemistry here feels natural and playful.",
    hard: "There is a strong spark, and {B}'s directness can sometimes feel too fast or blunt for {A}'s sense of grace. Slowing the pace and saying what feels good keeps the attraction warm instead of prickly.",
  },
  'Mars>Venus': {
    soft: "{A}'s drive is drawn to {B}'s charm, and {B} welcomes {A}'s pursuit. Desire and affection meet easily.",
    hard: '{A} wants to act and {B} wants to savour, so timing can clash. The attraction is real. Patience from {A} and clear signals from {B} make it work.',
  },
  'Venus>Saturn': {
    soft: "{B} takes {A}'s affection seriously and offers loyalty in return. This is a contact for love that lasts and grows sturdier with time.",
    hard: '{A} may sometimes feel {B} is slow to show affection or holds back approval. {B} often values commitment more than display. Small, regular gestures from {B} and patience from {A} build real trust.',
  },
  'Saturn>Venus': {
    soft: "{A} offers {B} stability and commitment, and {B} softens {A}'s seriousness.",
    hard: "{A}'s caution can feel like a dampener on {B}'s warmth or pleasures. When {A} lets appreciation show, {B} feels valued, not evaluated.",
  },
  'Sun>Saturn': {
    soft: "{B} supports {A}'s ambitions with practical help and steady belief. {A} brings light and confidence to {B}'s plans.",
    hard: '{A} may feel {B} is a strict or limiting audience at times, and {B} may feel {A} is careless with what matters. Seeing {B} as a mentor rather than a critic, and {B} praising as well as correcting, turns this into mutual respect.',
  },
  'Saturn>Sun': {
    soft: '{A} helps {B} build something real and lasting. {B} helps {A} lighten up.',
    hard: "{A}'s sense of responsibility can come across to {B} as restriction. Encouragement before caution helps {B} grow under {A}'s steadiness, not under its weight.",
  },
  'Mars>Saturn': {
    soft: "{B} helps {A} channel energy into results, and {A} gets {B}'s plans moving. Together you can be very productive.",
    hard: '{A} may feel {B} puts the brakes on just when {A} wants to go, and {B} may find {A} hasty. Agreeing on plans and pace up front turns frustration into effective teamwork.',
  },
  'Saturn>Mars': {
    soft: "{A} gives structure to {B}'s drive, and {B}'s courage helps {A} take steps {A} might postpone.",
    hard: "{A}'s caution can feel to {B} like control, and {B}'s impulses can worry {A}. Explaining the 'why' behind limits, and choosing battles, keeps respect intact.",
  },
  'Moon>Mars': {
    soft: "{B}'s energy feels protective to {A}, and {A}'s warmth gives {B} somewhere to recharge.",
    hard: "{B}'s directness or temper can sting {A}'s feelings more than {B} intends. Softer timing from {B}, and {A} naming hurts early, stops small sparks from becoming arguments.",
  },
  'Mars>Moon': {
    soft: "{A} feels moved to act on {B}'s behalf, and {B} feels championed.",
    hard: "{A}'s pace and bluntness can unsettle {B}'s moods. When {A} asks before acting and {B} says what is needed, passion becomes care.",
  },
  'Mercury>Saturn': {
    soft: "{B} helps {A} turn ideas into workable plans, and {A} keeps {B}'s thinking fresh. This is a good contact for building, studying or deciding together.",
    hard: "{A} may feel {B} is quick to critique or slow to listen, and {B} may find {A} scattered. Hearing an idea out before testing it helps {A} feel heard and gives {B} the clarity {B} wants.",
  },
  'Saturn>Mercury': {
    soft: "{A} brings structure and focus to {B}'s ideas, and {B} helps {A} think more flexibly.",
    hard: "{A}'s careful standards can make {B} hesitant to speak freely. Curiosity first and correction second keeps conversations open.",
  },
};

/** Generic synastry fallback for pairs with no directional text. Tokens: {A}, {B}, {short a}, {short b}. */
export const SYNASTRY_READINGS = {
  default: "{A}'s {short a} touches {B}'s {short b}, so each of you feels this theme in how you relate.",
};

export function aspectFamily(aspectKey) {
  if (aspectKey === 'conjunction') return 'conj';
  if (aspectKey === 'square' || aspectKey === 'opposition') return 'hard';
  return 'soft';
}

function familyText(entry, family) {
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (entry[family]) return entry[family];
  if (family === 'conj' && entry.soft && entry.hard) return `${entry.soft} ${entry.hard}`;
  return null;
}

/**
 * Directional synastry lookup. Returns { text, swapped, key } with {A}/{B} still unfilled, or null.
 * swapped = true when the b>a entry was used, so {A} must be filled with the second person.
 */
export function synastryDirectional(a, b, aspectKey) {
  const family = aspectFamily(aspectKey);
  const fwdEntry = SYNASTRY_DIRECTIONAL[`${a}>${b}`];
  const revEntry = SYNASTRY_DIRECTIONAL[`${b}>${a}`];
  // Exact family first (a>b, then b>a), then the soft+hard blend for conjunctions.
  if (fwdEntry?.[family]) return { text: fwdEntry[family], swapped: false, key: `${a}>${b}` };
  if (revEntry?.[family]) return { text: revEntry[family], swapped: true, key: `${b}>${a}` };
  const fwd = familyText(fwdEntry, family);
  if (fwd) return { text: fwd, swapped: false, key: `${a}>${b}` };
  const rev = familyText(revEntry, family);
  if (rev) return { text: rev, swapped: true, key: `${b}>${a}` };
  return null;
}

const ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Ascendant'];

export function pairKey(a, b) {
  const [x, y] = [a, b].sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q));
  return `${x}|${y}`;
}

export function hasHandWritten(a, b) {
  return Object.prototype.hasOwnProperty.call(PAIR_READINGS, pairKey(a, b));
}

function fill(text, who, whose) {
  return String(text).replace(/\{who\}/g, who).replace(/\{whose\}/g, whose);
}

function fallback(a, b) {
  return `This contact links ${PLANET_SHORT[a]} with ${PLANET_SHORT[b]}: ${PLANET_MEANINGS[a]}, and ${PLANET_MEANINGS[b]}. In {whose} experience, each colours the other.`;
}

function fillAB(text, nameA, nameB) {
  return String(text).replace(/\{A\}/g, nameA).replace(/\{B\}/g, nameB);
}

/** Synastry pair text: directional (a>b, then b>a swapped), then SYNASTRY_READINGS, then PAIR_READINGS. */
export function synastryPairText(a, b, aspectKey, nameA, nameB) {
  const dir = synastryDirectional(a, b, aspectKey);
  if (dir) return dir.swapped ? fillAB(dir.text, nameB, nameA) : fillAB(dir.text, nameA, nameB);
  const generic = SYNASTRY_READINGS[pairKey(a, b)] || SYNASTRY_READINGS.default;
  if (generic && PLANET_SHORT[a] && PLANET_SHORT[b]) {
    return fillAB(generic.replace(/\{short a\}/g, PLANET_SHORT[a]).replace(/\{short b\}/g, PLANET_SHORT[b]), nameA, nameB);
  }
  return null;
}

function capital(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Reading text for one aspect.
 * ctx: { mode: 'natal'|'synastry'|'transit', nameA, nameB, timing }
 * For synastry, a is person A's body and b is person B's body.
 * For transits, a is the moving planet and b is the natal point.
 */
export function readingFor(asp, ctx = {}) {
  const mode = ctx.mode || asp.mode || 'natal';
  let who = 'you';
  let whose = 'your';
  let intro = '';
  if (mode === 'synastry') {
    const A = ctx.nameA || 'Person A';
    const B = ctx.nameB || 'Person B';
    who = 'they';
    whose = 'their';
    intro = `Between ${A} and ${B}: ${A}'s ${asp.a} forms ${asp.aspect === "opposition" ? "an" : "a"} ${asp.aspect} with ${B}'s ${asp.b}. ${capital(fill(PLANET_MEANINGS[asp.a], who, whose))} on one side meets ${fill(PLANET_MEANINGS[asp.b], who, whose)} on the other.`;
  } else if (mode === 'transit') {
    intro = `This period: the moving ${asp.a} forms ${asp.aspect === "opposition" ? "an" : "a"} ${asp.aspect} with your natal ${asp.b}, so themes of ${PLANET_SHORT[asp.a]} touch your ${PLANET_SHORT[asp.b]} for a while.`;
    if (asp.timing) intro += ` Roughly, it is ${asp.timing}.`;
  } else {
    intro = `In you, ${asp.a} forms ${asp.aspect === "opposition" ? "an" : "a"} ${asp.aspect} with ${asp.b}.`;
  }
  let pair = null;
  if (mode === 'synastry') pair = synastryPairText(asp.a, asp.b, asp.aspect, ctx.nameA || 'Person A', ctx.nameB || 'Person B');
  if (!pair) {
    const key = pairKey(asp.a, asp.b);
    pair = hasHandWritten(asp.a, asp.b) ? familyText(PAIR_READINGS[key], aspectFamily(asp.aspect)) : fallback(asp.a, asp.b);
    if (mode === 'natal' && key === 'Jupiter|Saturn') pair += ` ${JUPITER_SATURN_NATAL_NOTE}`;
  }
  const tone = TONE[asp.aspect] || '';
  const closing = mode === 'transit'
    ? 'Treat it as a weather report for inner life, not a forecast of events.'
    : mode === 'synastry'
      ? 'This is one thread in your connection, and how you both handle it matters more than the aspect itself.'
      : 'This is one thread among many, not a fixed fate.';
  return [intro, fill(pair, who, whose), fill(tone, who, whose), closing].filter(Boolean).join(' ');
}

export function aspectMeaning(key, ctx = {}) {
  const who = ctx.mode === 'synastry' ? `${ctx.nameA || 'A'} and ${ctx.nameB || 'B'}` : 'you';
  const whose = ctx.mode === 'synastry' ? 'their' : 'your';
  return fill(ASPECT_MEANINGS[key] || '', who, whose);
}
