/**
 * Fix clear capitalisation mistakes in person names.
 * Title-cases fully lowercase words and stray ALL-CAPS ordinary names.
 * Leaves mixed-case words, initials (≤2 letters), and particles alone.
 */

const PARTICLES = new Set([
  'de', 'van', 'von', 'der', 'den', 'la', 'le', 'du', 'di', 'da', 'del', 'della',
  'of', 'or', 'and', 'y', 'e', 'te', 'ki', 'aka', 'nee', 'née', 'af', 'av', 'bin', 'ibn', 'al',
]);

function titleCaseToken(token) {
  const lower = token.toLowerCase();
  const apos = token.includes("'") ? "'" : token.includes('’') ? '’' : null;
  if (apos) {
    const parts = lower.split(/['’]/);
    if (parts[0] === 'o' && parts[1]) {
      return 'O' + apos + parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
    }
    return parts.map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : p)).join(apos);
  }
  if (/^mac[a-z]/.test(lower) && lower.length > 4) {
    return 'Mac' + lower.charAt(3).toUpperCase() + lower.slice(4);
  }
  if (/^mc[a-z]/.test(lower) && lower.length > 3) {
    return 'Mc' + lower.charAt(2).toUpperCase() + lower.slice(3);
  }
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** @param {string} name */
export function fixNameCapitalisation(name) {
  if (!name) return name;
  const s = String(name);
  return s.replace(/[\p{L}]+(?:['’][\p{L}]+)*/gu, (word, offset) => {
    const prev = offset > 0 ? s[offset - 1] : '';
    const lower = word.toLowerCase();
    const particleKey = lower.replace(/['’]/g, '');
    const isAllLower = word === lower;
    const isAllUpper = word === word.toUpperCase() && /[A-ZÀ-ÖØ-Þ]/.test(word);

    if (isAllLower) {
      if (PARTICLES.has(lower) || PARTICLES.has(particleKey)) return word;
      if (word.length <= 1) return word;
      // Hyphenated traditional forms (e.g. Rongotu-ki-te-rangi)
      if (prev === '-') return word;
      return titleCaseToken(word);
    }
    if (isAllUpper) {
      // Initials / short codes (RC, WP) — leave alone
      if (word.length <= 2) return word;
      // Roman numerals and common name suffixes kept as-is
      if (/^(II|III|IV|VI|VII|VIII|IX|XIII|XIV|JR|SR|JNR|SNR|MD|PHD|DDS|OBE|CBE|QC)$/.test(word)) {
        return word;
      }
      return titleCaseToken(word);
    }
    return word;
  });
}
