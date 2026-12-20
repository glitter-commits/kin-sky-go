/**
 * Clickable aspect list and reading panel shared by the natal, transit, and synastry views.
 */
import { formatOrb } from './aspects.js';
import { readingFor, aspectMeaning, PLANET_MEANINGS } from './delineations.js';
import { PLANET_GLYPHS } from './astrology.js';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function glyph(name) {
  if (name === 'Ascendant') return 'AC';
  return PLANET_GLYPHS[name] || '';
}

function sideLabel(asp, ctx, which) {
  const body = which === 'a' ? asp.a : asp.b;
  if (ctx.mode === 'synastry') return `${which === 'a' ? ctx.nameA : ctx.nameB}'s ${body}`;
  if (ctx.mode === 'transit') return which === 'a' ? `Transiting ${body}` : `Natal ${body}`;
  return body;
}

export function aspectRowText(asp, ctx) {
  const motion = asp.applying == null ? '' : asp.applying ? ', applying' : ', separating';
  return `${sideLabel(asp, ctx, 'a')} ${asp.glyph} ${sideLabel(asp, ctx, 'b')}, ${formatOrb(asp.orb)}${motion}`;
}

export function aspectSectionHtml(aspects, ctx, heading) {
  const rows = aspects.length
    ? aspects.map((asp, i) => `<li><button type="button" class="asp-row" data-asp="${i}">
          <span class="asp-glyphs">${esc(glyph(asp.a))} ${esc(asp.glyph)} ${esc(glyph(asp.b))}</span>
          <span class="asp-text">${esc(aspectRowText(asp, ctx))}</span>
        </button></li>`).join('')
    : '<li class="asp-empty">No aspects within orb.</li>';
  return `
    <section class="asp-section">
      <h3 class="asp-heading">${esc(heading)}</h3>
      <p class="fine-print">Sorted by tightness. Click a row or a line in the wheel to read it.</p>
      <ol class="asp-list">${rows}</ol>
      <div class="asp-panel" aria-live="polite" hidden></div>
    </section>`;
}

function panelHtml(asp, ctx) {
  return `
    <div class="asp-panel-head">
      <strong>${esc(sideLabel(asp, ctx, 'a'))} ${esc(asp.glyph)} ${esc(sideLabel(asp, ctx, 'b'))}</strong>
      <button type="button" class="asp-close" aria-label="Close reading">×</button>
    </div>
    <p class="asp-meta">${esc(asp.aspect.charAt(0).toUpperCase() + asp.aspect.slice(1))} (${asp.angle}°), orb ${esc(formatOrb(asp.orb))}${asp.applying == null ? '' : asp.applying ? ', applying' : ', separating'}</p>
    <dl class="asp-bodies">
      <div><dt>${esc(asp.a)}</dt><dd>${esc(PLANET_MEANINGS[asp.a] || '')}</dd></div>
      <div><dt>${esc(asp.b)}</dt><dd>${esc(PLANET_MEANINGS[asp.b] || '')}</dd></div>
      <div><dt>${esc(asp.aspect)}</dt><dd>${esc(aspectMeaning(asp.aspect, ctx))}</dd></div>
    </dl>
    <p class="asp-reading">${esc(readingFor(asp, ctx))}</p>
    <p class="fine-print">Interpretive, not predictive.</p>`;
}

/** Wire rows and wheel lines in root to the reading panel. */
export function bindAspectUI(root, aspects, ctx) {
  const panel = root.querySelector('.asp-panel');
  if (!panel) return;
  const select = (i) => {
    root.querySelectorAll('[data-asp]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.asp === String(i));
    });
    root.querySelector('.asp-lines')?.classList.toggle('has-active', i != null);
    if (i == null) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    panel.innerHTML = panelHtml(aspects[i], ctx);
    panel.hidden = false;
    panel.querySelector('.asp-close').addEventListener('click', () => select(null));
  };
  root.querySelectorAll('[data-asp]').forEach((el) => {
    const go = () => select(Number(el.dataset.asp));
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });
}
