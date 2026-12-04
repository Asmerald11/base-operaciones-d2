/* =========================================================
   Theorycrafting — la biblioteca de Destiny 2 y un papel en blanco para armar builds
   - Biblioteca: todas las armas, exóticos de armadura, sets de armadura y artefactos del juego, con los perks que pueden salir en
     cada columna, stats base, bonos de set, números de la comunidad y de dónde sale cada uno. Búsqueda por nombre, tipo o perk.
   - Mesa de pruebas: armás una build con cualquier pieza del juego y se calculan diagnóstico y sugerencias.
   No usa tu cuenta de Bungie: la base de datos del juego es pública (solo hace falta la API Key).
   ========================================================= */
App.register({
  id: 'theorycrafting',
  name: 'Theorycrafting',
  icon: '🧪',
  description: 'La biblioteca de Destiny 2 y una mesa en blanco para armar builds con cálculos y sugerencias',
  order: 15,

  render(container, { store, app }) {
    const el = app.el;
    const B = App.bungie, CAT = App.d2cat, UI = App.d2ui;
    const PAGE = 60;
    const CAT_INTRINSIC = 3956125808;

    const saved = store.get('state', {});
    const st = { tab: saved.tab === 'mesa' ? 'mesa' : 'biblioteca', kind: ['armor', 'sets', 'arts'].includes(saved.kind) ? saved.kind : 'weapons', f: saved.f || {}, sort: saved.sort || 'name' };
    const saveSt = () => store.set('state', { tab: st.tab, kind: st.kind, f: st.f, sort: st.sort });
    let defs = null, version = null, shown = PAGE, open = null, progress = null, error = null, outdated = false, index = null, mesaOff = null;

    const head = el('div', { class: 'card tc-head' });
    const body = el('div', { class: 'tc-body' });
    container.append(head, body);

    const norm = (s) => App.d2kb.norm(s);
    const D = (h) => defs && defs.item[h];

    /* ---------- Encabezado: la biblioteca ---------- */
    function drawHead() {
      if (!B.configured()) {
        app.fill(head, el('h2', null, 'Biblioteca del juego'),
          el('p', { class: 'muted' }, 'Falta la API Key de la aplicación de Bungie en ', el('code', null, 'juego/juego.js'), '. Con eso se baja la base de datos del juego (es pública: no hace falta tu cuenta).'));
        return;
      }
      const busy = !!B.updating();
      const lines = [];
      if (defs) {
        const nW = CAT.WEAPON_SLOTS.reduce((a, b) => a + CAT.weapons(defs, b).length, 0);
        const nE = [0, 1, 2].reduce((a, c) => a + CAT.exotics(defs, c).length, 0);
        lines.push(el('div', null, el('strong', null, 'Biblioteca del juego'),
          el('span', { class: 'muted' }, ' · ' + nW + ' armas · ' + nE + ' exóticos de armadura · guardada ' + App.data.ago(new Date(version.savedAt).toISOString()))));
        lines.push(el('div', { class: 'small muted' }, 'Versión de Bungie ' + version.version + ' (' + version.lang + '). No usa tu cuenta: la biblioteca es pública.'));
      } else {
        if (B.stale()) {
          lines.push(el('div', null, el('strong', null, 'Hay que volver a bajar la biblioteca')));
          lines.push(el('div', { class: 'small muted' }, 'La herramienta se actualizó y ahora usa datos que la biblioteca guardada no tiene (en esta versión, los artefactos). Tus builds no se pierden.'));
        } else {
          lines.push(el('div', null, el('strong', null, 'La biblioteca del juego todavía no está en este navegador')));
          lines.push(el('div', { class: 'small muted' }, 'Se baja una sola vez (varias decenas de MB) y queda guardada. No usa tu cuenta de Bungie.'));
        }
      }
      if (busy && progress) lines.push(el('div', { class: 'small tc-progress' }, progress));
      if (outdated && !busy) lines.push(el('div', { class: 'small tc-progress' }, 'Bungie publicó una versión nueva de la base de datos.'));
      if (error) lines.push(el('div', { class: 'small tc-error', role: 'alert' }, error));
      const btn = !defs || outdated
        ? el('button', { class: 'btn btn-primary', disabled: busy, onclick: () => download(true) }, busy ? 'Bajando…' : defs ? '↻ Actualizar la biblioteca' : B.stale() ? '⬇ Volver a bajar la biblioteca' : '⬇ Bajar la biblioteca')
        : el('button', { class: 'btn btn-ghost btn-sm', disabled: busy, onclick: checkNow }, busy ? 'Revisando…' : 'Buscar actualización');
      app.fill(head, el('div', { class: 'tc-head-row' }, el('div', { class: 'tc-head-info' }, lines), el('div', { class: 'row tc-head-btns' }, btn)));
    }

    const TABLE_ES = { DestinyInventoryItemDefinition: 'ítems', DestinyStatDefinition: 'stats', DestinySocketCategoryDefinition: 'categorías', DestinyDamageTypeDefinition: 'elementos', DestinyInventoryBucketDefinition: 'ranuras', DestinyStatGroupDefinition: 'grupos de stats', DestinyActivityDefinition: 'actividades', DestinyActivityModifierDefinition: 'modificadores', DestinyPlugSetDefinition: 'perks posibles', DestinyCollectibleDefinition: 'fuentes', DestinyEquipableItemSetDefinition: 'sets de armadura', DestinySandboxPerkDefinition: 'bonos de set' };
    function onLib(s) {
      if (s.step === 'end') { progress = null; drawHead(); return; }
      progress = s.step === 'check' ? 'Consultando la versión de la base de datos…'
        : s.step === 'save' ? 'Guardando la biblioteca…'
          : 'Bajando la base de datos del juego (' + (TABLE_ES[s.table] || s.table) + (s.lang === 'en' ? ', nombres en inglés' : '') + '): ' + ((s.bytes || 0) / 1048576).toFixed(1) + ' MB…';
      drawHead();
    }

    async function download(force) {
      error = null; drawHead();
      try {
        const m = await B.ensureDefs(force);
        outdated = false;
        setDefs(m);
        app.toast('Biblioteca lista.', 'ok');
      } catch (e) { console.warn('Theorycrafting:', e); error = e.message || String(e); }
      drawHead();
    }

    async function checkNow() {
      error = null;
      try {
        const r = await B.checkUpdate();
        store.set('lastCheck', Date.now());
        outdated = r.outdated;
        if (!outdated) app.toast('La biblioteca está al día.', 'ok');
      } catch (e) { error = e.message || String(e); }
      drawHead();
    }

    function setDefs(m) {
      defs = m ? m.defs : null;
      version = m;
      index = null;
      if (defs && !App.d2comp.cached()) App.d2comp.load(defs).catch(() => {});
      drawHead(); drawBody();
    }

    /* ---------- Biblioteca ---------- */
    function prepare() {
      index = { weapons: [], armor: [] };
      const add = (list, h) => {
        const d = D(h), it = CAT.virtual(defs, h);
        if (!d || !it) return;
        const perks = [...new Set(it.so.flatMap((s) => s.opts))].map((p) => D(p)).filter((p) => p && p.n);
        list.push({ h, d, it, q: norm([d.n, d.en || '', d.tn].join(' ')), qp: perks.map((p) => [p, norm(p.n + ' ' + (p.en || ''))]) });
      };
      CAT.WEAPON_SLOTS.forEach((b) => CAT.weapons(defs, b).forEach((h) => add(index.weapons, h)));
      [0, 1, 2].forEach((c) => CAT.exotics(defs, c).forEach((h) => add(index.armor, h)));
      // sets de armadura: uno por nombre, con las clases que lo tienen
      const sets = new Map();
      for (const c of [0, 1, 2]) {
        for (const s of App.d2arm.sets(defs, c)) {
          let e = sets.get(s.n);
          if (!e) {
            const perks = s.perks.map((pk) => pk.p).filter(Boolean);
            const first = D(Object.values(s.slots)[0]);
            e = { h: 'set:' + s.n, set: s, byCls: {}, d: { n: s.n, i: s.i || (first && first.i) || '', tier: 5, t: 'set' },
              q: norm(s.n), qp: perks.map((p) => [p, norm([p.n, p.en || '', p.d, p.ed || ''].join(' '))]) };
            sets.set(s.n, e);
          }
          e.byCls[c] = s;
        }
      }
      index.sets = [...sets.values()];
      // artefactos: sus perks por tier
      index.arts = App.d2art.list(defs).map((a) => {
        const perks = a.tiers.flat().map((h) => D(h)).filter(Boolean);
        return { h: 'art:' + a.h, art: a, d: { n: a.n, i: a.i, tier: 5, t: 'art' }, q: norm(a.n), qp: perks.map((p) => [p, norm([p.n, p.en || '', p.d, p.ed || ''].join(' '))]) };
      });
    }

    function select(value, options, onchange, label) {
      return el('select', { class: 'tc-sel', 'aria-label': label, onchange: (ev) => onchange(ev.target.value) },
        options.map(([v, t]) => { const o = el('option', { value: v }, t); if (String(v) === String(value)) o.selected = true; return o; }));
    }
    const setF = (key, v) => { st.f = Object.assign({}, st.f, { [key]: v }); if (v === '') delete st.f[key]; saveSt(); shown = PAGE; open = null; drawList(); };

    // Búsqueda: cada palabra tiene que estar en el nombre/tipo o en algún perk posible. Devuelve los perks que coincidieron.
    function matches(e, words) {
      const hit = [];
      for (const w of words) {
        if (e.q.includes(w)) continue;
        const p = e.qp.find(([, t]) => t.includes(w));
        if (!p) return null;
        hit.push(p[0]);
      }
      return hit;
    }

    function filtered() {
      const f = st.f;
      const words = norm(f.q || '').split(' ').filter(Boolean);
      const out = [];
      for (const e of index[st.kind]) {
        const d = e.d;
        if (st.kind === 'arts') {
          // sin filtros extra
        } else if (st.kind === 'sets') {
          if (f.cls !== undefined && f.cls !== '' && !e.byCls[f.cls]) continue;
        } else if (st.kind === 'weapons') {
          if (f.slot && String(d.b) !== String(f.slot)) continue;
          if (f.type && d.tn !== f.type) continue;
          if (f.dmg && String(d.dmg) !== String(f.dmg)) continue;
          if (f.tier && String(d.tier) !== String(f.tier)) continue;
        } else {
          if (f.cls !== undefined && f.cls !== '' && String(d.cls) !== String(f.cls)) continue;
          if (f.aslot && String(d.b) !== String(f.aslot)) continue;
        }
        const hit = matches(e, words);
        if (hit === null) continue;
        out.push({ e, hit });
      }
      const byName = (a, b) => a.e.d.n.localeCompare(b.e.d.n, 'es');
      if (st.sort === 'tier') out.sort((a, b) => b.e.d.tier - a.e.d.tier || byName(a, b));
      else if (st.sort === 'type') out.sort((a, b) => (a.e.d.tn || '').localeCompare(b.e.d.tn || '', 'es') || byName(a, b));
      else out.sort(byName);
      return out;
    }

    const listBox = el('div', { class: 'tc-list' });
    const countBox = el('div', { class: 'muted small tc-count' });

    function drawBody() {
      if (mesaOff) { mesaOff(); mesaOff = null; }
      if (!B.configured()) { body.replaceChildren(); return; }
      if (!defs) { app.fill(body, el('div', { class: 'card muted' }, 'Cuando bajes la biblioteca, acá aparecen todas las armas y exóticos del juego, y la mesa de pruebas para armar builds.')); return; }
      const tabs = el('div', { class: 'tabs tc-tabs' },
        [['biblioteca', '📚 Biblioteca'], ['mesa', '🧪 Mesa de pruebas']].map(([k, label]) =>
          el('button', { class: 'tab' + (st.tab === k ? ' active' : ''), onclick: () => { st.tab = k; saveSt(); shown = PAGE; open = null; drawBody(); } }, label)));
      if (st.tab === 'mesa') {
        const mesaBox = el('div', { class: 'ms-wrap' });
        app.fill(body, tabs, mesaBox);
        mesaOff = App.d2mesa.render(mesaBox, { defs, store, app });
        return;
      }
      if (!index) prepare();
      if ((st.kind === 'sets' && !index.sets.length) || (st.kind === 'arts' && !index.arts.length)) st.kind = 'weapons';
      const f = st.f;
      const search = el('input', { type: 'search', class: 'tc-search', placeholder: st.kind === 'weapons' ? 'Nombre, tipo o perks (ej: frenzy incandescent)' : st.kind === 'sets' ? 'Nombre o bono (ej: grenade)' : st.kind === 'arts' ? 'Nombre o perk (ej: radiant, overload)' : 'Nombre o perk', title: 'Buscá por nombre, tipo de arma o perks que pueden salir; varias palabras = tiene que cumplir todas', value: f.q || '', 'aria-label': 'Buscar en la biblioteca' });
      let t = null;
      search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => setF('q', search.value.trim()), 180); });
      const kinds = el('div', { class: 'row tc-kinds' }, [['weapons', 'Armas (' + index.weapons.length + ')'], ['armor', 'Exóticos de armadura (' + index.armor.length + ')'], index.sets.length ? ['sets', 'Sets de armadura (' + index.sets.length + ')'] : null, index.arts.length ? ['arts', 'Artefactos (' + index.arts.length + ')'] : null].filter(Boolean).map(([k, label]) =>
        el('button', { class: 'btn btn-sm' + (st.kind === k ? ' btn-primary' : ' btn-ghost'), 'aria-pressed': st.kind === k ? 'true' : 'false', onclick: () => { st.kind = k; saveSt(); shown = PAGE; open = null; drawBody(); } }, label)));
      let filters;
      if (st.kind === 'weapons') {
        const types = [...new Set(index.weapons.map((e) => e.d.tn).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
        const dmgs = [...new Set(index.weapons.map((e) => e.d.dmg).filter((h) => defs.dmg[h]))];
        filters = [
          select(f.slot || '', [['', 'Ranura'], ...CAT.WEAPON_SLOTS.map((h) => [h, (defs.bucket[h] || {}).n || h])], (v) => setF('slot', v), 'Ranura'),
          select(f.type || '', [['', 'Tipo'], ...types.map((x) => [x, x])], (v) => setF('type', v), 'Tipo de arma'),
          select(f.dmg || '', [['', 'Elemento'], ...dmgs.map((h) => [h, defs.dmg[h].n])], (v) => setF('dmg', v), 'Elemento'),
          select(f.tier || '', [['', 'Rareza'], ['6', 'Exóticas'], ['5', 'Legendarias']], (v) => setF('tier', v), 'Rareza'),
          select(st.sort, [['name', 'Nombre'], ['type', 'Tipo'], ['tier', 'Rareza']], (v) => { st.sort = v; saveSt(); shown = PAGE; drawList(); }, 'Ordenar')
        ];
      } else if (st.kind === 'arts') {
        filters = [];
      } else if (st.kind === 'sets') {
        filters = [select(f.cls === undefined ? '' : f.cls, [['', 'Clase'], ...CAT.CLASS_ES.map((n, i) => [String(i), n])], (v) => setF('cls', v), 'Clase')];
      } else {
        filters = [
          select(f.cls === undefined ? '' : f.cls, [['', 'Clase'], ...CAT.CLASS_ES.map((n, i) => [String(i), n])], (v) => setF('cls', v), 'Clase'),
          select(f.aslot || '', [['', 'Ranura'], ...CAT.ARMOR_SLOTS.map((h) => [h, (defs.bucket[h] || {}).n || h])], (v) => setF('aslot', v), 'Ranura de armadura'),
          select(st.sort, [['name', 'Nombre'], ['type', 'Tipo']], (v) => { st.sort = v; saveSt(); shown = PAGE; drawList(); }, 'Ordenar')
        ];
      }
      app.fill(body, tabs, kinds, el('div', { class: 'tc-filters' }, search, filters), countBox, listBox);
      drawList();
    }

    function drawList() {
      const list = filtered();
      const total = index[st.kind].length;
      countBox.textContent = list.length === total ? total + ' en la biblioteca' : list.length + ' de ' + total;
      const rows = list.slice(0, shown).map(({ e, hit }) => row(e, hit));
      if (!list.length) rows.push(el('div', { class: 'card muted' }, 'Nada coincide con la búsqueda y los filtros.'));
      if (list.length > shown) rows.push(el('button', { class: 'btn tc-more', onclick: () => { shown += PAGE; drawList(); } }, 'Mostrar más (' + (list.length - shown) + ' restantes)'));
      listBox.replaceChildren(...rows);
    }

    function intrinsic(e) {
      const cat = (e.d.sc || []).find((c) => c[0] === CAT_INTRINSIC);
      const s = cat && cat[1].length && e.it.so[cat[1][0]];
      const p = s && D(s.p);
      return p && p.n;
    }

    function setRow(e, hit) {
      const { d, set } = e;
      const isOpen = open === e.h;
      const classes = Object.keys(e.byCls).map((c) => CAT.CLASS_ES[c]).join(', ');
      const third = hit.length ? 'Bono: ' + [...new Set(hit.map((p) => p.n))].join(', ') : set.perks.map((pk) => pk.count + ' piezas: ' + ((pk.p && pk.p.n) || '?')).join(' · ');
      return el('div', { class: 'tc-item tier-5' + (isOpen ? ' open' : '') },
        el('button', { class: 'tc-row', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { open = isOpen ? null : e.h; drawList(); } },
          el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n)),
          el('span', { class: 'tc-main' },
            el('span', { class: 'tc-name' }, el('span', null, d.n)),
            el('span', { class: 'tc-sub' }, 'Set de armadura · ' + classes),
            el('span', { class: 'tc-perks' + (hit.length ? ' tc-hit' : '') }, third))),
        isOpen ? setDetail(e) : null);
    }

    function setDetail(e) {
      const pref = st.f.cls !== undefined && st.f.cls !== '' && e.byCls[st.f.cls] ? Number(st.f.cls) : Number(Object.keys(e.byCls)[0]);
      const s = e.byCls[pref];
      const firstPiece = Object.values(s.slots)[0];
      const src = firstPiece ? CAT.source(defs, firstPiece) : '';
      return el('div', { class: 'tc-detail' },
        el('div', { class: 'stat-label tc-cat-name' }, 'Bonos'),
        el('ul', { class: 'tc-bonus' }, s.perks.map((pk) => el('li', null, el('strong', null, pk.count + ' piezas · ' + ((pk.p && pk.p.n) || '?')), pk.p && pk.p.d ? el('div', { class: 'small' }, pk.p.d) : null))),
        el('div', { class: 'stat-label tc-cat-name' }, 'Piezas (' + CAT.CLASS_ES[pref] + ')'),
        el('ul', { class: 'tc-set-pieces small' }, CAT.ARMOR_SLOTS.filter((b) => s.slots[b]).map((b) => el('li', null, ((defs.bucket[b] || {}).n || '') + ': ' + D(s.slots[b]).n))),
        el('div', { class: 'tc-detail-foot row' },
          src ? el('span', { class: 'muted small' }, 'Fuente: ' + src) : null,
          el('button', { class: 'btn btn-sm btn-primary', onclick: () => {
            if (App.d2mesa.useSet(store, defs, e.d.n, pref)) { st.tab = 'mesa'; saveSt(); drawBody(); app.toast(e.d.n + ' en la mesa de pruebas (' + CAT.CLASS_ES[pref] + ').', 'ok'); }
          } }, '🧪 Usar en la mesa (4 piezas)'),
          farmBtn({ k: 'set', n: e.d.n })));
    }

    function artRow(e, hit) {
      const { d, art } = e;
      const isOpen = open === e.h;
      const third = hit.length ? 'Perk: ' + [...new Set(hit.map((p) => p.n))].join(', ') : art.tiers.map((t, i) => 'Tier ' + (i + 1) + ': ' + t.length + ' perks').join(' · ');
      return el('div', { class: 'tc-item tier-5' + (isOpen ? ' open' : '') },
        el('button', { class: 'tc-row', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { open = isOpen ? null : e.h; drawList(); } },
          el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n)),
          el('span', { class: 'tc-main' },
            el('span', { class: 'tc-name' }, el('span', null, d.n)),
            el('span', { class: 'tc-sub' }, 'Artefacto · ' + art.slots.length + ' ranuras'),
            el('span', { class: 'tc-perks' + (hit.length ? ' tc-hit' : '') }, third))),
        isOpen ? el('div', { class: 'tc-detail' },
          art.fl ? el('p', { class: 'muted small' }, art.fl) : null,
          el('div', { class: 'tc-sockets' }, art.tiers.map((t, i) => el('div', { class: 'tc-cat' },
            el('div', { class: 'stat-label tc-cat-name' }, 'Tier ' + (i + 1) + ' · ranuras ' + art.slots.map((m, k) => (m >= i + 1 ? k + 1 : null)).filter(Boolean).join(', ')),
            el('div', { class: 'tc-socket' }, t.map((h) => UI.chip(defs, D(h), {})))))),
          el('div', { class: 'tc-detail-foot row' },
            el('button', { class: 'btn btn-sm btn-primary', onclick: () => {
              if (App.d2mesa.useArt(store, defs, art.h)) { st.tab = 'mesa'; saveSt(); drawBody(); app.toast(d.n + ' en la mesa de pruebas.', 'ok'); }
            } }, '🧪 Usar en la mesa'))) : null);
    }

    function row(e, hit) {
      if (e.art) return artRow(e, hit);
      if (e.set) return setRow(e, hit);
      const { d } = e;
      const weapon = d.t === 3;
      const dm = defs.dmg[d.dmg];
      const src = CAT.source(defs, e.h);
      const sub = weapon ? [d.tn, dm && dm.n, (defs.bucket[d.b] || {}).n] : [CAT.CLASS_ES[d.cls] || '', (defs.bucket[d.b] || {}).n];
      const third = hit.length ? 'Puede tener: ' + [...new Set(hit.map((p) => p.n))].join(', ') : [weapon ? intrinsic(e) : null, src].filter(Boolean).join(' · ');
      const isOpen = open === e.h;
      return el('div', { class: 'tc-item tier-' + d.tier + (isOpen ? ' open' : '') },
        el('button', { class: 'tc-row', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { open = isOpen ? null : e.h; drawList(); } },
          el('span', { class: 'tc-icon-wrap' }, UI.icon(d.i, 'tc-icon', d.n), dm && dm.i && weapon ? UI.icon(dm.i, 'tc-dmg', dm.n) : null),
          el('span', { class: 'tc-main' },
            el('span', { class: 'tc-name' }, el('span', null, d.n), d.tier === 6 ? el('span', { class: 'tag tc-mw' }, 'Exótica') : null),
            el('span', { class: 'tc-sub' }, sub.filter(Boolean).join(' · ')),
            third ? el('span', { class: 'tc-perks' + (hit.length ? ' tc-hit' : '') }, third) : null)),
        isOpen ? detail(e) : null);
    }

    function baseStats(e) {
      const d = e.d;
      if (!d.bs) return [];
      const group = defs.sg[d.sg];
      const order = group ? group.ss : Object.keys(d.bs).map((h) => [Number(h), 100, 0]);
      const rows = [];
      for (const [h, max, numeric] of order) {
        const v = d.bs[h];
        if (v === undefined || !(defs.stat[h] || {}).n) continue;
        rows.push(el('div', { class: 'tc-stat' },
          el('span', { class: 'stat-label', title: (defs.stat[h] || {}).d || '' }, defs.stat[h].n),
          numeric ? el('span', { class: 'tc-stat-num' }) : el('span', { class: 'tc-bar' }, el('span', { class: 'tc-bar-fill', style: { width: Math.max(0, Math.min(100, (v / (max || 100)) * 100)) + '%' } })),
          el('span', { class: 'tc-stat-v' }, String(v))));
      }
      return rows;
    }

    function detail(e) {
      const { d, it } = e;
      const cols = [];
      for (const [catHash, idxs] of d.sc || []) {
        const lines = [];
        for (const i of idxs) {
          const s = it.so[i];
          if (!s) continue;
          const opts = [...new Set([s.p, ...s.opts])].map((h) => D(h)).filter((p) => p && p.n);
          if (opts.length) lines.push(el('div', { class: 'tc-socket' }, opts.map((p) => UI.chip(defs, p, {}))));
        }
        if (lines.length) cols.push(el('div', { class: 'tc-cat' }, el('div', { class: 'stat-label tc-cat-name' }, (defs.cat[catHash] || {}).n || 'Otros'), lines));
      }
      const stats = baseStats(e);
      const src = CAT.source(defs, e.h);
      return el('div', { class: 'tc-detail' },
        stats.length ? el('div', null, el('div', { class: 'stat-label tc-cat-name' }, 'Stats base'), el('div', { class: 'tc-stats' }, stats)) : null,
        cols.length ? el('div', { class: 'tc-sockets' }, cols, el('p', { class: 'muted small' }, 'Todos los perks que pueden salir en cada columna. Pasá el mouse (o mantené apretado) para ver la descripción y el número del Compendium.')) : null,
        el('div', { class: 'tc-detail-foot row' },
          src ? el('span', { class: 'muted small' }, 'Fuente: ' + src) : null,
          el('button', { class: 'btn btn-sm btn-primary', onclick: () => {
            if (App.d2mesa.use(store, defs, e.h)) { st.tab = 'mesa'; saveSt(); drawBody(); app.toast(d.n + ' en la mesa de pruebas.', 'ok'); }
          } }, '🧪 Usar en la mesa'),
          farmBtn({ k: d.t === 3 ? 'w' : 'exo', h: e.h })));
    }
    // abre el módulo Farmeo con este ítem elegido
    function farmBtn(ref) {
      if (!App.d2farm) return null;
      return el('button', { class: 'btn btn-sm', onclick: () => { App.store('farmeo').set('sel', ref); location.hash = '#/farmeo'; } }, '🗺️ Cómo conseguirlo');
    }

    /* ---------- Carga ---------- */
    async function start() {
      await App.d2mesa.migrate(store).catch((e) => console.warn('Migración de builds:', e));
      const m = await B.defs().catch(() => null);
      setDefs(m);
      // una vez por día se consulta (barato) si Bungie publicó otra versión; no se baja sola
      if (m && B.configured() && Date.now() - store.get('lastCheck', 0) > 24 * 3600e3) {
        B.checkUpdate().then((r) => { store.set('lastCheck', Date.now()); outdated = r.outdated; drawHead(); }).catch(() => {});
      }
    }

    drawHead();
    start();
    const offs = [App.on('d2:lib', onLib)];
    return () => { offs.forEach((f) => f()); if (mesaOff) mesaOff(); };
  }
});
