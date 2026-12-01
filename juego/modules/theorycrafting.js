/* =========================================================
   Theorycrafting — tu inventario de Destiny 2 dentro de la herramienta
   Conectás con Bungie, sincronizás, y queda una copia de tus armas y armaduras con sus perks,
   mods y stats reales para filtrar, comparar y (más adelante) armar builds. Solo lectura.
   ========================================================= */
App.register({
  id: 'theorycrafting',
  name: 'Theorycrafting',
  icon: '🧪',
  description: 'Tu inventario de Bungie: armas y armaduras con perks y stats, para comparar y armar builds',
  order: 15,

  render(container, { store, app }) {
    const el = app.el;
    const B = App.bungie, INV = App.d2inv;
    const PAGE = 60;
    const CAT_WEAPON_PERKS = 4241085061, CAT_INTRINSIC = 3956125808;
    const TIER_ES = { 6: 'Exótica', 5: 'Legendaria', 4: 'Rara', 3: 'Poco común', 2: 'Común' };

    const st = Object.assign({ tab: 'armas', fA: {}, fR: {}, sortA: 'pw', sortR: 'pw' }, store.get('state', {}));
    const saveSt = () => store.set('state', { tab: st.tab, fA: st.fA, fR: st.fR, sortA: st.sortA, sortR: st.sortR });
    let defs = null, inv = null, shown = PAGE, open = null, progress = null, error = B.takeError();
    let index = null;   // ítems ya preparados para mostrar y buscar

    const head = el('div', { class: 'card tc-head' });
    const body = el('div', { class: 'tc-body' });
    container.append(head, body);

    /* ---------- Utilidades ---------- */
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const D = (h) => defs && defs.item[h];
    const icon = (path, cls, alt) => {
      if (!path) return el('span', { class: cls + ' tc-noimg' });
      const img = el('img', { class: cls, src: B.img(path), alt: alt || '', loading: 'lazy', decoding: 'async' });
      img.addEventListener('load', () => App.sources.image('bungie-img', 'Íconos de Bungie', B.BASE, true), { once: true });
      img.addEventListener('error', () => { img.classList.add('tc-broken'); App.sources.image('bungie-img', 'Íconos de Bungie', B.BASE, false); }, { once: true });
      return img;
    };
    const charOf = (id) => inv && inv.chars.find((c) => c.id === id);
    const locLabel = (it) => {
      if (it.loc === 'vault') return 'Bóveda';
      const c = charOf(it.loc);
      let s = c ? (INV.CLASS_ES[c.cls] || 'Personaje') : 'Personaje';
      if (it.eq) s += ' (equipada)';
      if (it.bk === INV.POSTMASTER) s += ' · ' + ((defs.bucket[INV.POSTMASTER] || {}).n || 'Correo');
      return s;
    };
    const statName = (h) => (defs.stat[h] || {}).n || '';
    const fmtStat = (v) => (v > 0 ? '+' : '') + v;
    const plugTitle = (p) => [p.n, p.d, (p.inv || []).filter((s) => statName(s[0])).map((s) => fmtStat(s[1]) + ' ' + statName(s[0]) + (s[2] ? ' (con condición)' : '')).join(' · ')].filter(Boolean).join('\n');

    /* ---------- Preparar el índice ---------- */
    function prepare() {
      index = { armas: [], armaduras: [] };
      for (const it of inv.items) {
        const d = D(it.h);
        if (!d) continue;
        const plugs = [];
        for (const s of it.so) {
          for (const h of [s.p, ...s.opts]) { const p = D(h); if (p && p.n) plugs.push(p.n); }
        }
        const e = { it, d, total: 0, q: norm([d.n, d.tn, ...plugs].join(' ')) };
        if (d.t === 2) {
          e.total = Object.values(it.stats).reduce((a, b) => a + b, 0);
          index.armaduras.push(e);
        } else index.armas.push(e);
      }
    }

    function perkSummary(e) {
      const sc = e.d.sc || [];
      const cat = sc.find((c) => c[0] === CAT_WEAPON_PERKS);
      const idxs = cat ? cat[1] : e.it.so.map((s, i) => (s.opts.length > 1 ? i : -1)).filter((i) => i >= 0);
      return idxs.map((i) => e.it.so[i] && D(e.it.so[i].p)).filter((p) => p && p.n).map((p) => p.n);
    }
    function intrinsic(e) {
      const cat = (e.d.sc || []).find((c) => c[0] === CAT_INTRINSIC);
      const p = cat && cat[1].length && e.it.so[cat[1][0]] && D(e.it.so[cat[1][0]].p);
      return p && p.n;
    }

    /* ---------- Encabezado: conexión y sincronización ---------- */
    function drawHead() {
      if (!B.configured()) {
        app.fill(head,
          el('h2', null, 'Conectar con Bungie'),
          el('p', { class: 'muted' }, 'Para leer tu inventario, la herramienta necesita una aplicación registrada en bungie.net. Cuando esté, se completan ',
            el('code', null, 'apiKey'), ' y ', el('code', null, 'clientId'), ' en ', el('code', null, 'juego/juego.js'), '.'),
          el('p', { class: 'muted small' }, 'Solo lectura: la herramienta puede ver tu inventario, pero no mover ni borrar nada.'));
        return;
      }
      const ses = B.session();
      const connecting = !!B.pending() && !ses;
      const busy = !!B.syncing();
      const lines = [];
      if (inv && inv.who) lines.push(el('div', null, el('strong', null, inv.who.name), el('span', { class: 'muted' }, ' · sincronizado ' + App.data.ago(new Date(inv.at).toISOString()))));
      else lines.push(el('div', null, el('strong', null, 'Todavía no sincronizaste'), el('span', { class: 'muted' }, ' · conectá con Bungie y tocá Sincronizar')));
      lines.push(el('div', { class: 'small ' + (ses ? 'tc-ok' : 'muted') },
        connecting ? 'Conectando con Bungie…'
          : ses ? 'Sesión con Bungie activa · vence en ' + Math.max(1, Math.round((ses.expiresAt - Date.now()) / 60000)) + ' min'
            : 'Sin sesión con Bungie (dura una hora; se vuelve a conectar cuando haga falta)'));
      if (busy && progress) lines.push(el('div', { class: 'small tc-progress' }, progress));
      if (error) lines.push(el('div', { class: 'small tc-error', role: 'alert' }, error));

      const btns = [];
      if (ses) {
        btns.push(el('button', { class: 'btn btn-primary', disabled: busy || connecting, onclick: doSync }, busy ? 'Sincronizando…' : '↻ Sincronizar'));
        btns.push(el('button', { class: 'btn btn-ghost btn-sm', disabled: busy, onclick: () => { B.logout(); drawHead(); } }, 'Cerrar sesión'));
      } else {
        btns.push(el('button', { class: 'btn btn-primary', disabled: connecting, onclick: () => { try { B.login(); } catch (e) { error = e.message; drawHead(); } } }, 'Conectar con Bungie'));
      }
      app.fill(head,
        el('div', { class: 'tc-head-row' }, el('div', { class: 'tc-head-info' }, lines), el('div', { class: 'row tc-head-btns' }, btns)),
        el('p', { class: 'muted small tc-note' }, 'Solo lectura: ve tu inventario, pero no mueve ni borra nada. La primera sincronización baja la base de datos del juego (varias decenas de MB); después solo vuelve a bajarla si Bungie publica otra.'));
    }

    const STEP_ES = { cuenta: 'Leyendo tu cuenta…', manifest: 'Revisando la base de datos del juego…', inventario: 'Leyendo tu inventario…', guardando: 'Guardando la copia…' };
    const TABLE_ES = { DestinyInventoryItemDefinition: 'ítems', DestinyStatDefinition: 'stats', DestinySocketCategoryDefinition: 'categorías', DestinyDamageTypeDefinition: 'elementos', DestinyInventoryBucketDefinition: 'ranuras', DestinyStatGroupDefinition: 'grupos de stats' };
    function onStep(s) {
      if (s.step === 'fin') { progress = null; drawHead(); return; }
      progress = s.bytes ? 'Bajando la base de datos del juego (' + (TABLE_ES[s.table] || s.table) + '): ' + (s.bytes / 1048576).toFixed(1) + ' MB…' : STEP_ES[s.step] || '';
      drawHead();
    }

    async function doSync() {
      error = null; progress = STEP_ES.cuenta;
      const run = B.sync();
      drawHead();
      try {
        await run;
        app.toast('Inventario sincronizado.', 'ok');
      } catch (e) {
        console.warn('Theorycrafting:', e);
        error = e.message || String(e);
      }
      drawHead();
    }

    /* ---------- Filtros ---------- */
    function select(value, options, onchange, label) {
      return el('select', { class: 'tc-sel', 'aria-label': label, onchange: (ev) => onchange(ev.target.value) },
        options.map(([v, t]) => { const o = el('option', { value: v }, t); if (String(v) === String(value)) o.selected = true; return o; }));
    }

    function locOptions() {
      return [['', 'Ubicación'], ['vault', 'Bóveda'], ...inv.chars.map((c) => [c.id, (INV.CLASS_ES[c.cls] || 'Personaje') + ' (' + c.light + ')'])];
    }

    function filtersArmas(list) {
      const f = st.fA;
      const types = [...new Set(list.map((e) => e.d.tn).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
      const dmgs = [...new Set(list.map((e) => e.it.dmg).filter((h) => defs.dmg[h]))];
      return [
        select(f.loc || '', locOptions(), (v) => setF('fA', 'loc', v), 'Ubicación'),
        select(f.slot || '', [['', 'Ranura'], ...INV.WEAPON_SLOTS.map((h) => [h, (defs.bucket[h] || {}).n || h])], (v) => setF('fA', 'slot', v), 'Ranura'),
        select(f.type || '', [['', 'Tipo'], ...types.map((t) => [t, t])], (v) => setF('fA', 'type', v), 'Tipo de arma'),
        select(f.dmg || '', [['', 'Elemento'], ...dmgs.map((h) => [h, defs.dmg[h].n])], (v) => setF('fA', 'dmg', v), 'Elemento'),
        select(st.sortA, [['pw', 'Mayor poder'], ['tier', 'Rareza'], ['name', 'Nombre']], (v) => { st.sortA = v; saveSt(); shown = PAGE; drawList(); }, 'Ordenar')
      ];
    }
    function filtersArmaduras() {
      const f = st.fR;
      return [
        select(f.loc || '', locOptions(), (v) => setF('fR', 'loc', v), 'Ubicación'),
        select(f.cls === undefined ? '' : f.cls, [['', 'Clase'], ['0', 'Titán'], ['1', 'Cazador'], ['2', 'Hechicero']], (v) => setF('fR', 'cls', v), 'Clase'),
        select(f.slot || '', [['', 'Ranura'], ...INV.ARMOR_SLOTS.map((h) => [h, (defs.bucket[h] || {}).n || h])], (v) => setF('fR', 'slot', v), 'Ranura'),
        select(st.sortR, [['pw', 'Mayor poder'], ['total', 'Mayor total de stats'], ['tier', 'Rareza'], ['name', 'Nombre']], (v) => { st.sortR = v; saveSt(); shown = PAGE; drawList(); }, 'Ordenar')
      ];
    }
    function setF(k, key, v) {
      st[k] = Object.assign({}, st[k], { [key]: v });
      if (v === '') delete st[k][key];
      saveSt(); shown = PAGE; open = null; drawList();
    }

    function filtered() {
      const armas = st.tab === 'armas';
      const f = armas ? st.fA : st.fR;
      const q = norm(f.q || '').trim().split(/\s+/).filter(Boolean);
      let list = index[st.tab].filter((e) => {
        if (f.loc && e.it.loc !== f.loc) return false;
        if (f.slot && String(e.d.b) !== String(f.slot)) return false;
        if (armas) {
          if (f.type && e.d.tn !== f.type) return false;
          if (f.dmg && String(e.it.dmg) !== String(f.dmg)) return false;
        } else if (f.cls !== undefined && f.cls !== '' && String(e.d.cls) !== String(f.cls)) return false;
        return q.every((w) => e.q.includes(w));
      });
      const sort = armas ? st.sortA : st.sortR;
      const byName = (a, b) => a.d.n.localeCompare(b.d.n, 'es');
      if (sort === 'name') list.sort(byName);
      else if (sort === 'tier') list.sort((a, b) => b.d.tier - a.d.tier || byName(a, b));
      else if (sort === 'total') list.sort((a, b) => b.total - a.total || b.it.pw - a.it.pw);
      else list.sort((a, b) => b.it.pw - a.it.pw || byName(a, b));
      return list;
    }

    /* ---------- Lista ---------- */
    const listBox = el('div', { class: 'tc-list' });
    const countBox = el('div', { class: 'muted small tc-count' });

    function drawBody() {
      if (!B.configured()) { body.replaceChildren(); return; }
      if (!inv) { app.fill(body, el('div', { class: 'card muted' }, 'Cuando sincronices, acá aparecen tus armas y armaduras.')); return; }
      if (!defs) { app.fill(body, el('div', { class: 'card muted' }, 'Falta la base de datos del juego en este navegador. Conectá con Bungie y tocá Sincronizar.')); return; }
      if (!index) prepare();
      const armas = st.tab === 'armas';
      const f = armas ? st.fA : st.fR;
      const search = el('input', { type: 'search', class: 'tc-search', placeholder: armas ? 'Buscar por nombre, tipo o perk' : 'Buscar por nombre o perk', value: f.q || '', 'aria-label': 'Buscar' });
      let t = null;
      search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { setF(armas ? 'fA' : 'fR', 'q', search.value.trim()); }, 180); });
      app.fill(body,
        el('div', { class: 'tabs tc-tabs' },
          ['armas', 'armaduras'].map((k) => el('button', { class: 'tab' + (st.tab === k ? ' active' : ''), onclick: () => { st.tab = k; saveSt(); shown = PAGE; open = null; drawBody(); } },
            (k === 'armas' ? 'Armas' : 'Armaduras') + ' (' + index[k].length + ')'))),
        el('div', { class: 'tc-filters' }, search, armas ? filtersArmas(index.armas) : filtersArmaduras()),
        countBox, listBox);
      drawList();
    }

    function drawList() {
      const list = filtered();
      countBox.textContent = list.length === index[st.tab].length ? list.length + ' ítems' : list.length + ' de ' + index[st.tab].length + ' ítems';
      const rows = list.slice(0, shown).map((e) => row(e));
      if (!list.length) rows.push(el('div', { class: 'card muted' }, 'Nada coincide con los filtros.'));
      if (list.length > shown) rows.push(el('button', { class: 'btn tc-more', onclick: () => { shown += PAGE; drawList(); } }, 'Mostrar más (' + (list.length - shown) + ' restantes)'));
      listBox.replaceChildren(...rows);
    }

    function badges(e) {
      const out = [];
      if (e.it.gt) out.push(el('span', { class: 'tag tc-gt', title: 'Tier del equipo' }, 'T' + e.it.gt));
      if (INV.has(e.it, 'masterwork')) out.push(el('span', { class: 'tag tc-mw', title: 'Obra maestra' }, 'OM'));
      if (INV.has(e.it, 'crafted')) out.push(el('span', { class: 'tag', title: 'Fabricada' }, 'Fabricada'));
      if (INV.has(e.it, 'locked')) out.push(el('span', { class: 'tc-lock', title: 'Bloqueada', 'aria-label': 'Bloqueada' }, '🔒'));
      return out;
    }

    function row(e) {
      const { it, d } = e;
      const armas = d.t === 3;
      const dm = defs.dmg[it.dmg];
      const sub = armas
        ? [d.tn, dm && dm.n, (defs.bucket[d.b] || {}).n, locLabel(it)]
        : [INV.CLASS_ES[d.cls] || '', (defs.bucket[d.b] || {}).n, locLabel(it)];
      const third = armas
        ? [intrinsic(e), ...perkSummary(e)].filter(Boolean).join(' · ')
        : (defs.sg[d.sg] ? defs.sg[d.sg].ss.map((s) => s[0]) : Object.keys(it.stats).map(Number))
          .filter((h) => it.stats[h] !== undefined && statName(h)).map((h) => statName(h) + ' ' + it.stats[h]).join(' · ') + (e.total ? ' · Total ' + e.total : '');
      const isOpen = open === it.id;
      const r = el('div', { class: 'tc-item tier-' + d.tier + (isOpen ? ' open' : '') },
        el('button', { class: 'tc-row', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { open = isOpen ? null : it.id; drawList(); } },
          el('span', { class: 'tc-icon-wrap' }, icon(d.i, 'tc-icon', d.n), dm && dm.i && armas ? icon(dm.i, 'tc-dmg', dm.n) : null),
          el('span', { class: 'tc-main' },
            el('span', { class: 'tc-name' }, el('span', null, d.n), badges(e)),
            el('span', { class: 'tc-sub' }, sub.filter(Boolean).join(' · ')),
            third ? el('span', { class: 'tc-perks' }, third) : null),
          el('span', { class: 'tc-pw' }, it.pw ? String(it.pw) : '')),
        isOpen ? detail(e) : null);
      return r;
    }

    /* ---------- Detalle ---------- */
    function statRows(e) {
      const { it, d } = e;
      const group = defs.sg[d.sg];
      const order = group ? group.ss : Object.keys(it.stats).map((h) => [Number(h), 0, 0]);
      const seen = new Set();
      const rows = [];
      for (const [h, max, numeric] of order) {
        const v = it.stats[h];
        if (v === undefined || seen.has(h) || !statName(h)) continue;
        seen.add(h);
        const pct = Math.max(0, Math.min(100, (v / (max || 100)) * 100));
        rows.push(el('div', { class: 'tc-stat' },
          el('span', { class: 'stat-label', title: (defs.stat[h] || {}).d || '' }, statName(h)),
          numeric ? el('span', { class: 'tc-stat-num' }) : el('span', { class: 'tc-bar' }, el('span', { class: 'tc-bar-fill', style: { width: pct + '%' } })),
          el('span', { class: 'tc-stat-v' }, String(v))));
      }
      if (d.t === 2 && e.total) rows.push(el('div', { class: 'tc-stat tc-total' }, el('span', { class: 'stat-label' }, 'Total'), el('span', { class: 'tc-stat-num' }), el('span', { class: 'tc-stat-v' }, String(e.total))));
      return rows;
    }

    function chip(p, active) {
      return el('span', { class: 'tc-chip' + (active ? ' on' : ''), title: plugTitle(p) }, icon(p.i, 'tc-chip-i', ''), el('span', null, p.n));
    }

    function socketRows(e) {
      const { it, d } = e;
      const out = [];
      for (const [catHash, idxs] of d.sc || []) {
        const cat = defs.cat[catHash];
        const lines = [];
        for (const i of idxs) {
          const s = it.so[i];
          if (!s || !s.vis) continue;
          const cur = D(s.p);
          if (!cur || !cur.n) continue;
          const others = s.opts.filter((h) => h !== s.p).map(D).filter((p) => p && p.n);
          lines.push(el('div', { class: 'tc-socket' }, chip(cur, true), others.map((p) => chip(p, false))));
        }
        if (lines.length) out.push(el('div', { class: 'tc-cat' }, el('div', { class: 'stat-label tc-cat-name' }, (cat && cat.n) || 'Otros'), lines));
      }
      return out;
    }

    function detail(e) {
      const stats = statRows(e);
      const sockets = socketRows(e);
      return el('div', { class: 'tc-detail' },
        stats.length ? el('div', { class: 'tc-stats' }, stats) : null,
        sockets.length ? el('div', { class: 'tc-sockets' }, sockets,
          el('p', { class: 'muted small' }, 'Resaltado: lo que tiene puesto. Al lado, lo que se puede poner en esa ranura. Pasá el mouse (o mantené apretado) para ver la descripción.')) : null,
        el('p', { class: 'muted small tc-detail-foot' }, (TIER_ES[e.d.tier] || e.d.tierN || '') + (e.d.tierN || TIER_ES[e.d.tier] ? ' · ' : '') + 'Poder ' + (e.it.pw || '—') + ' · ' + locLabel(e.it)));
    }

    /* ---------- Carga ---------- */
    async function loadAll() {
      const [m, i] = await Promise.all([B.defs().catch(() => null), INV.load()]);
      defs = m ? m.defs : null;
      inv = i || null;
      index = null;
      drawHead(); drawBody();
    }

    drawHead();
    loadAll();
    const offs = [
      App.on('d2:sync', onStep),
      App.on('d2:session', () => { error = error || B.takeError(); drawHead(); }),
      App.on('d2:inventario', () => { loadAll(); })
    ];
    const pend = B.pending();
    if (pend) pend.then(() => { error = error || B.takeError(); drawHead(); if (!error) app.toast('Inventario sincronizado.', 'ok'); });
    const tick = setInterval(drawHead, 30000);

    return () => { offs.forEach((f) => f()); clearInterval(tick); };
  }
});
