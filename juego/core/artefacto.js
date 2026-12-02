/* =========================================================
   Artefacto (mesa de pruebas): los artefactos de temporada con el sistema de Artefactos 2.0
   Desde Monument of Triumph (junio de 2026) hay siete artefactos y se usa uno por vez. Cada uno tiene siete ranuras:
   las dos primeras toman perks de tier 1, las tres siguientes de tier 1 o 2, y las dos últimas de cualquier tier.
   Cómo se lee de la base de datos del juego (igual que lo hace Loopsmith): cada ranura de perks tiene un plug set; los
   plug sets distintos, en el orden de las ranuras, van sumando un tier cada uno (el primero trae el tier 1, el
   siguiente el 1 y el 2…). El tier de un perk es el primer plug set donde aparece.
   ========================================================= */
(function () {
  'use strict';

  let cacheDefs = null, cache = null;

  // Perks de artefacto de un plug set, en su orden (sin el plug de reinicio ni repetidos)
  function setPerks(defs, ps) {
    const out = [];
    for (const h of ((defs.ps || {})[ps] || {}).p || []) {
      const p = defs.item[h];
      if (p && p.artp && p.n && !out.includes(+h)) out.push(+h);
    }
    return out;
  }

  /** Los artefactos de la biblioteca: [{ h, n, i, fl, slots: [tier máximo por ranura], tiers: [[perks]] }] */
  function list(defs) {
    if (cacheDefs === defs && cache) return cache;
    const byName = new Map();
    for (const [h, d] of Object.entries(defs.item)) {
      if (!d.art || !d.so || !d.n) continue;
      // ranuras de perks: las que tienen un plug set fijo con perks de artefacto (la de reinicio no)
      const sets = d.so.map((e) => e[2]).filter((ps) => ps && setPerks(defs, ps).length);
      if (!sets.length) continue;
      const reach = [...new Set(sets)];
      const tiers = [];
      for (const ps of reach) {
        const seen = new Set(tiers.flat());
        tiers.push(setPerks(defs, ps).filter((x) => !seen.has(x)));
      }
      const a = { h: +h, n: d.n, i: d.i, fl: d.fl || '', slots: sets.map((ps) => reach.indexOf(ps) + 1), tiers };
      const prev = byName.get(d.n);
      if (!prev || a.tiers.flat().length > prev.tiers.flat().length) byName.set(d.n, a);
    }
    cache = [...byName.values()].sort((a, b) => a.n.localeCompare(b.n, 'es'));
    cacheDefs = defs;
    return cache;
  }

  const byHash = (defs, h) => list(defs).find((a) => String(a.h) === String(h)) || null;
  // Perks que puede llevar una ranura (los de su tier y los de los anteriores)
  const slotOptions = (art, k) => art.tiers.slice(0, art.slots[k] || 1).flat();
  const tierOf = (art, h) => { const i = art.tiers.findIndex((t) => t.includes(+h)); return i < 0 ? 0 : i + 1; };
  // Perks elegidos válidos (que existan, que la ranura los tome y sin repetir)
  function chosen(defs, ref) {
    const art = ref && byHash(defs, ref.h);
    if (!art) return [];
    const out = [];
    for (let k = 0; k < art.slots.length; k++) {
      const h = (ref.sel || {})[k];
      if (h && slotOptions(art, k).includes(+h) && !out.some((x) => x.h === +h)) out.push({ k, h: +h, p: defs.item[h] });
    }
    return out;
  }

  App.d2art = { list, byHash, slotOptions, tierOf, chosen };
})();
