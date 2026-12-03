/* =========================================================
   Importar builds a la mesa de pruebas
   Acepta:
     · un link de DIM: dim.gg/xxxxxxx (se lee de la API pública de DIM, /loadout_share, que deja leerlo desde
       cualquier página) o app.destinyitemmanager.com/loadouts?loadout=… (la build viene dentro del link).
       Con DIM llegan los hashes exactos: subclase con sus plugs, armas (con perks si el link los trae),
       armadura, mods, artefacto y stats buscados.
     · el texto de una build copiado de una página (Mobalytics u otra): se reconocen los nombres, en inglés o en
       español, contra la biblioteca del juego (subclase, súper, habilidades, aspectos, fragmentos, armas,
       exótico, mods de armadura, perks del artefacto y bonos de set).
   Mobalytics no ofrece una forma abierta de leer sus builds desde otra página: de ahí se usa el link de DIM
   que suele traer la build, o el texto copiado.
   ========================================================= */
(function () {
  'use strict';

  const DIM_SHARE = 'https://api.destinyitemmanager.com/loadout_share?shareId=';
  const RE_DIMGG = /(?:https?:\/\/)?dim\.gg\/([a-z0-9]{7,})/i;
  const PC_BUCKET = { 'enhancements.v2_head': 3448274439, 'enhancements.v2_arms': 3551918588, 'enhancements.v2_chest': 14239492, 'enhancements.v2_legs': 20886954, 'enhancements.v2_class_item': 1585787867 };

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`´]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

  /** Qué pegó la persona */
  function detect(text) {
    const t = String(text || '').trim();
    if (!t) return { kind: 'empty' };
    const gg = RE_DIMGG.exec(t);
    if (gg) return { kind: 'dimgg', id: gg[1].toLowerCase() };
    const url = /https?:\/\/[^\s]*destinyitemmanager\.com\/[^\s]*loadouts\?[^\s]+/i.exec(t);
    if (url) {
      try {
        const q = new URL(url[0]).searchParams.get('loadout');
        if (q) return { kind: 'dimurl', loadout: JSON.parse(q) };
      } catch (e) { return { kind: 'bad', why: 'El link de DIM está cortado o mal copiado.' }; }
    }
    if (/^\s*https?:\/\/(www\.)?mobalytics\.gg\//i.test(t) && t.split(/\s+/).length === 1) return { kind: 'moba-url' };
    if (/^\s*https?:\/\/\S+\s*$/i.test(t)) return { kind: 'other-url' };
    return { kind: 'text', text: t };
  }

  /** Lee un link corto de DIM (dim.gg) */
  async function fetchShare(id) {
    let res;
    try { res = await fetch(DIM_SHARE + encodeURIComponent(id)); } catch (e) { throw new Error('No se pudo conectar con DIM. Revisá la conexión y probá de nuevo.'); }
    if (res.status === 404) throw new Error('DIM no encuentra ese link (puede estar mal copiado o haber sido borrado).');
    if (!res.ok) throw new Error('DIM respondió con un error (' + res.status + '). Probá de nuevo en un rato.');
    const j = await res.json();
    if (!j || !j.loadout) throw new Error('DIM devolvió una respuesta sin build.');
    return j.loadout;
  }

  /* ---------- armado de la mesa a partir de lo reconocido ---------- */
  // parts: { name, cls, sub: { h, sel } | null, subPlugs: [hash], weapons: [{ h, perks: [hash], sel }], exo, armor: [hash],
  //          setCounts: { setHash: n }, mods: [hash], modsByBucket: { bucket: [hash] }, art: [hash], goal: { stat: v } }
  function buildState(defs, parts) {
    const CAT = App.d2cat, A = App.d2arm, AR = App.d2art;
    const st = { v: 2, cls: 0, sub: null, exo: null, w: [null, null, null], tgt: [null, null, null], arm: { set: {}, mods: {}, goal: {} }, art: null };
    const found = [], missing = [], notes = [];
    const N = (h) => (defs.item[h] || {}).n || String(h);

    // exótico de armadura (define la clase si no vino)
    let exoH = parts.exo && defs.item[parts.exo] && defs.item[parts.exo].t === 2 ? parts.exo : null;
    // clase
    let cls = parts.cls;
    if (cls === undefined || cls === null || cls > 2) cls = exoH ? defs.item[exoH].cls : undefined;

    // subclase
    let sub = null;
    if (parts.sub && defs.item[parts.sub.h]) {
      sub = CAT.virtual(defs, parts.sub.h);
      if (cls === undefined || cls > 2) cls = defs.item[parts.sub.h].cls;
    } else if ((parts.subPlugs || []).length) {
      // la subclase cuyos aspectos, fragmentos y habilidades incluyen más de lo reconocido
      let best = null;
      for (const c of cls !== undefined && cls <= 2 ? [cls] : [0, 1, 2]) {
        for (const h of CAT.subclasses(defs, c)) {
          const it = CAT.virtual(defs, h);
          const all = new Set(it.so.flatMap((s) => s.opts));
          let score = parts.subPlugs.filter((p) => all.has(p)).length;
          if (parts.subHint && parts.subHint(defs.item[h])) score += 0.5;
          if (!best || score > best.score) best = { it, score, cls: c };
        }
      }
      if (best && best.score >= 1) { sub = best.it; cls = best.cls; }
    }
    if (cls === undefined || cls > 2) cls = 0;
    st.cls = cls;
    if (sub) {
      const sel = {};
      if (parts.sub && parts.sub.sel) {
        for (const [i, h] of Object.entries(parts.sub.sel)) if (sub.so[i] && sub.so[i].opts.includes(+h)) sel[i] = +h;
      }
      const used = new Set(Object.values(sel));
      for (const p of parts.subPlugs || []) {
        if (used.has(p)) continue;
        const i = sub.so.findIndex((s, k) => sel[k] === undefined && s.opts.includes(p));
        if (i >= 0) { sel[i] = p; used.add(p); }
      }
      st.sub = { id: sub.id, sel };
      found.push('Subclase: ' + N(sub.h) + (used.size ? ' (' + [...used].map(N).join(', ') + ')' : ' (sin súper, aspectos ni fragmentos elegidos: quedan los de base)'));
    } else if ((parts.subPlugs || []).length) missing.push('No pude saber la subclase.');

    // armas: a su ranura según el tipo de ranura; perks a la columna que los tiene
    for (const w of parts.weapons || []) {
      const d = defs.item[w.h];
      if (!d) continue;
      const k = CAT.WEAPON_SLOTS.indexOf(d.b);
      if (k < 0 || st.w[k]) continue;
      let it = d.so ? CAT.virtual(defs, w.h) : null;
      if (!it) { const alt = CAT.weapons(defs, d.b).find((h) => norm(defs.item[h].n) === norm(d.n)); if (alt) it = CAT.virtual(defs, alt); }
      if (!it) { missing.push(d.n + ' (no está en la biblioteca)'); continue; }
      const sel = {};
      if (w.sel) for (const [i, h] of Object.entries(w.sel)) if (it.so[i] && it.so[i].opts.includes(+h)) sel[i] = +h;
      for (const p of w.perks || []) {
        const i = it.so.findIndex((s, j) => sel[j] === undefined && s.opts.includes(+p));
        if (i >= 0) sel[i] = +p;
      }
      st.w[k] = { id: it.id, sel };
      found.push('Arma: ' + d.n + (Object.keys(sel).length ? ' (con ' + Object.values(sel).map(N).join(', ') + ')' : ''));
    }
    if ((parts.weapons || []).length && st.w.some(Boolean) && st.w.filter(Boolean).every((w) => !Object.keys(w.sel).length)) notes.push('Las armas vienen sin perks: elegí el roll o usá ✨ Optimizar.');

    // exótico de armadura
    if (exoH && defs.item[exoH].cls === cls) {
      const it = CAT.virtual(defs, exoH);
      if (it) { st.exo = it.id; found.push('Exótico: ' + N(exoH)); }
    } else if (exoH) missing.push(N(exoH) + ' es de otra clase.');
    const exoB = st.exo ? defs.item[exoH].b : 0;

    // armadura de sets: piezas, o cantidad de piezas por set
    for (const h of parts.armor || []) {
      const d = defs.item[h];
      if (!d || d.t !== 2 || !d.set || d.b === exoB) continue;
      st.arm.set[d.b] = d.set;
    }
    for (const [sh, n] of Object.entries(parts.setCounts || {})) {
      const s = A.setByHash(defs, cls, sh);
      if (!s) continue;
      const have = Object.values(st.arm.set).filter((x) => String(x) === String(s.h)).length;
      const free = App.d2cat.ARMOR_SLOTS.filter((b) => b !== exoB && !st.arm.set[b] && s.slots[b]);
      free.slice(0, Math.max(0, n - have)).forEach((b) => { st.arm.set[b] = s.h; });
    }
    const setNames = [...new Set(Object.values(st.arm.set))].map((h) => { const s = A.setByHash(defs, cls, h); const c = Object.values(st.arm.set).filter((x) => x === h).length; return s ? s.n + ' ×' + c : null; }).filter(Boolean);
    if (setNames.length) found.push('Sets: ' + setNames.join(', '));

    // mods de armadura: cada uno a la ranura de su pieza (los de stat, a la primera ranura general libre)
    const placed = [];
    const place = (b, h) => {
      const p = defs.item[h];
      if (!p) return false;
      const socks = A.modSockets(defs, cls, b);
      const sel = st.arm.mods[b] = st.arm.mods[b] || {};
      const sk = socks.find((s) => sel[s.i] === undefined && (s.opts.includes(+h) || s.opts.some((o) => norm(N(o)) === norm(p.n))));
      if (!sk) return false;
      sel[sk.i] = sk.opts.includes(+h) ? +h : sk.opts.find((o) => norm(N(o)) === norm(p.n));
      placed.push(p.n);
      return true;
    };
    for (const [b, hs] of Object.entries(parts.modsByBucket || {})) for (const h of hs) { if (App.d2cat.ARMOR_SLOTS.includes(Number(b))) place(Number(b), h); }
    for (const h of parts.mods || []) {
      const p = defs.item[h];
      if (!p || A.isEmptyPlug(p)) continue;
      const b = PC_BUCKET[p.pc];
      const ok = b ? place(b, h) : App.d2cat.ARMOR_SLOTS.some((x) => place(x, h));
      if (!ok && p.pc && /^enhancements/.test(p.pc)) missing.push(p.n + ' (no entra en ninguna ranura libre)');
    }
    if (placed.length) found.push('Mods: ' + placed.join(', '));

    // artefacto: el que tiene más de los perks; los de tier alto primero, cada uno en la ranura más baja que lo toma
    if ((parts.art || []).length) {
      let best = null;
      for (const a of AR.list(defs)) {
        const all = a.tiers.flat();
        const hit = parts.art.filter((h) => all.includes(+h) || all.some((x) => norm(N(x)) === norm(N(h))));
        if (!best || hit.length > best.hit.length) best = { a, hit };
      }
      if (best && best.hit.length) {
        const a = best.a, sel = {};
        const toPerk = (h) => (a.tiers.flat().includes(+h) ? +h : a.tiers.flat().find((x) => norm(N(x)) === norm(N(h))));
        const perks = [...new Set(best.hit.map(toPerk))].sort((x, y) => AR.tierOf(a, y) - AR.tierOf(a, x));
        for (const h of perks) {
          const t = AR.tierOf(a, h);
          const k = a.slots.map((m, i) => i).filter((i) => sel[i] === undefined && a.slots[i] >= t).sort((x, y) => a.slots[x] - a.slots[y])[0];
          if (k !== undefined) sel[k] = h; else missing.push(N(h) + ' (no queda ranura de artefacto para su tier)');
        }
        st.art = { h: a.h, sel };
        found.push('Artefacto: ' + a.n + ' (' + Object.keys(sel).length + ' perks)');
        const other = parts.art.length - best.hit.length;
        if (other > 0) notes.push(other + (other === 1 ? ' perk de artefacto es' : ' perks de artefacto son') + ' de otro artefacto: se usa uno por vez.');
      } else missing.push('Los perks de artefacto no están en ningún artefacto actual.');
    }

    // objetivo de stats
    for (const [s, v] of Object.entries(parts.goal || {})) if (A.STATS.includes(Number(s)) && v > 0) st.arm.goal[s] = Math.min(200, Math.round(v / 5) * 5);
    if (Object.keys(st.arm.goal).length) found.push('Objetivo de stats: ' + Object.entries(st.arm.goal).map(([s, v]) => A.statName(defs, Number(s)) + ' ' + v).join(', '));

    return { st, found, missing, notes, name: parts.name || '' };
  }

  /* ---------- DIM ---------- */
  function fromDim(defs, lo) {
    const items = [...(lo.equipped || []), ...(lo.unequipped || [])];
    const equipped = lo.equipped || [];
    const parts = { name: lo.name || '', cls: lo.classType, weapons: [], armor: [], subPlugs: [], mods: [], modsByBucket: {}, art: [], goal: {}, setCounts: {} };
    const P = lo.parameters || {};
    for (const x of equipped.length ? equipped : items) {
      const d = defs.item[x.hash];
      if (!d) continue;
      if (d.t === 16 && !parts.sub) parts.sub = { h: x.hash, sel: x.socketOverrides || {} };
      else if (d.t === 3) {
        const byB = (P.modsByBucket || {})[d.b] || [];
        parts.weapons.push({ h: x.hash, sel: x.socketOverrides || {}, perks: byB });
      } else if (d.t === 2) {
        if (d.tier === 6) parts.exo = x.hash;
        else parts.armor.push(x.hash);
      }
    }
    if (!parts.exo && P.exoticArmorHash > 0) parts.exo = P.exoticArmorHash;
    parts.mods = P.mods || [];
    for (const [b, hs] of Object.entries(P.modsByBucket || {})) if (App.d2cat.ARMOR_SLOTS.includes(Number(b))) parts.modsByBucket[b] = hs;
    parts.art = (P.artifactUnlocks && P.artifactUnlocks.unlockedItemHashes) || [];
    parts.setCounts = P.setBonuses || {};
    for (const c of P.statConstraints || []) {
      const v = c.minStat !== undefined ? c.minStat : c.minTier !== undefined ? c.minTier * 10 : 0;
      if (v > 0) parts.goal[c.statHash] = v;
    }
    const r = buildState(defs, parts);
    r.source = 'DIM';
    if (lo.notes) r.notes.push('Notas de la build: ' + String(lo.notes).slice(0, 300));
    return r;
  }

  /* ---------- texto copiado de una página ---------- */
  let idxDefs = null, idx = null;
  function nameIndex(defs) {
    if (idxDefs === defs && idx) return idx;
    const CAT = App.d2cat, A = App.d2arm, AR = App.d2art;
    const map = new Map();
    const add = (name, e) => {
      const k = norm(name);
      if (!k || k.length < 3) return;
      const l = map.get(k) || [];
      if (!l.some((x) => x.kind === e.kind && x.h === e.h)) l.push(e);
      map.set(k, l);
    };
    const both = (h, e) => { const d = defs.item[h]; if (!d) return; add(d.n, e); if (d.en) add(d.en, e); };
    for (const c of [0, 1, 2]) {
      for (const h of CAT.subclasses(defs, c)) {
        const it = CAT.virtual(defs, h);
        for (const s of it.so) for (const p of s.opts) both(p, { kind: 'sub', h: p });
      }
      for (const h of CAT.exotics(defs, c)) both(h, { kind: 'exo', h: +h });
      for (const b of CAT.ARMOR_SLOTS) for (const sk of A.modSockets(defs, c, b)) for (const p of sk.opts) both(p, { kind: 'mod', h: p });
      for (const s of A.sets(defs, c)) {
        add(s.n, { kind: 'set', h: s.h, n: 2 });
        for (const pk of s.perks) if (pk.p) { add(pk.p.n, { kind: 'set', h: s.h, n: pk.count }); if (pk.p.en) add(pk.p.en, { kind: 'set', h: s.h, n: pk.count }); }
      }
    }
    for (const b of CAT.WEAPON_SLOTS) for (const h of CAT.weapons(defs, b)) both(h, { kind: 'w', h: +h });
    for (const a of AR.list(defs)) for (const p of a.tiers.flat()) both(p, { kind: 'art', h: p });
    idx = map; idxDefs = defs;
    return idx;
  }

  const CLASS_RE = [[0, /\b(titan|titán)\b/i], [1, /\b(hunter|cazador|cazadora)\b/i], [2, /\b(warlock|hechicero|hechicera)\b/i]];
  const EL_RE = [['prism', /\b(prismatic|prismátic[oa]|prismatic[oa])\b/i], [2, /\b(arc|arco)\b/i], [3, /\bsolar\b/i], [4, /\b(void|vacío|vacio)\b/i], [6, /\b(stasis|estasis|éstasis)\b/i], [7, /\b(strand|cuerda|atadura)\b/i]];

  function fromText(defs, text) {
    const I = nameIndex(defs);
    const pieces = String(text).split(/\r?\n|\t|•|\||;|,/).map((s) => s.trim()).filter(Boolean);
    const parts = { subPlugs: [], weapons: [], mods: [], art: [], setCounts: {} };
    const unknown = [];
    const seen = new Set();
    for (const line of pieces) {
      // "Lost Signal Legendary Grenade Launcher": el nombre seguido de rareza y tipo
      const cand = [line, line.replace(/\s+(legendary|exotic|legendari[oa]|exótic[oa]|rare|raro)\b.*$/i, '')];
      let hit = null;
      for (const c of cand) { const l = I.get(norm(c)); if (l) { hit = l; break; } }
      if (!hit) {
        if (/^[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ'’-]*(\s+[\wÁÉÍÓÚÑáéíóúñ'’:-]+){0,4}$/.test(line) && line.length <= 40) unknown.push(line);
        continue;
      }
      for (const e of hit) {
        const key = e.kind + ':' + e.h;
        if (seen.has(key)) continue;
        seen.add(key);
        if (e.kind === 'sub') parts.subPlugs.push(e.h);
        else if (e.kind === 'w') parts.weapons.push({ h: e.h, perks: [] });
        else if (e.kind === 'exo') { if (!parts.exo) parts.exo = e.h; }
        else if (e.kind === 'mod') parts.mods.push(e.h);
        else if (e.kind === 'art') parts.art.push(e.h);
        else if (e.kind === 'set') parts.setCounts[e.h] = Math.max(parts.setCounts[e.h] || 0, e.n);
      }
    }
    const cm = CLASS_RE.find(([, re]) => re.test(text));
    if (cm) parts.cls = cm[0];
    const em = EL_RE.find(([, re]) => re.test(text));
    if (em) parts.subHint = (d) => (em[0] === 'prism' ? /prism/i.test((d.en || '') + ' ' + d.n) : d.e === em[0]);
    // un mismo nombre puede ser de varias clases (un exótico, un mod): se descartan los de otra clase al armar
    const r = buildState(defs, parts);
    r.source = 'texto';
    const NOISE = [/^(subclass|subclase|super|súper|abilities|habilidades|aspects|aspectos|fragments|fragmentos|weapons|armas|armor|armadura|head|hands|arms|chest|legs|class|empty|artifact|artefacto|stats|gear and mods|mods|by)$/i,
      /^(head|hands|arms|chest|legs|class( item)?|helmet|gauntlets)\s+empty$/i, /^by\s/i,
      /^(prismatic|solar|arc|void|stasis|strand|hunter|titan|warlock|pve|pvp)$/i];
    r.unknown = [...new Set(unknown)].filter((u) => !NOISE.some((re) => re.test(u))).slice(0, 12);
    if (!r.found.length) r.missing.push('No reconocí ningún nombre. Copiá la página de la build entera (subclase, armas, mods…).');
    return r;
  }

  App.d2imp = { detect, fetchShare, fromDim, fromText, buildState, norm };
})();
