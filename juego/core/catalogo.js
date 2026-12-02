/* =========================================================
   Catálogo de todo el juego (la biblioteca de Theorycrafting)
   Arma "ítems" a partir de la base de datos del juego: cada ranura con todos los perks que pueden salir
   (plug sets de Bungie, solo los que todavía pueden salir) y de dónde sale el ítem (collectibles).
   Cada ítem tiene id "v:<hash>". Armas legendarias con perks aleatorios y exóticas, exóticos de armadura y subclases.
   ========================================================= */
(function () {
  'use strict';

  const cache = new Map();
  let listCache = null;

  // Opciones de una ranura: inicial + plug set aleatorio + plug set fijo + plugs fijos, sin repetir nombre
  function pool(defs, entry) {
    if (!entry) return [];
    const [init, rnd, reu, items] = entry;
    const ps = defs.ps || {};
    const raw = [init, ...((ps[rnd] || {}).p || []), ...((ps[reu] || {}).p || []), ...(items || [])];
    const out = [], names = new Set();
    for (const h of raw) {
      const p = defs.item[h];
      if (!p || !p.n || p.t === 2 || p.t === 3 || p.t === 16) continue;
      const key = (p.en || p.n).toLowerCase();
      if (names.has(key)) continue;   // la versión mejorada de un perk se llama igual: queda una
      names.add(key);
      out.push(+h);
    }
    return out;
  }

  let cacheDefs = null;
  function virtual(defs, hash) {
    if (cacheDefs !== defs) { cache.clear(); cacheDefs = defs; }   // otra base de datos del juego: se rearma todo
    const key = String(hash);
    if (cache.has(key)) return cache.get(key);
    const d = defs.item[hash];
    if (!d) return null;
    const so = (d.so || []).map((e) => {
      const opts = pool(defs, e);
      const init = e[0] && defs.item[e[0]] && defs.item[e[0]].n ? e[0] : 0;
      return { p: init || opts[0] || 0, vis: true, on: true, opts };
    });
    // subclases: los aspectos y fragmentos no se repiten, así que cada ranura arranca con una opción distinta
    if (d.t === 16) {
      for (const [, idxs] of d.sc || []) {
        const used = new Set();
        for (const i of idxs) {
          const s = so[i];
          if (!s) continue;
          if (used.has(s.p)) { const alt = s.opts.find((h) => !used.has(h)); if (alt) s.p = alt; }
          used.add(s.p);
        }
      }
    }
    const it = { id: 'v:' + hash, h: +hash, virtual: true, loc: 'none', eq: false, bk: 0, pw: 0, dmg: d.dmg || 0, gt: 0, fl: 0, stats: {}, so };
    cache.set(key, it);
    return it;
  }

  /** Subclase con todas las opciones del juego en cada ranura (las desbloqueadas siguen primero) */
  function fullSubclass(defs, item) {
    const d = defs.item[item.h];
    if (!d || !d.so) return item;
    return Object.assign({}, item, {
      so: item.so.map((s, i) => Object.assign({}, s, { opts: [...new Set([...s.opts, ...pool(defs, d.so[i])])] }))
    });
  }

  // Listas por ranura y por clase: armas legendarias con perks aleatorios y exóticas; armaduras exóticas; subclases.
  // Si hay varias versiones con el mismo nombre (reediciones), queda la de más perks posibles.
  function lists(defs) {
    if (listCache && listCache.defs === defs) return listCache;
    const byName = new Map();
    const size = (d) => (d.so || []).reduce((a, e) => a + pool(defs, e).length, 0);
    for (const [h, d] of Object.entries(defs.item)) {
      if (!d.n || !d.so) continue;
      const ok = (d.t === 3 && (d.tier === 6 || d.rp)) || (d.t === 2 && d.tier === 6) || (d.t === 16 && d.cls < 3);
      if (!ok) continue;
      const key = d.t + '|' + d.b + '|' + d.cls + '|' + d.n;
      const prev = byName.get(key);
      if (!prev || size(d) > size(defs.item[prev])) byName.set(key, h);
    }
    const weapons = {}, exotics = {}, subclasses = {};
    for (const h of byName.values()) {
      const d = defs.item[h];
      if (d.t === 3) (weapons[d.b] = weapons[d.b] || []).push(+h);
      else if (d.t === 16) { if (size(d)) (subclasses[d.cls] = subclasses[d.cls] || []).push(+h); }
      else (exotics[d.cls] = exotics[d.cls] || []).push(+h);
    }
    const byN = (a, b) => defs.item[a].n.localeCompare(defs.item[b].n, 'es');
    [weapons, exotics, subclasses].forEach((g) => Object.values(g).forEach((l) => l.sort(byN)));
    listCache = { defs, weapons, exotics, subclasses };
    return listCache;
  }

  // Ranuras en el orden del juego y clases
  const WEAPON_SLOTS = [1498876634, 2465295065, 953998645];                       // cinética, energía, poder
  const ARMOR_SLOTS = [3448274439, 3551918588, 14239492, 20886954, 1585787867];  // casco, guanteletes, pecho, piernas, objeto de clase
  const CLASS_ES = ['Titán', 'Cazador', 'Hechicero'];

  App.d2cat = {
    WEAPON_SLOTS, ARMOR_SLOTS, CLASS_ES,
    pool, virtual, fullSubclass,
    weapons: (defs, bucket) => lists(defs).weapons[bucket] || [],
    exotics: (defs, cls) => lists(defs).exotics[cls] || [],
    subclasses: (defs, cls) => lists(defs).subclasses[cls] || [],
    // Bungie ya escribe "Fuente: …" (o "Source: …"): se saca para no repetirlo
    source: (defs, hash) => { const d = defs.item[hash]; const c = d && d.coll && defs.col && defs.col[d.coll]; return c && c.s ? c.s.replace(/^\s*(fuente|source)\s*:\s*/i, '').trim() : ''; },
    has: (defs) => !!(defs.ps && Object.keys(defs.ps).length),
    isVirtual: (id) => typeof id === 'string' && id.startsWith('v:'),
    reset: () => { cache.clear(); listCache = null; }
  };
})();
