/* =========================================================
   Piezas visuales compartidas de Destiny 2 (lista del inventario y mesa de pruebas)
   ========================================================= */
(function () {
  'use strict';

  const el = (...a) => App.el(...a);

  /** Ícono de Bungie con aviso si dejan de cargar (fuente "Íconos de Bungie") */
  function icon(path, cls, alt) {
    if (!path) return el('span', { class: cls + ' tc-noimg' });
    const img = el('img', { class: cls, src: App.bungie.img(path), alt: alt || '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('load', () => App.sources.image('bungie-img', 'Íconos de Bungie', App.bungie.BASE, true), { once: true });
    img.addEventListener('error', () => { img.classList.add('tc-broken'); App.sources.image('bungie-img', 'Íconos de Bungie', App.bungie.BASE, false); }, { once: true });
    return img;
  }

  const fmtStat = (v) => (v > 0 ? '+' : '') + v;

  /** Texto del tooltip de un perk/mod: nombre, descripción y efecto en stats */
  function plugTitle(defs, p) {
    const name = (h) => (defs.stat[h] || {}).n || '';
    const c = App.d2comp && App.d2comp.get(p.en);
    const comp = c && c.dmg ? 'Compendium: ' + pctText(c.dmg) + ' de daño' : '';
    return [p.n, p.d, (p.inv || []).filter((s) => name(s[0])).map((s) => fmtStat(s[1]) + ' ' + name(s[0]) + (s[2] ? ' (con condición)' : '')).join(' · '), comp].filter(Boolean).join('\n');
  }

  /** Pastilla de un perk. o: { active, onclick, disabled } */
  function chip(defs, p, o) {
    const opt = o || {};
    const attrs = { class: 'tc-chip' + (opt.active ? ' on' : '') + (opt.onclick ? ' pick' : '') + (opt.cls ? ' ' + opt.cls : ''), title: plugTitle(defs, p) + (opt.note ? '\n' + opt.note : '') };
    if (opt.onclick) {
      return el('button', Object.assign(attrs, { type: 'button', disabled: opt.disabled, 'aria-pressed': opt.active ? 'true' : 'false', onclick: opt.onclick }),
        icon(p.i, 'tc-chip-i', ''), el('span', null, p.n));
    }
    return el('span', attrs, icon(p.i, 'tc-chip-i', ''), el('span', null, p.n));
  }

  /** "+15%" o "+10 a +20%" */
  const num = (v) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 1 });
  const pctText = (d) => (d.min === d.max ? '+' + num(d.min) + '%' : '+' + num(d.min) + ' a +' + num(d.max) + '%');

  App.d2ui = { icon, chip, plugTitle, fmtStat, pctText, num };
})();
