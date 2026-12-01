/* =========================================================
   Inventario de Destiny 2: arma una copia compacta a partir de la respuesta de Bungie (GetProfile)
   Se queda con armas, armaduras y subclases: dónde están, poder, elemento, stats reales y los perks/mods
   de cada ranura (el elegido y los que se pueden poner; en la subclase, aspectos y fragmentos). Se guarda en IndexedDB.
   ========================================================= */
(function () {
  'use strict';

  const VAULT = 138197802;
  const POSTMASTER = 215593132;
  const STATE = { locked: 1, masterwork: 4, crafted: 8 };

  // Ranuras en el orden del juego
  const WEAPON_SLOTS = [1498876634, 2465295065, 953998645];                       // cinética, energía, poder
  const ARMOR_SLOTS = [3448274439, 3551918588, 14239492, 20886954, 1585787867];  // casco, guanteletes, pecho, piernas, objeto de clase
  const CLASS_ES = ['Titán', 'Cazador', 'Hechicero'];

  function build(prof, defs, who) {
    const R = prof || {};
    const comps = R.itemComponents || {};
    const data = (c) => (c && c.data) || {};
    const inst = data(comps.instances), stats = data(comps.stats), socks = data(comps.sockets), reus = data(comps.reusablePlugs);
    const items = [];

    const add = (list, loc, eq) => {
      for (const it of list || []) {
        const iid = it.itemInstanceId;
        if (!iid) continue;
        const d = defs.item[it.itemHash];
        if (!d || (d.t !== 2 && d.t !== 3 && d.t !== 16)) continue;   // armas, armaduras y subclases
        const I = inst[iid] || {};
        const st = (stats[iid] && stats[iid].stats) || {};
        const so = (socks[iid] && socks[iid].sockets) || [];
        const rp = (reus[iid] && reus[iid].plugs) || {};
        items.push({
          id: iid, h: it.itemHash, loc, eq: !!eq, bk: it.bucketHash || 0,
          pw: (I.primaryStat && I.primaryStat.value) || I.itemLevel || 0,
          dmg: I.damageTypeHash || d.dmg || 0,
          gt: I.gearTier || 0,
          fl: it.state || 0,
          stats: Object.fromEntries(Object.values(st).map((s) => [s.statHash, s.value])),
          so: so.map((x, idx) => ({ p: x.plugHash || 0, on: x.isEnabled !== false, vis: x.isVisible !== false, opts: (rp[idx] || []).map((o) => o.plugItemHash) }))
        });
      }
    };

    const chars = Object.values(data(R.characters)).sort((a, b) => new Date(b.dateLastPlayed || 0) - new Date(a.dateLastPlayed || 0))
      .map((c) => ({ id: c.characterId, cls: c.classType, light: c.light || 0, emblem: c.emblemPath || '' }));

    add((data(R.profileInventory).items) || [], 'vault', false);
    const inv = data(R.characterInventories), eqp = data(R.characterEquipment);
    for (const c of chars) {
      add((inv[c.id] && inv[c.id].items) || [], c.id, false);
      add((eqp[c.id] && eqp[c.id].items) || [], c.id, true);
    }
    if (!chars.length && !items.length) throw new Error('Bungie no devolvió personajes ni ítems (¿perfil privado o sin permiso?).');
    return { v: 1, at: Date.now(), who: who || null, chars, items };
  }

  let cached = null;
  async function load() {
    if (cached) return cached;
    cached = await App.d2db.get('inventario').catch(() => null);
    return cached;
  }

  App.d2inv = {
    VAULT, POSTMASTER, STATE, WEAPON_SLOTS, ARMOR_SLOTS, CLASS_ES,
    build, load,
    setCached: (v) => { cached = v; },
    has: (it, flag) => (it.fl & STATE[flag]) !== 0
  };
})();
