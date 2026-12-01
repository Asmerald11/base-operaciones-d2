/* =========================================================
   Diagnóstico de una build (mesa de pruebas)
   Toma la build armada y el objetivo, describe cada pieza con la base de conocimiento (o con lo que se
   reconoce en su descripción en inglés) y cruza las etiquetas con reglas. Cada aviso nombra las piezas,
   explica el porqué y dice de dónde sale la regla.
   Entrada: { defs, build: { sub: {item, sel}, exo: {item}, w: [{item, sel} | null ×3] }, obj: { k, info } }
   Salida:  { findings: [{ lvl, kind, text, src, w }], unknown: [nombres], score, light }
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

  function profile(p) {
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
        out.push({ slot: slotKey, slotEs, idx: i, h, orig: s.p, p, prof: profile(p), item, def: d });
      });
    };
    plugsOf('sub', 'subclase', build.sub);
    plugsOf('exo', 'exótico', build.exo);
    (build.w || []).forEach((w, k) => plugsOf('w' + k, SLOT_ES[k], w));
    return out;
  }

  /* ---------- Reglas ---------- */
  function run(input) {
    const { defs, build, obj } = input;
    const KB = App.d2kb;
    const k = (obj && obj.k) || {};
    const info = (obj && obj.info) || null;
    const ps = pieces(defs, build);
    const F = [];
    const add = (lvl, kind, text, src, w) => F.push({ lvl, kind, text, src, w: w || null });
    const name = (x) => x.p.n + ' (' + x.slotEs + ')';
    // "A", "A y B", "A, B y C", sin repetir
    const list = (arr) => { const u = [...new Set(arr)]; return u.length <= 1 ? (u[0] || '') : u.slice(0, -1).join(', ') + ' y ' + u[u.length - 1]; };
    const uniq = (arr) => arr.filter((x, i) => arr.findIndex((y) => y.h === x.h && y.slot === x.slot) === i);
    const weapons = (build.w || []).map((w, i) => (w && w.item && defs.item[w.item.h] ? { i, item: w.item, def: defs.item[w.item.h], es: SLOT_ES[i] } : null));
    const wPieces = (i) => ps.filter((x) => x.slot === 'w' + i && TRAIT_PC.test(x.p.pc || '') && !/intrinsics/i.test(x.p.pc || ''));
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
        if (x.prof.boss) add('good', 'Objetivo', name(x) + ' suma daño contra jefes sin condiciones.', 'juego', 'jefe');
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
    const energy = uniq(ps.filter((x) => x.prof.eff.some((e) => /_energy$/.test(e))));
    if ((k.habilidades || 0) >= 2) {
      if (energy.length) add('good', 'Objetivo', list(energy.map(name)) + (energy.length > 1 ? ' te devuelven' : ' te devuelve') + ' energía de habilidades.', 'juego', 'habilidades');
      else add('warn', 'Objetivo', 'Ninguna arma te devuelve energía de habilidades, y el objetivo las prioriza. Sirven perks como Demolitionist, Wellspring o Pugilist.', 'juego', 'habilidades');
    }
    if ((k.supervivencia || 0) >= 2 && !ps.some((x) => x.prof.eff.includes('survival'))) {
      add('info', 'Objetivo', 'Ningún perk de arma te cura ni te protege; para supervivencia sirven perks como Unrelenting o Heal Clip (o lo que dé tu subclase).', 'juego', 'supervivencia');
    }

    // 10) Contexto: oleadas y campeones posibles
    if (info) {
      const elems = new Set(weapons.filter(Boolean).map((w) => (defs.dmg[w.item.dmg] || {}).n).filter(Boolean));
      if (subEl) elems.add(subEl);
      for (const s of info.surges || []) {
        if (elems.has(s)) add('good', 'Contexto', 'La actividad puede tener oleada ' + s + ': tu daño ' + s + ' recibe ese bonus, que se suma con potenciadores y debuffs.', 'court', 'jefe');
        else add('info', 'Contexto', 'La actividad puede tener oleada ' + s + ' y no llevás nada de ese elemento.', 'bungie');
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
      for (const x of uniq(ps.filter((y) => y.slot === 'w' + w.i && TRAIT_PC.test(y.p.pc || '') && !/intrinsics/i.test(y.p.pc || '') && !STAT_PC.test(y.p.pc || '')))) {
        if (!x.prof.known && !x.prof.detected) unknown.push(x.p.n + ' (' + w.es + ')');
      }
    }

    // Puntaje: sinergias suman (más si tocan lo que el objetivo prioriza); avisos y problemas restan
    let score = 0;
    for (const f of F) {
      if (f.lvl === 'good') score += 1 + (f.w ? (k[f.w] || 0) * 0.5 : 0);
      else if (f.lvl === 'warn') score -= 1;
      else if (f.lvl === 'bad') score -= 3;
    }
    const bad = F.filter((f) => f.lvl === 'bad').length, warn = F.filter((f) => f.lvl === 'warn').length;
    const light = bad ? 'rojo' : warn >= 2 ? 'amarillo' : 'verde';
    const order = { bad: 0, warn: 1, good: 2, info: 3 };
    F.sort((a, b) => order[a.lvl] - order[b.lvl]);
    return { findings: F, unknown, score: Math.round(score * 10) / 10, light, SRC_ES };
  }

  App.d2eval = { run, profile, detect, SRC_ES };
})();
