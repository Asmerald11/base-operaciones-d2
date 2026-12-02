/* =========================================================
   Base de datos del juego (manifest de Bungie): descarga y achica, en segundo plano
   La tabla de ítems pesa decenas de MB. Para no congelar la página ni llenar la memoria del celular,
   se lee en pedazos a medida que llega y solo se procesan las entradas que sirven (armas, armaduras
   y sus perks/mods), guardando unos pocos campos de cada una.
   Mensaje de entrada: { base, paths: { Tabla: '/common/…json' } }
   Mensajes de salida: { type: 'progress', table, bytes } · { type: 'done', defs } · { type: 'error', … }
   ========================================================= */
'use strict';
/* global module */

// Plugs cosméticos o que no cambian nada del arma/armadura: se descartan
const post = typeof postMessage === 'function' ? (m) => postMessage(m) : () => {};

const PCH_ARCHETYPE = 778194869;   // PlugCategoryHashes.ArmorArchetypes
const PCH_TUNING = 3481777685;      // PlugCategoryHashes.CoreGearSystemsArmorTieringPlugsTuningMods
const PCH_ART_PERK = 3878350949;    // PlugCategoryHashes.ArtifactPerks
const PCH_ART_RESET = 385143295;    // PlugCategoryHashes.ArtifactReset
const BUCKET_ARTIFACT = 1506418338; // BucketHashes.Artifacts
// perks de los bonos de set: se guardan solo los que usa algún set (la tabla de perks es enorme)
const NEED_PERKS = new Set();
const hashOf = (s) => { const m = /"hash":(\d+)/.exec(s); return m ? Number(m[1]) : 0; };

const COSMETIC = /shader|skins|ornament|emote|transmat|ship|sparrow|spawnfx|projection|finisher|memento|tracker|mementos|hologram/i;

function slimItem(d) {
  const p = d.displayProperties || {};
  const t = d.itemType;
  if (t === 3 || t === 2) {
    if (!d.equippable && !(d.inventory && d.inventory.bucketTypeHash)) return null;
    const so = d.sockets || {};
    const tier = (d.inventory && d.inventory.tierType) || 0;
    const v = {
      n: p.name || '', i: p.icon || '', t, st: d.itemSubType || 0, tn: d.itemTypeDisplayName || '',
      tier, tierN: (d.inventory && d.inventory.tierTypeName) || '',
      b: (d.inventory && d.inventory.bucketTypeHash) || 0,
      dmg: d.defaultDamageTypeHash || 0, cls: d.classType === undefined ? 3 : d.classType,
      sg: (d.stats && d.stats.statGroupHash) || 0,
      sc: (so.socketCategories || []).map((c) => [c.socketCategoryHash, c.socketIndexes || []])
    };
    // armadura 3.0 que forma parte de un set con bonos de 2 y 4 piezas
    const set = d.equippingBlock && d.equippingBlock.equipableItemSetHash;
    if (t === 2 && set) v.set = set;
    if (t === 3 && d.equippingBlock && d.equippingBlock.ammoType) v.ammo = d.equippingBlock.ammoType;
    // para armar en la mesa: qué puede tener cada ranura (armas legendarias y exóticas, armaduras exóticas y de sets)
    if ((t === 3 && tier >= 5) || (t === 2 && (tier === 6 || set))) {
      v.so = socketPools(so);
      // stats base del arma (los valores que muestra el juego antes de perks y obra maestra)
      if (t === 3 && d.stats && d.stats.stats) {
        const bs = {};
        for (const x of Object.values(d.stats.stats)) if (x && x.value) bs[x.statHash] = x.value;
        v.bs = bs;
      }
      v.rp = v.so.some((e) => e[1]) ? 1 : 0;           // tiene perks aleatorios (se sigue consiguiendo con rolls)
      if (d.collectibleHash) v.coll = d.collectibleHash;
    }
    return v;
  }
  // artefacto de temporada (Artefactos 2.0): siete ranuras de perks que toman hasta un tier cada una
  if (d.inventory && d.inventory.bucketTypeHash === BUCKET_ARTIFACT) {
    const so = d.sockets || {};
    if (!(so.socketEntries || []).length) return null;
    return { n: p.name || '', i: p.icon || '', t: t || 0, art: 1, fl: d.flavorText || '', b: BUCKET_ARTIFACT, so: socketPools(so) };
  }
  if (t === 16) {   // subclase: sus ranuras son súper, habilidades, aspectos y fragmentos
    const so = d.sockets || {};
    return {
      n: p.name || '', i: p.icon || '', t, cls: d.classType === undefined ? 3 : d.classType,
      e: (d.talentGrid && d.talentGrid.hudDamageType) || 0,
      sc: (so.socketCategories || []).map((c) => [c.socketCategoryHash, c.socketIndexes || []]),
      so: socketPools(so)
    };
  }
  if (d.plug) {
    const pc = d.plug.plugCategoryIdentifier || '';
    if (COSMETIC.test(pc)) return null;
    const v = {
      n: p.name || '', i: p.icon || '', d: p.description || '', t, tn: d.itemTypeDisplayName || '', pc,
      inv: (d.investmentStats || []).filter((s) => s.value).map((s) => [s.statTypeHash, s.value, s.isConditionallyActive ? 1 : 0])
    };
    // costo de energía de los mods de armadura
    const ec = d.plug.energyCost && d.plug.energyCost.energyCost;
    if (ec) v.ec = ec;
    // arquetipo de armadura 3.0 (Gunner, Bulwark…) y mods de ajuste de stats
    if (d.plug.plugCategoryHash === PCH_ARCHETYPE) v.ar = 1;
    else if (d.plug.plugCategoryHash === PCH_TUNING) v.tun = 1;
    else if (d.plug.plugCategoryHash === PCH_ART_PERK) v.artp = 1;
    else if (d.plug.plugCategoryHash === PCH_ART_RESET) v.artr = 1;
    return v;
  }
  return null;
}

// Por ranura: [plug inicial, plug set aleatorio, plug set fijo, plugs fijos (hasta 40)]
function socketPools(so) {
  return (so.socketEntries || []).map((e) => [e.singleInitialItemHash || 0, e.randomizedPlugSetHash || 0, e.reusablePlugSetHash || 0,
    (e.reusablePlugItems || []).slice(0, 40).map((x) => x.plugItemHash).filter(Boolean)]);
}

const SLIM = {
  DestinyInventoryItemDefinition: {
    key: 'item', slim: slimItem,
    // filtro barato sobre el texto antes de interpretarlo: solo armas, armaduras, subclases y plugs
    want: (s) => s.indexOf('"plug":{') !== -1 || /"itemType":(2|3|16),/.test(s) || s.indexOf('"bucketTypeHash":1506418338') !== -1
  },
  DestinyStatDefinition: { key: 'stat', slim: (d) => ({ n: (d.displayProperties || {}).name || '', d: (d.displayProperties || {}).description || '' }) },
  DestinySocketCategoryDefinition: { key: 'cat', slim: (d) => ({ n: (d.displayProperties || {}).name || '', style: d.categoryStyle || 0 }) },
  DestinyDamageTypeDefinition: { key: 'dmg', slim: (d) => ({ n: (d.displayProperties || {}).name || '', i: (d.displayProperties || {}).icon || '', e: d.enumValue || 0 }) },
  DestinyInventoryBucketDefinition: { key: 'bucket', slim: (d) => ({ n: (d.displayProperties || {}).name || '' }) },
  DestinyStatGroupDefinition: { key: 'sg', slim: (d) => ({ ss: (d.scaledStats || []).map((s) => [s.statHash, s.maximumValue || 0, s.displayAsNumeric ? 1 : 0]) }) },
  // Mazmorras (modo 82) y raids (modo 4), con sus modificadores posibles (campeones, oleadas, escudos…)
  DestinyActivityDefinition: { key: 'act', optional: true, slim: slimActivity, want: (s) => /"activityModeTypes":\[[^\]]*\b(82|4)\b|"directActivityModeType":(82|4)\b/.test(s) },
  // Conjuntos de perks que pueden salir en cada ranura (solo los que todavía pueden salir) y de dónde sale cada ítem
  DestinyPlugSetDefinition: { key: 'ps', optional: true, slim: (d) => ({ p: (d.reusablePlugItems || []).filter((x) => x.currentlyCanRoll !== false).map((x) => x.plugItemHash).filter(Boolean) }) },
  DestinyCollectibleDefinition: { key: 'col', optional: true, slim: (d) => (d.sourceString ? { s: d.sourceString } : null) },
  DestinyActivityModifierDefinition: { key: 'mod', optional: true, slim: (d) => ({ n: (d.displayProperties || {}).name || '', d: (d.displayProperties || {}).description || '', i: (d.displayProperties || {}).icon || '' }) },
  // Sets de armadura: qué piezas lo forman y qué perk da con 2 y con 4 piezas
  DestinyEquipableItemSetDefinition: { key: 'set', optional: true, slim: slimSet },
  // Perks de los sets (después de leer los sets, para saber cuáles hacen falta)
  DestinySandboxPerkDefinition: { key: 'perk', optional: true, want: (s) => NEED_PERKS.has(hashOf(s)),
    slim: (d) => ({ n: (d.displayProperties || {}).name || '', d: (d.displayProperties || {}).description || '', i: (d.displayProperties || {}).icon || '' }) }
};

function slimSet(d) {
  const p = d.displayProperties || {};
  const pk = (d.setPerks || []).filter((x) => x.sandboxPerkHash).map((x) => [x.requiredSetCount || 0, x.sandboxPerkHash]);
  if (!p.name || !pk.length) return null;
  for (const x of pk) NEED_PERKS.add(x[1]);
  return { n: p.name, i: p.icon || '', it: (d.setItems || []).filter(Boolean), pk };
}

function slimActivity(d) {
  const modes = d.activityModeTypes || [];
  const dm = d.directActivityModeType;
  const mode = modes.includes(82) || dm === 82 ? 'dungeon' : modes.includes(4) || dm === 4 ? 'raid' : null;
  const p = d.displayProperties || {};
  if (!mode || !p.name) return null;
  return {
    n: p.name, on: (d.originalDisplayProperties && d.originalDisplayProperties.name) || '', mode,
    mods: (d.modifiers || []).map((m) => m.activityModifierHash).filter(Boolean),
    pl: d.activityLightLevel || 0, img: d.pgcrImage || ''
  };
}

/* Segunda pasada en inglés: solo nombres (y descripciones de perks y modificadores) de lo que ya se guardó.
   Sirve para reconocer cada pieza en la base de conocimiento sin depender de la traducción. */
const EN = {
  DestinyInventoryItemDefinition: { key: 'item', want: SLIM.DestinyInventoryItemDefinition.want, desc: (v) => v.t !== 2 && v.t !== 3 },
  DestinyActivityModifierDefinition: { key: 'mod', desc: () => true },
  DestinyEquipableItemSetDefinition: { key: 'set', desc: () => false },
  DestinySandboxPerkDefinition: { key: 'perk', want: (s) => NEED_PERKS.has(hashOf(s)), desc: () => true }
};

/* Lector por pedazos de un JSON con forma { "hash": { … }, "hash": { … } }.
   Lleva la profundidad y si está dentro de un texto (respetando \" ), y entrega cada valor de primer nivel completo. */
function makeScanner(onEntry) {
  let depth = 0, inStr = false, esc = false, capturing = false, parts = [];
  return function feed(s) {
    let from = capturing ? 0 : -1;
    for (let i = 0, n = s.length; i < n; i++) {
      const c = s.charCodeAt(i);
      if (inStr) {
        if (esc) esc = false;
        else if (c === 92) esc = true;          // \
        else if (c === 34) inStr = false;       // "
        continue;
      }
      if (c === 34) { inStr = true; continue; }
      if (c === 123 || c === 91) {              // { [
        depth++;
        if (depth === 2 && c === 123) { capturing = true; from = i; parts = []; }
      } else if (c === 125 || c === 93) {       // } ]
        if (depth === 2 && capturing) {
          parts.push(s.slice(from, i + 1));
          capturing = false; from = -1;
          onEntry(parts.length === 1 ? parts[0] : parts.join(''));
          parts = [];
        }
        depth--;
      }
    }
    if (capturing) parts.push(s.slice(from));
  };
}

async function readTable(base, table, path, existing, lang) {
  const spec = existing ? EN[table] : SLIM[table];
  const res = await fetch(base + path);
  if (!res.ok) { const e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
  const out = existing || {};
  let count = 0, bytes = 0, lastPost = 0;
  const onEntry = (txt) => {
    if (spec.want && !spec.want(txt)) return;
    let d;
    try { d = JSON.parse(txt); } catch (e) { const er = new Error('formato inesperado en ' + table); er.format = true; throw er; }
    if (d.redacted || d.blacklisted || d.hash === undefined) return;
    if (existing) {
      const v = out[d.hash];
      if (!v) return;
      const p = d.displayProperties || {};
      v.en = p.name || '';
      if (spec.desc(v)) v.ed = p.description || '';
      count++;
      return;
    }
    const v = spec.slim(d);
    if (v) { out[d.hash] = v; count++; }
  };
  const feed = makeScanner(onEntry);
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      feed(dec.decode(value, { stream: true }));
      if (bytes - lastPost > 2e6) { lastPost = bytes; post({ type: 'progress', table, bytes, lang }); }
    }
    feed(dec.decode());
  } else {
    const txt = await res.text();
    bytes = txt.length;
    feed(txt);
  }
  post({ type: 'progress', table, bytes, lang, done: true });
  // las actividades son un extra: si Bungie cambia cómo las arma, la sincronización sigue sin ellas
  if (!count && !existing && !spec.optional) { const e = new Error('la tabla ' + table + ' llegó vacía'); e.format = true; throw e; }
  return out;
}

if (typeof self !== 'undefined') self.onmessage = async (ev) => {
  const { base, paths, pathsEn } = ev.data || {};
  const defs = {};
  try {
    for (const table of Object.keys(SLIM)) {
      if (!paths[table]) {
        if (SLIM[table].optional) { defs[SLIM[table].key] = {}; continue; }
        const e = new Error('falta la tabla ' + table + ' en el manifest'); e.format = true; throw e;
      }
      try {
        defs[SLIM[table].key] = await readTable(base, table, paths[table], null, 'local');
      } catch (e) {
        if (!SLIM[table].optional) throw e;
        defs[SLIM[table].key] = {};
        post({ type: 'warn', table, message: e.message, status: e.status || 0 });
      }
    }
    if (pathsEn) {
      for (const table of Object.keys(EN)) {
        // los nombres en inglés son un extra: si fallan, se sigue sin ellos
        if (pathsEn[table]) {
          try { await readTable(base, table, pathsEn[table], defs[EN[table].key], 'en'); } catch (e) { post({ type: 'warn', table, lang: 'en', message: e.message, status: e.status || 0 }); }
        }
      }
    }
    post({ type: 'done', defs });
  } catch (e) {
    post({ type: 'error', message: e.message, status: e.status || 0, format: !!e.format, url: base });
  }
};

// Para las pruebas: el mismo lector, accesible si se carga fuera de un worker
if (typeof module !== 'undefined') module.exports = { makeScanner, slimItem, slimActivity, slimSet, SLIM, EN, NEED_PERKS };
