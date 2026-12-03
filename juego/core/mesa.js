/* =========================================================
   Mesa de pruebas (pestaña de Theorycrafting): un papel en blanco con todo el juego
   Elegís clase, subclase con cualquier aspecto y fragmento, cualquier exótico de armadura y cualquier arma
   con cualquier perk de los que pueden salir, la armadura legendaria (sets con sus bonos, mods y un objetivo de stats
   con el plan de piezas para llegar), el artefacto con sus siete perks, y el objetivo:
   Cada arma se puede marcar como 🎯 objetivo (la que estás farmeando): la mesa busca 2 armas distintas para usar
   mientras tanto, con su mejor roll, y cuánto rinden respecto del objetivo. dónde (mazmorra o raid y dificultad, con sus
   campeones y modificadores posibles), qué rol y cuánto pesa cada cosa. El diagnóstico (evaluador.js), los
   números de la comunidad, las sugerencias y Optimizar se recalculan con cada cambio. No usa tu cuenta.
   ========================================================= */
(function () {
  'use strict';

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
  const blankObj = () => ({ ctx: '', varH: '', rol: 'jefe', k: Object.assign({}, ROLES[0][2]) });
  const blankArm = () => ({ set: {}, mods: {}, goal: {}, roll: {}, tgt: {} });
  // completa lo que falta en una mesa guardada por una versión anterior (sin armadura, artefacto u objetivos)
  function normalize(st) {
    const out = Object.assign(blank(), st || {});
    if (!out.obj) out.obj = blankObj();
    out.arm = Object.assign(blankArm(), out.arm || {});
    if (!Array.isArray(out.w)) out.w = [null, null, null];
    if (!Array.isArray(out.tgt)) out.tgt = [null, null, null];
    if (out.art === undefined) out.art = null;
    return out;
  }
  // forma comparable de una mesa: claves ordenadas y sin objetos vacíos (la pantalla agrega algunos al dibujar)
  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v).sort()) {
        const c = canon(v[k]);
        if (c === undefined || (c && typeof c === 'object' && !Array.isArray(c) && !Object.keys(c).length)) continue;
        o[k] = c;
      }
      return o;
    }
    return v;
  }
  const sameMesa = (a, b) => JSON.stringify(canon(normalize(a))) === JSON.stringify(canon(normalize(b)));
  const blank = () => ({ v: 2, cls: 0, sub: null, exo: null, w: [null, null, null], tgt: [null, null, null], arm: blankArm(), art: null, obj: blankObj() });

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

  /* ---------- Builds de versiones anteriores (0.3.0–0.3.4), armadas con ítems de tu cuenta ----------
     Se pasan al formato nuevo con el mismo ítem de la biblioteca y los mismos perks que tenía, y se borra la copia
     del inventario que había quedado en el navegador. */
  async function migrate(store) {
    const inv = await App.d2db.get('inventario').catch(() => null);
    const byId = new Map(((inv && inv.items) || []).map((i) => [i.id, i]));
    const conv = (old) => {
      if (!old || old.v === 2) return old;
      const out = blank();
      if (old.obj) out.obj = old.obj;
      const ch = inv && (inv.chars || []).find((c) => c.id === old.char);
      if (ch) out.cls = ch.cls;
      const ref = (slot) => {
        if (!slot || !slot.id) return null;
        if (String(slot.id).startsWith('v:')) return { id: slot.id, sel: slot.sel || {} };
        const it = byId.get(slot.id);
        if (!it) return null;
        const sel = {};   // el roll que tenía, completo (los perks sin cambiar también)
        it.so.forEach((s, i) => { const h = slot.sel && slot.sel[i] !== undefined ? slot.sel[i] : s.p; if (h) sel[i] = h; });
        return { id: 'v:' + it.h, sel };
      };
      out.sub = ref(old.sub);
      const exo = ref(old.exo ? { id: old.exo } : null);
      out.exo = exo ? exo.id : null;
      out.w = (old.w || [null, null, null]).map(ref);
      return out;
    };
    const mesa = store.get('mesa', null);
    if (mesa && mesa.v !== 2) store.set('mesa', conv(mesa));
    const builds = store.get('builds', []);
    if (builds.some((b) => b.st && b.st.v !== 2)) store.set('builds', builds.map((b) => Object.assign({}, b, { st: conv(b.st) })));
    if (inv) await App.d2db.del('inventario').catch(() => {});
  }

  /** "Usar en la mesa" desde la biblioteca: pone el arma en su ranura o el exótico (cambiando de clase si hace falta) */
  function use(store, defs, hash) {
    const d = defs.item[hash];
    if (!d) return false;
    const st = Object.assign(blank(), store.get('mesa', null) || {});
    if (st.v !== 2) Object.assign(st, blank());
    if (d.t === 3) {
      const k = App.d2cat.WEAPON_SLOTS.indexOf(d.b);
      if (k < 0) return false;
      st.w = st.w || [null, null, null];
      st.w[k] = { id: 'v:' + hash, sel: {} };
    } else if (d.t === 2) {
      if (d.cls !== st.cls) { st.cls = d.cls; st.sub = null; st.arm = blankArm(); }
      st.exo = 'v:' + hash;
    } else return false;
    store.set('mesa', st);
    return true;
  }

  /** "Usar en la mesa" de un artefacto: lo pone con las ranuras vacías (o deja los perks si es el mismo) */
  function useArt(store, defs, h) {
    if (!App.d2art.byHash(defs, h)) return false;
    const st = Object.assign(blank(), store.get('mesa', null) || {});
    if (st.v !== 2) Object.assign(st, blank());
    if (!st.art || String(st.art.h) !== String(h)) st.art = { h: +h, sel: {} };
    store.set('mesa', st);
    return true;
  }

  /** "Usar en la mesa" de un set: 4 piezas del set en las ranuras libres (o 5 si no hay exótico) */
  function useSet(store, defs, name, clsPref) {
    const A = App.d2arm;
    const st = Object.assign(blank(), store.get('mesa', null) || {});
    if (st.v !== 2) Object.assign(st, blank());
    st.arm = Object.assign(blankArm(), st.arm || {});
    let cls = clsPref !== undefined ? clsPref : st.cls;
    let set = A.sets(defs, cls).find((x) => x.n === name);
    if (!set) { cls = [0, 1, 2].find((c) => A.sets(defs, c).some((x) => x.n === name)); if (cls === undefined) return false; set = A.sets(defs, cls).find((x) => x.n === name); }
    if (cls !== st.cls) { st.cls = cls; st.sub = null; st.exo = null; st.arm = blankArm(); }
    const exo = st.exo && defs.item[st.exo.slice(2)];
    const free = App.d2cat.ARMOR_SLOTS.filter((b) => !(exo && exo.b === b) && set.slots[b]);
    free.slice(0, 4).forEach((b) => { st.arm.set[b] = set.h; });
    store.set('mesa', st);
    return true;
  }

  /* ---------- La mesa ---------- */
  function render(box, ctx) {
    const { defs, store, app } = ctx;
    const el = app.el;
    const UI = App.d2ui;
    const CAT = App.d2cat;
    const D = (h) => defs.item[h];
    const CLASS_ES = CAT.CLASS_ES;
    const actGroups = groups(defs);

    const saved = store.get('mesa', null);
    const st = normalize(saved && saved.v === 2 ? Object.assign(blank(), saved) : blank());
    const A = App.d2arm;
    let builds = store.get('builds', []);
    // build guardada que está abierta en la mesa (para avisar cambios y ofrecer sobrescribirla)
    let openId = store.get('buildOpen', null);
    if (openId && !builds.some((b) => b.id === openId)) openId = null;
    let pendingLoad = null;             // build que se quiere cargar con cambios sin guardar en la abierta
    const expanded = new Set();        // ranuras con la lista de opciones abierta
    const pickerOpen = new Set();      // ranuras de arma con el buscador abierto
    let lastOpt = null;                // última optimización: { before, steps } para poder deshacerla
    const save = () => store.set('mesa', st);
    const getItem = (id) => (id && CAT.isVirtual(id) && D(id.slice(2)) ? CAT.virtual(defs, id.slice(2)) : null);
    const left = el('div', { class: 'ms-build' });
    const right = el('div', { class: 'ms-side' });
    box.replaceChildren(el('div', { class: 'ms-grid' }, left, right));

    function select(value, options, onchange, label, cls2) {
      return el('select', { class: 'tc-sel ' + (cls2 || ''), 'aria-label': label, onchange: (ev) => onchange(ev.target.value) },
        options.map(([v, t]) => { const o = el('option', { value: v }, t); if (String(v) === String(value)) o.selected = true; return o; }));
    }

    /* ---- ranuras editables: cada una con todos los perks que pueden salir ----
       slot: { id, sel } del estado (sel: índice de ranura → perk elegido). opts.inlineMax: cuántas opciones
       se muestran sin abrir la lista; opts.readonly: solo mirar (perk del exótico). */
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
          lines.push(el('div', { class: 'tc-socket' }, row));
        }
        if (lines.length) out.push(el('div', { class: 'tc-cat' }, el('div', { class: 'stat-label tc-cat-name' }, (cat && cat.n) || 'Otros'), lines));
      }
      return out;
    }

    function itemHead(item) {
      const d = D(item.h);
      const dm = defs.dmg[item.dmg];
      const src = CAT.source(defs, item.h);
      return el('div', { class: 'ms-item-head' },
        el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n), dm && dm.i && d.t === 3 ? UI.icon(dm.i, 'tc-dmg', dm.n) : null),
        el('div', { class: 'tc-main' },
          el('span', { class: 'tc-name' }, d.n),
          el('span', { class: 'tc-sub' }, [d.t === 3 ? d.tn : d.t === 16 ? (SUB_ELEM[d.e] || '') : (defs.bucket[d.b] || {}).n, dm && d.t === 3 ? dm.n : null, d.tier === 6 && d.t !== 16 ? 'Exótica' : null].filter(Boolean).join(' · ')),
          src ? el('span', { class: 'tc-sub ms-source' }, 'Fuente: ' + src) : null));
    }

    /* ---- stats del arma: los base de la biblioteca + lo que suman los perks elegidos (aproximado) ---- */
    function statsBlock(slot, item) {
      const d = D(item.h);
      if (!d.bs) return null;
      const total = Object.assign({}, d.bs);
      item.so.forEach((s, i) => {
        const p = D(slot.sel[i] !== undefined ? slot.sel[i] : s.p);
        for (const x of (p && p.inv) || []) if (!x[2] && total[x[0]] !== undefined) total[x[0]] += x[1];
      });
      const group = defs.sg[d.sg];
      const order = group ? group.ss : Object.keys(total).map((h) => [Number(h), 100, 0]);
      const rows = [];
      for (const [h, max, numeric] of order) {
        const v = total[h];
        if (v === undefined || !(defs.stat[h] || {}).n) continue;
        const delta = v - (d.bs[h] || 0);
        rows.push(el('div', { class: 'tc-stat' },
          el('span', { class: 'stat-label', title: (defs.stat[h] || {}).d || '' }, defs.stat[h].n),
          numeric ? el('span', { class: 'tc-stat-num' }) : el('span', { class: 'tc-bar' }, el('span', { class: 'tc-bar-fill', style: { width: Math.max(0, Math.min(100, (v / (max || 100)) * 100)) + '%' } })),
          el('span', { class: 'tc-stat-v' }, String(v) + (delta ? ' (' + (delta > 0 ? '+' : '') + delta + ')' : ''))));
      }
      return rows.length ? el('details', { class: 'ms-stats' }, el('summary', null, 'Stats (base + perks elegidos, aproximado)'), el('div', { class: 'tc-stats' }, rows)) : null;
    }

    function section(title, control, body, extra) {
      return el('div', { class: 'card ms-sec' + (extra ? ' ' + extra : '') },
        el('div', { class: 'ms-sec-head' }, el('h3', null, title), control || null), body);
    }

    /* ---- buscador de armas de todo el juego ---- */
    function picker(bucket, setW, label) {
      const norm = App.d2kb.norm;
      const all = CAT.weapons(defs, bucket);
      const input = el('input', { type: 'search', class: 'ms-pick-q', placeholder: 'Nombre, tipo o perk (ej: "pulsos", "frenzy")…', 'aria-label': 'Buscar ' + label });
      const results = el('ul', { class: 'ms-pick-list' });
      const text = new Map();
      const textOf = (h) => {
        let t = text.get(h);
        if (t === undefined) {
          const d = D(h), it = CAT.virtual(defs, h);
          const perks = it ? it.so.flatMap((s) => s.opts).map((p) => (D(p) || {}).n + ' ' + ((D(p) || {}).en || '')) : [];
          t = norm([d.n, d.tn, d.en || '', ...perks].join(' '));
          text.set(h, t);
        }
        return t;
      };
      const fill = () => {
        const q = norm(input.value).split(' ').filter(Boolean);
        const rows = [];
        for (const h of all) { if (rows.length >= 40) break; if (!q.length || q.every((w) => textOf(h).includes(w))) rows.push(h); }
        results.replaceChildren(...(rows.length ? rows.map((h) => {
          const d = D(h), dm = defs.dmg[d.dmg], src = CAT.source(defs, h);
          return el('li', null, el('button', { type: 'button', class: 'ms-pick-item', onclick: () => setW('v:' + h) },
            UI.icon(d.i, 'ms-pick-i', ''),
            el('span', { class: 'tc-main' }, el('span', { class: 'tc-name' }, d.n), el('span', { class: 'tc-sub' }, [d.tn, dm && dm.n, d.tier === 6 ? 'Exótica' : null, src].filter(Boolean).join(' · '))))); })
          : [el('li', { class: 'muted small' }, 'Nada coincide.')]));
      };
      let t = null;
      input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(fill, 120); });
      fill();
      setTimeout(() => input.focus(), 0);
      return el('div', { class: 'ms-picker' }, input, results,
        el('p', { class: 'muted small' }, all.length + ' armas en la biblioteca. Muestra hasta 40: escribí para filtrar (también por perks que pueden salir).'));
    }

    /* ---- armado de la build ---- */
    function drawBuild() {
      const subs = CAT.subclasses(defs, st.cls);
      const exos = CAT.exotics(defs, st.cls);
      const subItem = st.sub && getItem(st.sub.id);
      const exoItem = getItem(st.exo);
      const parts = [];
      parts.push(section('Clase', select(st.cls, CLASS_ES.map((n, i) => [i, n]), (v) => {
        st.cls = Number(v);
        if (st.sub && (!getItem(st.sub.id) || D(getItem(st.sub.id).h).cls !== st.cls)) st.sub = null;
        if (st.exo && (!getItem(st.exo) || D(getItem(st.exo).h).cls !== st.cls)) st.exo = null;
        st.arm = Object.assign(blankArm(), { goal: st.arm.goal });   // los sets y mods son de cada clase
        save(); draw();
      }, 'Clase'), null, 'ms-sec-inline'));
      parts.push(section('Subclase',
        select(st.sub ? st.sub.id : '', [['', subs.length ? '— elegí una —' : 'No hay subclases en la biblioteca'], ...subs.map((h) => ['v:' + h, D(h).n + (SUB_ELEM[D(h).e] ? ' (' + SUB_ELEM[D(h).e] + ')' : '')])], (v) => { st.sub = v ? { id: v, sel: {} } : null; save(); draw(); }, 'Subclase'),
        subItem ? [itemHead(subItem), el('div', { class: 'tc-sockets' }, sockets(st.sub, subItem, { inlineMax: 0 }))] : el('p', { class: 'muted small' }, 'Elegí una subclase: después elegís súper, aspectos y fragmentos entre todos los del juego.')));
      parts.push(section('Exótico de armadura',
        select(st.exo || '', [['', exos.length ? '— sin exótico —' : 'No hay exóticos en la biblioteca'], ...exos.map((h) => ['v:' + h, D(h).n + ' · ' + ((defs.bucket[D(h).b] || {}).n || '')])], (v) => { st.exo = v || null; save(); draw(); }, 'Exótico de armadura'),
        exoItem ? [itemHead(exoItem), el('div', { class: 'tc-sockets' }, sockets({ sel: {} }, exoItem, { readonly: true }))] : null));
      parts.push(armorSection(exoItem));
      parts.push(statSection());
      parts.push(artSection());
      CAT.WEAPON_SLOTS.forEach((b, k) => {
        const slot = st.w && st.w[k];
        const item = slot && getItem(slot.id);
        const label = 'Arma: ' + ((defs.bucket[b] || {}).n || '');
        const setW = (v) => { st.w = st.w || [null, null, null]; st.w[k] = v ? { id: v, sel: {} } : null; pickerOpen.delete(k); save(); draw(); };
        const tg = st.tgt[k] && getItem(st.tgt[k].id) ? st.tgt[k] : null;
        // mientras el objetivo está en la ranura, sus perks son los que elegís ahí
        if (tg && item && item.id === tg.id && JSON.stringify(tg.sel || {}) !== JSON.stringify(slot.sel || {})) { tg.sel = Object.assign({}, slot.sel || {}); save(); }
        const control = el('div', { class: 'row ms-w-btns' },
          item || tg ? el('button', { type: 'button', class: 'btn btn-sm ms-tgt-btn' + (tg ? ' on' : ''), 'aria-pressed': tg ? 'true' : 'false',
            title: tg ? 'Dejar de marcarla como objetivo' : 'Marcar esta arma (con estos perks) como la que estás farmeando',
            onclick: () => { st.tgt[k] = tg ? null : { id: slot.id, sel: Object.assign({}, slot.sel || {}) }; save(); drawBuild(); } }, tg ? '🎯 Objetivo ✓' : '🎯 Objetivo') : null,
          el('button', { type: 'button', class: 'btn btn-sm', 'aria-expanded': pickerOpen.has(k) ? 'true' : 'false', 'aria-label': 'Buscar ' + label, onclick: () => { if (pickerOpen.has(k)) pickerOpen.delete(k); else pickerOpen.add(k); drawBuild(); } }, pickerOpen.has(k) ? 'Cerrar' : '🔎 ' + (item ? 'Cambiar arma' : 'Buscar arma')),
          item ? el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Sacar el arma de ' + label, onclick: () => setW(null) }, '✕') : null);
        parts.push(section((defs.bucket[b] || {}).n || 'Arma', control, [
          pickerOpen.has(k) ? picker(b, setW, label) : null,
          tg && (!item || item.id !== tg.id) ? targetBanner(k, tg, item) : null,
          ...(item ? [itemHead(item), el('div', { class: 'tc-sockets' }, sockets(slot, item)), statsBlock(slot, item)] : [el('p', { class: 'muted small' }, 'Vacía. Buscá un arma de la biblioteca.')]),
          tg ? altBox(k, tg, item) : null]));
      });
      app.fill(left, parts);
    }
    /* ---- arma objetivo: 2 alternativas para usar mientras la farmeás ---- */
    const altCache = new Map();
    const altToken = [0, 0, 0];
    function targetBanner(k, tg, item) {
      return el('div', { class: 'ms-tgt-banner small' },
        el('span', null, '🎯 Objetivo: ', el('strong', null, D(getItem(tg.id).h).n), item ? '. Mientras tanto estás probando ' + D(item.h).n + '.' : '. La ranura está vacía.'),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: () => { st.w[k] = { id: tg.id, sel: Object.assign({}, tg.sel || {}) }; save(); draw(); } }, 'Volver al objetivo'));
    }
    function altBox(k, tg, item) {
      const box = el('div', { class: 'ms-alt-box' },
        el('h4', null, '⏳ Mientras la conseguís'),
        el('p', { class: 'muted small ms-alt-status' }, 'Buscando alternativas…'));
      const my = ++altToken[k];
      const input = searchInput(currentAct());
      input.build.w[k] = { item: getItem(tg.id), sel: Object.assign({}, tg.sel || {}) };
      input.source = (h) => CAT.source(defs, h);
      const key = JSON.stringify([k, tg.id, tg.sel, st.sub, st.exo, (st.w || []).map((w, i) => (i === k ? null : w)), st.arm, st.art, st.obj, !!App.d2comp.cached()]);
      const done = (res) => { if (my === altToken[k] && box.isConnected) app.fill(box, altView(k, tg, item, res)); };
      if (altCache.has(key)) { setTimeout(() => done(altCache.get(key)), 0); return box; }
      setTimeout(() => {
        if (my !== altToken[k]) return;
        App.d2eval.alternatives(input, k, (d, t) => {
          const stEl = box.querySelector('.ms-alt-status');
          if (stEl && t > 50) stEl.textContent = 'Buscando alternativas… ' + Math.floor((d / t) * 100) + '%';
        }, () => my !== altToken[k] || !box.isConnected).then((res) => {
          if (!res) return;
          altCache.set(key, res);
          done(res);
        });
      }, 0);
      return box;
    }
    function altView(k, tg, item, res) {
      const tgName = D(getItem(tg.id).h).n;
      const head = el('h4', null, '⏳ Mientras conseguís ' + tgName);
      if (!res.length) return [head, el('p', { class: 'muted small' }, 'No hay otras armas para esta ranura en la biblioteca.')];
      const tSrc = CAT.source(defs, getItem(tg.id).h);
      return [head,
        el('p', { class: 'muted small' }, 'Las 2 armas distintas que mejor rinden en esta build, cada una con su mejor roll. Si rinden parecido, primero las que salen de otra actividad' + (tSrc ? ' (el objetivo sale de: ' + tSrc + ')' : '') + '.'),
        el('ol', { class: 'ms-alts' }, res.map((a) => {
          const d = D(a.h);
          const inSlot = item && item.id === a.id;
          const rel = a.delta > 0 ? 'Rinde mejor que el objetivo en esta build (+' + UI.num(a.delta) + ')' : a.delta === 0 ? 'Rinde igual que el objetivo en esta build' : 'Rinde ' + UI.num(-a.delta) + ' ' + (-a.delta === 1 ? 'punto' : 'puntos') + ' menos que el objetivo';
          const lines = [
            ...a.loses.map((t) => el('li', { class: 'ms-sug-l lose' }, el('span', { 'aria-hidden': 'true' }, '➖ '), 'Pierde: ' + t)),
            ...a.creates.map((t) => el('li', { class: 'ms-sug-l warn' }, el('span', { 'aria-hidden': 'true' }, '⚠ '), 'Nuevo aviso: ' + t)),
            ...a.adds.map((t) => el('li', { class: 'ms-sug-l add' }, el('span', { 'aria-hidden': 'true' }, '➕ '), 'Suma: ' + t)),
            ...a.solves.map((t) => el('li', { class: 'ms-sug-l ok' }, el('span', { 'aria-hidden': 'true' }, '✔ '), 'Resuelve: ' + t))
          ];
          return el('li', { class: 'ms-alt' + (inSlot ? ' on' : '') },
            el('div', { class: 'ms-alt-head' },
              el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n)),
              el('div', { class: 'tc-main' },
                el('span', { class: 'tc-name' }, d.n),
                el('span', { class: 'tc-sub' }, [d.tn, (defs.dmg[d.dmg] || {}).n].filter(Boolean).join(' · ') + (a.perks.length ? ' · con ' + a.perks.join(', ') : ''))),
              inSlot ? el('span', { class: 'tag' }, 'En la mesa')
                : el('button', { type: 'button', class: 'btn btn-sm', onclick: () => { st.w[k] = { id: a.id, sel: Object.assign({}, a.sel) }; save(); draw(); app.toast(d.n + ' en la mesa. El objetivo queda guardado: "Volver al objetivo" lo trae de nuevo.', 'ok'); } }, 'Probar en la mesa')),
            el('div', { class: 'small ' + (a.delta >= 0 ? 'ms-plan-ok' : 'muted') }, rel + '.'),
            a.src ? el('div', { class: 'muted small' }, 'Fuente: ' + a.src + (a.otherSrc ? ' (otra actividad)' : '')) : null,
            lines.length ? el('ul', { class: 'ms-sug-lines' }, lines) : null);
        }))];
    }

    /* ---- armadura legendaria: set de cada pieza, mods con su energía y bonos activos ---- */
    const exoBucket = () => { const it = getItem(st.exo); return it ? D(it.h).b : 0; };
    function modChip(h, opts) {
      const p = D(h);
      if (!p) return null;
      return UI.chip(defs, p, Object.assign({ note: 'Costo de energía: ' + (p.ec || 0) }, opts || {}));
    }
    function armorSection(exoItem) {
      const exoB = exoItem ? D(exoItem.h).b : 0;
      const hasSets = Object.keys(defs.set || {}).length > 0;
      const rows = CAT.ARMOR_SLOTS.map((b) => {
        const bn = (defs.bucket[b] || {}).n || A.slotEs(defs, b);
        const head = exoB === b
          ? el('span', { class: 'tag ms-arm-exo' }, 'Exótico: ' + D(exoItem.h).n)
          : select(st.arm.set[b] || '', [['', hasSets ? '— sin set —' : 'Sin sets en la biblioteca'], ...A.setsFor(defs, st.cls, b).map((x) => [x.h, x.n])], (v) => { if (v) st.arm.set[b] = Number(v); else delete st.arm.set[b]; save(); draw(); }, 'Set de ' + bn);
        const sel = st.arm.mods[b] = st.arm.mods[b] || {};
        const socks = A.modSockets(defs, st.cls, b);
        const used = A.energyOf(defs, Object.values(sel));
        const lines = socks.map((sk) => {
          const cur = sel[sk.i];
          const rest = used - ((D(cur) || {}).ec || 0);
          const key = 'mod:' + b + ':' + sk.i;
          const open = expanded.has(key);
          const set = (h) => () => { if (h) sel[sk.i] = h; else delete sel[sk.i]; expanded.delete(key); save(); draw(); };
          const row = [el('span', { class: 'stat-label ms-mod-kind' }, sk.general ? 'Stat' : 'Mod'),
            cur && D(cur) ? modChip(cur, { active: true }) : el('span', { class: 'muted small ms-mod-empty' }, 'vacía')];
          row.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm ms-more', 'aria-expanded': open ? 'true' : 'false', 'aria-label': (open ? 'Cerrar' : 'Elegir') + ' mod de ' + bn, onclick: () => { if (open) expanded.delete(key); else expanded.add(key); drawBuild(); } }, open ? 'Cerrar' : cur ? 'Cambiar' : 'Elegir (' + sk.opts.length + ')'));
          if (cur) row.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Sacar el mod', onclick: set(null) }, '✕'));
          if (open) row.push(el('div', { class: 'ms-mod-opts' }, sk.opts.filter((h) => h !== cur).map((h) => modChip(h, { onclick: set(h), disabled: rest + ((D(h) || {}).ec || 0) > A.ENERGY }))));
          return el('div', { class: 'tc-socket ms-mod' }, row);
        });
        const tg = st.arm.tgt[b];
        return el('div', { class: 'ms-arm-piece' + (tg ? ' has-tgt' : '') },
          el('div', { class: 'ms-arm-head' }, el('strong', null, bn), head,
            socks.length ? el('span', { class: 'small ms-energy' + (used > A.ENERGY ? ' over' : ''), title: 'Energía de mods usada / disponible (pieza tier 5)' }, '⚡ ' + used + '/' + A.ENERGY) : null),
          rollLine(b, bn, exoB === b ? exoItem : null),
          tg && !samePiece(b, tg) ? pieceBanner(b, tg) : null,
          socks.length ? lines : el('p', { class: 'muted small' }, 'Sin ranuras de mods en la biblioteca.'),
          tg ? pieceAltBox(b, tg) : null);
      });
      const active = A.activeSets(defs, st.cls, armSets());
      const bonus = active.length ? el('div', { class: 'ms-bonus' }, el('div', { class: 'stat-label' }, 'Bonos de set'),
        el('ul', { class: 'ms-bonus-list' }, active.map((a) => el('li', null,
          el('strong', null, a.set.n + ' · ' + a.count + (a.count === 1 ? ' pieza' : ' piezas')),
          el('ul', null, a.set.perks.map((pk) => el('li', { class: pk.count <= a.count ? 'on' : 'off' },
            el('span', { 'aria-hidden': 'true' }, pk.count <= a.count ? '✔ ' : '○ '),
            pk.count + ' piezas: ', el('strong', null, (pk.p && pk.p.n) || '?'), pk.p && pk.p.d ? ' — ' + pk.p.d : ''))))))) : null;
      return section('Armadura', null, [
        el('p', { class: 'muted small' }, hasSets ? 'Elegí el set de cada pieza (2 y 4 piezas del mismo set activan sus bonos) y los mods. Las armaduras 3.0 tier 5 tienen 11 de energía.' : 'La biblioteca no trae los sets de armadura: volvé a bajarla.'),
        el('div', { class: 'ms-arm' }, rows), bonus]);
    }
    /* ---- roll de cada pieza (arquetipo y tercer stat) y pieza objetivo con 2 alternativas del mismo set ---- */
    const SNm = (h) => A.statName(defs, h);
    const rollText = (r) => (r && r.a ? (A.archByEn(defs, r.a) || { n: r.a }).n + (r.t ? ' con ' + SNm(r.t) + ' de tercer stat' : '') : 'cualquier roll');
    // qué pieza ocupa la ranura: el set (o el exótico) y el roll elegido
    const pieceOf = (b) => ({ set: b === exoBucket() ? 'exo:' + st.exo : st.arm.set[b] || null, a: (st.arm.roll[b] || {}).a || '', t: (st.arm.roll[b] || {}).t || 0 });
    const samePiece = (b, tg) => { const p = pieceOf(b); return String(p.set) === String(tg.set) && p.a === tg.a && Number(p.t) === Number(tg.t); };
    const pieceName = (b, tg) => {
      const bn = ((defs.bucket[b] || {}).n || A.slotEs(defs, b)).toLowerCase();
      if (String(tg.set).startsWith('exo:')) { const it = getItem(String(tg.set).slice(4)); return it ? D(it.h).n : bn + ' exótico'; }
      const s = A.setByHash(defs, st.cls, tg.set);
      return bn + (s ? ' de ' + s.n : '');
    };
    function rollLine(b, bn, exoIt) {
      const r = st.arm.roll[b] || {};
      const arch = A.archetypes(defs);
      const a = r.a && A.archByEn(defs, r.a);
      const setRoll = (patch) => { const n = Object.assign({}, r, patch); if (!n.a) delete st.arm.roll[b]; else st.arm.roll[b] = { a: n.a, t: n.a === r.a || patch.t !== undefined ? Number(n.t) || 0 : 0 }; save(); draw(); };
      const hasPiece = exoIt || st.arm.set[b];
      const tg = st.arm.tgt[b];
      return el('div', { class: 'ms-roll' },
        el('span', { class: 'stat-label' }, 'Roll'),
        select(r.a || '', [['', '— lo elige el plan —'], ...arch.map((x) => [x.en, x.n + ' (' + SNm(x.p) + ' / ' + SNm(x.s) + ')'])], (v) => setRoll({ a: v || '' }), 'Arquetipo de ' + bn),
        select(r.t ? String(r.t) : '', [['', a ? '3.er stat: cualquiera' : '3.er stat'], ...(a ? A.STATS.filter((h) => h !== a.p && h !== a.s).map((h) => [String(h), '3.er stat: ' + SNm(h)]) : [])], (v) => setRoll({ t: Number(v) || 0 }), 'Tercer stat de ' + bn),
        el('button', { type: 'button', class: 'btn btn-sm ms-tgt-btn' + (tg ? ' on' : ''), 'aria-pressed': tg ? 'true' : 'false', disabled: !tg && !(hasPiece && r.a),
          title: tg ? 'Dejar de marcarla como objetivo' : hasPiece && r.a ? 'Marcar esta pieza (set y roll) como la que estás farmeando' : 'Elegí el set (o el exótico) y el arquetipo para marcarla como objetivo',
          onclick: () => { if (tg) delete st.arm.tgt[b]; else st.arm.tgt[b] = pieceOf(b); save(); drawBuild(); } }, tg ? '🎯 Objetivo ✓' : '🎯 Objetivo'));
    }
    function pieceBanner(b, tg) {
      return el('div', { class: 'ms-tgt-banner small' },
        el('span', null, '🎯 Objetivo: ', el('strong', null, pieceName(b, tg) + ', ' + rollText(tg)), '. Mientras tanto: ' + (() => {
          const cur = pieceOf(b);
          if (!cur.set) return 'la ranura no tiene set: no suma a ningún bono.';
          if (String(cur.set) !== String(tg.set)) { const ts = String(tg.set).startsWith('exo:') ? null : A.setByHash(defs, st.cls, tg.set); return pieceName(b, cur) + ', que no suma al bono' + (ts ? ' de ' + ts.n : '') + '.'; }
          return rollText(cur) + ' (mismo set).';
        })()),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: () => {
          if (!String(tg.set).startsWith('exo:')) st.arm.set[b] = Number(tg.set);
          st.arm.roll[b] = { a: tg.a, t: tg.t || 0 };
          save(); draw();
        } }, 'Volver al objetivo'));
    }
    const pieceAltCache = new Map();
    const pieceTok = {};
    function pieceAltBox(b, tg) {
      const box = el('div', { class: 'ms-alt-box', 'data-b': String(b) }, el('h4', null, '⏳ Mientras conseguís ' + pieceName(b, tg)), el('p', { class: 'muted small ms-alt-status' }, 'Buscando alternativas…'));
      const my = pieceTok[b] = (pieceTok[b] || 0) + 1;
      const base = planInput();
      const j = base.buckets.indexOf(b);
      if (!Object.keys(base.targets).length) {
        app.fill(box, [box.firstChild, el('p', { class: 'muted small' }, 'Cualquier ' + pieceName(b, tg) + ' mantiene el bono de set. Poné un objetivo de stats para comparar qué roll te deja más cerca mientras conseguís el que buscás.')]);
        return box;
      }
      const key = JSON.stringify([b, tg, base]);
      const done = (res) => { if (pieceTok[b] === my && box.isConnected) app.fill(box, pieceAltView(b, tg, res)); };
      if (pieceAltCache.has(key)) { setTimeout(() => done(pieceAltCache.get(key)), 0); return box; }
      const cands = A.rolls(defs).filter((r) => !(r.a.en === tg.a && (!tg.t || r.t === Number(tg.t))));
      const run = (roll) => { const inp = Object.assign({}, base, { locks: base.locks.slice() }); inp.locks[j] = roll; return A.plan(defs, inp); };
      const out = [];
      let target = null;
      // parecido al objetivo: cuántos de sus stats altos (principal, secundario y tercero) comparte
      const ta = A.archByEn(defs, tg.a);
      const tStats = ta ? [ta.p, ta.s, Number(tg.t) || 0].filter(Boolean) : [];
      const overlap = (a, t) => [a.p, a.s, t].filter((x) => tStats.includes(x)).length;
      const step = () => {
        if (pieceTok[b] !== my || !box.isConnected) return;
        const t0 = Date.now();
        if (!target) target = run({ a: tg.a, t: tg.t || 0 });
        while (cands.length && Date.now() - t0 < 25) {
          const c = cands.shift();
          const r = run({ a: c.a.en, t: c.t });
          const short = Object.values(r.short).reduce((x, y) => x + y, 0);
          const mods = r.rows.filter((x) => x.mod).length, tunes = r.rows.filter((x) => x.tune).length;
          out.push({ a: c.a, t: c.t, res: r, short, cost: mods + tunes, mods, tunes, sameA: c.a.en === tg.a, sameT: c.t === Number(tg.t), ov: overlap(c.a, c.t) });
        }
        const st2 = box.querySelector('.ms-alt-status');
        if (st2) st2.textContent = 'Buscando alternativas… ' + Math.round(100 * (1 - cands.length / 47)) + '%';
        if (cands.length) { setTimeout(step, 0); return; }
        out.sort((x, y) => (x.short - y.short) || (x.cost - y.cost) || (y.sameA - x.sameA) || (y.ov - x.ov) || (y.sameT - x.sameT) || x.a.n.localeCompare(y.a.n, 'es'));
        const tShort = Object.values(target.short).reduce((x, y) => x + y, 0);
        const res = { target, tShort, tMods: target.rows.filter((x) => x.mod).length, tTunes: target.rows.filter((x) => x.tune).length, alts: out.slice(0, 2) };
        pieceAltCache.set(key, res);
        done(res);
      };
      setTimeout(step, 0);
      return box;
    }
    // las alternativas de las piezas objetivo dependen del objetivo de stats: se rehacen sin redibujar toda la mesa
    function refreshPieceAlts() {
      for (const old of document.querySelectorAll('.ms-arm-piece .ms-alt-box[data-b]')) {
        const b = Number(old.dataset.b), tg = st.arm.tgt[b];
        if (tg) old.replaceWith(pieceAltBox(b, tg));
      }
    }
    function pieceAltView(b, tg, res) {
      const head = el('h4', null, '⏳ Mientras conseguís ' + pieceName(b, tg) + ' (' + rollText(tg) + ')');
      const extra = (m, t) => (!m && !t ? ' sin mods de stat ni ajustes' : ' con ' + [m ? m + (m === 1 ? ' mod de stat' : ' mods de stat') : '', t ? t + (t === 1 ? ' ajuste' : ' ajustes') : ''].filter(Boolean).join(' y '));
      const verdict = (r, short, m, t) => (short ? 'No llega: faltan ' + Object.entries(r.short).map(([h, v]) => v + ' de ' + SNm(Number(h))).join(', ') : 'Llega a todos los objetivos de stats' + extra(m, t));
      const cur = pieceOf(b);
      return [head,
        el('p', { class: 'muted small' }, 'Otros rolls de la misma pieza: mantienen el bono de set. Con el objetivo: ' + verdict(res.target, res.tShort, res.tMods, res.tTunes).toLowerCase() + '.'),
        el('ol', { class: 'ms-alts' }, res.alts.map((x) => {
          const on = String(cur.set) === String(tg.set) && cur.a === x.a.en && Number(cur.t) === x.t;
          return el('li', { class: 'ms-alt' + (on ? ' on' : '') },
            el('div', { class: 'ms-alt-head' },
              el('div', { class: 'tc-main' },
                el('span', { class: 'tc-name' }, x.a.n + ' · 3.er stat ' + SNm(x.t)),
                el('span', { class: 'tc-sub' }, SNm(x.a.p) + ' / ' + SNm(x.a.s) + ' / ' + SNm(x.t))),
              on ? el('span', { class: 'tag' }, 'En la mesa')
                : el('button', { type: 'button', class: 'btn btn-sm', onclick: () => {
                  if (!String(tg.set).startsWith('exo:')) st.arm.set[b] = Number(tg.set);
                  st.arm.roll[b] = { a: x.a.en, t: x.t };
                  save(); draw();
                  app.toast('Probando ' + x.a.n + ' en ' + pieceName(b, tg) + '. El objetivo queda guardado.', 'ok');
                } }, 'Probar en la mesa')),
            el('div', { class: 'small ' + (x.short ? 'muted' : 'ms-plan-ok') }, verdict(x.res, x.short, x.mods, x.tunes) + '.'));
        }))];
    }

    // sets elegidos sin contar la ranura que ocupa el exótico
    function armSets() {
      const out = Object.assign({}, st.arm.set);
      delete out[exoBucket()];
      return out;
    }

    /* ---- objetivo de stats: a qué querés llegar y qué piezas, mods y ajustes te dejan ahí ---- */
    const planCache = new Map();
    let planToken = 0;
    function statSection() {
      const goal = st.arm.goal;
      const inputs = A.STATS.map((h) => el('label', { class: 'ms-goal' },
        el('span', { class: 'stat-label', title: (defs.stat[h] || {}).d || '' }, A.statName(defs, h)),
        el('input', { type: 'number', min: 0, max: 200, step: 5, inputmode: 'numeric', value: goal[h] || '', placeholder: '—', 'aria-label': 'Objetivo de ' + A.statName(defs, h),
          onchange: (ev) => { const v = Math.max(0, Math.min(200, Math.round(Number(ev.target.value) || 0))); if (v) goal[h] = v; else delete goal[h]; save(); drawPlan(); drawSide(); refreshPieceAlts(); } })));
      const out = el('div', { class: 'ms-plan' });
      planBox = out;
      setTimeout(drawPlan, 0);
      return section('Objetivo de stats', null, [
        el('p', { class: 'muted small' }, 'Poné a cuánto querés llegar en cada stat (máximo 200; pasar 100 da bonus extra). Te digo qué arquetipo buscar en cada pieza y qué mods y ajustes completan.'),
        el('div', { class: 'ms-goals' }, inputs), out]);
    }
    let planBox = null;
    function planInput() {
      const sub = st.sub && getItem(st.sub.id);
      const fragHashes = sub ? sub.so.map((s, i) => (st.sub.sel[i] !== undefined ? st.sub.sel[i] : s.p)) : [];
      const buckets = CAT.ARMOR_SLOTS;
      const free = buckets.map((b) => {
        const gen = A.modSockets(defs, st.cls, b).filter((sk) => sk.general).map((sk) => String(sk.i));
        return A.ENERGY - A.energyOf(defs, Object.entries(st.arm.mods[b] || {}).filter(([i]) => !gen.includes(i)).map(([, h]) => h));
      });
      const locks = buckets.map((b) => (st.arm.roll[b] && st.arm.roll[b].a ? { a: st.arm.roll[b].a, t: st.arm.roll[b].t || 0 } : null));
      return { targets: Object.assign({}, st.arm.goal), fixed: A.fixedStats(defs, fragHashes), free, mods: A.statMods(defs, st.cls), buckets, locks };
    }
    function drawPlan() {
      if (!planBox) return;
      const box = planBox;
      const my = ++planToken;
      const input = planInput();
      if (!Object.keys(input.targets).length) { app.fill(box, el('p', { class: 'muted small' }, 'Sin objetivo de stats todavía.')); return; }
      const key = JSON.stringify(input);
      const done = (res) => { if (my === planToken && box.isConnected) app.fill(box, planView(res, input)); };
      if (planCache.has(key)) { done(planCache.get(key)); return; }
      app.fill(box, el('p', { class: 'muted small' }, 'Calculando…'));
      setTimeout(() => {
        if (my !== planToken) return;
        const res = A.plan(defs, input);
        planCache.set(key, res);
        done(res);
      }, 30);
    }
    function planView(res, input) {
      const SN = (h) => A.statName(defs, h);
      const fixedTxt = Object.entries(input.fixed).filter(([, v]) => v).map(([h, v]) => (v > 0 ? '+' : '') + v + ' ' + SN(Number(h)));
      const table = el('table', { class: 'ms-plan-t' },
        el('thead', null, el('tr', null, ['Pieza', 'Arquetipo', '3.er stat', 'Mod de stat', 'Ajuste'].map((t) => el('th', null, t)))),
        el('tbody', null, res.rows.map((r) => el('tr', null,
          el('td', { 'data-l': 'Pieza' }, (defs.bucket[r.bucket] || {}).n || A.slotEs(defs, r.bucket)),
          el('td', { 'data-l': 'Arquetipo' }, el('strong', null, r.a.n), el('span', { class: 'muted small' }, ' (' + SN(r.a.p) + ' / ' + SN(r.a.s) + ')'), r.locked ? el('span', { class: 'tag ms-roll-tag', title: 'Lo elegiste en la pieza' }, 'tu roll') : null),
          el('td', { 'data-l': '3.er stat' }, input.targets[r.t] || r.lockedT ? SN(r.t) : el('span', { class: 'muted', title: 'Este stat no tiene objetivo: sirve cualquier tercer stat (en los totales se cuenta ' + SN(r.t) + ')' }, 'cualquiera')),
          el('td', { 'data-l': 'Mod de stat' }, r.mod ? '+' + r.mod.val + ' ' + SN(r.mod.stat) : '—'),
          el('td', { 'data-l': 'Ajuste' }, r.tune ? '+5 ' + SN(r.tune.up) + ' / −5 ' + SN(r.tune.down) : '—')))));
      const bars = el('div', { class: 'tc-stats ms-plan-bars' }, A.STATS.map((h) => {
        const v = res.totals[h], tg = input.targets[h] || 0;
        return el('div', { class: 'tc-stat ms-plan-stat' + (tg && v < tg ? ' short' : tg ? ' ok' : '') },
          el('span', { class: 'stat-label' }, SN(h)),
          el('span', { class: 'tc-bar' }, el('span', { class: 'tc-bar-fill', style: { width: Math.max(0, Math.min(100, (v / A.MAX) * 100)) + '%' } }),
            tg ? el('span', { class: 'ms-plan-mark', style: { left: Math.min(100, (tg / A.MAX) * 100) + '%' }, title: 'Objetivo ' + tg }) : null),
          el('span', { class: 'tc-stat-v' }, String(v) + (tg ? (v >= tg ? ' ✔' : ' (faltan ' + (tg - v) + ')') : '')));
      }));
      const applied = res.rows.every((r) => {
        const sk = A.modSockets(defs, st.cls, r.bucket).find((x) => x.general);
        if (!sk) return true;
        const cur = (st.arm.mods[r.bucket] || {})[sk.i];
        return r.mod ? cur === r.mod.h : !cur || !A.statOf(D(cur));
      });
      const hasMods = res.rows.some((r) => r.mod);
      return [
        el('p', { class: 'small ' + (res.ok ? 'ms-plan-ok' : 'tc-error') }, res.ok ? '✔ Se llega a todos los objetivos.' : '✖ No se llega: faltan ' + Object.entries(res.short).map(([h, v]) => v + ' de ' + SN(Number(h))).join(', ') + '. Bajá algún objetivo o liberá energía para mods de stat.'),
        table, bars,
        el('p', { class: 'muted small' }, 'Supone 5 piezas tier 5 con obra maestra (30/25/20 y 5 en el resto). El arquetipo puede ir en cualquier pieza; el mod de stat va donde queda energía. El ajuste (+5/−5) depende del stat ajustado de cada pieza. Los stats sin objetivo dependen del tercer stat que te toque.' + (fixedTxt.length ? ' Incluye lo que suman los fragmentos: ' + fixedTxt.join(', ') + '.' : '')),
        hasMods || !applied ? el('div', { class: 'row' }, el('button', { class: 'btn btn-sm' + (applied ? ' btn-ghost' : ' btn-primary'), disabled: applied, onclick: () => applyStatMods(res) }, applied ? '✔ Mods de stat puestos' : 'Poner estos mods de stat en la armadura')) : null
      ];
    }
    function applyStatMods(res) {
      for (const r of res.rows) {
        const sk = A.modSockets(defs, st.cls, r.bucket).find((x) => x.general);
        if (!sk) continue;
        const sel = st.arm.mods[r.bucket] = st.arm.mods[r.bucket] || {};
        if (r.mod) sel[sk.i] = r.mod.h;
        else if (sel[sk.i] && A.statOf(D(sel[sk.i]))) delete sel[sk.i];
      }
      save(); draw();
      app.toast('Mods de stat puestos.', 'ok');
    }

    /* ---- artefacto: uno de los siete, con un perk en cada ranura (◆ tier 1, ◆◆ hasta tier 2, ◆◆◆ cualquiera) ---- */
    function artSection() {
      const AR = App.d2art;
      const arts = AR.list(defs);
      const art = st.art && AR.byHash(defs, st.art.h);
      const control = select(art ? art.h : '', [['', arts.length ? '— sin artefacto —' : 'No hay artefactos en la biblioteca'], ...arts.map((a) => [a.h, a.n])], (v) => { st.art = v ? { h: Number(v), sel: {} } : null; save(); draw(); }, 'Artefacto');
      if (!art) return section('Artefacto', control, el('p', { class: 'muted small' }, arts.length ? 'Elegí uno de los artefactos: se usa uno por vez, con siete perks.' : 'La biblioteca no trae artefactos: volvé a bajarla.'));
      const used = AR.chosen(defs, st.art);
      const rows = art.slots.map((max, k) => {
        const cur = used.find((c) => c.k === k);
        const key = 'art:' + k;
        const open = expanded.has(key);
        const opts = AR.slotOptions(art, k).filter((h) => !cur || h !== cur.h);
        const set = (h) => () => { if (h) st.art.sel[k] = h; else delete st.art.sel[k]; expanded.delete(key); save(); draw(); };
        const row = [el('span', { class: 'stat-label ms-art-slot', title: 'Toma perks de tier ' + (max === 1 ? '1' : '1 a ' + max) }, (k + 1) + ' ' + '◆'.repeat(max)),
          cur ? UI.chip(defs, cur.p, { active: true, note: 'Tier ' + AR.tierOf(art, cur.h) }) : el('span', { class: 'muted small ms-mod-empty' }, 'vacía'),
          el('button', { type: 'button', class: 'btn btn-ghost btn-sm ms-more', 'aria-expanded': open ? 'true' : 'false', 'aria-label': (open ? 'Cerrar' : 'Elegir') + ' perk de la ranura ' + (k + 1), onclick: () => { if (open) expanded.delete(key); else expanded.add(key); drawBuild(); } }, open ? 'Cerrar' : cur ? 'Cambiar' : 'Elegir (' + opts.length + ')')];
        if (cur) row.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Sacar el perk de la ranura ' + (k + 1), onclick: set(null) }, '✕'));
        if (open) {
          row.push(el('div', { class: 'ms-mod-opts' }, art.tiers.slice(0, max).map((tier, ti) => el('div', { class: 'ms-art-tier' },
            el('span', { class: 'stat-label' }, 'Tier ' + (ti + 1)),
            tier.filter((h) => !cur || h !== cur.h).map((h) => UI.chip(defs, D(h), { onclick: set(h), disabled: used.some((c) => c.h === h), note: used.some((c) => c.h === h) ? 'Ya está en otra ranura' : '' }))))));
        }
        return el('div', { class: 'tc-socket ms-mod' }, row);
      });
      return section('Artefacto', control, [
        el('div', { class: 'ms-item-head' }, el('span', { class: 'tc-icon-wrap' }, UI.icon(art.i, 'tc-icon', art.n)),
          el('div', { class: 'tc-main' }, el('span', { class: 'tc-name' }, art.n), art.fl ? el('span', { class: 'tc-sub ms-art-fl' }, art.fl) : null)),
        el('p', { class: 'muted small' }, 'Se usa un artefacto por vez. Ranuras 1–2: tier 1; 3–5: hasta tier 2; 6–7: cualquier tier. Un perk no se repite. Los artefactos no funcionan en Competitivo ni en Pruebas de Osiris.'),
        ...rows]);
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
        buildsCard(),
        importCard());
    }

    /* ---- resumen de la build (datos que va a usar el diagnóstico) ---- */
    function chosenPlugs() {
      const list = [];
      const add = (slot, item) => {
        if (!slot || !item) return;
        item.so.forEach((s, i) => { const h = slot.sel[i] !== undefined ? slot.sel[i] : s.p; const p = D(h); if (p && p.n && s.vis) list.push(p); });
      };
      add(st.sub, st.sub && getItem(st.sub.id));
      add(st.exo ? { sel: {} } : null, getItem(st.exo));
      (st.w || []).forEach((w) => add(w, w && getItem(w.id)));
      for (const a of A.activeSets(defs, st.cls, armSets())) for (const pk of a.active) list.push(pk.p);
      for (const sel of Object.values(st.arm.mods || {})) for (const h of Object.values(sel || {})) { const p = D(h); if (p && p.n && !A.isEmptyPlug(p) && !A.statOf(p)) list.push(p); }
      for (const c of App.d2art.chosen(defs, st.art)) if (c.p && c.p.n) list.push(c.p);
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
      const where = 'todo el juego';
      let found = [];
      const show = (searching, pct) => {
        found.sort((a, b) => b.gain - a.gain);
        list.replaceChildren(...found.slice(0, 6).map(sugItem));
        status.textContent = searching ? 'Buscando ' + (found.length ? 'también ' : '') + 'en ' + where + '…' + (pct ? ' ' + pct + '%' : '')
          : found.length ? 'Con todo lo que hay en el juego (cada arma con los perks que pueden salir).' : 'No encontré cambios que mejoren esta build para este objetivo.';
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
        (sg.type === 'weapon' || sg.type === 'exo') && CAT.source(defs, sg.id.slice(2)) ? el('div', { class: 'muted small ms-sug-where' }, 'Fuente: ' + CAT.source(defs, sg.id.slice(2))) : null,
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
        const s = getItem(st.sub.id).so[sg.i];
        if (s && s.p === sg.h) delete st.sub.sel[sg.i]; else st.sub.sel[sg.i] = sg.h;
      } else if (sg.type === 'exo') st.exo = sg.id;
      else if (sg.type === 'weapon') { st.w = st.w || [null, null, null]; st.w[sg.k] = { id: sg.id, sel: Object.assign({}, sg.sel) }; }
      else if (sg.type === 'set') st.arm.set[sg.b] = sg.h;
      else if (sg.type === 'sets') Object.assign(st.arm.set, sg.map);
      else if (sg.type === 'mod') st.arm.mods[sg.b] = Object.assign({}, st.arm.mods[sg.b] || {}, { [sg.i]: sg.h });
      else if (sg.type === 'art') { if (sg.h) st.art.sel[sg.k] = sg.h; else delete st.art.sel[sg.k]; }
      else if (sg.type === 'artifact') st.art = { h: sg.h, sel: Object.assign({}, sg.sel) };
    }

    /* ---- entradas del diagnóstico y de la búsqueda ---- */
    function buildInput(cur) {
      const ref = (slot) => { const it = slot && getItem(slot.id); return it ? { item: it, sel: Object.assign({}, slot.sel || {}) } : null; };
      const sub = st.sub && getItem(st.sub.id);
      return {
        defs,
        build: { sub: sub ? { item: sub, sel: Object.assign({}, st.sub.sel || {}) } : null, exo: getItem(st.exo) ? { item: getItem(st.exo), sel: {} } : null, w: (st.w || [null, null, null]).map(ref),
          arm: { cls: st.cls, exoBucket: exoBucket(), goal: Object.assign({}, st.arm.goal), set: armSets(), mods: Object.fromEntries(Object.entries(st.arm.mods || {}).map(([b, x]) => [b, Object.assign({}, x)])) },
          art: st.art ? { h: st.art.h, sel: Object.assign({}, st.art.sel || {}) } : null },
        obj: { k: Object.assign({}, st.obj.k), info: cur ? cur.info : null },
        nums: (App.d2comp.cached() || {}).perks || null
      };
    }

    function searchInput(cur) {
      const input = buildInput(cur);
      const norm = App.d2kb.norm;
      input.exoCands = CAT.exotics(defs, st.cls).map((h) => CAT.virtual(defs, h));
      input.candidates = CAT.WEAPON_SLOTS.map((b) => CAT.weapons(defs, b).map((h) => CAT.virtual(defs, h)));
      // en cada arma solo se prueban los perks que el diagnóstico sabe evaluar: los demás no cambian el puntaje
      // mods de armadura: solo los que piden un arma, elemento o munición, o que hacen algo que el diagnóstico reconoce
      input.armUseful = (h) => { const p = D(h); if (!p) return false; const r = App.d2eval.armInfo(p), pr = App.d2eval.profile(p); return !!(r.eff.length || r.types.length || r.elem || r.ammo || r.scale || pr.known || pr.mentions.length || pr.grantsRadiant || pr.appliesWeaken); };
      input.artUseful = (h) => { const p = D(h); if (!p) return false; const r = App.d2eval.armInfo(p), pr = App.d2eval.profile(p); return !!(r.eff.length || r.types.length || r.elem || r.ammo || r.scale || r.subReq.length || r.champ.length || pr.known || pr.mentions.length || pr.grantsRadiant || pr.appliesWeaken); };
      input.artCands = App.d2art.list(defs);
      input.useful = (h) => { const p = D(h); if (!p) return false; const pr = App.d2eval.profile(p); return pr.known || pr.detected || !!(input.nums && p.en && input.nums[norm(p.en)]); };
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
      const record = (sg) => { applyToState(sg); steps.push({ text: sg.text, gain: sg.gain }); };
      // primero los cambios baratos (perks, aspectos y fragmentos, exótico, sets y mods); cuando no queda ninguno, se busca un arma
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
        el('ol', { class: 'ms-opt-steps' }, lastOpt.steps.map((s) => el('li', null, s.text + ' (+' + s.gain + ')'))));
    }

    /* ---- builds guardadas ---- */
    function buildsCard() {
      const open = openId && builds.find((b) => b.id === openId);
      const dirty = open && !sameMesa(st, open.st);
      const setOpen = (id) => { openId = id; store.set('buildOpen', id); };
      const loadBuild = (b) => {
        Object.keys(st).forEach((k) => delete st[k]);
        Object.assign(st, normalize(JSON.parse(JSON.stringify(b.st))));
        setOpen(b.id); pendingLoad = null;
        expanded.clear(); pickerOpen.clear();
        save(); draw(); app.toast('Build cargada: ' + b.n, 'ok');
      };
      const overwrite = () => {
        if (!open) return;
        open.st = JSON.parse(JSON.stringify(st)); open.at = Date.now();
        store.set('builds', builds); app.toast('Build sobrescrita: ' + open.n, 'ok');
      };
      const name = el('input', { type: 'text', placeholder: open ? 'Nombre para guardarla como nueva' : 'Nombre (ej: Dualidad – daño al jefe)', 'aria-label': 'Nombre de la build', maxlength: 60 });
      const doSave = () => {
        const n = name.value.trim() || 'Build ' + (builds.length + 1);
        const same = builds.find((b) => b.n === n);
        if (same) { same.st = JSON.parse(JSON.stringify(st)); same.at = Date.now(); builds = [same, ...builds.filter((b) => b !== same)]; setOpen(same.id); }
        else { const nb = { id: app.uid(), n, at: Date.now(), st: JSON.parse(JSON.stringify(st)) }; builds.unshift(nb); setOpen(nb.id); }
        store.set('builds', builds); app.toast((same ? 'Build sobrescrita: ' : 'Build guardada: ') + n, 'ok'); drawSide();
      };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
      const status = open ? el('div', { class: 'ms-open' + (dirty ? ' dirty' : '') },
        el('div', { class: 'small' }, 'Abierta: ', el('strong', null, open.n), dirty ? el('span', { class: 'ms-open-tag' }, ' · cambios sin guardar') : el('span', { class: 'muted' }, ' · sin cambios')),
        dirty ? el('div', { class: 'row' },
          el('button', { class: 'btn btn-sm btn-primary', onclick: () => { overwrite(); drawSide(); } }, '💾 Sobrescribir «' + open.n + '»'),
          el('button', { class: 'btn btn-sm btn-ghost', title: 'Vuelve a como estaba guardada', onclick: () => loadBuild(open) }, '↶ Descartar cambios')) : null) : null;
      const pend = pendingLoad && builds.find((b) => b.id === pendingLoad);
      const confirm = pend && open ? el('div', { class: 'ms-open dirty', role: 'alert' },
        el('p', { class: 'small' }, '«' + open.n + '» tiene cambios sin guardar. ¿Qué hacés antes de cargar «' + pend.n + '»?'),
        el('div', { class: 'row' },
          el('button', { class: 'btn btn-sm btn-primary', onclick: () => { overwrite(); loadBuild(pend); } }, 'Sobrescribir y cargar'),
          el('button', { class: 'btn btn-sm', onclick: () => loadBuild(pend) }, 'Cargar sin guardar'),
          el('button', { class: 'btn btn-sm btn-ghost', onclick: () => { pendingLoad = null; drawSide(); } }, 'Cancelar'))) : null;
      return el('div', { class: 'card ms-sec' },
        el('h3', null, 'Builds guardadas'),
        status, confirm,
        el('div', { class: 'row ms-save' }, name, el('button', { class: 'btn btn-sm', onclick: doSave }, open ? 'Guardar como nueva' : 'Guardar')),
        builds.length ? el('ul', { class: 'ms-builds' }, builds.map((b) => el('li', { class: b.id === openId ? 'on' : null },
          el('span', { class: 'ms-build-n' }, b.n, b.id === openId ? el('span', { class: 'tag ms-open-mark' }, 'abierta') : null),
          el('button', { class: 'btn btn-ghost btn-sm', disabled: b.id === openId, onclick: () => {
            if (dirty) { pendingLoad = b.id; drawSide(); return; }
            loadBuild(b);
          } }, b.id === openId ? 'Abierta' : 'Cargar'),
          el('button', { class: 'btn btn-ghost btn-sm btn-danger', 'aria-label': 'Borrar ' + b.n, onclick: () => { builds = builds.filter((x) => x.id !== b.id); store.set('builds', builds); if (b.id === openId) setOpen(null); drawSide(); } }, '✕'))))
          : el('p', { class: 'muted small' }, 'Todavía no guardaste ninguna. Quedan en este navegador y viajan en "Exportar datos".'),
        missingNote());
    }

    /* ---- importar una build: link de DIM (exacto) o texto copiado de Mobalytics u otra página (por nombres) ---- */
    let impText = '', impRes = null, impBusy = false, impErr = null, impPrev = null;
    function importCard() {
      const ta = el('textarea', { class: 'ms-imp-ta', rows: 3, 'aria-label': 'Build a importar', placeholder: 'Pegá un link de DIM (dim.gg/…) o el texto de una build (en Mobalytics: seleccioná toda la página y copiá)', oninput: (ev) => { impText = ev.target.value; } });
      ta.value = impText;
      const analyze = async () => {
        impText = ta.value; impErr = null; impRes = null;
        const d = App.d2imp.detect(impText);
        try {
          if (d.kind === 'empty') impErr = 'Pegá primero un link o el texto de la build.';
          else if (d.kind === 'moba-url') impErr = 'La herramienta no puede leer páginas de Mobalytics directamente. Abrí la build y copiá su link de DIM (si lo trae), o seleccioná toda la página (Ctrl+A), copiala y pegala acá.';
          else if (d.kind === 'other-url') impErr = 'Ese link no es de DIM. Pegá un link de DIM o el texto de la build.';
          else if (d.kind === 'bad') impErr = d.why;
          else if (d.kind === 'dimgg') { impBusy = true; drawSide(); impRes = App.d2imp.fromDim(defs, await App.d2imp.fetchShare(d.id)); }
          else if (d.kind === 'dimurl') impRes = App.d2imp.fromDim(defs, d.loadout);
          else impRes = App.d2imp.fromText(defs, d.text);
        } catch (e) { impErr = e.message || String(e); }
        impBusy = false;
        drawSide();
      };
      const load = () => {
        impPrev = JSON.parse(JSON.stringify(st));
        const keepObj = st.obj;
        Object.keys(st).forEach((k) => delete st[k]);
        Object.assign(st, normalize(Object.assign(JSON.parse(JSON.stringify(impRes.st)), { obj: keepObj })));
        openId = null; store.set('buildOpen', null);
        const n = impRes.name;
        impRes = null; impText = '';
        expanded.clear(); pickerOpen.clear();
        save(); draw();
        app.toast('Build importada' + (n ? ': ' + n : '') + '. El diagnóstico ya la está analizando.', 'ok');
      };
      const undo = () => { Object.keys(st).forEach((k) => delete st[k]); Object.assign(st, normalize(impPrev)); impPrev = null; save(); draw(); app.toast('Volviste a la mesa anterior.', 'ok'); };
      const r = impRes;
      return el('div', { class: 'card ms-sec ms-imp' },
        el('h3', null, '📥 Importar build'),
        el('p', { class: 'muted small' }, 'Con un link de DIM llega exacta (muchas builds de Mobalytics y de guías traen uno). Del texto copiado de una página se reconocen los nombres, en inglés o en español.'),
        ta,
        el('div', { class: 'row' },
          el('button', { class: 'btn btn-sm btn-primary', disabled: impBusy, onclick: analyze }, impBusy ? 'Leyendo…' : 'Analizar'),
          impPrev ? el('button', { class: 'btn btn-sm btn-ghost', onclick: undo }, '↶ Deshacer la importación') : null),
        impErr ? el('p', { class: 'small tc-error', role: 'alert' }, impErr) : null,
        r ? el('div', { class: 'ms-imp-res' },
          el('p', { class: 'small' }, el('strong', null, (r.name ? '«' + r.name + '»' : 'Build') + ' · desde ' + r.source)),
          r.found.length ? el('ul', { class: 'ms-imp-list small' }, r.found.map((t) => el('li', null, '✔ ' + t))) : null,
          r.missing.length ? el('ul', { class: 'ms-imp-list small warn' }, r.missing.map((t) => el('li', null, '⚠ ' + t))) : null,
          (r.unknown || []).length ? el('p', { class: 'muted small' }, 'No reconocí: ' + r.unknown.join(', ') + '.') : null,
          r.notes.map((t) => el('p', { class: 'muted small' }, t)),
          r.found.length ? el('div', { class: 'row' },
            el('button', { class: 'btn btn-sm btn-primary', onclick: load }, 'Cargar en la mesa'),
            el('button', { class: 'btn btn-sm btn-ghost', onclick: () => { impRes = null; drawSide(); } }, 'Cancelar'),
            el('span', { class: 'muted small' }, 'Reemplaza la mesa actual (el objetivo de actividad y rol se mantiene).')) : null) : null);
    }

    // si una build guardada usa ítems que ya no están (desarmados o borrados), se avisa
    function missingNote() {
      const ids = [st.sub && st.sub.id, st.exo, ...(st.w || []).map((w) => w && w.id)].filter(Boolean);
      const gone = ids.filter((id) => !getItem(id)).length;
      return gone ? el('p', { class: 'small tc-error' }, gone + (gone === 1 ? ' ítem' : ' ítems') + ' de esta build ya no está en la biblioteca del juego.') : null;
    }

    function draw() { drawBuild(); drawSide(); }
    draw();
    // números de la comunidad: se cargan en segundo plano y, cuando llegan, se recalcula todo
    const offComp = App.on('d2:comp', () => { compErr = null; draw(); });
    if (!App.d2comp.cached()) App.d2comp.load(defs).catch((e) => { compErr = e.message || String(e); drawSide(); });
    return () => { offComp(); sugToken++; optRun++; };
  }

  App.d2mesa = { render, readMods, groups, migrate, use, useSet, useArt };
})();
