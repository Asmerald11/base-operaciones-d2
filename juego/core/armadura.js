/* =========================================================
   Armadura 3.0 (mesa de pruebas): sets con bonos de 2 y 4 piezas, mods de cada pieza y objetivo de stats
   Todo sale de la base de datos pública del juego:
     · sets: DestinyEquipableItemSetDefinition (piezas del set y perk que da con 2 y con 4 piezas)
     · mods: los que puede llevar cada ranura de armadura (plug sets de Bungie), con su costo de energía
   Reglas de stats de la armadura 3.0 (las mismas que usan DIM y las calculadoras de la comunidad):
     · seis stats (Armas, Salud, Clase, Granada, Súper, Cuerpo a cuerpo) que llegan a 200; pasar 100 da bonus extra
     · pieza tier 5 con obra maestra: 30 en el stat principal del arquetipo, 25 en el secundario, 20 en un tercero
       al azar y 5 en los otros tres (90 en total); 11 de energía para mods
     · mods de stat: +10 o +5 a un stat (uno por pieza, en la ranura general)
     · mod de ajuste: +5 a un stat y −5 a otro (el stat que se puede subir depende de cada pieza)
   ========================================================= */
(function () {
  'use strict';

  const W = 2996146975, H = 392767087, C = 1943323491, G = 1735777505, S = 144602215, M = 4244567218;
  const STATS = [W, H, C, G, S, M];
  const STAT_FALLBACK = { [W]: 'Armas', [H]: 'Salud', [C]: 'Clase', [G]: 'Granada', [S]: 'Súper', [M]: 'Cuerpo a cuerpo' };
  // Arquetipos: nombre en inglés (como lo trae Bungie en inglés) → stat principal y secundario
  const ARCH = [
    ['Bulwark', H, C], ['Brawler', M, H], ['Grenadier', G, S], ['Paragon', S, M], ['Specialist', C, W], ['Gunner', W, G],
    ['Siegebreaker', H, G], ['Skirmisher', M, W], ['Demolitionist', G, C], ['Colossus', S, H], ['Reaver', C, M], ['Powerhouse', W, S]
  ];
  const ENERGY = 11, PRIMARY = 30, SECONDARY = 25, TERTIARY = 20, MW = 5, TUNE = 5, MAX = 200;
  const ARMOR_MODS_CAT = 590099826;   // categoría de ranuras "Mods de armadura"
  const SLOT_ES = { 3448274439: 'casco', 3551918588: 'guanteletes', 14239492: 'pecho', 20886954: 'piernas', 1585787867: 'objeto de clase' };

  let cacheDefs = null;
  let cache = {};
  const memo = (defs, key, fn) => {
    if (cacheDefs !== defs) { cacheDefs = defs; cache = {}; }
    if (!(key in cache)) cache[key] = fn();
    return cache[key];
  };

  const statName = (defs, h) => ((defs.stat || {})[h] || {}).n || STAT_FALLBACK[h] || String(h);
  const slotEs = (defs, b) => SLOT_ES[b] || ((defs.bucket || {})[b] || {}).n || 'armadura';
  const isEmptyPlug = (p) => !!p && !p.ec && !(p.inv || []).length && /vac[ií]|empty|default/i.test((p.n || '') + ' ' + (p.en || ''));

  /** Arquetipos con el nombre que trae la biblioteca (en el idioma del juego) si está */
  function archetypes(defs) {
    return memo(defs, 'arch', () => {
      const byEn = new Map();
      for (const p of Object.values(defs.item)) if (p.ar && p.en) byEn.set(p.en.toLowerCase(), p);
      return ARCH.map(([en, p, s]) => { const pl = byEn.get(en.toLowerCase()); return { en, n: (pl && pl.n) || en, p, s, d: (pl && pl.d) || '' }; });
    });
  }

  /** Sets de armadura de una clase: { h, n, i, perks: [{ count, h, p }], slots: { bucket: hashDePieza } } */
  function sets(defs, cls) {
    return memo(defs, 'sets' + cls, () => {
      const by = new Map();
      for (const [h, d] of Object.entries(defs.item)) {
        if (d.t !== 2 || !d.set || !(defs.set || {})[d.set] || (d.cls !== cls && d.cls !== 3)) continue;
        const s = by.get(d.set) || { h: d.set, slots: {} };
        // de cada ranura queda la pieza que trae sus ranuras de mods
        if (!s.slots[d.b] || (!defs.item[s.slots[d.b]].so && d.so)) s.slots[d.b] = +h;
        by.set(d.set, s);
      }
      const byName = new Map();
      for (const s of by.values()) {
        const def = defs.set[s.h];
        const out = Object.assign(s, { n: def.n, i: def.i, perks: def.pk.map(([count, ph]) => ({ count, h: ph, p: (defs.perk || {})[ph] || null })).sort((a, b) => a.count - b.count) });
        const prev = byName.get(def.n);
        if (!prev || Object.keys(out.slots).length > Object.keys(prev.slots).length) byName.set(def.n, out);
      }
      return [...byName.values()].sort((a, b) => a.n.localeCompare(b.n, 'es'));
    });
  }
  const setsFor = (defs, cls, bucket) => sets(defs, cls).filter((s) => s.slots[bucket]);
  const setByHash = (defs, cls, h) => sets(defs, cls).find((s) => String(s.h) === String(h)) || null;

  /** Una pieza de esa ranura y clase para leer sus ranuras de mods (de un set o, si no hay, el exótico) */
  function repItem(defs, cls, bucket) {
    return memo(defs, 'rep' + cls + '|' + bucket, () => {
      for (const s of sets(defs, cls)) { const h = s.slots[bucket]; if (h && defs.item[h].so) return App.d2cat.virtual(defs, h); }
      const ex = App.d2cat.exotics(defs, cls).find((h) => defs.item[h].b === bucket);
      return ex ? App.d2cat.virtual(defs, ex) : null;
    });
  }

  /** Ranuras de mods de una pieza: [{ i, empty, opts, general }] (sin la de ajuste de stats, que va en el plan de stats) */
  function modSockets(defs, cls, bucket) {
    return memo(defs, 'mods' + cls + '|' + bucket, () => {
      const it = repItem(defs, cls, bucket);
      if (!it) return [];
      const d = defs.item[it.h];
      const out = [];
      for (const [catHash, idxs] of d.sc || []) {
        const cat = (defs.cat || {})[catHash];
        if (catHash !== ARMOR_MODS_CAT && !(cat && /mods? de armadura|armor mods/i.test(cat.n))) continue;
        for (const i of idxs) {
          const s = it.so[i];
          if (!s) continue;
          const opts = s.opts.filter((h) => { const p = defs.item[h]; return p && !p.tun && !p.ar; });
          const real = opts.filter((h) => !isEmptyPlug(defs.item[h]));
          if (!real.length) continue;
          const empty = opts.find((h) => isEmptyPlug(defs.item[h])) || 0;
          const general = real.every((h) => statOf(defs.item[h]));
          out.push({ i, empty, opts: real, general });
        }
      }
      return out;
    });
  }

  // Si un mod sube un solo stat de armadura (los mods de stat), devuelve [stat, valor]
  function statOf(p) {
    const inv = ((p && p.inv) || []).filter((x) => !x[2] && STATS.includes(x[0]));
    return inv.length === 1 && inv[0][1] > 0 ? [inv[0][0], inv[0][1]] : null;
  }

  /** Mods de stat disponibles: { [stat]: { major: {h, val, ec}, minor: {h, val, ec} } } */
  function statMods(defs, cls) {
    return memo(defs, 'statmods' + cls, () => {
      const out = {};
      for (const b of App.d2cat.ARMOR_SLOTS) {
        for (const s of modSockets(defs, cls, b)) {
          if (!s.general) continue;
          for (const h of s.opts) {
            const p = defs.item[h], so = statOf(p);
            if (!so) continue;
            const o = out[so[0]] = out[so[0]] || {};
            const kind = so[1] >= 10 ? 'major' : 'minor';
            if (!o[kind] || (p.ec || 0) < (o[kind].ec || 0)) o[kind] = { h: +h, val: so[1], ec: p.ec || 0 };
          }
        }
      }
      return out;
    });
  }

  const energyOf = (defs, hashes) => hashes.reduce((a, h) => a + (((defs.item[h] || {}).ec) || 0), 0);

  /** Sets activos según las piezas elegidas: [{ set, count, active: [perks], next }] */
  function activeSets(defs, cls, setBySlot) {
    const counts = new Map();
    for (const [b, h] of Object.entries(setBySlot || {})) {
      if (!h) continue;
      const s = setByHash(defs, cls, h);
      if (!s || !s.slots[b]) continue;
      counts.set(s, (counts.get(s) || 0) + 1);
    }
    return [...counts.entries()].map(([set, count]) => ({
      set, count,
      active: set.perks.filter((p) => p.count <= count && p.p),
      next: set.perks.find((p) => p.count > count) || null
    }));
  }

  /** Stats fijos que suman (o restan) los fragmentos y demás plugs elegidos: { [stat]: valor } */
  function fixedStats(defs, plugHashes) {
    const out = {};
    for (const h of plugHashes) {
      for (const x of ((defs.item[h] || {}).inv) || []) if (!x[2] && STATS.includes(x[0])) out[x[0]] = (out[x[0]] || 0) + x[1];
    }
    return out;
  }

  /* ---------- Plan de stats ----------
     Busca qué arquetipo y tercer stat conviene en cada una de las 5 piezas para llegar a los objetivos, y qué mods de
     stat y de ajuste completan lo que falta. Prueba todas las combinaciones de piezas (el orden no importa).
     input: { targets: {stat: v}, fixed: {stat: v}, free: [energía libre por pieza ×5], mods: statMods(), buckets: [5],
              locks: [null | { a: arquetipo en inglés, t: tercer stat o 0 } ×5] } (piezas con el roll elegido a mano) */
  function plan(defs, input) {
    const targets = STATS.map((s) => Math.max(0, Math.min(MAX, Number((input.targets || {})[s]) || 0)));
    const fixed = STATS.map((s) => Number((input.fixed || {})[s]) || 0);
    const arch = archetypes(defs);
    const idx = Object.fromEntries(STATS.map((s, i) => [s, i]));
    // las 48 piezas posibles (12 arquetipos × 4 terceros stats)
    const opts = [];
    for (const a of arch) {
      for (const t of STATS) {
        if (t === a.p || t === a.s) continue;
        const v = STATS.map(() => MW);
        v[idx[a.p]] = PRIMARY; v[idx[a.s]] = SECONDARY; v[idx[t]] = TERTIARY;
        opts.push({ a, t, v });
      }
    }
    const mods = input.mods || {};
    const free = (input.free || [ENERGY, ENERGY, ENERGY, ENERGY, ENERGY]).slice(0, 5);
    const minMajor = Math.min(...STATS.map((s) => (mods[s] && mods[s].major ? mods[s].major.ec : 99)));
    const minMinor = Math.min(...STATS.map((s) => (mods[s] && mods[s].minor ? mods[s].minor.ec : 99)));
    const capUnits = free.reduce((a, e) => a + (e >= minMajor ? 2 : e >= minMinor ? 1 : 0), 0);
    const N = opts.length, sum = new Int32Array(6);
    const anyTarget = targets.some((t) => t > 0);
    let best = null, bestKey = Infinity;
    const pick = [0, 0, 0, 0, 0];
    const leaf = () => {
      let need = 0, donors = 0, surplus = 0;
      for (let s = 0; s < 6; s++) {
        const tot = sum[s] + fixed[s], tg = targets[s];
        if (tg > 0) {
          if (tot < tg) need += Math.ceil((tg - tot) / 5);
          else { donors += Math.floor((tot - tg) / 5); surplus += Math.min(tot, MAX) - tg; }
        } else donors += Math.floor(Math.max(0, tot) / 5);
      }
      const tune = Math.min(5, donors);
      const short = Math.max(0, need - capUnits - tune);
      // primero que falte lo menos posible; después que haga falta lo menos posible de mods y ajustes; después el sobrante
      const key = short * 1e7 + need * 1e4 - surplus;
      if (key < bestKey) { bestKey = key; best = pick.slice(); }
    };
    // piezas con el roll elegido: solo sus opciones (el arquetipo, y el tercer stat si se eligió)
    const locks = (input.locks || []).slice(0, 5);
    const allowed = [0, 1, 2, 3, 4].map((j) => {
      const l = locks[j];
      if (!l || !l.a) return null;
      const ok = opts.map((o, i) => i).filter((i) => opts[i].a.en === l.a && (!l.t || opts[i].t === Number(l.t)));
      return ok.length ? ok : null;
    });
    // las piezas libres son intercambiables entre sí: se prueban sin repetir el mismo conjunto en otro orden
    const rec = (depth, fromFree) => {
      if (depth === 5) { leaf(); return; }
      const list = allowed[depth];
      const n = list ? list.length : N;
      for (let q = list ? 0 : fromFree; q < n; q++) {
        const i = list ? list[q] : q;
        const v = opts[i].v;
        for (let s = 0; s < 6; s++) sum[s] += v[s];
        pick[depth] = i;
        rec(depth + 1, list ? fromFree : i);
        for (let s = 0; s < 6; s++) sum[s] -= v[s];
      }
    };
    if (anyTarget) rec(0, 0);
    else best = allowed.map((l) => (l ? l[0] : 0));
    const res = assign(defs, best.map((i) => opts[i]), targets, fixed, free, mods, input.buckets || App.d2cat.ARMOR_SLOTS);
    res.rows.forEach((r, j) => { r.locked = !!allowed[j]; r.lockedT = !!(allowed[j] && locks[j].t); });
    return res;
  }

  // Con las 5 piezas elegidas: reparte los mods de stat (según la energía libre de cada pieza) y los ajustes
  function assign(defs, pieces, targets, fixed, free, mods, buckets) {
    const tot = STATS.map((s, k) => fixed[k] + pieces.reduce((a, p) => a + p.v[k], 0));
    const rows = pieces.map((p, j) => ({ bucket: buckets[j], a: p.a, t: p.t, mod: null, tune: null, free: free[j] }));
    const gap = (k) => targets[k] - tot[k];
    // mods de stat: al stat que más falta, en la pieza con más energía libre
    for (let guard = 0; guard < 10; guard++) {
      const k = STATS.map((s, i) => i).filter((i) => targets[i] > 0 && gap(i) > 0).sort((a, b) => gap(b) - gap(a))[0];
      if (k === undefined) break;
      const m = mods[STATS[k]] || {};
      const open = rows.filter((r) => !r.mod).sort((a, b) => b.free - a.free);
      let done = false;
      for (const r of open) {
        const opt = gap(k) > 5 && m.major && r.free >= m.major.ec ? m.major : m.minor && r.free >= m.minor.ec ? m.minor : m.major && r.free >= m.major.ec ? m.major : null;
        if (!opt) continue;
        r.mod = { h: opt.h, stat: STATS[k], val: opt.val };
        tot[k] += opt.val;
        done = true;
        break;
      }
      if (!done) break;
    }
    // ajustes: +5 a lo que todavía falta, −5 de lo que más sobra
    for (const r of rows) {
      const k = STATS.map((s, i) => i).filter((i) => targets[i] > 0 && gap(i) > 0).sort((a, b) => gap(b) - gap(a))[0];
      if (k === undefined) break;
      const donor = STATS.map((s, i) => i).filter((i) => i !== k && tot[i] - TUNE >= Math.max(targets[i], 0) && tot[i] >= TUNE).sort((a, b) => (tot[b] - targets[b]) - (tot[a] - targets[a]))[0];
      if (donor === undefined) break;
      r.tune = { up: STATS[k], down: STATS[donor] };
      tot[k] += TUNE; tot[donor] -= TUNE;
    }
    const totals = {}, short = {};
    STATS.forEach((s, k) => { totals[s] = tot[k]; if (targets[k] > 0 && tot[k] < targets[k]) short[s] = targets[k] - tot[k]; });
    return { rows, totals, short, ok: !Object.keys(short).length, fixed: Object.fromEntries(STATS.map((s, k) => [s, fixed[k]])) };
  }

  /** Las 48 opciones de roll de una pieza: [{ a, t }] (a = arquetipo con su nombre en el juego) */
  function rolls(defs) {
    const out = [];
    for (const a of archetypes(defs)) for (const t of STATS) if (t !== a.p && t !== a.s) out.push({ a, t });
    return out;
  }
  const archByEn = (defs, en) => archetypes(defs).find((a) => a.en === en) || null;

  App.d2arm = {
    STATS, ENERGY, MAX, ARCH, SLOT_ES,
    statName, slotEs, isEmptyPlug, statOf,
    archetypes, archByEn, rolls, sets, setsFor, setByHash, repItem, modSockets, statMods, energyOf, activeSets, fixedStats, plan
  };
})();
