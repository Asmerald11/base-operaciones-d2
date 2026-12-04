/* =========================================================
   Farmeo — elegís qué querés conseguir y te dice dónde sale y cómo farmearlo
   - De la base de datos del juego (la misma biblioteca de Theorycrafting): de dónde sale cada ítem, la actividad
     (raid o mazmorra) con sus campeones y modificadores, y si está destacada esta semana (hitos públicos de Bungie).
   - De las guías escritas (juego/core/farmeo-guia.js): la mejor forma de farmear cada tipo de fuente, qué tier da cada
     cosa, y los eventos públicos del destino con cómo hacerlos heroicos.
   - Tu lista de farmeo y los 🎯 objetivos de la mesa de Theorycrafting.
   ========================================================= */
App.register({
  id: 'farmeo',
  name: 'Farmeo',
  icon: '🗺️',
  description: 'Elegí un ítem objetivo: dónde sale, la mejor forma de farmearlo y los eventos públicos con cómo hacerlos heroicos',
  order: 16,

  render(container, { store, app }) {
    const el = app.el;
    const B = App.bungie, CAT = App.d2cat, UI = App.d2ui, F = App.d2farm, A = App.d2arm;
    const norm = (s) => App.d2kb.norm(s);
    const tcStore = App.store('theorycrafting');
    let defs = null, index = null, q = '', busy = false, err = null, milestones = null, msErr = null;
    let sel = store.get('sel', null);           // { k: 'w' | 'exo' | 'set', h | n }
    let lista = store.get('lista', []);
    const saveLista = () => store.set('lista', lista);

    const head = el('div', { class: 'card fm-head' });
    const left = el('div', { class: 'fm-left' });
    const right = el('div', { class: 'fm-right' });
    container.append(head, el('div', { class: 'fm-grid' }, left, right));

    /* ---------- biblioteca ---------- */
    function drawHead() {
      app.fill(head,
        el('h2', null, '🗺️ Farmeo'),
        el('p', { class: 'muted small' }, 'Elegí lo que querés conseguir: te digo de dónde sale, la mejor forma de farmearlo y, si es de un destino, los eventos públicos con cómo hacerlos heroicos.'),
        !defs ? el('div', { class: 'row' },
          el('span', { class: 'small' }, busy ? 'Bajando la biblioteca del juego…' : B.stale() ? 'Hay que volver a bajar la biblioteca del juego.' : 'Hace falta la biblioteca del juego (la misma de Theorycrafting).'),
          el('button', { class: 'btn btn-sm btn-primary', disabled: busy, onclick: download }, busy ? 'Bajando…' : '⬇ Bajar la biblioteca')) : null,
        err ? el('p', { class: 'small tc-error', role: 'alert' }, err) : null);
    }
    async function download() {
      busy = true; err = null; drawHead();
      try { setDefs(await B.ensureDefs(false)); } catch (e) { err = e.message || String(e); }
      busy = false; drawHead();
    }
    function setDefs(m) {
      defs = m && m.defs; index = null;
      drawHead(); drawLeft(); drawRight();
    }

    /* ---------- índice de lo que se puede buscar ---------- */
    function prepare() {
      const out = [];
      const add = (k, h, d, extra) => out.push(Object.assign({ k, h: +h, d, q: norm([d.n, d.en || '', d.tn || ''].join(' ')) }, extra || {}));
      for (const b of CAT.WEAPON_SLOTS) for (const h of CAT.weapons(defs, b)) add('w', h, defs.item[h]);
      for (const c of [0, 1, 2]) for (const h of CAT.exotics(defs, c)) add('exo', h, defs.item[h]);
      const sets = new Map();
      for (const c of [0, 1, 2]) {
        for (const s of A.sets(defs, c)) {
          if (sets.has(s.n)) { sets.get(s.n).cls.push(c); continue; }
          const first = Object.values(s.slots)[0];
          sets.set(s.n, { k: 'set', n: s.n, h: first, set: s, cls: [c], d: { n: s.n, i: s.i || (defs.item[first] || {}).i, tn: 'Set de armadura', tier: 5 }, q: norm(s.n) });
        }
      }
      out.push(...sets.values());
      index = out;
    }
    const findEntry = (ref) => {
      if (!ref || !index) return null;
      return index.find((e) => e.k === ref.k && (ref.k === 'set' ? e.n === ref.n : e.h === Number(ref.h))) || null;
    };
    const refOf = (e) => (e.k === 'set' ? { k: 'set', n: e.n } : { k: e.k, h: e.h });
    const same = (a, b) => a && b && a.k === b.k && (a.k === 'set' ? a.n === b.n : Number(a.h) === Number(b.h));

    /* ---------- columna izquierda: buscar, objetivos de la mesa y mi lista ---------- */
    function row(e, extra) {
      const on = same(sel, refOf(e));
      return el('button', { class: 'fm-row' + (on ? ' on' : ''), onclick: () => { sel = refOf(e); store.set('sel', sel); drawLeft(); drawRight(); } },
        el('span', { class: 'tc-icon-wrap' }, UI.icon(e.d.i, 'tc-icon', e.d.n)),
        el('span', { class: 'tc-main' },
          el('span', { class: 'tc-name' }, e.d.n),
          el('span', { class: 'tc-sub' }, [e.k === 'set' ? 'Set de armadura · ' + e.cls.map((c) => CAT.CLASS_ES[c]).join(', ') : e.d.tn, CAT.source(defs, e.h)].filter(Boolean).join(' · ')),
          extra || null));
    }
    function mesaTargets() {
      const m = tcStore.get('mesa', null);
      if (!m) return [];
      const out = [];
      for (const t of m.tgt || []) if (t && t.id) { const h = Number(String(t.id).replace(/^v:/, '')); const e = index.find((x) => x.k === 'w' && x.h === h); if (e) out.push(e); }
      for (const [b, t] of Object.entries((m.arm && m.arm.tgt) || {})) {
        if (!t || !t.set) continue;
        if (String(t.set).startsWith('exo:')) { const h = Number(String(t.set).slice(4).replace(/^v:/, '')); const e = index.find((x) => x.k === 'exo' && x.h === h); if (e) out.push(e); }
        else {
          const s = A.setByHash(defs, m.cls || 0, t.set);
          const e = s && index.find((x) => x.k === 'set' && x.n === s.n);
          if (e && !out.includes(e)) out.push(Object.assign(Object.create(e), { slotB: Number(b) }));
        }
      }
      return out;
    }
    function drawLeft() {
      if (!defs) { app.fill(left, null); return; }
      if (!index) prepare();
      const input = el('input', { type: 'search', class: 'fm-search', placeholder: 'Buscar arma, exótico o set de armadura', 'aria-label': 'Buscar ítem objetivo', value: q,
        oninput: (ev) => { q = ev.target.value; drawResults(); } });
      const results = el('div', { class: 'fm-results' });
      const drawResults = () => {
        const terms = norm(q).split(' ').filter(Boolean);
        if (!terms.length) { app.fill(results, null); return; }
        const hits = index.filter((e) => terms.every((t) => e.q.includes(t))).slice(0, 25);
        app.fill(results, hits.length ? hits.map((e) => row(e)) : el('p', { class: 'muted small' }, 'Nada con ese nombre.'));
      };
      drawResults();
      const tg = mesaTargets();
      const mine = lista.map((r) => ({ r, e: findEntry(r) })).filter((x) => x.e);
      app.fill(left,
        el('div', { class: 'card fm-sec' }, el('h3', null, 'Ítem objetivo'), input, results),
        el('div', { class: 'card fm-sec' }, el('h3', null, '🎯 Objetivos de la mesa'),
          tg.length ? tg.map((e) => row(e, e.slotB ? el('span', { class: 'tc-sub' }, 'Pieza: ' + ((defs.bucket[e.slotB] || {}).n || '')) : null))
            : el('p', { class: 'muted small' }, 'Cuando marques armas o piezas con 🎯 en la mesa de Theorycrafting, aparecen acá.')),
        el('div', { class: 'card fm-sec' }, el('h3', null, '📋 Mi lista de farmeo'),
          mine.length ? mine.map(({ r, e }) => el('div', { class: 'fm-li' + (r.done ? ' done' : '') },
            row(e),
            el('div', { class: 'row fm-li-btns' },
              el('button', { class: 'btn btn-ghost btn-sm', 'aria-pressed': r.done ? 'true' : 'false', onclick: () => { r.done = !r.done; saveLista(); drawLeft(); } }, r.done ? '✔ Conseguido' : 'Marcar conseguido'),
              el('button', { class: 'btn btn-ghost btn-sm btn-danger', 'aria-label': 'Sacar de la lista', onclick: () => { lista = lista.filter((x) => x !== r); saveLista(); drawLeft(); drawRight(); } }, '✕'))))
            : el('p', { class: 'muted small' }, 'Agregá lo que estás buscando con "＋ Agregar a mi lista".')));
      const inp = left.querySelector('.fm-search');
      if (inp && document.activeElement === document.body && q) inp.focus();
    }

    /* ---------- hitos públicos de Bungie: qué raids y mazmorras están destacadas esta semana ---------- */
    async function loadMilestones() {
      if (milestones || msErr === 'busy') return;
      msErr = 'busy';
      try {
        const r = await B.api('/Destiny2/Milestones/');
        const hs = new Set();
        for (const m of Object.values(r || {})) for (const a of m.activities || []) if (a.activityHash) hs.add(String(a.activityHash));
        milestones = hs; msErr = null;
      } catch (e) { msErr = e.message || String(e); }
      drawRight();
    }

    /* ---------- detalle del ítem elegido ---------- */
    function drawRight() {
      if (!defs) { app.fill(right, null); return; }
      if (!index) prepare();
      const e = findEntry(sel);
      if (!e) { app.fill(right, el('div', { class: 'card fm-sec' }, el('p', { class: 'muted' }, 'Buscá un ítem o elegí uno de tus objetivos.'))); return; }
      const d = e.d;
      const src = CAT.source(defs, e.h);
      const groups = App.d2mesa.groups(defs);
      const act = src ? groups.find((g) => norm(src).includes(norm(g.n))) : null;
      const { cat, dest } = F.classify(src, act ? (act.mode === 'raid' ? 'raid' : 'dungeon') : '');
      const inList = lista.find((r) => same(r, refOf(e)));
      const links = e.k !== 'set' ? [el('a', { class: 'btn btn-ghost btn-sm', href: 'https://www.light.gg/db/items/' + e.h + '/', target: '_blank', rel: 'noopener' }, 'light.gg ↗')] : [];

      const parts = [];
      parts.push(el('div', { class: 'card fm-sec fm-item' },
        el('div', { class: 'fm-item-head' },
          el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n)),
          el('div', { class: 'tc-main' }, el('span', { class: 'tc-name' }, d.n),
            el('span', { class: 'tc-sub' }, e.k === 'set' ? 'Set de armadura · ' + e.cls.map((c) => CAT.CLASS_ES[c]).join(', ') : [d.tn, d.tier === 6 ? 'Exótico' : 'Legendario', e.k === 'exo' ? CAT.CLASS_ES[d.cls] : ''].filter(Boolean).join(' · '))),
          el('div', { class: 'row' },
            inList ? el('span', { class: 'tag' }, inList.done ? '✔ Conseguido' : 'En tu lista')
              : el('button', { class: 'btn btn-sm btn-primary', onclick: () => { lista.unshift(Object.assign(refOf(e), { done: false, at: Date.now() })); saveLista(); drawLeft(); drawRight(); app.toast(d.n + ' en tu lista de farmeo.', 'ok'); } }, '＋ Agregar a mi lista'),
            ...links)),
        e.k === 'set' ? setBonus(e) : null));

      // dónde sale
      const where = [];
      where.push(el('li', null, el('strong', null, 'Fuente: '), src || 'la base de datos del juego no dice de dónde sale.'));
      if (cat) where.push(el('li', null, el('strong', null, 'Tipo: '), cat.n + (dest && cat.id !== 'destination' ? ' · ' + dest.n : '')));
      if (dest && cat && cat.id === 'destination') where.push(el('li', null, el('strong', null, 'Destino: '), dest.n));
      if (act) {
        const varH = act.vars.map((v) => String(v.h));
        let feat;
        if (milestones) feat = varH.some((h) => milestones.has(h)) ? el('span', { class: 'fm-ok' }, '✔ Destacada esta semana (según los hitos de Bungie)') : el('span', { class: 'muted' }, 'No figura entre las destacadas de esta semana en los hitos de Bungie: revisalo en el Director.');
        else if (msErr && msErr !== 'busy') feat = el('span', { class: 'muted' }, 'No pude consultar las destacadas de esta semana: revisalo en el Director.');
        else { feat = el('span', { class: 'muted' }, 'Consultando si está destacada esta semana…'); setTimeout(loadMilestones, 0); }
        const info = App.d2mesa.readMods(defs, defs.act[act.vars[act.vars.length - 1].h]);
        const a0 = defs.act[act.vars[0].h];
        where.push(el('li', null, el('strong', null, act.mode === 'raid' ? 'Raid: ' : 'Mazmorra: '), act.n + ' (' + act.vars.map((v) => v.n.replace(act.n, '').replace(/^[:\s]+/, '') || 'Estándar').join(', ') + ')'));
        where.push(el('li', null, feat));
        if (info.champs.length) where.push(el('li', null, el('strong', null, 'Campeones posibles: '), info.champs.map((c) => ({ barrier: 'Barrera', overload: 'Sobrecarga', unstoppable: 'Imparables' }[c] || c)).join(', ')));
        if (a0 && a0.img) where.unshift(el('li', { class: 'fm-img' }, el('img', { src: B.img(a0.img), alt: '', loading: 'lazy' })));
      }
      parts.push(el('div', { class: 'card fm-sec' }, el('h3', null, '📍 Dónde sale'), el('ul', { class: 'fm-facts' }, where)));

      // cómo farmearlo
      if (cat) {
        parts.push(el('div', { class: 'card fm-sec' },
          el('h3', null, '🧭 Cómo farmearlo'),
          cat.dudoso ? el('p', { class: 'small fm-warn' }, '⚠ Esta parte depende de cómo quedó cada temporada o evento después de la 9.7.0: puede variar según el ítem.') : null,
          el('ol', { class: 'fm-steps' }, [
            e.k === 'w' && d.tier !== 6 && cat.attune ? el('li', null, el('strong', null, 'Sintonizalo: '), 'desde el inventario (Accesorios) elegí ' + d.n + ' para esa actividad. Así sale mucho más seguido.') : null,
            ...cat.pasos.map((p) => el('li', null, p))
          ].filter(Boolean)),
          sources(cat.src)));
      } else {
        parts.push(el('div', { class: 'card fm-sec' }, el('h3', null, '🧭 Cómo farmearlo'),
          el('p', { class: 'small' }, src ? 'No tengo una guía para este tipo de fuente todavía. Mirá la página del ítem en light.gg y las reglas generales de abajo.' : 'Sin fuente en la base de datos: mirá la página del ítem en light.gg.')));
      }

      // eventos públicos del destino
      if (dest) {
        const evs = F.eventsIn(dest.id);
        parts.push(el('div', { class: 'card fm-sec' },
          el('h3', null, '🎪 Eventos públicos en ' + dest.n),
          evs.length ? [
            el('p', { class: 'muted small' }, 'Terminarlo da tier 3 (con chance de 4 o 5); heroico, tier 4 (con chance de 5). Con el destino Distorsionado, un tier más. El temporizador del próximo evento se ve en el mapa del destino.'),
            ...evs.map((ev) => el('details', { class: 'fm-ev' },
              el('summary', null, el('strong', null, ev.es), ' · ', el('span', { class: 'muted' }, ev.n), ev.dudoso ? el('span', { class: 'fm-warn small' }, ' ⚠') : null),
              el('p', { class: 'small' }, el('strong', null, 'Objetivo: '), ev.obj),
              el('div', { class: 'small' }, el('strong', null, 'Cómo hacerlo heroico:')),
              el('ol', { class: 'fm-steps small' }, ev.heroico.map((s) => el('li', null, s))),
              ev.tip ? el('p', { class: 'small muted' }, '💡 ' + ev.tip) : null,
              ev.d.length > 1 ? el('p', { class: 'small muted' }, 'También en: ' + ev.d.filter((x) => x !== dest.id).map(F.destName).join(', ')) : null)),
            sources(['eventos'])
          ] : el('p', { class: 'muted small' }, 'No tengo eventos públicos cargados para este destino. Revisá el mapa del destino en el juego.')));
      }

      // reglas generales
      parts.push(el('details', { class: 'card fm-sec' },
        el('summary', null, el('strong', null, '📘 Reglas generales del botín')),
        el('ul', { class: 'fm-facts' }, F.GENERAL.map((g) => el('li', null, el('strong', null, g.t + ': '), g.d))),
        sources(['notas']),
        el('p', { class: 'muted small' }, 'Revisado con: ' + F.revisado + '. Si algo no coincide con el juego, avisame y lo corrijo.')));
      app.fill(right, parts);
    }
    function setBonus(e) {
      return el('ul', { class: 'fm-facts small' }, e.set.perks.map((pk) => el('li', null, el('strong', null, pk.count + ' piezas · ' + ((pk.p && pk.p.n) || '?')), pk.p && pk.p.d ? ' — ' + pk.p.d : '')));
    }
    function sources(keys) {
      const l = (keys || []).map((k) => F.SRC[k]).filter(Boolean);
      return l.length ? el('p', { class: 'muted small fm-src' }, 'Fuente: ', ...l.flatMap((s, i) => [i ? ' · ' : '', el('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.n)])) : null;
    }

    drawHead();
    B.defs().then((m) => { if (m) setDefs(m); else drawHead(); }).catch(() => drawHead());
    const off = App.on('d2:lib', (s) => { if (s.step === 'end') B.defs().then((m) => m && setDefs(m)); });
    return () => { if (typeof off === 'function') off(); };
  }
});
