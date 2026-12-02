/* =========================================================
   Diagnóstico de una build (mesa de pruebas)
   Toma la build armada y el objetivo, describe cada pieza con la base de conocimiento (o con lo que se
   reconoce en su descripción en inglés) y cruza las etiquetas con reglas. Cada aviso nombra las piezas,
   explica el porqué y dice de dónde sale la regla.
   Entrada: { defs, build: { sub: {item, sel}, exo: {item}, w: [{item, sel} | null ×3], arm? }, obj: { k, info }, nums? }
     arm: { cls, exoBucket, set: { bucket: setHash }, mods: { bucket: { ranura: mod } } } (armadura legendaria)
     art: { h, sel: { ranura: perk } } (artefacto)
   Salida:  { findings: [{ lvl, kind, text, src, w, bonus }], unknown: [nombres], dmg: [por arma], score, light }
   ========================================================= */
(function () {
  'use strict';

  const SLOT_ES = ['arma cinética', 'arma de energía', 'arma de poder'];
  const SRC_ES = { juego: 'cómo funciona en el juego', court: 'guía de acumulación de bonus (Court)', desc: 'reconocido en la descripción de Bungie', bungie: 'datos de Bungie' };
  const STAT_PC = /barrel|magazine|scope|sight|stock|grip|masterwork|guard|blade|arrow|bowstring|battery|tube|haft|launcher_barrel|projectile/i;
  const TRAIT_PC = /frames|origins|intrinsics/i;

  /* ---------- Perfil de una pieza: base de conocimiento + descripción ---------- */
  function detect(text) {
    const KB = App.d2kb;
    const t = text || '';
    const verbs = Object.keys(KB.VERBS).filter((v) => KB.VERBS[v].re.test(t));
    return {
      verbs,
      grantsRadiant: /\b(grants?|become|becomes|gain|gains|makes?)\b[^.]{0,40}\bradiant\b/i.test(t),
      benefitsRadiant: /\bwhile (you are )?radiant\b/i.test(t),
      appliesWeaken: /\bweakens?\b|\bweakening\b/i.test(t) && !/\bweakened (targets|enemies|combatants)\b/i.test(t),
      prec: /\bprecision\b/i.test(t),
      kill: /\b(defeat|defeating|final blows?|kills?)\b/i.test(t)
    };
  }

  // Qué tipo de pieza es (rasgo, marco intrínseco, pieza de stats): tampoco cambia
  const kindCache = new WeakMap();
  function kindOf(p) {
    let k = kindCache.get(p);
    if (!k) {
      const pc = p.pc || '';
      k = { trait: TRAIT_PC.test(pc), intr: /intrinsics/i.test(pc), stat: STAT_PC.test(pc) };
      kindCache.set(p, k);
    }
    return k;
  }

  // El perfil de una pieza no cambia: se calcula una vez por pieza (las búsquedas en su descripción son lo más caro)
  const profCache = new WeakMap();
  function profile(p) {
    let pr = profCache.get(p);
    if (!pr) { pr = computeProfile(p); profCache.set(p, pr); }
    return pr;
  }
  function computeProfile(p) {
    const KB = App.d2kb;
    const known = p.en ? KB.perks[KB.norm(p.en)] : null;
    const d = detect(p.ed);
    return {
      known: !!known,
      trig: known ? known.trig : (d.kill ? ['kill'] : []),
      eff: known ? known.eff : [],
      cat: known ? known.cat : null,
      prec: known ? !!known.prec : d.prec,
      precSrc: known ? 'juego' : 'desc',
      verb: known && known.verb ? known.verb : d.verbs.filter((v) => !['radiant'].includes(v)),
      mentions: d.verbs,
      boss: !!(known && known.boss),
      needs3: !!(known && known.needs3),
      needsVoid: !!(known && known.needsVoid),
      note: known && known.note,
      grantsRadiant: d.grantsRadiant,
      benefitsRadiant: d.benefitsRadiant,
      appliesWeaken: d.appliesWeaken,
      detected: !known && (d.verbs.length > 0 || d.prec || d.kill || d.grantsRadiant || d.appliesWeaken)
    };
  }

  /* ---------- Piezas de la build ---------- */
  function pieces(defs, build) {
    const D = (h) => defs.item[h];
    const out = [];
    const plugsOf = (slotKey, slotEs, ref) => {
      if (!ref || !ref.item) return;
      const item = ref.item, d = D(item.h);
      if (!d) return;
      const sel = ref.sel || {};
      item.so.forEach((s, i) => {
        if (!s.vis) return;
        const h = sel[i] !== undefined ? sel[i] : s.p;
        const p = D(h);
        if (!p || !p.n || p.t === 2 || p.t === 3) return;
        out.push({ slot: slotKey, slotEs, idx: i, h, orig: s.p, p, prof: profile(p), kind: kindOf(p), item, def: d });
      });
    };
    plugsOf('sub', 'subclase', build.sub);
    plugsOf('exo', 'exótico', build.exo);
    (build.w || []).forEach((w, k) => plugsOf('w' + k, SLOT_ES[k], w));
    if (build.arm && App.d2arm) armPieces(defs, build.arm, out);
    if (build.art && App.d2art) {
      for (const c of App.d2art.chosen(defs, build.art)) {
        if (c.p && c.p.n) out.push({ slot: 'art', slotEs: 'artefacto', idx: c.k, h: c.h, orig: c.h, p: c.p, prof: profile(c.p), kind: kindOf(c.p) });
      }
    }
    return out;
  }

  /* ---------- Armadura: perks de los sets activos y mods de cada pieza ---------- */
  function armPieces(defs, arm, out) {
    const A = App.d2arm;
    for (const a of A.activeSets(defs, arm.cls, arm.set)) {
      for (const pk of a.active) {
        out.push({ slot: 'arm', slotEs: 'bono de ' + pk.count + ' piezas de ' + a.set.n, idx: -1, h: pk.h, orig: pk.h, p: pk.p, prof: profile(pk.p), kind: kindOf(pk.p), arm: 'set' });
      }
    }
    for (const [b, sel] of Object.entries(arm.mods || {})) {
      for (const [i, h] of Object.entries(sel || {})) {
        const p = defs.item[h];
        // los mods de stat solo suben stats: van en el plan de stats, no en el diagnóstico
        if (!p || !p.n || A.isEmptyPlug(p) || A.statOf(p)) continue;
        out.push({ slot: 'arm', slotEs: 'mod de ' + A.slotEs(defs, Number(b)), idx: Number(i), h: +h, orig: +h, p, prof: profile(p), kind: kindOf(p), arm: 'mod', b: Number(b) });
      }
    }
  }

  // Qué hace una pieza de armadura según su descripción en inglés (energía de habilidades, supervivencia)
  // y para qué armas sirve (tipo, elemento o munición que nombra)
  const WTYPE = [[6, /\bauto rifles?\b/i], [7, /\bshotguns?\b/i], [8, /\bmachine guns?\b/i], [9, /\bhand cannons?\b/i], [10, /\brocket launchers?\b/i],
    [11, /(?<!linear )\bfusion rifles?\b/i], [12, /\bsniper rifles?\b/i], [13, /\bpulse rifles?\b/i], [14, /\bscout rifles?\b/i], [17, /\bsidearms?\b/i],
    [18, /\bswords?\b/i], [22, /\blinear fusion rifles?\b/i], [23, /\bgrenade launchers?\b/i], [24, /\bsubmachine guns?\b|\bsmgs?\b/i], [25, /\btrace rifles?\b/i],
    [31, /\bbows?\b/i], [33, /\bglaives?\b/i]];
  const WTYPE_ES = { 6: 'rifles automáticos', 7: 'escopetas', 8: 'ametralladoras', 9: 'cañones de mano', 10: 'lanzacohetes', 11: 'rifles de fusión', 12: 'rifles de francotirador',
    13: 'rifles de pulsos', 14: 'rifles de explorador', 17: 'pistolas', 18: 'espadas', 22: 'rifles de fusión lineal', 23: 'lanzagranadas', 24: 'subfusiles', 25: 'rifles de rastreo', 31: 'arcos', 33: 'gujas' };
  const STAT_EN = { weapons: 2996146975, health: 392767087, class: 1943323491, grenade: 1735777505, super: 144602215, melee: 4244567218 };
  const ELEM_EN = { kinetic: 1, arc: 2, solar: 3, void: 4, stasis: 6, strand: 7 };
  const ELEM_ES = { 1: 'cinético', 2: 'Arco', 3: 'Solar', 4: 'Vacío', 6: 'Estasis', 7: 'Cuerda' };
  const AMMO_ES = { 1: 'munición primaria', 2: 'munición especial', 3: 'munición pesada' };
  const armCache = new WeakMap();
  function armInfo(p) {
    let r = armCache.get(p);
    if (r) return r;
    const name = p.en || '', t = (p.en || '') + '. ' + (p.ed || '');
    const isMod = /^enhancements/.test(p.pc || '');
    const eff = [];
    if (/\b(grenade|melee|class ability|super|ability) energy\b/i.test(t)) eff.push('ability_energy');
    if (/\bheal|\bhealth\b|damage resistance|\bovershield|restoration|\bcure\b|woven mail|frost armor/i.test(t)) eff.push('survival');
    // el tipo de arma se busca en el nombre del mod (Hand Cannon Loader) o en la descripción del bono de set
    const src = isMod ? name : t;
    const types = WTYPE.filter(([, re]) => re.test(src)).map(([st]) => st).filter((st, i, a) => !(st === 11 && a.includes(22)));
    // elemento y munición, solo en el nombre de los mods (en un bono de set, "Heavy ammo" suele ser lo que da, no lo que pide)
    const em = isMod ? /\b(kinetic|arc|solar|void|stasis|strand)\b(?= (weapon|siphon|surge|holster|reserves|loader|dexterity|targeting|scavenger))/i.exec(name)
      : /\b(kinetic|arc|solar|void|stasis|strand) weapons?\b/i.exec(t);
    // "Primary Ammo Weapons" sí es lo que pide, también en un bono de set (Primary Honing)
    const am = (isMod ? /\b(primary|special|heavy)\b(?= ammo)/i.exec(name) : null) || /\b(primary|special|heavy) ammo weapons?\b/i.exec(t);
    // "while your Void or Prismatic subclass is equipped": solo funciona con esa subclase
    const sr = /\bwhile your ((?:arc|solar|void|stasis|strand|prismatic)(?:(?:, | or )(?:arc|solar|void|stasis|strand|prismatic))*) subclass is equipped/i.exec(t);
    const subReq = sr ? sr[1].toLowerCase().split(/, | or /).map((w) => (w === 'prismatic' ? 'prismatic' : ELEM_EN[w])) : [];
    // campeones que nombra (aturdir Sobrecarga, Imparable o Barrera)
    const champ = isMod ? [] : ['overload', 'unstoppable', 'barrier'].filter((c) => new RegExp('\\b' + c + '\\b', 'i').test(t));
    // bonos que crecen con un stat de armadura ("based on your Weapons stat")
    const sc = /\bbased on your (weapons|health|class|grenade|super|melee) stat\b/i.exec(t);
    r = { eff, types, elem: em ? ELEM_EN[em[1].toLowerCase()] : 0, ammo: am ? { primary: 1, special: 2, heavy: 3 }[am[1].toLowerCase()] : 0,
      scale: sc ? STAT_EN[sc[1].toLowerCase()] : 0, subReq, champ };
    armCache.set(p, r);
    return r;
  }

  /* ---------- Reglas ---------- */
  function run(input) {
    const { defs, build, obj } = input;
    const KB = App.d2kb;
    const k = (obj && obj.k) || {};
    // números de la comunidad (Compendium), si están: { nombreNormalizado: { dmg: {min,max} } }
    const nums = input.nums || null;
    const num = (p) => (nums && p.en ? (nums[KB.norm(p.en)] || {}).dmg || null : null);
    const nf = (v) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 1 });
    const pct = (d) => (d.min === d.max ? '+' + nf(d.min) + '%' : '+' + nf(d.min) + ' a +' + nf(d.max) + '%');
    const withNum = (x) => { const d = num(x.p); return d ? ' (Compendium: ' + pct(d) + ' de daño)' : ''; };
    const bossBonus = (x) => { const d = num(x.p); return d ? (d.min / 10) * ((k.jefe || 0) / 3) : 0; };
    const info = (obj && obj.info) || null;
    const ps = pieces(defs, build);
    const F = [];
    const add = (lvl, kind, text, src, w, bonus) => F.push({ lvl, kind, text, src, w: w || null, bonus: bonus || 0 });
    const name = (x) => x.p.n + ' (' + x.slotEs + ')';
    // "A", "A y B", "A, B y C", sin repetir
    const list = (arr) => { const u = [...new Set(arr)]; return u.length <= 1 ? (u[0] || '') : u.slice(0, -1).join(', ') + ' y ' + u[u.length - 1]; };
    const uniq = (arr) => arr.filter((x, i) => arr.findIndex((y) => y.h === x.h && y.slot === x.slot) === i);
    const weapons = (build.w || []).map((w, i) => (w && w.item && defs.item[w.item.h] ? { i, item: w.item, def: defs.item[w.item.h], es: SLOT_ES[i] } : null));
    // rasgos de cada arma (sin el marco intrínseco), calculados una vez por evaluación
    const wTraits = [0, 1, 2].map((i) => ps.filter((x) => x.slot === 'w' + i && x.kind.trait && !x.kind.intr));
    const wPieces = (i) => wTraits[i];
    const subPieces = ps.filter((x) => x.slot === 'sub');
    const subDef = build.sub && build.sub.item && defs.item[build.sub.item.h];
    const SUB_EL = { 2: 'Arco', 3: 'Solar', 4: 'Vacío', 6: 'Estasis', 7: 'Cuerda' };
    const subEl = subDef ? SUB_EL[subDef.e] : null;

    // 1) Precisión en armas que no la hacen
    for (const w of weapons) {
      if (!w || !KB.NO_PRECISION.includes(w.def.st)) continue;
      for (const x of wPieces(w.i)) {
        if (x.prof.prec) add('bad', 'No encaja', x.p.n + ' (' + w.es + ') se activa con impactos de precisión, y un ' + (w.def.tn || 'arma así').toLowerCase() + ' no hace precisión: nunca se activa.', x.prof.precSrc);
      }
    }

    // 2) Bait and Switch necesita las tres armas
    for (const x of ps.filter((y) => y.prof.needs3)) {
      if (weapons.filter(Boolean).length < 3) add('bad', 'No encaja', name(x) + ' se activa al dañar con tus tres armas, y la build no tiene las tres.', 'juego');
    }

    // 3) Objetivo: daño a jefes
    const power = weapons[2];
    if (power && (k.jefe || 0) >= 2) {
      for (const x of wPieces(2)) {
        const t = x.prof.trig;
        if ((t.includes('kill') || t.includes('precision_kill')) && !t.includes('other_weapon') && x.prof.eff.includes('damage')) {
          const lvl = (k.jefe === 3 && (k.limpieza || 0) <= 1) ? 'bad' : 'warn';
          add(lvl, 'Objetivo', name(x) + ' necesita bajas para activarse: contra un jefe solo funciona si hay enemigos menores cerca.', x.prof.known ? 'juego' : 'desc', 'jefe');
        }
        if (x.prof.boss) add('good', 'Objetivo', name(x) + ' suma daño contra jefes sin condiciones' + withNum(x) + '.', 'juego', 'jefe', bossBonus(x));
      }
    }

    // 3b) Objetivo: lo que suma a lo que priorizás
    if (power && (k.jefe || 0) >= 2) {
      for (const x of uniq(wPieces(2))) {
        const t = x.prof.trig;
        if (x.prof.known && x.prof.eff.includes('damage') && !x.prof.boss && !t.includes('kill') && !t.includes('precision_kill')) {
          add('good', 'Objetivo', name(x) + ' suma daño sin depender de bajas: sirve contra jefes' + withNum(x) + '.', 'juego', 'jefe', bossBonus(x));
        }
      }
    }
    if ((k.limpieza || 0) >= 2) {
      for (const w of weapons) {
        if (!w) continue;
        for (const x of uniq(wPieces(w.i))) if (x.prof.known && x.prof.eff.includes('aoe')) add('good', 'Objetivo', name(x) + ' hace daño en área: ayuda a limpiar.', 'juego', 'limpieza');
      }
    }

    // 4) Se pisan: potenciadores (Radiante y similares) y debuffs no se suman entre sí
    const radiant = uniq(ps.filter((x) => x.prof.grantsRadiant));
    if (radiant.length >= 2) {
      add('warn', 'Se pisan', list(radiant.map(name)) + ' te dan Radiante. Radiante no se suma consigo mismo (y los potenciadores no se suman entre sí: cuenta el mayor), así que con una fuente alcanza.', 'court', 'jefe');
    }
    const debuffs = ps.filter((x) => x.prof.appliesWeaken).map(name);
    for (const w of weapons) {
      if (w && w.def.en && KB.debuffWeapons[KB.norm(w.def.en)]) debuffs.push(w.def.n + ' (' + w.es + ')');
    }
    if (new Set(debuffs).size >= 2) {
      add('warn', 'Se pisan', list(debuffs) + ' aplican debuffs al enemigo. Los debuffs no se suman entre sí: cuenta el mayor.', 'court', 'jefe');
    }

    // 5) Redundantes dentro de la misma arma: dos perks cuyo efecto principal es la recarga
    for (const w of weapons) {
      if (!w) continue;
      const rel = wPieces(w.i).filter((x) => x.prof.known && x.prof.eff[0] === 'reload' && !x.prof.eff.includes('damage'));
      if (uniq(rel).length >= 2) add('warn', 'Redundante', list(rel.map((x) => x.p.n)) + ' (' + w.es + ') mejoran los dos la recarga: se superponen. Conviene que uno haga otra cosa (daño, munición o habilidades).', 'juego');
    }

    // 6) Redundante con el exótico
    const exoDef = build.exo && build.exo.item && defs.item[build.exo.item.h];
    const exoKB = exoDef && exoDef.en ? KB.exotics[KB.norm(exoDef.en)] : null;
    if (exoKB) {
      for (const w of weapons) {
        if (!w || (exoKB.sub.length && !exoKB.sub.includes(w.def.st))) continue;
        for (const x of wPieces(w.i)) {
          if (x.prof.known && (x.prof.eff[0] === 'reload' || x.prof.trig.includes('stow')) && !x.prof.eff.includes('damage')) {
            add('warn', 'Redundante', 'Tu exótico ' + exoDef.n + ' ya ' + exoKB.es + ': ' + x.p.n + ' (' + w.es + ') aporta poco.', 'juego');
          }
        }
      }
    }

    // 7) Sinergias de efectos de subclase: lo que aplica un arma y lo que aprovecha la subclase
    for (const w of weapons) {
      if (!w) continue;
      for (const x of wPieces(w.i)) {
        for (const v of x.prof.verb) {
          const V = KB.VERBS[v];
          if (!V) continue;
          const users = uniq(subPieces.filter((s) => s.prof.mentions.includes(v)));
          if (users.length) add('good', 'Sinergia', x.p.n + ' (' + w.es + ') aplica ' + V.es + ', y ' + list(users.map((u) => u.p.n)) + ' (subclase) trabaja' + (users.length > 1 ? 'n' : '') + ' con ' + V.es + '.', 'desc', 'limpieza');
          else if (subEl && V.el !== subEl) add('info', 'Sinergia', x.p.n + ' (' + w.es + ') aplica ' + V.es + ' (' + V.el + ') y tu subclase es ' + subEl + ': nada la aprovecha, pero igual sirve para limpiar.', 'juego');
        }
        if (x.prof.needsVoid) {
          const src = uniq(ps.filter((y) => y !== x && (y.prof.verb.some((v) => KB.VOID_DEBUFFS.includes(v)) || y.prof.appliesWeaken)));
          if (src.length) add('good', 'Sinergia', name(x) + ' se activa con enemigos con debuffs de Vacío, y ' + list(src.map(name)) + ' los aplica' + (src.length > 1 ? 'n' : '') + '.', 'juego', 'supervivencia');
          else add('warn', 'No encaja', name(x) + ' necesita enemigos con debuffs de Vacío (Volátil, Debilitar o Supresión) y nada en la build los aplica.', 'juego');
        }
      }
    }
    const radUsers = uniq(ps.filter((x) => x.prof.benefitsRadiant));
    if (radiant.length && radUsers.length) add('good', 'Sinergia', radiant[0].p.n + ' te da Radiante y ' + list(radUsers.map(name)) + ' mejora' + (radUsers.length > 1 ? 'n' : '') + ' mientras sos Radiante.', 'desc', 'jefe');
    else if (radUsers.length && !radiant.length) add('warn', 'No encaja', list(radUsers.map(name)) + ' mejora' + (radUsers.length > 1 ? 'n' : '') + ' mientras sos Radiante, y nada en la build te lo da.', 'desc');

    // 8) Bucles dentro de un arma: explosiones que consiguen bajas para otro perk
    for (const w of weapons) {
      if (!w) continue;
      const tr = wPieces(w.i);
      const aoe = tr.filter((x) => x.prof.eff.includes('aoe'));
      for (const a of aoe) {
        for (const b of tr) {
          if (b === a || !b.prof.trig.includes('kill')) continue;
          add('good', 'Sinergia', 'Las explosiones de ' + a.p.n + ' consiguen más bajas, y las bajas activan ' + b.p.n + ' (' + w.es + ').', 'juego', 'limpieza');
        }
      }
    }

    // 9) Objetivo: habilidades y supervivencia
    const armEff = (x, e) => (x.slot === 'arm' || x.slot === 'art') && !x.prof.known && armInfo(x.p).eff.includes(e);
    const energy = uniq(ps.filter((x) => x.prof.eff.some((e) => /_energy$/.test(e)) || armEff(x, 'ability_energy')));
    if ((k.habilidades || 0) >= 2) {
      if (energy.length) add('good', 'Objetivo', list(energy.map(name)) + (energy.length > 1 ? ' te devuelven' : ' te devuelve') + ' energía de habilidades.', 'juego', 'habilidades');
      else add('warn', 'Objetivo', 'Ninguna arma te devuelve energía de habilidades, y el objetivo las prioriza. Sirven perks como Demolitionist, Wellspring o Pugilist.', 'juego', 'habilidades');
    }
    if ((k.supervivencia || 0) >= 2) {
      const surv = uniq(ps.filter((x) => x.prof.eff.includes('survival') || armEff(x, 'survival')));
      if (surv.length) add('good', 'Objetivo', list(surv.map(name)) + (surv.length > 1 ? ' te ayudan' : ' te ayuda') + ' a sobrevivir.', 'juego', 'supervivencia');
      else add('info', 'Objetivo', 'Ningún perk de arma te cura ni te protege; para supervivencia sirven perks como Unrelenting o Heal Clip (o lo que dé tu subclase).', 'juego', 'supervivencia');
    }

    // 9b) Armadura: mods y bonos de set que piden un tipo de arma, un elemento o una munición
    const arm = ps.filter((x) => x.slot === 'arm' || x.slot === 'art');
    const ws = weapons.filter(Boolean);
    for (const x of uniq(arm)) {
      const r = armInfo(x.p);
      if (!ws.length || (!r.types.length && !r.elem && !r.ammo)) continue;
      const ok = ws.filter((w) => (!r.types.length || r.types.includes(w.def.st)) && (!r.elem || (defs.dmg[w.def.dmg] || {}).e === r.elem) && (!r.ammo || w.def.ammo === r.ammo));
      const what = [r.types.length ? r.types.map((t) => WTYPE_ES[t]).join(' o ') : 'armas', r.elem ? 'de daño ' + ELEM_ES[r.elem] : '', r.ammo ? 'de ' + AMMO_ES[r.ammo] : ''].filter(Boolean).join(' ');
      if (ok.length) add('good', 'Sinergia', name(x) + ' mejora ' + what + ', y llevás ' + list(ok.map((w) => w.def.n + ' (' + w.es + ')')) + '.', 'desc');
      else add('warn', 'No encaja', name(x) + ' sirve para ' + what + ' y ninguna de tus armas lo es: no hace nada.', 'desc');
    }
    // 9a) Perks que solo funcionan con una subclase (del artefacto, sobre todo)
    if (subDef) {
      for (const x of uniq(arm)) {
        const req = armInfo(x.p).subReq;
        if (!req.length || req.includes(subDef.e) || /prism/i.test((subDef.en || '') + ' ' + subDef.n)) continue;
        const es = req.map((e) => (e === 'prismatic' ? 'Prismática' : SUB_EL[e] || '?'));
        add('warn', 'No encaja', name(x) + ' solo funciona con subclase ' + es.join(' o ') + ', y la tuya es ' + (subEl || subDef.n) + '.', 'desc');
      }
    }
    // 9b2) Bonos y mods que crecen con un stat: conviene ponerle objetivo a ese stat
    for (const x of uniq(arm)) {
      const sc = armInfo(x.p).scale;
      if (!sc || !App.d2arm) continue;
      const g = ((build.arm && build.arm.goal) || {})[sc] || 0;
      const sn = App.d2arm.statName(defs, sc);
      if (g >= 100) add('good', 'Stats', name(x) + ' crece con tu stat de ' + sn + ', y tu objetivo es ' + g + '.', 'desc');
      else add('info', 'Stats', name(x) + ' crece con tu stat de ' + sn + (g ? ' y tu objetivo es ' + g : ' y no le pusiste objetivo') + ': cuanto más alto, más fuerte (pasar 100 da más). Subilo en el objetivo de stats.', 'desc');
    }
    // 9c) Armadura y subclase que trabajan con el mismo efecto
    for (const x of uniq(arm)) {
      for (const v of x.prof.mentions) {
        if (v === 'radiant' || !KB.VERBS[v]) continue;
        const users = uniq(subPieces.filter((s) => s.prof.mentions.includes(v)));
        if (users.length) add('good', 'Sinergia', name(x) + ' y ' + list(users.map((u) => u.p.n)) + ' (subclase) trabajan con ' + KB.VERBS[v].es + '.', 'desc', 'habilidades');
      }
    }
    // 9d) Sets: bonos activos y piezas que no suman
    if (build.arm && App.d2arm) {
      for (const a of App.d2arm.activeSets(defs, build.arm.cls, build.arm.set)) {
        if (a.count === 1 && a.next) add('info', 'Set', '1 pieza de ' + a.set.n + ' sola no activa ningún bono: hacen falta ' + a.next.count + '.', 'bungie');
        else if (a.next && a.count > (a.active[a.active.length - 1] || { count: 0 }).count) add('info', 'Set', 'Con ' + a.count + ' piezas de ' + a.set.n + ' tenés el bono de ' + a.active[a.active.length - 1].count + '; con ' + (a.next.count - a.count) + ' más activás ' + ((a.next.p && a.next.p.n) || 'el siguiente') + '.', 'bungie');
      }
      // energía: los mods de cada pieza no pueden pasar de la energía de la pieza
      for (const [b, sel] of Object.entries(build.arm.mods || {})) {
        const used = App.d2arm.energyOf(defs, Object.values(sel || {}));
        if (used > App.d2arm.ENERGY) add('bad', 'No entra', 'Los mods de ' + App.d2arm.slotEs(defs, Number(b)) + ' cuestan ' + used + ' de energía y la pieza tiene ' + App.d2arm.ENERGY + ': no se pueden poner todos.', 'bungie');
      }
    }

    // 10) Contexto: oleadas y campeones posibles
    if (info) {
      const elems = new Set(weapons.filter(Boolean).map((w) => (defs.dmg[w.item.dmg] || {}).n).filter(Boolean));
      if (subEl) elems.add(subEl);
      for (const s of info.surges || []) {
        if (elems.has(s)) add('good', 'Contexto', 'La actividad puede tener oleada ' + s + ': tu daño ' + s + ' recibe ese bonus, que se suma con potenciadores y debuffs.', 'court', 'jefe');
        else add('info', 'Contexto', 'La actividad puede tener oleada ' + s + ' y no llevás nada de ese elemento.', 'bungie');
      }
      // piezas que nombran a los campeones que la actividad puede tener (perks del artefacto que aturden, por ejemplo)
      const CH_ES = { barrier: 'Barrera', overload: 'Sobrecarga', unstoppable: 'Imparables' };
      for (const x of uniq(arm)) {
        const c = armInfo(x.p).champ.filter((y) => (info.champs || []).includes(y));
        if (c.length) add('good', 'Contexto', name(x) + ' sirve contra campeones de ' + c.map((y) => CH_ES[y]).join(' y ') + ', que la actividad puede tener.', 'desc', 'limpieza');
      }
      if ((info.champs || []).length) {
        const CH = { barrier: 'Barrera (perforar escudos)', overload: 'Sobrecarga (disrupción)', unstoppable: 'Imparable (aturdimiento)' };
        add('info', 'Contexto', 'Puede tener campeones ' + info.champs.map((c) => CH[c]).join(', ') + '. Revisá qué de tu build aturde a cada uno.', 'bungie');
      }
    }

    // 11) Cambios de stats respecto de cómo está el arma
    for (const w of weapons) {
      if (!w) continue;
      const changed = ps.filter((x) => x.slot === 'w' + w.i && x.h !== x.orig);
      if (!changed.length) continue;
      const delta = {};
      for (const x of changed) {
        for (const s of x.p.inv || []) if (!s[2]) delta[s[0]] = (delta[s[0]] || 0) + s[1];
        const o = defs.item[x.orig];
        for (const s of (o && o.inv) || []) if (!s[2]) delta[s[0]] = (delta[s[0]] || 0) - s[1];
      }
      const parts = Object.entries(delta).filter(([h, v]) => v && defs.stat[h] && defs.stat[h].n).map(([h, v]) => (v > 0 ? '+' : '') + v + ' ' + defs.stat[h].n);
      if (parts.length) add('info', 'Stats', 'Con los cambios, ' + w.def.n + ' (' + w.es + ') queda con ' + parts.join(', ') + ' respecto de como lo tenés.', 'bungie');
    }

    // Sin evaluar: rasgos de armas que no están en la base ni se reconocen por la descripción
    const unknown = [];
    for (const w of weapons) {
      if (!w) continue;
      // el marco intrínseco (Marco ligero, etc.) es el arquetipo del arma, no un perk a evaluar
      for (const x of uniq(ps.filter((y) => y.slot === 'w' + w.i && y.kind.trait && !y.kind.intr && !y.kind.stat))) {
        if (!x.prof.known && !x.prof.detected) unknown.push(x.p.n + ' (' + w.es + ')');
      }
    }

    for (const x of uniq(ps.filter((y) => y.slot === 'arm' || y.slot === 'art'))) {
      const r = armInfo(x.p);
      if (!x.prof.known && !x.prof.detected && !r.eff.length && !r.types.length && !r.elem && !r.ammo && !r.scale && !r.subReq.length && !r.champ.length) unknown.push(x.p.n + ' (' + x.slotEs + ')');
    }

    // Números de la comunidad por arma: los perks de daño se multiplican entre sí (1 + bonus) × (1 + bonus) − 1
    const dmg = [];
    if (nums) {
      for (const w of weapons) {
        if (!w) continue;
        const list = uniq(wPieces(w.i)).map((x) => ({ x, d: num(x.p) })).filter((o) => o.d);
        if (!list.length) continue;
        const dmgPerks = list.filter((o) => o.x.prof.known && o.x.prof.eff.includes('damage'));
        const combined = dmgPerks.length > 1 ? Math.round((dmgPerks.reduce((a, o) => a * (1 + o.d.min / 100), 1) - 1) * 1000) / 10 : null;
        dmg.push({ weapon: w.def.n, slot: w.es, perks: list.map((o) => ({ n: o.x.p.n, d: o.d, dmgPerk: dmgPerks.includes(o) })), combined });
      }
    }

    // Puntaje: sinergias suman (más si tocan lo que el objetivo prioriza, y más cuanto más daño según el Compendium);
    // avisos y problemas restan
    let score = 0;
    for (const f of F) {
      if (f.lvl === 'good') score += 1 + (f.w ? (k[f.w] || 0) * 0.5 : 0) + (f.bonus || 0);
      else if (f.lvl === 'warn') score -= 1;
      else if (f.lvl === 'bad') score -= 3;
    }
    const bad = F.filter((f) => f.lvl === 'bad').length, warn = F.filter((f) => f.lvl === 'warn').length;
    const light = bad ? 'rojo' : warn >= 2 ? 'amarillo' : 'verde';
    const order = { bad: 0, warn: 1, good: 2, info: 3 };
    F.sort((a, b) => order[a.lvl] - order[b.lvl]);
    return { findings: F, unknown, dmg, score: Math.round(score * 10) / 10, light, SRC_ES };
  }

  /* =========================================================
     Sugerencias: prueba alternativas y propone las que mejoran el diagnóstico
     Solo usa lo que cada pieza puede tener de verdad: las opciones de cada ranura del arma, los aspectos y
     fragmentos desbloqueados (sin repetir) y tus otros exóticos de la clase. Cada sugerencia dice qué resuelve,
     qué suma y qué pierde, comparando los avisos de antes y de después.
     ========================================================= */
  const MIN_GAIN = 1;          // menos que esto no vale la pena proponerlo
  const MAX_COMBOS = 256;      // si un arma tiene más combinaciones, se prueba ranura por ranura

  function diff(base, r) {
    const has = (res, f) => res.findings.some((g) => g.text === f.text);
    return {
      solves: base.findings.filter((f) => (f.lvl === 'bad' || f.lvl === 'warn') && !has(r, f)).map((f) => f.text),
      adds: r.findings.filter((f) => f.lvl === 'good' && !has(base, f)).map((f) => f.text),
      loses: base.findings.filter((f) => f.lvl === 'good' && !has(r, f)).map((f) => f.text),
      creates: r.findings.filter((f) => (f.lvl === 'bad' || f.lvl === 'warn') && !has(base, f)).map((f) => f.text)
    };
  }

  // Ranuras de rasgos de un arma que se pueden cambiar, con sus opciones (la puesta primero)
  function weaponSockets(defs, ref) {
    const out = [];
    ref.item.so.forEach((s, i) => {
      if (!s.vis) return;
      const cur = ref.sel[i] !== undefined ? ref.sel[i] : s.p;
      const p = defs.item[cur];
      if (!p) return;
      const kd = kindOf(p);
      if (!kd.trait || kd.intr) return;
      const opts = [...new Set([cur, s.p, ...s.opts])].filter((h) => defs.item[h] && defs.item[h].n);
      if (opts.length > 1) out.push({ i, opts, orig: s.p });
    });
    return out;
  }

  // Todas las combinaciones (o, si son demasiadas, cambiar una ranura por vez)
  function combos(socks) {
    const total = socks.reduce((a, s) => a * s.opts.length, 1);
    if (total <= MAX_COMBOS) {
      let acc = [{}];
      for (const s of socks) {
        const next = [];
        for (const c of acc) for (const h of s.opts) next.push(Object.assign({}, c, { [s.i]: h }));
        acc = next;
      }
      return acc.slice(1);   // la primera es la combinación actual
    }
    const out = [];
    for (const s of socks) for (const h of s.opts.slice(1)) out.push({ [s.i]: h });
    return out;
  }

  const cloneArm = (a) => a && { cls: a.cls, exoBucket: a.exoBucket, goal: a.goal, set: Object.assign({}, a.set), mods: Object.fromEntries(Object.entries(a.mods || {}).map(([b, s]) => [b, Object.assign({}, s)])) };
  const cloneArt = (a) => a && { h: a.h, sel: Object.assign({}, a.sel) };
  const cloneBuild = (b) => ({ sub: b.sub && { item: b.sub.item, sel: Object.assign({}, b.sub.sel) }, exo: b.exo && { item: b.exo.item, sel: {} }, w: (b.w || []).map((w) => w && { item: w.item, sel: Object.assign({}, w.sel) }), arm: cloneArm(b.arm), art: cloneArt(b.art) });
  const normSel = (item, sel) => { const o = {}; for (const [i, h] of Object.entries(sel)) if (!item.so[i] || item.so[i].p !== h) o[i] = h; return o; };

  /** Sugerencias con lo que ya está en la build (rápido: se calcula en vivo).
      input: { defs, build, obj, exoCands: [ítems de exóticos de la clase] } */
  function suggest(input) {
    const { defs, build, obj, nums } = input;
    const base = run({ defs, build, obj, nums });
    const out = [];
    const consider = (s, b2) => {
      const r = run({ defs, build: b2, obj, nums });
      const gain = Math.round((r.score - base.score) * 10) / 10;
      if (gain >= MIN_GAIN) out.push(Object.assign(s, { gain, score: r.score, light: r.light }, diff(base, r)));
    };
    const N = (h) => (defs.item[h] || {}).n || '?';

    // perks de cada arma
    (build.w || []).forEach((ref, k) => {
      if (!ref || !ref.item || !defs.item[ref.item.h]) return;
      const socks = weaponSockets(defs, ref);
      for (const c of combos(socks)) {
        const b2 = cloneBuild(build);
        Object.assign(b2.w[k].sel, c);
        const changes = socks.filter((s) => c[s.i] !== undefined && c[s.i] !== (ref.sel[s.i] !== undefined ? ref.sel[s.i] : ref.item.so[s.i].p))
          .map((s) => ({ from: ref.sel[s.i] !== undefined ? ref.sel[s.i] : ref.item.so[s.i].p, to: c[s.i] }));
        if (!changes.length) continue;
        consider({ type: 'perks', k, sel: normSel(ref.item, b2.w[k].sel),
          text: 'En ' + defs.item[ref.item.h].n + ' (' + SLOT_ES[k] + '): ' + changes.map((x) => 'cambiá ' + N(x.from) + ' por ' + N(x.to)).join(', ') + '.' }, b2);
      }
    });

    // aspectos y fragmentos: un cambio por vez, sin repetir dentro de la categoría
    const sub = build.sub;
    const subDef = sub && sub.item && defs.item[sub.item.h];
    if (subDef) {
      for (const [, idxs] of subDef.sc || []) {
        for (const i of idxs) {
          const s = sub.item.so[i];
          if (!s || !s.vis || s.opts.length < 2) continue;
          const cur = sub.sel[i] !== undefined ? sub.sel[i] : s.p;
          const used = new Set(idxs.filter((j) => j !== i).map((j) => (sub.sel[j] !== undefined ? sub.sel[j] : (sub.item.so[j] || {}).p)));
          for (const h of new Set(s.opts)) {
            if (h === cur || used.has(h) || !defs.item[h] || !defs.item[h].n) continue;
            const b2 = cloneBuild(build);
            b2.sub.sel[i] = h;
            consider({ type: 'sub', i, h, text: 'En la subclase: cambiá ' + N(cur) + ' por ' + N(h) + '.' }, b2);
          }
        }
      }
    }

    // otros exóticos de la clase
    for (const it of input.exoCands || []) {
      if (build.exo && build.exo.item && it.id === build.exo.item.id) continue;
      const b2 = cloneBuild(build);
      b2.exo = { item: it, sel: {} };
      consider({ type: 'exo', id: it.id, text: (build.exo && build.exo.item ? 'Cambiá el exótico ' + N(build.exo.item.h) + ' por ' : 'Usá el exótico ') + N(it.h) + '.' }, b2);
    }

    // armadura: sets (una pieza, o 2 y 4 piezas del mismo set) y mods de cada pieza
    if (build.arm && App.d2arm) armSuggestions(defs, build, input, consider);
    // artefacto: un perk por ranura y, aparte, probar los otros artefactos con sus mejores perks
    if (App.d2art && input.artCands) artSuggestions(defs, build, input, consider);

    // las mejores primero; por arma y por subclase, una sola (la mejor) para no repetir variantes de lo mismo
    out.sort((a, b) => b.gain - a.gain || a.text.length - b.text.length);
    const seen = new Set();
    const top = [];
    const texts = new Set();
    for (const s of out) {
      if (texts.has(s.text)) continue;   // el mismo cambio en otra ranura igual (dos fragmentos, dos ranuras de mod)
      texts.add(s.text);
      const key = s.type === 'perks' ? 'w' + s.k : s.type === 'sub' ? 'sub' + s.i : s.type === 'set' || s.type === 'sets' ? 'set' : s.type === 'mod' ? 'mod' + s.b + ':' + s.i : s.type === 'art' ? 'art' + (s.h || 'x' + s.k) : s.type === 'artifact' ? 'artifact' : 'exo';
      if (seen.has(key)) continue;
      seen.add(key);
      top.push(s);
      if (top.length >= 6) break;
    }
    return { base, list: top };
  }

  function armSuggestions(defs, build, input, consider) {
    const A = App.d2arm;
    const arm = build.arm;
    const slots = App.d2cat.ARMOR_SLOTS.filter((b) => b !== arm.exoBucket);
    const setN = (h) => (A.setByHash(defs, arm.cls, h) || {}).n || '?';
    const all = A.sets(defs, arm.cls);
    // una pieza: completa un bono (1 → 2 piezas o 3 → 4)
    for (const b of slots) {
      for (const s of A.setsFor(defs, arm.cls, b)) {
        if (String(arm.set[b]) === String(s.h)) continue;
        const b2 = cloneBuild(build);
        b2.arm.set[b] = s.h;
        consider({ type: 'set', b, h: s.h, text: 'Usá ' + A.slotEs(defs, b) + ' del set ' + s.n + (arm.set[b] ? ' en lugar del de ' + setN(arm.set[b]) : '') + '.' }, b2);
      }
    }
    // 2 y 4 piezas del mismo set, en las ranuras donde cambiar cuesta menos (las que no aportan a otro bono)
    const counts = {};
    for (const b of slots) if (arm.set[b]) counts[arm.set[b]] = (counts[arm.set[b]] || 0) + 1;
    // primero las ranuras vacías, después una pieza suelta, después la que sobra de un bono (3 → 2, 5 → 4); la última, la que rompe un bono
    const cost = (b) => { const h = arm.set[b]; if (!h) return 0; const c = counts[h]; return c === 1 ? 1 : c === 3 || c === 5 ? 2 : 3; };
    for (const s of all) {
      const can = slots.filter((b) => s.slots[b]);
      for (const k of [2, 4]) {
        if (can.length < k) continue;
        const have = can.filter((b) => String(arm.set[b]) === String(s.h));
        if (have.length >= k) continue;
        const pick = [...have, ...can.filter((b) => !have.includes(b)).sort((a, c) => cost(a) - cost(c))].slice(0, k);
        const b2 = cloneBuild(build);
        for (const b of pick) b2.arm.set[b] = s.h;
        consider({ type: 'sets', map: Object.fromEntries(pick.map((b) => [b, s.h])), text: 'Usá ' + k + ' piezas del set ' + s.n + ' (' + pick.map((b) => A.slotEs(defs, b)).join(', ') + ').' }, b2);
      }
    }
    // mods: uno por vez, solo los que el diagnóstico sabe evaluar y que entran en la energía de la pieza
    const useful = input.armUseful || (() => true);
    for (const b of App.d2cat.ARMOR_SLOTS) {
      const sel = arm.mods[b] || {};
      for (const sk of A.modSockets(defs, arm.cls, b)) {
        if (sk.general) continue;
        const cur = sel[sk.i];
        const rest = A.energyOf(defs, Object.entries(sel).filter(([i]) => Number(i) !== sk.i).map(([, h]) => h));
        for (const h of sk.opts) {
          if (h === cur || !useful(h) || rest + ((defs.item[h] || {}).ec || 0) > A.ENERGY) continue;
          const b2 = cloneBuild(build);
          b2.arm.mods[b] = Object.assign({}, sel, { [sk.i]: h });
          consider({ type: 'mod', b, i: sk.i, h, text: 'En ' + A.slotEs(defs, b) + ': poné ' + defs.item[h].n + (cur && defs.item[cur] ? ' en lugar de ' + defs.item[cur].n : '') + '.' }, b2);
        }
      }
    }
  }

  function artSuggestions(defs, build, input, consider) {
    const AR = App.d2art;
    const useful = input.artUseful || (() => true);
    const N = (h) => (defs.item[h] || {}).n || '?';
    const cur = build.art && AR.byHash(defs, build.art.h);
    if (cur) {
      const used = AR.chosen(defs, build.art);
      // sacar un perk que no encaja (por ejemplo, uno que pide otra subclase)
      for (const c of used) {
        const b2 = cloneBuild(build);
        delete b2.art.sel[c.k];
        consider({ type: 'art', k: c.k, h: null, text: 'En el artefacto (ranura ' + (c.k + 1) + '): sacá ' + N(c.h) + '.' }, b2);
      }
      for (const h of cur.tiers.flat()) {
        if (used.some((c) => c.h === h) || !useful(h)) continue;
        const tier = AR.tierOf(cur, h);
        // en una ranura vacía: la de menor tier que lo toma (deja libres las que toman perks más altos)
        const free = cur.slots.map((m, i) => i).filter((i) => !used.some((c) => c.k === i) && cur.slots[i] >= tier).sort((a, b) => cur.slots[a] - cur.slots[b])[0];
        const targets = free !== undefined ? [free] : used.filter((c) => cur.slots[c.k] >= tier).map((c) => c.k);
        for (const k of targets) {
          const here = used.find((c) => c.k === k);
          const b2 = cloneBuild(build);
          b2.art.sel[k] = h;
          consider({ type: 'art', k, h, text: 'En el artefacto (ranura ' + (k + 1) + '): ' + (here ? 'cambiá ' + N(here.h) + ' por ' : 'poné ') + N(h) + '.' }, b2);
        }
      }
    }
    // otros artefactos: se llenan de a un perk por vez con el que más suma (cada perk en la primera ranura libre que lo toma)
    for (const art of input.artCands) {
      if (cur && art.h === cur.h) continue;
      let sel = {}, bestScore = run({ defs, build: Object.assign(cloneBuild(build), { art: { h: art.h, sel } }), obj: input.obj, nums: input.nums }).score;
      const perks = art.tiers.flat().filter(useful);
      for (let step = 0; step < art.slots.length; step++) {
        let pick = null;
        for (const h of perks) {
          if (Object.values(sel).includes(h)) continue;
          const tier = AR.tierOf(art, h);
          const k = art.slots.map((max, i) => i).filter((i) => sel[i] === undefined && art.slots[i] >= tier).sort((a, b) => art.slots[a] - art.slots[b])[0];
          if (k === undefined) continue;
          const sc = run({ defs, build: Object.assign(cloneBuild(build), { art: { h: art.h, sel: Object.assign({}, sel, { [k]: h }) } }), obj: input.obj, nums: input.nums }).score;
          if (sc > bestScore + 0.01 && (!pick || sc > pick.sc)) pick = { k, h, sc };
        }
        if (!pick) break;
        sel = Object.assign({}, sel, { [pick.k]: pick.h });
        bestScore = pick.sc;
      }
      const names = Object.values(sel).map(N);
      if (!names.length) continue;
      const b2 = Object.assign(cloneBuild(build), { art: { h: art.h, sel } });
      consider({ type: 'artifact', h: art.h, sel, text: (cur ? 'Cambiá el artefacto por ' : 'Usá el artefacto ') + art.n + ' con ' + (names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1]) + '.' }, b2);
    }
  }

  // El mejor roll de un arma del juego para esta build: el mejor perk de cada columna entre los que pueden salir,
  // ranura por ranura (dos vueltas)
  function bestRoll(input, b2, k, it, startR) {
    const { defs, obj, nums } = input;
    const useful = input.useful || (() => true);
    let bestR = startR || run({ defs, build: b2, obj, nums }), bestSel = {};
    for (let pass = 0; pass < 2; pass++) {
      let improved = false;
      for (const s of weaponSockets(defs, { item: it, sel: bestSel })) {
        for (const h of s.opts) {
          if (h === (bestSel[s.i] !== undefined ? bestSel[s.i] : it.so[s.i].p) || !useful(h)) continue;
          const b3 = cloneBuild(b2);
          b3.w[k].sel = Object.assign({}, bestSel, { [s.i]: h });
          const r = run({ defs, build: b3, obj, nums });
          if (r.score > bestR.score) { bestR = r; bestSel = normSel(it, b3.w[k].sel); improved = true; }
        }
      }
      if (!improved) break;
    }
    return { r: bestR, sel: bestSel };
  }

  /** Mientras farmeás el arma objetivo de una ranura: las 2 mejores armas distintas para usar hasta conseguirla.
      Cada candidata va con su mejor roll en esta build. Entre las que rinden parecido (hasta 1 punto menos que la
      mejor) van primero las que salen de otra fuente que el objetivo; después, las que rinden más, las del mismo tipo,
      el mismo elemento y la misma munición.
      input: el de searchInventory, con build.w[k] = el arma objetivo y source(h) → de dónde sale */
  const baseName = (n) => String(n || '').replace(/\s*\((adept|adepto|timelost|perdid[ao] en el tiempo|harrowed|atormentad[ao])\)\s*$/i, '').trim().toLowerCase();
  function alternatives(input, k, onProgress, isCancelled) {
    const { defs, build, obj, nums } = input;
    const tgt = build.w[k];
    if (!tgt || !tgt.item) return Promise.resolve([]);
    const base = run({ defs, build, obj, nums });
    const tDef = defs.item[tgt.item.h];
    const tName = baseName(tDef.n);
    const src = input.source || (() => '');
    const tSrc = src(tgt.item.h);
    const el = (d) => (defs.dmg[d.dmg] || {}).e;
    // solo se puede llevar un arma exótica: si otra ranura ya tiene una, las exóticas quedan afuera
    const otherExo = build.w.some((w, i) => i !== k && w && w.item && (defs.item[w.item.h] || {}).tier === 6);
    const jobs = (input.candidates[k] || []).filter((it) => baseName((defs.item[it.h] || {}).n) !== tName && !(otherExo && (defs.item[it.h] || {}).tier === 6));
    const total = jobs.length;
    const out = [];
    return new Promise((resolve) => {
      const step = () => {
        if (isCancelled && isCancelled()) { resolve(null); return; }
        const t0 = Date.now();
        while (jobs.length && Date.now() - t0 < 30) {
          const it = jobs.shift();
          const b2 = cloneBuild(build);
          b2.w[k] = { item: it, sel: {} };
          const { r, sel } = bestRoll(input, b2, k, it);
          const d = defs.item[it.h];
          const s = src(it.h);
          out.push(Object.assign({ k, id: it.id, h: it.h, sel, score: r.score, delta: Math.round((r.score - base.score) * 10) / 10, src: s,
            otherSrc: !!(s && tSrc && s !== tSrc), sameType: d.st === tDef.st, sameEl: el(d) === el(tDef), sameAmmo: (d.ammo || 0) === (tDef.ammo || 0), n: d.n }, diff(base, r)));
        }
        if (onProgress) onProgress(total - jobs.length, total);
        if (jobs.length) { setTimeout(step, 0); return; }
        const top = out.length ? Math.max(...out.map((x) => x.delta)) : 0;
        const cmp = (a, b) => (b.delta - a.delta) || (b.sameType - a.sameType) || (b.sameEl - a.sameEl) || (b.sameAmmo - a.sameAmmo) || a.n.localeCompare(b.n, 'es');
        const close = out.filter((x) => x.delta >= top - 1).sort((a, b) => (b.otherSrc - a.otherSrc) || cmp(a, b));
        const rest = out.filter((x) => x.delta < top - 1).sort(cmp);
        const pick = [...close, ...rest].slice(0, 2);
        const N = (h) => (defs.item[h] || {}).n || '?';
        for (const a of pick) {
          const it = (input.candidates[k] || []).find((x) => x.id === a.id);
          a.perks = weaponSockets(defs, { item: it, sel: a.sel }).map((s) => N(a.sel[s.i] !== undefined ? a.sel[s.i] : it.so[s.i].p));
        }
        resolve(pick);
      };
      step();
    });
  }

  /** Busca en todo el inventario un arma que encaje mejor en cada ranura (por partes, sin congelar la página).
      input: { defs, build, obj, candidates: [[ítems ranura 0], [ranura 1], [ranura 2]] }; onProgress(hechos, total) */
  function searchInventory(input, onProgress, isCancelled) {
    const { defs, build, obj, nums } = input;
    const base = run({ defs, build, obj, nums });
    const total = input.candidates.reduce((a, c) => a + c.length, 0);
    const best = [null, null, null];
    let done = 0;
    const jobs = [];
    input.candidates.forEach((list, k) => list.forEach((it) => jobs.push([k, it])));
    return new Promise((resolve) => {
      const step = () => {
        if (isCancelled && isCancelled()) { resolve(null); return; }
        const t0 = Date.now();
        while (jobs.length && Date.now() - t0 < 30) {
          const [k, it] = jobs.shift();
          done++;
          if (build.w[k] && build.w[k].item && build.w[k].item.id === it.id) continue;
          const b2 = cloneBuild(build);
          b2.w[k] = { item: it, sel: {} };
          let bestR = run({ defs, build: b2, obj, nums }), bestSel = {};
          if (!it.virtual) {
            // un arma tuya: tal como está y, además, el mejor cambio de un perk (solo las opciones de tu roll)
            for (const s of weaponSockets(defs, b2.w[k])) {
              for (const h of s.opts.slice(1)) {
                const b3 = cloneBuild(b2);
                b3.w[k].sel[s.i] = h;
                const r = run({ defs, build: b3, obj, nums });
                if (r.score > bestR.score) { bestR = r; bestSel = normSel(it, b3.w[k].sel); }
              }
            }
          } else {
            const br = bestRoll(input, b2, k, it, bestR);
            bestR = br.r; bestSel = br.sel;
          }
          const gain = Math.round((bestR.score - base.score) * 10) / 10;
          if (gain >= MIN_GAIN && (!best[k] || gain > best[k].gain)) {
            const N = (h) => (defs.item[h] || {}).n || '?';
            // de un arma tuya se nombran los perks que cambiás; de una que no tenés, los rasgos del roll a buscar
            const perks = it.virtual
              ? weaponSockets(defs, { item: it, sel: bestSel }).map((s) => N(bestSel[s.i] !== undefined ? bestSel[s.i] : it.so[s.i].p))
              : Object.values(bestSel).map(N);
            const list = perks.length <= 1 ? perks.join('') : perks.slice(0, -1).join(', ') + ' y ' + perks[perks.length - 1];
            best[k] = Object.assign({ type: 'weapon', k, id: it.id, virtual: !!it.virtual, sel: bestSel, gain, score: bestR.score,
              text: 'Usá ' + N(it.h) + ' como ' + SLOT_ES[k] + (build.w[k] && build.w[k].item ? ' en lugar de ' + N(build.w[k].item.h) : '') + (list ? ', con ' + list : '') + '.' }, diff(base, bestR));
          }
        }
        if (onProgress) onProgress(done, total);
        if (jobs.length) setTimeout(step, 0);
        else resolve(best.filter(Boolean).sort((a, b) => b.gain - a.gain));
      };
      step();
    });
  }

  App.d2eval = { run, profile, detect, suggest, searchInventory, alternatives, armInfo, SRC_ES };
})();
