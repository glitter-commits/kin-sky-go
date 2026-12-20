/**
 * Interpretive family synastry — warm, non-deterministic wording.
 */

import { ELEMENTS, computeChart, SIGN_GLYPHS } from './astrology.js';
import { relationshipLabel } from './store.js';

const ELEMENT_HARMONY = {
  Fire: { Fire: 'kindred', Earth: 'challenging', Air: 'supportive', Water: 'challenging' },
  Earth: { Fire: 'challenging', Earth: 'kindred', Air: 'challenging', Water: 'supportive' },
  Air: { Fire: 'supportive', Earth: 'challenging', Air: 'kindred', Water: 'challenging' },
  Water: { Fire: 'challenging', Earth: 'supportive', Air: 'challenging', Water: 'kindred' },
};

function elementBlend(e1, e2) {
  return ELEMENT_HARMONY[e1]?.[e2] || 'mixed';
}

function sunRelationship(signA, signB) {
  if (signA === signB) return 'same sign';
  const eA = ELEMENTS[signA];
  const eB = ELEMENTS[signB];
  if (eA === eB) return 'same element';
  const blend = elementBlend(eA, eB);
  if (blend === 'supportive') return 'complementary elements';
  if (blend === 'challenging') return 'contrasting elements';
  return 'mixed';
}

function modalityNote(mA, mB) {
  if (mA === mB) {
    return `Both ${mA.toLowerCase()} — they may recognize each other's pace, for better and for friction.`;
  }
  return `${mA} meets ${mB}: different styles of starting, sustaining, and adapting.`;
}

function familyRead(rel, a, b, chartA, chartB, sunRel, harmony) {
  const nameA = a.name.split(' ')[0];
  const nameB = b.name.split(' ')[0];
  const elA = chartA.element;
  const elB = chartB.element;

  if (rel === 'partners') {
    if (harmony === 'kindred') {
      return `${nameA} and ${nameB} share a ${elA.toLowerCase()} language of the sun. As partners, that sameness can feel like home — easy rapport, familiar instincts — and it asks them to invite difference so the relationship stays awake. This is a reading of tone, not a forecast.`;
    }
    if (harmony === 'supportive') {
      return `Between ${nameA}'s ${elA.toLowerCase()} sun and ${nameB}'s ${elB.toLowerCase()}, there is a classic complementary pull (${sunRel}). Partners with this blend often give each other what they don't manufacture alone. How they use it is still up to them.`;
    }
    return `${nameA} and ${nameB} bring contrasting sun elements (${elA} and ${elB}). As partners that contrast can sharpen growth or spark misunderstanding; the work is translating, not winning. Treat this as a map of temperament, not a verdict.`;
  }

  if (rel === 'parent-child') {
    const aIsChild = (a.parentIds || []).includes(b.id);
    const parent = aIsChild ? b : a;
    const child = aIsChild ? a : b;
    const pChart = parent === a ? chartA : chartB;
    const cChart = child === a ? chartA : chartB;
    const pName = parent.name.split(' ')[0];
    const cName = child.name.split(' ')[0];
    const pEl = pChart.element;
    const cEl = cChart.element;
    const pairHarmony = elementBlend(pEl, cEl);

    if (pairHarmony === 'kindred') {
      return `${pName} and ${cName} share a ${pEl.toLowerCase()} sun climate. Parent and child may mirror each other closely — comforting, and sometimes a little too familiar. Softness with difference helps the younger chart grow its own shape.`;
    }
    if (pairHarmony === 'supportive') {
      return `As parent and child, ${pName} and ${cName} offer each other complementary sun elements (${pEl} and ${cEl}). One may steady while the other opens a window. The bond works best when neither tries to remake the other in their own image — interpretive, not predictive.`;
    }
    return `Parent and child suns in ${pEl} and ${cEl} can feel like different weather in the same house. ${pName} and ${cName} may need extra translation around needs and timing. That friction is ordinary family weather, not a fixed fate.`;
  }

  if (harmony === 'kindred') {
    return `${nameA} and ${nameB} share kindred sun elements. In a family that often means quick recognition — and the risk of assuming they already know each other's story. Stay curious anyway.`;
  }
  if (harmony === 'supportive') {
    return `${nameA} and ${nameB} sit in a supportive sun-element blend. In family life that can look like easy teamwork across different gifts. This is an interpretive sketch, not a script.`;
  }
  return `${nameA} and ${nameB} carry contrasting sun elements. In the wider family that can widen the emotional range of the whole group — if both feel allowed to be themselves.`;
}

export function comparePeople(a, b) {
  const chartA = computeChart(a);
  const chartB = computeChart(b);
  const rel = relationshipLabel(a, b);
  if (!chartA || !chartB || !chartA.sun?.sign || !chartB.sun?.sign) {
    return {
      rel,
      chartA,
      chartB,
      unavailable: true,
      harmony: null,
      sunRel: null,
      modalityNote: '',
      moonNote: null,
      read: '',
      glyphs: { a: '✧', b: '✧' },
    };
  }
  const harmony = elementBlend(chartA.element, chartB.element);
  const sunRel = sunRelationship(chartA.sun.sign, chartB.sun.sign);

  let moonNote = null;
  if (chartA.moon?.sign && chartB.moon?.sign) {
    const same = chartA.moon.sign === chartB.moon.sign;
    const sameEl = ELEMENTS[chartA.moon.sign] === ELEMENTS[chartB.moon.sign];
    const approx = chartA.timeAssumed || chartB.timeAssumed;
    const prefix = approx
      ? 'Moon comparison (approximate where time is missing): '
      : 'Moon comparison: ';
    if (same) {
      moonNote = prefix + `both in ${chartA.moon.sign} — emotional instincts may rhyme.`;
    } else if (sameEl) {
      moonNote =
        prefix +
        `${chartA.moon.sign} and ${chartB.moon.sign} share ${ELEMENTS[chartA.moon.sign].toLowerCase()} — similar feeling-tone, different flavor.`;
    } else {
      moonNote =
        prefix +
        `${chartA.moon.sign} beside ${chartB.moon.sign} — different ways of seeking comfort; worth naming out loud.`;
    }
  }

  return {
    rel,
    chartA,
    chartB,
    harmony,
    sunRel,
    modalityNote: modalityNote(chartA.modality, chartB.modality),
    moonNote,
    read: familyRead(rel, a, b, chartA, chartB, sunRel, harmony),
    glyphs: {
      a: SIGN_GLYPHS[chartA.sun.sign],
      b: SIGN_GLYPHS[chartB.sun.sign],
    },
  };
}

export function harmonyLabel(h) {
  if (h === 'kindred') return 'Kindred elements';
  if (h === 'supportive') return 'Complementary / supportive';
  if (h === 'challenging') return 'Contrasting elements';
  return 'Mixed';
}
