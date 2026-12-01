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

const COSMETIC = /shader|skins|ornament|emote|transmat|ship|sparrow|spawnfx|projection|finisher|memento|tracker|mementos|hologram/i;

function slimItem(d) {
  const p = d.displayProperties || {};
  const t = d.itemType;
  if (t === 3 || t === 2) {
    if (!d.equippable && !(d.inventory && d.inventory.bucketTypeHash)) return null;
    const so = d.sockets || {};
    return {
      n: p.name || '', i: p.icon || '', t, st: d.itemSubType || 0, tn: d.itemTypeDisplayName || '',
      tier: (d.inventory && d.inventory.tierType) || 0, tierN: (d.inventory && d.inventory.tierTypeName) || '',
      b: (d.inventory && d.inventory.bucketTypeHash) || 0,
      dmg: d.defaultDamageTypeHash || 0, cls: d.classType === undefined ? 3 : d.classType,
      sg: (d.stats && d.stats.statGroupHash) || 0,
      sc: (so.socketCategories || []).map((c) => [c.socketCategoryHash, c.socketIndexes || []])
    };
  }
  if (d.plug) {
    const pc = d.plug.plugCategoryIdentifier || '';
    if (COSMETIC.test(pc)) return null;
    return {
      n: p.name || '', i: p.icon || '', d: p.description || '', t, tn: d.itemTypeDisplayName || '', pc,
      inv: (d.investmentStats || []).filter((s) => s.value).map((s) => [s.statTypeHash, s.value, s.isConditionallyActive ? 1 : 0])
    };
  }
  return null;
}

const SLIM = {
  DestinyInventoryItemDefinition: {
    key: 'item', slim: slimItem,
    // filtro barato sobre el texto antes de interpretarlo: solo armas, armaduras y plugs
    want: (s) => s.indexOf('"plug":{') !== -1 || /"itemType":[23],/.test(s)
  },
  DestinyStatDefinition: { key: 'stat', slim: (d) => ({ n: (d.displayProperties || {}).name || '', d: (d.displayProperties || {}).description || '' }) },
  DestinySocketCategoryDefinition: { key: 'cat', slim: (d) => ({ n: (d.displayProperties || {}).name || '', style: d.categoryStyle || 0 }) },
  DestinyDamageTypeDefinition: { key: 'dmg', slim: (d) => ({ n: (d.displayProperties || {}).name || '', i: (d.displayProperties || {}).icon || '', e: d.enumValue || 0 }) },
  DestinyInventoryBucketDefinition: { key: 'bucket', slim: (d) => ({ n: (d.displayProperties || {}).name || '' }) },
  DestinyStatGroupDefinition: { key: 'sg', slim: (d) => ({ ss: (d.scaledStats || []).map((s) => [s.statHash, s.maximumValue || 0, s.displayAsNumeric ? 1 : 0]) }) }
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

async function readTable(base, table, path) {
  const spec = SLIM[table];
  const res = await fetch(base + path);
  if (!res.ok) { const e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
  const out = {};
  let count = 0, bytes = 0, lastPost = 0;
  const onEntry = (txt) => {
    if (spec.want && !spec.want(txt)) return;
    let d;
    try { d = JSON.parse(txt); } catch (e) { const er = new Error('formato inesperado en ' + table); er.format = true; throw er; }
    if (d.redacted || d.blacklisted) return;
    const v = spec.slim(d);
    if (v && d.hash !== undefined) { out[d.hash] = v; count++; }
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
      if (bytes - lastPost > 2e6) { lastPost = bytes; post({ type: 'progress', table, bytes }); }
    }
    feed(dec.decode());
  } else {
    const txt = await res.text();
    bytes = txt.length;
    feed(txt);
  }
  post({ type: 'progress', table, bytes, done: true });
  if (!count) { const e = new Error('la tabla ' + table + ' llegó vacía'); e.format = true; throw e; }
  return out;
}

if (typeof self !== 'undefined') self.onmessage = async (ev) => {
  const { base, paths } = ev.data || {};
  const defs = {};
  try {
    for (const table of Object.keys(SLIM)) {
      if (!paths[table]) { const e = new Error('falta la tabla ' + table + ' en el manifest'); e.format = true; throw e; }
      defs[SLIM[table].key] = await readTable(base, table, paths[table]);
    }
    post({ type: 'done', defs });
  } catch (e) {
    post({ type: 'error', message: e.message, status: e.status || 0, format: !!e.format, url: base });
  }
};

// Para las pruebas: el mismo lector, accesible si se carga fuera de un worker
if (typeof module !== 'undefined') module.exports = { makeScanner, slimItem, SLIM };
