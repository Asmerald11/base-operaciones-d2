/* =========================================================
   Mesa de pruebas (pestaña de Theorycrafting)
   Armás una build completa con tus ítems — personaje, subclase con aspectos y fragmentos, exótico
   de armadura y las tres armas con los perks que cada una puede tener — y elegís el objetivo:
   dónde (mazmorra o raid y dificultad, con sus campeones y modificadores posibles), qué rol y cuánto
   pesa cada cosa. El diagnóstico (juego/core/evaluador.js) se recalcula con cada cambio.
   ========================================================= */
(function () {
  'use strict';

  const INV = () => App.d2inv;
  const ROLES = [
    ['jefe', 'Daño a jefes', { jefe: 3, limpieza: 1, supervivencia: 1, habilidades: 1 }],
    ['limpieza', 'Limpieza de enemigos', { jefe: 1, limpieza: 3, supervivencia: 2, habilidades: 2 }],
    ['campeones', 'Campeones', { jefe: 1, limpieza: 2, supervivencia: 2, habilidades: 1 }],
    ['soporte', 'Soporte del equipo', { jefe: 1, limpieza: 1, supervivencia: 3, habilidades: 3 }]
  ];
  const KNOBS = [['jefe', 'Daño a jefes'], ['limpieza', 'Limpieza'], ['supervivencia', 'Supervivencia'], ['habilidades', 'Habilidades']];
  const CHAMP_ES = { barrier: 'Barrera', overload: 'Sobrecarga', unstoppable: 'Imparable' };
  const CHAMP_HOW = { barrier: 'perforar escudos', overload: 'disrupción', unstoppable: 'aturdimiento' };
  const ELEM = [['arc', /\barc\b|\barco\b/i, 'Arco'], ['solar', /\bsolar\b/i, 'Solar'], ['void', /\bvoid\b|vac[ií]o/i, 'Vacío'], ['stasis', /stasis|estasis/i, 'Estasis'], ['strand', /strand|cuerda/i, 'Cuerda']];
  const SUB_ELEM = { 2: 'Arco', 3: 'Solar', 4: 'Vacío', 6: 'Estasis', 7: 'Cuerda' };

  /* ---------- Actividades: contexto, campeones y modificadores ---------- */
  function modText(m) { return [m.en, m.ed, m.n, m.d].filter(Boolean).join(' '); }

  /** Lee los modificadores posibles de una actividad: campeones, oleadas y el resto */
  function readMods(defs, act) {
    const champs = new Set(), surges = new Set(), other = [];
    for (const h of act.mods || []) {
      const m = defs.mod[h];
      if (!m || !m.n) continue;
      const t = modText(m);
      if (/champion|campe[oó]n/i.test(t)) {
        if (/barrier|barrera/i.test(t)) champs.add('barrier');
        if (/overload|sobrecarga/i.test(t)) champs.add('overload');
        if (/unstoppable|imparable/i.test(t)) champs.add('unstoppable');
        continue;
      }
      if (/\bsurge\b|oleada/i.test(t)) {
        const el = ELEM.find((e) => e[1].test(t));
        if (el) { surges.add(el[2]); continue; }
      }
      if (!other.some((o) => o.n === m.n)) other.push(m);
    }
    return { champs: [...champs], surges: [...surges], other };
  }

  /** Agrupa las actividades por nombre base; cada grupo tiene sus variantes (dificultades) */
  function groups(defs) {
    const by = new Map();
    for (const [h, a] of Object.entries(defs.act || {})) {
      const base = (a.on || a.n.split(':')[0]).trim();
      if (!base) continue;
      const g = by.get(base + '|' + a.mode) || { id: base + '|' + a.mode, n: base, mode: a.mode, vars: [] };
      if (!g.vars.some((v) => v.n === a.n)) g.vars.push({ h, n: a.n, pl: a.pl, mods: a.mods });
      by.set(g.id, g);
    }
    const list = [...by.values()];
    list.forEach((g) => g.vars.sort((a, b) => a.pl - b.pl || a.n.localeCompare(b.n, 'es')));
    return list.sort((a, b) => a.mode.localeCompare(b.mode) || a.n.localeCompare(b.n, 'es'));
  }

  /* ---------- La mesa ---------- */
  function render(box, ctx) {
    const { defs, inv, store, app } = ctx;
    const el = app.el;
    const UI = App.d2ui;
    const D = (h) => defs.item[h];
    const byId = new Map(inv.items.map((it) => [it.id, it]));
    const CLASS_ES = INV().CLASS_ES;
    const actGroups = groups(defs);

    const saved = store.get('mesa', null);
    const st = saved && saved.v === 1 ? saved : { v: 1 };
    let builds = store.get('builds', []);
    const expanded = new Set();        // ranuras con la lista de opciones abierta
    const save = () => store.set('mesa', st);

    /* ---- valores por defecto: lo que tiene equipado el personaje ---- */
    function defaults(charId) {
      const c = inv.chars.find((x) => x.id === charId) || inv.chars[0];
      if (!c) return;
      st.char = c.id;
      const mine = inv.items.filter((it) => it.loc === c.id);
      const sub = mine.find((it) => it.eq && D(it.h) && D(it.h).t === 16) || mine.find((it) => D(it.h) && D(it.h).t === 16);
      st.sub = sub ? { id: sub.id, sel: {} } : null;
      const exo = mine.find((it) => it.eq && D(it.h) && D(it.h).t === 2 && D(it.h).tier === 6);
      st.exo = exo ? exo.id : null;
      st.w = INV().WEAPON_SLOTS.map((b) => {
        const w = mine.find((it) => it.eq && D(it.h) && D(it.h).t === 3 && D(it.h).b === b);
        return w ? { id: w.id, sel: {} } : null;
      });
      st.obj = st.obj || { ctx: '', varH: '', rol: 'jefe', k: Object.assign({}, ROLES[0][2]) };
      save();
    }
    if (!st.char || !inv.chars.some((c) => c.id === st.char)) defaults(inv.chars[0] && inv.chars[0].id);
    if (!st.obj) { st.obj = { ctx: '', varH: '', rol: 'jefe', k: Object.assign({}, ROLES[0][2]) }; save(); }

    const left = el('div', { class: 'ms-build' });
    const right = el('div', { class: 'ms-side' });
    box.replaceChildren(el('div', { class: 'ms-grid' }, left, right));

    const charOf = () => inv.chars.find((c) => c.id === st.char);
    const cls = () => (charOf() ? charOf().cls : 3);

    /* ---- selector genérico ---- */
    function select(value, options, onchange, label, cls2) {
      return el('select', { class: 'tc-sel ' + (cls2 || ''), 'aria-label': label, onchange: (ev) => onchange(ev.target.value) },
        options.map(([v, t]) => { const o = el('option', { value: v }, t); if (String(v) === String(value)) o.selected = true; return o; }));
    }
    const locShort = (it) => (it.loc === 'vault' ? 'Bóveda' : ((inv.chars.find((c) => c.id === it.loc) || {}).cls !== undefined ? CLASS_ES[inv.chars.find((c) => c.id === it.loc).cls] : '')) + (it.eq ? ' · equipada' : '');

    /* ---- ranuras editables (perks de armas, aspectos y fragmentos) ----
       slot: { id, sel } del estado (sel: índice de ranura → perk elegido); item: ítem del inventario.
       opts.inlineMax: cuántas opciones se muestran sin abrir la lista; opts.readonly: solo mirar (exótico). */
    function sockets(slot, item, opts) {
      const d = D(item.h);
      const out = [];
      for (const [catHash, idxs] of d.sc || []) {
        const cat = defs.cat[catHash];
        const lines = [];
        const chosenInCat = new Set(idxs.map((i) => (slot.sel[i] !== undefined ? slot.sel[i] : (item.so[i] || {}).p)));
        for (const i of idxs) {
          const s = item.so[i];
          if (!s || !s.vis) continue;
          const curH = slot.sel[i] !== undefined ? slot.sel[i] : s.p;
          const cur = D(curH);
          if (!cur || !cur.n) continue;
          const others = opts && opts.readonly ? [] : [...new Set(s.opts)].filter((h) => h !== curH && D(h) && D(h).n);
          const key = item.id + ':' + i;
          const many = others.length > (opts && opts.inlineMax !== undefined ? opts.inlineMax : 4);
          const open = !many || expanded.has(key);
          const pick = (h) => () => { if (h === s.p) delete slot.sel[i]; else slot.sel[i] = h; save(); draw(); };
          const row = [UI.chip(defs, cur, { active: true })];
          if (others.length && open) row.push(...others.map((h) => UI.chip(defs, D(h), { onclick: pick(h), disabled: chosenInCat.has(h) })));
          if (many) row.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm ms-more', 'aria-expanded': open ? 'true' : 'false', onclick: () => { if (open) expanded.delete(key); else expanded.add(key); draw(); } }, open ? 'Cerrar' : 'Cambiar (' + others.length + ')'));
          lines.push(el('div', { class: 'tc-socket' + (slot.sel[i] !== undefined ? ' ms-changed' : '') }, row));
        }
        if (lines.length) out.push(el('div', { class: 'tc-cat' }, el('div', { class: 'stat-label tc-cat-name' }, (cat && cat.n) || 'Otros'), lines));
      }
      return out;
    }

    function itemHead(item) {
      const d = D(item.h);
      const dm = defs.dmg[item.dmg];
      return el('div', { class: 'ms-item-head' },
        el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n), dm && dm.i && d.t === 3 ? UI.icon(dm.i, 'tc-dmg', dm.n) : null),
        el('div', { class: 'tc-main' },
          el('span', { class: 'tc-name' }, d.n, item.gt ? el('span', { class: 'tag tc-gt' }, 'T' + item.gt) : null),
          el('span', { class: 'tc-sub' }, [d.t === 3 ? d.tn : d.t === 16 ? (SUB_ELEM[d.e] || '') : (defs.bucket[d.b] || {}).n, dm && d.t === 3 ? dm.n : null, locShort(item)].filter(Boolean).join(' · '))),
        item.pw ? el('span', { class: 'tc-pw' }, String(item.pw)) : null);
    }

    function section(title, control, body, extra) {
      return el('div', { class: 'card ms-sec' + (extra ? ' ' + extra : '') },
        el('div', { class: 'ms-sec-head' }, el('h3', null, title), control || null), body);
    }

    /* ---- armado de la build ---- */
    function drawBuild() {
      const chars = inv.chars.map((c) => [c.id, CLASS_ES[c.cls] + ' (' + c.light + ')']);
      const subs = inv.items.filter((it) => it.loc === st.char && D(it.h) && D(it.h).t === 16);
      const exos = inv.items.filter((it) => D(it.h) && D(it.h).t === 2 && D(it.h).tier === 6 && D(it.h).cls === cls())
        .sort((a, b) => D(a.h).n.localeCompare(D(b.h).n, 'es'));
      const subItem = st.sub && byId.get(st.sub.id);
      const exoItem = st.exo && byId.get(st.exo);

      const parts = [];
      parts.push(section('Personaje', select(st.char, chars, (v) => { defaults(v); draw(); }, 'Personaje'), null, 'ms-sec-inline'));
      parts.push(section('Subclase',
        subs.length ? select(st.sub ? st.sub.id : '', [['', '—'], ...subs.map((it) => [it.id, D(it.h).n + (it.eq ? ' (equipada)' : '')])], (v) => { st.sub = v ? { id: v, sel: {} } : null; save(); draw(); }, 'Subclase') : null,
        subItem ? [itemHead(subItem), el('div', { class: 'tc-sockets' }, sockets(st.sub, subItem, { inlineMax: 0 }))]
          : el('p', { class: 'muted small' }, subs.length ? 'Elegí una subclase.' : 'No hay subclases en la copia sincronizada. Volvé a sincronizar para traerlas.')));
      parts.push(section('Exótico de armadura',
        select(st.exo || '', [['', exos.length ? '— sin exótico —' : 'No tenés exóticos de esta clase'], ...exos.map((it) => [it.id, D(it.h).n + ' · ' + locShort(it)])], (v) => { st.exo = v || null; save(); draw(); }, 'Exótico de armadura'),
        exoItem ? [itemHead(exoItem), el('div', { class: 'tc-sockets' }, sockets({ sel: {} }, exoItem, { readonly: true }))] : null));
      INV().WEAPON_SLOTS.forEach((b, k) => {
        const list = inv.items.filter((it) => D(it.h) && D(it.h).t === 3 && D(it.h).b === b).sort((a, c) => (c.loc === st.char) - (a.loc === st.char) || c.pw - a.pw);
        const slot = st.w && st.w[k];
        const item = slot && byId.get(slot.id);
        parts.push(section((defs.bucket[b] || {}).n || 'Arma',
          select(slot ? slot.id : '', [['', '—'], ...list.map((it) => [it.id, D(it.h).n + (it.gt ? ' T' + it.gt : '') + ' · ' + locShort(it)])], (v) => { st.w = st.w || [null, null, null]; st.w[k] = v ? { id: v, sel: {} } : null; save(); draw(); }, 'Arma: ' + ((defs.bucket[b] || {}).n || '')),
          item ? [itemHead(item), el('div', { class: 'tc-sockets' }, sockets(slot, item))] : el('p', { class: 'muted small' }, 'Elegí un arma.')));
      });
      app.fill(left, parts);
    }

    /* ---- objetivo y resumen ---- */
    function currentAct() {
      const g = actGroups.find((x) => x.id === st.obj.ctx);
      if (!g) return null;
      const v = g.vars.find((x) => String(x.h) === String(st.obj.varH)) || g.vars[g.vars.length - 1];
      return { g, v, info: readMods(defs, defs.act[v.h]) };
    }

    function drawSide() {
      const o = st.obj;
      const cur = currentAct();
      const ctxOpts = [['', 'General (sin actividad)']];
      for (const mode of ['dungeon', 'raid']) {
        const gs = actGroups.filter((g) => g.mode === mode);
        if (gs.length) ctxOpts.push(...gs.map((g) => [g.id, (mode === 'dungeon' ? 'Mazmorra: ' : 'Raid: ') + g.n]));
      }
      const knobs = KNOBS.map(([k, label]) => el('label', { class: 'ms-knob' },
        el('span', { class: 'stat-label' }, label),
        el('input', { type: 'range', min: 0, max: 3, step: 1, value: o.k[k] || 0, class: 'range', 'aria-label': label, oninput: (ev) => { o.k[k] = Number(ev.target.value); o.rol = 'personal'; save(); drawSide(); } }),
        el('span', { class: 'ms-knob-v' }, ['nada', 'poco', 'medio', 'mucho'][o.k[k] || 0])));

      const ctxInfo = [];
      if (cur) {
        if (cur.g.vars.length > 1) ctxInfo.push(select(String(cur.v.h), cur.g.vars.map((v) => [String(v.h), v.n]), (v) => { o.varH = v; save(); drawSide(); }, 'Dificultad'));
        const i = cur.info;
        ctxInfo.push(el('ul', { class: 'ms-facts' },
          el('li', null, el('strong', null, 'Campeones posibles: '), i.champs.length ? i.champs.map((c) => CHAMP_ES[c] + ' (' + CHAMP_HOW[c] + ')').join(', ') : 'ninguno en los datos de Bungie'),
          i.surges.length ? el('li', null, el('strong', null, 'Oleadas posibles: '), i.surges.join(', ')) : null,
          i.other.length ? el('li', null, el('strong', null, 'Otros modificadores posibles: '), i.other.slice(0, 8).map((m) => el('span', { class: 'tag ms-mod', title: m.d || '' }, m.n))) : null));
        ctxInfo.push(el('p', { class: 'muted small' }, 'Bungie lista todos los modificadores que la actividad puede tener, no solo los activos de esta semana.'));
      } else if (!actGroups.length) {
        ctxInfo.push(el('p', { class: 'muted small' }, 'No llegaron mazmorras ni raids en la base de datos del juego. Volvé a sincronizar; si sigue igual, Bungie cambió cómo las publica.'));
      }

      app.fill(right,
        el('div', { class: 'card ms-sec' },
          el('h3', null, 'Objetivo'),
          el('label', { class: 'ms-field' }, el('span', { class: 'stat-label' }, 'Dónde'),
            select(o.ctx, ctxOpts, (v) => { o.ctx = v; o.varH = ''; save(); drawSide(); }, 'Contexto')),
          ctxInfo,
          el('label', { class: 'ms-field' }, el('span', { class: 'stat-label' }, 'Rol'),
            select(o.rol, [...ROLES.map((r) => [r[0], r[1]]), ['personal', 'Personalizado']], (v) => { o.rol = v; const r = ROLES.find((x) => x[0] === v); if (r) o.k = Object.assign({}, r[2]); save(); drawSide(); }, 'Rol')),
          el('div', { class: 'ms-knobs' }, knobs)),
        summary(cur),
        buildsCard());
    }

    /* ---- resumen de la build (datos que va a usar el diagnóstico) ---- */
    function chosenPlugs() {
      const list = [];
      const add = (slot, item) => {
        if (!slot || !item) return;
        item.so.forEach((s, i) => { const h = slot.sel[i] !== undefined ? slot.sel[i] : s.p; const p = D(h); if (p && p.n && s.vis) list.push(p); });
      };
      add(st.sub, st.sub && byId.get(st.sub.id));
      add(st.exo ? { sel: {} } : null, st.exo && byId.get(st.exo));
      (st.w || []).forEach((w) => add(w, w && byId.get(w.id)));
      return list;
    }

    function summary(cur) {
      const ref = (slot) => (slot && byId.get(slot.id) ? { item: byId.get(slot.id), sel: slot.sel || {} } : null);
      const res = App.d2eval.run({
        defs,
        build: { sub: ref(st.sub), exo: st.exo && byId.get(st.exo) ? { item: byId.get(st.exo), sel: {} } : null, w: (st.w || [null, null, null]).map(ref) },
        obj: { k: st.obj.k, info: cur ? cur.info : null },
        nums: (App.d2comp.cached() || {}).perks || null
      });
      const plugs = chosenPlugs();
      const named = plugs.filter((p) => p.en).length;
      const LIGHT = { verde: ['ms-light-ok', 'Buena combinación'], amarillo: ['ms-light-warn', 'Se puede mejorar'], rojo: ['ms-light-bad', 'Hay problemas'] };
      const ICON = { bad: '❌', warn: '⚠️', good: '✅', info: 'ℹ️' };
      const [lcls, ltxt] = LIGHT[res.light];
      const counts = ['good', 'warn', 'bad'].map((l) => res.findings.filter((f) => f.lvl === l).length);
      return el('div', { class: 'card ms-sec ms-diag' },
        el('div', { class: 'ms-diag-head' },
          el('h3', null, 'Diagnóstico'),
          el('span', { class: 'ms-light ' + lcls, role: 'status' }, el('span', { class: 'ms-dot', 'aria-hidden': 'true' }), ltxt),
          el('span', { class: 'muted small ms-score', title: 'Sinergias suman (más si tocan lo que el objetivo prioriza); avisos restan 1 y problemas 3.' }, 'Puntaje ' + (res.score > 0 ? '+' : '') + res.score)),
        el('p', { class: 'muted small ms-counts' }, counts[0] + ' sinergias · ' + counts[1] + ' avisos · ' + counts[2] + ' problemas'),
        res.findings.length ? el('ul', { class: 'ms-findings' }, res.findings.map((f) => el('li', { class: 'ms-f ms-f-' + f.lvl },
          el('span', { class: 'ms-f-icon', 'aria-hidden': 'true' }, ICON[f.lvl]),
          el('div', null,
            el('div', null, el('span', { class: 'tag ms-f-kind' }, f.kind), ' ', f.text),
            el('div', { class: 'muted ms-f-src' }, 'Regla: ' + res.SRC_ES[f.src]))))) : el('p', { class: 'muted small' }, 'Nada para marcar con lo que conozco de estas piezas.'),
        res.unknown.length ? el('p', { class: 'small ms-unknown' }, '❔ Sin evaluar (todavía no los conozco): ', res.unknown.join(', ') + '.') : null,
        el('p', { class: 'muted small ms-recog' }, 'Piezas reconocibles: ' + named + ' de ' + plugs.length + (plugs.length && named < plugs.length ? ' (faltan nombres en inglés: volvé a sincronizar)' : '') + '.'),
        numbers(res),
        suggestions(cur));
    }

    /* ---- números de la comunidad (Destiny Data Compendium) ---- */
    function numbers(res) {
      const comp = App.d2comp.cached();
      const body = [];
      if (!comp) body.push(el('p', { class: 'muted small' }, compErr ? 'No se pudo leer el Compendium: ' + compErr.replace(/\.?$/, '.') + ' Los avisos de arriba siguen valiendo sin números.' : 'Leyendo los números del Compendium…'));
      else if (!res.dmg.length) body.push(el('p', { class: 'muted small' }, 'El Compendium no tiene números de daño para los perks de esta build.'));
      else {
        body.push(el('ul', { class: 'ms-nums' }, res.dmg.map((w) => el('li', null,
          el('strong', null, w.weapon), ' (' + w.slot + '): ',
          w.perks.map((p) => p.n + ' ' + UI.pctText(p.d)).join(', '),
          w.combined !== null ? el('span', { class: 'ms-num-total' }, ' → con todos sus perks de daño activos, al menos +' + UI.num(w.combined) + '% (se multiplican entre sí)') : null))));
      }
      if (comp) {
        body.push(el('p', { class: 'muted ms-num-src' },
          'Números leídos en vivo del Destiny Data Compendium (planilla de la comunidad), hoja "' + App.d2comp.SHEET + '"' +
          (comp.at ? ', ' + App.data.ago(new Date(comp.at).toISOString()) : '') + (comp.stale ? ' (no se pudo actualizar: es la última copia)' : '') + '. ' +
          comp.count + ' perks con números. Pasá el mouse sobre un perk para ver su número. ',
          el('a', { href: App.d2comp.LINK, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir la planilla ↗')));
      }
      return el('div', { class: 'ms-num-box' }, el('h4', null, '📊 Números de la comunidad'), body);
    }

    /* ---- mejoras posibles: primero con lo que ya está en la build, después buscando en todo el inventario ---- */
    let sugToken = 0;
    let compErr = null;        // por qué no se pudo leer el Compendium, si falló
    function suggestions(cur) {
      const my = ++sugToken;
      const list = el('ul', { class: 'ms-sugs' });
      const status = el('p', { class: 'muted small ms-sug-status' }, 'Buscando mejoras…');
      const box = el('div', { class: 'ms-sug-box' }, el('h4', null, '💡 Mejoras posibles'), status, list);
      const ref = (slot) => (slot && byId.get(slot.id) ? { item: byId.get(slot.id), sel: Object.assign({}, slot.sel || {}) } : null);
      const input = {
        defs,
        build: { sub: ref(st.sub), exo: st.exo && byId.get(st.exo) ? { item: byId.get(st.exo), sel: {} } : null, w: (st.w || [null, null, null]).map(ref) },
        obj: { k: Object.assign({}, st.obj.k), info: cur ? cur.info : null },
        nums: (App.d2comp.cached() || {}).perks || null,
        exoCands: inv.items.filter((it) => D(it.h) && D(it.h).t === 2 && D(it.h).tier === 6 && D(it.h).cls === cls())
      };
      let found = [];
      const show = (searching) => {
        found.sort((a, b) => b.gain - a.gain);
        list.replaceChildren(...found.slice(0, 6).map(sugItem));
        status.textContent = searching ? (found.length ? 'Buscando también en todo tu inventario…' : 'Buscando en todo tu inventario…')
          : found.length ? 'Solo con piezas que tenés y opciones que cada arma puede tener.' : 'No encontré cambios que mejoren esta build para este objetivo.';
      };
      setTimeout(() => {
        if (my !== sugToken) return;
        found = App.d2eval.suggest(input).list;
        show(true);
        input.candidates = INV().WEAPON_SLOTS.map((b) => inv.items.filter((it) => D(it.h) && D(it.h).t === 3 && D(it.h).b === b));
        App.d2eval.searchInventory(input, null, () => my !== sugToken).then((res) => {
          if (!res || my !== sugToken) return;
          // si el arma nueva gana más que cambiarle perks a la actual en esa ranura, quedan las dos: elegís vos
          found = found.concat(res);
          show(false);
        });
      }, 0);
      return box;
    }

    function sugItem(sg) {
      const lines = [
        ...sg.solves.map((t) => el('li', { class: 'ms-sug-l ok' }, el('span', { 'aria-hidden': 'true' }, '✔ '), 'Resuelve: ' + t)),
        ...sg.adds.map((t) => el('li', { class: 'ms-sug-l add' }, el('span', { 'aria-hidden': 'true' }, '➕ '), 'Suma: ' + t)),
        ...sg.loses.map((t) => el('li', { class: 'ms-sug-l lose' }, el('span', { 'aria-hidden': 'true' }, '➖ '), 'Pierde: ' + t)),
        ...sg.creates.map((t) => el('li', { class: 'ms-sug-l warn' }, el('span', { 'aria-hidden': 'true' }, '⚠ '), 'Nuevo aviso: ' + t))
      ];
      return el('li', { class: 'ms-sug' },
        el('div', { class: 'ms-sug-head' },
          el('span', { class: 'ms-sug-t' }, sg.text),
          el('span', { class: 'tag ms-sug-gain', title: 'Cuánto sube el puntaje del diagnóstico' }, '+' + sg.gain),
          el('button', { class: 'btn btn-sm', onclick: () => applySug(sg) }, 'Aplicar')),
        sg.type === 'weapon' && byId.get(sg.id) ? el('div', { class: 'muted small ms-sug-where' }, 'Está en: ' + locShort(byId.get(sg.id))) : null,
        lines.length ? el('ul', { class: 'ms-sug-lines' }, lines) : null);
    }

    function applySug(sg) {
      if (sg.type === 'perks') st.w[sg.k].sel = Object.assign({}, sg.sel);
      else if (sg.type === 'sub') {
        const s = byId.get(st.sub.id).so[sg.i];
        if (s && s.p === sg.h) delete st.sub.sel[sg.i]; else st.sub.sel[sg.i] = sg.h;
      } else if (sg.type === 'exo') st.exo = sg.id;
      else if (sg.type === 'weapon') { st.w = st.w || [null, null, null]; st.w[sg.k] = { id: sg.id, sel: Object.assign({}, sg.sel) }; }
      save(); draw();
      app.toast('Cambio aplicado. Si no te convence, lo deshacés eligiendo de nuevo en la build.', 'ok');
    }

    /* ---- builds guardadas ---- */
    function buildsCard() {
      const name = el('input', { type: 'text', placeholder: 'Nombre (ej: Dualidad – daño al jefe)', 'aria-label': 'Nombre de la build', maxlength: 60 });
      const doSave = () => {
        const n = name.value.trim() || 'Build ' + (builds.length + 1);
        builds = builds.filter((b) => b.n !== n);
        builds.unshift({ id: app.uid(), n, at: Date.now(), st: JSON.parse(JSON.stringify(st)) });
        store.set('builds', builds); app.toast('Build guardada: ' + n, 'ok'); drawSide();
      };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
      return el('div', { class: 'card ms-sec' },
        el('h3', null, 'Builds guardadas'),
        el('div', { class: 'row ms-save' }, name, el('button', { class: 'btn btn-sm', onclick: doSave }, 'Guardar')),
        builds.length ? el('ul', { class: 'ms-builds' }, builds.map((b) => el('li', null,
          el('span', { class: 'ms-build-n' }, b.n),
          el('button', { class: 'btn btn-ghost btn-sm', onclick: () => { Object.keys(st).forEach((k) => delete st[k]); Object.assign(st, JSON.parse(JSON.stringify(b.st))); save(); draw(); app.toast('Build cargada: ' + b.n, 'ok'); } }, 'Cargar'),
          el('button', { class: 'btn btn-ghost btn-sm btn-danger', 'aria-label': 'Borrar ' + b.n, onclick: () => { builds = builds.filter((x) => x.id !== b.id); store.set('builds', builds); drawSide(); } }, '✕'))))
          : el('p', { class: 'muted small' }, 'Todavía no guardaste ninguna. Quedan en este navegador y viajan en "Exportar datos".'),
        missingNote());
    }

    // si una build guardada usa ítems que ya no están (desarmados o borrados), se avisa
    function missingNote() {
      const ids = [st.sub && st.sub.id, st.exo, ...(st.w || []).map((w) => w && w.id)].filter(Boolean);
      const gone = ids.filter((id) => !byId.has(id)).length;
      return gone ? el('p', { class: 'small tc-error' }, gone + (gone === 1 ? ' ítem' : ' ítems') + ' de esta build ya no está en tu inventario.') : null;
    }

    function draw() { drawBuild(); drawSide(); }
    draw();
    // números de la comunidad: se cargan en segundo plano y, cuando llegan, se recalcula todo
    const offComp = App.on('d2:comp', () => { compErr = null; draw(); });
    if (!App.d2comp.cached()) App.d2comp.load(defs).catch((e) => { compErr = e.message || String(e); drawSide(); });
    return () => { offComp(); sugToken++; };
  }

  App.d2mesa = { render, readMods, groups };
})();
