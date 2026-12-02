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
    const CAT = App.d2cat;
    // "Incluir ítems que no tengo": necesita los perks posibles de cada arma (plug sets) en la base de datos del juego
    const allOn = () => !!st.all && CAT.has(defs);
    // ítem por id: del inventario, o virtual ("v:<hash>": no lo tenés)
    const getItem = (id) => (!id ? null : CAT.isVirtual(id) ? CAT.virtual(defs, id.slice(2)) : byId.get(id) || null);
    const ownedHashes = new Set(inv.items.map((it) => it.h));
    // la subclase, con todas las opciones del juego si el interruptor está prendido
    const subItemOf = () => { const it = st.sub && byId.get(st.sub.id); return it && allOn() ? CAT.fullSubclass(defs, it) : it; };
    const pickerOpen = new Set();      // ranuras de arma con el buscador abierto
    let lastOpt = null;                // última optimización: { before, steps } para poder deshacerla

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
    const locShort = (it) => it.virtual ? 'No lo tenés' : (it.loc === 'vault' ? 'Bóveda' : ((inv.chars.find((c) => c.id === it.loc) || {}).cls !== undefined ? CLASS_ES[inv.chars.find((c) => c.id === it.loc).cls] : '')) + (it.eq ? ' · equipada' : '');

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
          // en la subclase con todo el juego: lo que no tenés desbloqueado queda marcado
          const owned = opts && opts.ownedFrom && opts.ownedFrom.so[i] ? new Set([opts.ownedFrom.so[i].p, ...opts.ownedFrom.so[i].opts]) : null;
          const mark = (h) => (owned && !owned.has(h) ? { cls: 'ms-unowned', note: 'No lo tenés desbloqueado' } : {});
          const row = [UI.chip(defs, cur, Object.assign({ active: true }, mark(curH)))];
          if (others.length && open) row.push(...others.map((h) => UI.chip(defs, D(h), Object.assign({ onclick: pick(h), disabled: chosenInCat.has(h) }, mark(h)))));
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
          el('span', { class: 'tc-name' }, d.n, item.gt ? el('span', { class: 'tag tc-gt' }, 'T' + item.gt) : null, item.virtual ? el('span', { class: 'tag ms-tag-v' }, 'No lo tenés') : null),
          el('span', { class: 'tc-sub' }, [d.t === 3 ? d.tn : d.t === 16 ? (SUB_ELEM[d.e] || '') : (defs.bucket[d.b] || {}).n, dm && d.t === 3 ? dm.n : null, item.virtual ? null : locShort(item)].filter(Boolean).join(' · ')),
          item.virtual && CAT.source(defs, item.h) ? el('span', { class: 'tc-sub ms-source' }, 'Fuente: ' + CAT.source(defs, item.h)) : null),
        item.pw ? el('span', { class: 'tc-pw' }, String(item.pw)) : null);
    }

    function section(title, control, body, extra) {
      return el('div', { class: 'card ms-sec' + (extra ? ' ' + extra : '') },
        el('div', { class: 'ms-sec-head' }, el('h3', null, title), control || null), body);
    }

    /* ---- buscador de armas (tuyas y de todo el juego) ---- */
    function picker(bucket, owned, setW, label) {
      const norm = App.d2kb.norm;
      const virtual = CAT.weapons(defs, bucket).filter((h) => !ownedHashes.has(h));
      const input = el('input', { type: 'search', class: 'ms-pick-q', placeholder: 'Nombre o tipo (ej: "pulsos", "Vorpal")…', 'aria-label': 'Buscar ' + label });
      const results = el('ul', { class: 'ms-pick-list' });
      const fill = () => {
        const q = norm(input.value).split(' ').filter(Boolean);
        const match = (h) => { const d = D(h); const t = norm(d.n + ' ' + d.tn + ' ' + (d.en || '')); return q.every((w) => t.includes(w)); };
        const rows = [];
        for (const it of owned) { if (rows.length >= 30) break; if (match(it.h)) rows.push({ id: it.id, h: it.h, where: locShort(it) }); }
        for (const h of virtual) { if (rows.length >= 30) break; if (match(h)) rows.push({ id: 'v:' + h, h, where: 'No lo tenés' + (CAT.source(defs, h) ? ' · ' + CAT.source(defs, h) : '') }); }
        results.replaceChildren(...(rows.length ? rows.map((r) => {
          const d = D(r.h), dm = defs.dmg[d.dmg];
          return el('li', null, el('button', { type: 'button', class: 'ms-pick-item', onclick: () => setW(r.id) },
            UI.icon(d.i, 'ms-pick-i', ''),
            el('span', { class: 'tc-main' }, el('span', { class: 'tc-name' }, d.n), el('span', { class: 'tc-sub' }, [d.tn, dm && dm.n, r.where].filter(Boolean).join(' · '))))); })
          : [el('li', { class: 'muted small' }, 'Nada coincide.')]));
      };
      let t = null;
      input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(fill, 120); });
      fill();
      setTimeout(() => input.focus(), 0);
      return el('div', { class: 'ms-picker' }, input, results,
        el('p', { class: 'muted small' }, 'Primero las tuyas; después las de todo el juego (' + virtual.length + '). Muestra hasta 30: escribí para filtrar.'));
    }

    /* ---- armado de la build ---- */
    function drawBuild() {
      const chars = inv.chars.map((c) => [c.id, CLASS_ES[c.cls] + ' (' + c.light + ')']);
      const subs = inv.items.filter((it) => it.loc === st.char && D(it.h) && D(it.h).t === 16);
      const exos = inv.items.filter((it) => D(it.h) && D(it.h).t === 2 && D(it.h).tier === 6 && D(it.h).cls === cls())
        .sort((a, b) => D(a.h).n.localeCompare(D(b.h).n, 'es'));
      const exoVirtual = allOn() ? CAT.exotics(defs, cls()).filter((h) => !ownedHashes.has(h)) : [];
      const subItem = subItemOf();
      const exoItem = getItem(st.exo);

      const parts = [];
      const canAll = CAT.has(defs);
      parts.push(el('div', { class: 'card ms-sec ms-all' },
        el('label', { class: 'ms-all-row' },
          el('input', { type: 'checkbox', checked: !!st.all, disabled: !canAll, onchange: (ev) => { st.all = ev.target.checked; save(); draw(); } }),
          el('span', null, el('strong', null, 'Incluir ítems que no tengo'),
            el('span', { class: 'muted small ms-all-note' }, canAll
              ? ' · armas y exóticos de todo el juego, con todos los perks que pueden salir, y aspectos y fragmentos sin desbloquear. Las sugerencias también buscan ahí.'
              : ' · volvé a sincronizar para traer los perks posibles de cada arma.')))));
      parts.push(section('Personaje', select(st.char, chars, (v) => { defaults(v); draw(); }, 'Personaje'), null, 'ms-sec-inline'));
      parts.push(section('Subclase',
        subs.length ? select(st.sub ? st.sub.id : '', [['', '—'], ...subs.map((it) => [it.id, D(it.h).n + (it.eq ? ' (equipada)' : '')])], (v) => { st.sub = v ? { id: v, sel: {} } : null; save(); draw(); }, 'Subclase') : null,
        subItem ? [itemHead(subItem), el('div', { class: 'tc-sockets' }, sockets(st.sub, subItem, { inlineMax: 0, ownedFrom: allOn() ? byId.get(st.sub.id) : null }))]
          : el('p', { class: 'muted small' }, subs.length ? 'Elegí una subclase.' : 'No hay subclases en la copia sincronizada. Volvé a sincronizar para traerlas.')));
      parts.push(section('Exótico de armadura',
        select(st.exo || '', [['', exos.length || exoVirtual.length ? '— sin exótico —' : 'No tenés exóticos de esta clase'], ...exos.map((it) => [it.id, D(it.h).n + ' · ' + locShort(it)]),
          ...exoVirtual.map((h) => ['v:' + h, D(h).n + ' · no lo tenés'])], (v) => { st.exo = v || null; save(); draw(); }, 'Exótico de armadura'),
        exoItem ? [itemHead(exoItem), el('div', { class: 'tc-sockets' }, sockets({ sel: {} }, exoItem, { readonly: true }))] : null));
      INV().WEAPON_SLOTS.forEach((b, k) => {
        const list = inv.items.filter((it) => D(it.h) && D(it.h).t === 3 && D(it.h).b === b).sort((a, c) => (c.loc === st.char) - (a.loc === st.char) || c.pw - a.pw);
        const slot = st.w && st.w[k];
        const item = slot && getItem(slot.id);
        const setW = (v) => { st.w = st.w || [null, null, null]; st.w[k] = v ? { id: v, sel: {} } : null; pickerOpen.delete(k); save(); draw(); };
        const label = 'Arma: ' + ((defs.bucket[b] || {}).n || '');
        const control = allOn()
          ? el('button', { type: 'button', class: 'btn btn-sm', 'aria-expanded': pickerOpen.has(k) ? 'true' : 'false', 'aria-label': 'Buscar ' + label, onclick: () => { if (pickerOpen.has(k)) pickerOpen.delete(k); else pickerOpen.add(k); drawBuild(); } }, pickerOpen.has(k) ? 'Cerrar' : '🔎 Buscar arma')
          : select(slot ? slot.id : '', [['', '—'], ...list.map((it) => [it.id, D(it.h).n + (it.gt ? ' T' + it.gt : '') + ' · ' + locShort(it)])], setW, label);
        parts.push(section((defs.bucket[b] || {}).n || 'Arma', control, [
          allOn() && pickerOpen.has(k) ? picker(b, list, setW, label) : null,
          ...(item ? [itemHead(item), el('div', { class: 'tc-sockets' }, sockets(slot, item))] : [el('p', { class: 'muted small' }, 'Elegí un arma.')])]));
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
      add(st.sub, st.sub && subItemOf());
      add(st.exo ? { sel: {} } : null, getItem(st.exo));
      (st.w || []).forEach((w) => add(w, w && getItem(w.id)));
      return list;
    }

    function summary(cur) {
      const res = App.d2eval.run(buildInput(cur));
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
      const box = el('div', { class: 'ms-sug-box' },
        el('div', { class: 'ms-sug-top' }, el('h4', null, '💡 Mejoras posibles'),
          el('button', { class: 'btn btn-sm btn-primary ms-opt', onclick: (ev) => optimize(ev.currentTarget) }, '✨ Optimizar para este objetivo')),
        lastOpt ? optSummary() : null, status, list);
      const input = searchInput(cur);
      const where = allOn() ? 'todo el juego' : 'todo tu inventario';
      let found = [];
      const show = (searching, pct) => {
        found.sort((a, b) => b.gain - a.gain);
        list.replaceChildren(...found.slice(0, 6).map(sugItem));
        status.textContent = searching ? 'Buscando ' + (found.length ? 'también ' : '') + 'en ' + where + '…' + (pct ? ' ' + pct + '%' : '')
          : found.length ? (allOn() ? 'Con tus ítems y los de todo el juego (perks que pueden salir).' : 'Solo con piezas que tenés y opciones que cada arma puede tener.') : 'No encontré cambios que mejoren esta build para este objetivo.';
      };
      setTimeout(() => {
        if (my !== sugToken) return;
        found = App.d2eval.suggest(input).list;
        show(true);
        App.d2eval.searchInventory(input, (d, t) => { if (my === sugToken && t > 200) show(true, Math.floor((d / t) * 100)); }, () => my !== sugToken).then((res) => {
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
        (sg.type === 'weapon' || sg.type === 'exo') && CAT.isVirtual(sg.id) ? el('div', { class: 'small ms-sug-where ms-sug-v' }, 'No lo tenés' + (CAT.source(defs, sg.id.slice(2)) ? ' · Fuente: ' + CAT.source(defs, sg.id.slice(2)) : '')) : null,
        lines.length ? el('ul', { class: 'ms-sug-lines' }, lines) : null);
    }

    function applySug(sg) {
      applyToState(sg);
      save(); draw();
      app.toast('Cambio aplicado. Si no te convence, lo deshacés eligiendo de nuevo en la build.', 'ok');
    }

    function applyToState(sg) {
      if (sg.type === 'perks') st.w[sg.k].sel = Object.assign({}, sg.sel);
      else if (sg.type === 'sub') {
        const s = byId.get(st.sub.id).so[sg.i];
        if (s && s.p === sg.h) delete st.sub.sel[sg.i]; else st.sub.sel[sg.i] = sg.h;
      } else if (sg.type === 'exo') st.exo = sg.id;
      else if (sg.type === 'weapon') { st.w = st.w || [null, null, null]; st.w[sg.k] = { id: sg.id, sel: Object.assign({}, sg.sel) }; }
    }

    /* ---- entradas del diagnóstico y de la búsqueda ---- */
    function buildInput(cur) {
      const ref = (slot) => { const it = slot && getItem(slot.id); return it ? { item: it, sel: Object.assign({}, slot.sel || {}) } : null; };
      const sub = st.sub && subItemOf();
      return {
        defs,
        build: { sub: sub ? { item: sub, sel: Object.assign({}, st.sub.sel || {}) } : null, exo: getItem(st.exo) ? { item: getItem(st.exo), sel: {} } : null, w: (st.w || [null, null, null]).map(ref) },
        obj: { k: Object.assign({}, st.obj.k), info: cur ? cur.info : null },
        nums: (App.d2comp.cached() || {}).perks || null
      };
    }

    function searchInput(cur) {
      const input = buildInput(cur);
      const norm = App.d2kb.norm;
      const owned = (t, pred) => inv.items.filter((it) => D(it.h) && D(it.h).t === t && pred(D(it.h)));
      input.exoCands = owned(2, (d) => d.tier === 6 && d.cls === cls());
      input.candidates = INV().WEAPON_SLOTS.map((b) => owned(3, (d) => d.b === b));
      if (allOn()) {
        input.exoCands = input.exoCands.concat(CAT.exotics(defs, cls()).filter((h) => !ownedHashes.has(h)).map((h) => CAT.virtual(defs, h)));
        input.candidates = input.candidates.map((l, k) => l.concat(CAT.weapons(defs, INV().WEAPON_SLOTS[k]).filter((h) => !ownedHashes.has(h)).map((h) => CAT.virtual(defs, h))));
        // en las armas que no tenés solo se prueban los perks que el diagnóstico sabe evaluar: los demás no cambian el puntaje
        input.useful = (h) => { const p = D(h); if (!p) return false; const pr = App.d2eval.profile(p); return pr.known || pr.detected || !!(input.nums && p.en && input.nums[norm(p.en)]); };
      }
      return input;
    }

    /* ---- optimizar: aplicar la mejor mejora, recalcular y repetir hasta que no haya más ---- */
    let optRun = 0;
    async function optimize(btn) {
      const my = ++optRun;
      const before = JSON.parse(JSON.stringify(st));
      const steps = [];
      const cur = currentAct();
      if (btn) { btn.disabled = true; btn.textContent = 'Optimizando…'; }
      const record = (sg) => { applyToState(sg); steps.push({ text: sg.text, gain: sg.gain, v: (sg.type === 'weapon' || sg.type === 'exo') && CAT.isVirtual(sg.id) }); };
      // primero los cambios baratos (perks, aspectos y fragmentos, exótico); cuando no queda ninguno, se busca un arma
      // mejor en el inventario (o en todo el juego) y se vuelve a empezar. Hasta 4 búsquedas grandes.
      let deepRuns = 0;
      for (let n = 0; n < 14; n++) {
        const input = searchInput(cur);
        const quick = App.d2eval.suggest(input).list[0];
        if (quick) { record(quick); continue; }
        if (deepRuns >= 4) break;
        deepRuns++;
        if (btn) btn.textContent = 'Optimizando… buscando armas (' + deepRuns + ')';
        const deep = await App.d2eval.searchInventory(input, null, () => my !== optRun);
        if (deep === null || my !== optRun) return;
        if (!deep.length) break;
        record(deep[0]);
      }
      if (!steps.length) { if (btn) { btn.disabled = false; btn.textContent = '✨ Optimizar para este objetivo'; } app.toast('No encontré nada que mejore esta build para este objetivo.', 'ok'); return; }
      lastOpt = { before, steps };
      save(); draw();
      app.toast('Build optimizada: ' + steps.length + (steps.length === 1 ? ' cambio.' : ' cambios.'), 'ok');
    }

    function optSummary() {
      const total = Math.round(lastOpt.steps.reduce((a, s) => a + s.gain, 0) * 10) / 10;
      return el('div', { class: 'ms-opt-sum', role: 'status' },
        el('div', { class: 'ms-sug-head' },
          el('strong', { class: 'ms-sug-t' }, '✨ Optimización aplicada: ' + lastOpt.steps.length + (lastOpt.steps.length === 1 ? ' cambio' : ' cambios') + ' (+' + total + ')'),
          el('button', { class: 'btn btn-sm', onclick: () => { Object.keys(st).forEach((k) => delete st[k]); Object.assign(st, lastOpt.before); lastOpt = null; save(); draw(); app.toast('Volví a la build de antes.', 'ok'); } }, 'Deshacer'),
          el('button', { class: 'btn btn-ghost btn-sm', 'aria-label': 'Cerrar el resumen', onclick: () => { lastOpt = null; drawSide(); } }, '✕')),
        el('ol', { class: 'ms-opt-steps' }, lastOpt.steps.map((s) => el('li', null, s.text + ' (+' + s.gain + ')' + (s.v ? ' — no lo tenés' : '')))));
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
      const gone = ids.filter((id) => !getItem(id)).length;
      return gone ? el('p', { class: 'small tc-error' }, gone + (gone === 1 ? ' ítem' : ' ítems') + ' de esta build ya no está en tu inventario.') : null;
    }

    function draw() { drawBuild(); drawSide(); }
    draw();
    // números de la comunidad: se cargan en segundo plano y, cuando llegan, se recalcula todo
    const offComp = App.on('d2:comp', () => { compErr = null; draw(); });
    if (!App.d2comp.cached()) App.d2comp.load(defs).catch((e) => { compErr = e.message || String(e); drawSide(); });
    return () => { offComp(); sugToken++; optRun++; };
  }

  App.d2mesa = { render, readMods, groups };
})();
