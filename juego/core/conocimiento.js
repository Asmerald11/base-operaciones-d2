/* =========================================================
   Base de conocimiento de Destiny 2 para el diagnóstico de la mesa de pruebas
   Cada pieza se reconoce por su nombre en inglés (no cambia con el idioma del juego) y se describe con etiquetas:
     trig: qué la activa   ·   eff: qué hace   ·   cat: categoría de bonus de daño (para saber qué se suma y qué no)
     prec: necesita impactos de precisión   ·   verb: efecto de subclase que aplica   ·   boss: suma contra jefes
   Regla de oro: solo se carga lo que se sabe con seguridad. Lo que no está acá ni se reconoce por su descripción
   aparece como "sin evaluar" en vez de adivinarse.
   Fuentes: comportamiento de los perks descripto por Bungie en el juego; categorías de bonus según la guía de
   Court sobre cómo se acumulan los bonus de daño (empowering buffs y debuffs: no se suman entre sí, cuenta el mayor).
   ========================================================= */
(function () {
  'use strict';

  const P = (trig, eff, more) => Object.assign({ trig, eff }, more || {});

  /* ---------- Perks de armas ---------- */
  const perks = {
    // recarga y munición
    'subsistence': P(['kill'], ['refill']),
    'outlaw': P(['precision_kill'], ['reload'], { prec: true }),
    'rapid hit': P(['precision_hit'], ['reload', 'stability'], { prec: true }),
    'feeding frenzy': P(['kill'], ['reload']),
    'auto loading holster': P(['stow'], ['reload']),
    'threat detector': P(['nearby'], ['reload', 'stability', 'handling']),
    'perpetual motion': P(['move'], ['reload', 'stability', 'handling']),
    'envious assassin': P(['other_weapon'], ['refill']),
    'reconstruction': P(['always'], ['refill']),
    'clown cartridge': P(['reload'], ['refill']),
    'overflow': P(['ammo'], ['refill']),
    'triple tap': P(['precision_hit'], ['refill'], { prec: true }),
    'fourth times the charm': P(['precision_hit'], ['refill'], { prec: true }),
    'veist stinger': P(['hit'], ['refill']),
    'lead from gold': P(['ammo'], ['ammo']),
    // habilidades y supervivencia
    'demolitionist': P(['kill', 'grenade'], ['grenade_energy', 'reload']),
    'pugilist': P(['melee', 'kill'], ['melee_energy', 'handling']),
    'wellspring': P(['kill'], ['ability_energy']),
    'thresh': P(['kill'], ['super_energy']),
    'unrelenting': P(['kill'], ['survival']),
    'heal clip': P(['kill', 'reload'], ['survival']),
    // daño
    'adrenaline junkie': P(['grenade'], ['damage', 'handling'], { cat: 'weapon' }),
    'kill clip': P(['kill', 'reload'], ['damage'], { cat: 'weapon' }),
    'frenzy': P(['combat'], ['damage', 'reload', 'handling'], { cat: 'weapon' }),
    'rampage': P(['kill'], ['damage'], { cat: 'weapon' }),
    'swashbuckler': P(['kill', 'melee'], ['damage'], { cat: 'weapon' }),
    'one for all': P(['hit'], ['damage'], { cat: 'weapon', note: 'necesita impactar a tres enemigos distintos' }),
    'vorpal weapon': P(['always'], ['damage'], { cat: 'weapon', boss: true }),
    'firing line': P(['allies'], ['damage'], { cat: 'weapon', prec: true }),
    'bait and switch': P(['other_weapon'], ['damage'], { cat: 'weapon', needs3: true }),
    'precision instrument': P(['precision_hit'], ['damage'], { cat: 'weapon', prec: true }),
    'target lock': P(['hit'], ['damage'], { cat: 'weapon' }),
    'controlled burst': P(['hit'], ['damage'], { cat: 'weapon' }),
    'surrounded': P(['nearby'], ['damage'], { cat: 'weapon' }),
    'golden tricorn': P(['kill'], ['damage'], { cat: 'weapon' }),
    'harmony': P(['other_weapon'], ['damage', 'handling'], { cat: 'weapon' }),
    'cascade point': P(['other_weapon'], ['rof']),
    'explosive light': P(['orb'], ['damage', 'aoe'], { cat: 'weapon' }),
    // área y efectos de subclase
    'explosive payload': P(['always'], ['aoe']),
    'chain reaction': P(['kill'], ['aoe']),
    'firefly': P(['precision_kill'], ['aoe', 'reload'], { prec: true }),
    'dragonfly': P(['precision_kill'], ['aoe'], { prec: true }),
    'incandescent': P(['kill'], ['aoe'], { verb: ['scorch'] }),
    'voltshot': P(['kill', 'reload'], [], { verb: ['jolt'] }),
    'jolting feedback': P(['hit'], [], { verb: ['jolt'] }),
    'destabilizing rounds': P(['kill'], ['aoe'], { verb: ['volatile'] }),
    'repulsor brace': P(['kill'], ['survival'], { verb: ['overshield'], needsVoid: true }),
    'chill clip': P(['hit'], [], { verb: ['slow'] }),
    'headstone': P(['precision_kill'], [], { verb: ['crystal'], prec: true }),
    'hatchling': P(['kill'], [], { verb: ['threadling'] })
  };

  /* ---------- Exóticos de armadura con efecto conocido sobre las armas ----------
     sub: tipos de arma a los que afecta (itemSubType de Bungie; vacío = todas) */
  const exotics = {
    'peacekeepers': { sub: [24], eff: ['reload'], es: 'recarga los subfusiles guardados' },
    'actium war rig': { sub: [6, 8], eff: ['reload'], es: 'recarga los rifles automáticos y ametralladoras mientras disparás' },
    'ophidian aspect': { sub: [], eff: ['reload', 'handling'], es: 'mejora la recarga y el manejo de todas tus armas' }
  };

  /* ---------- Armas exóticas que aplican un debuff (el enemigo recibe más daño) ---------- */
  const debuffWeapons = {
    'tractor cannon': 'debilita a los enemigos',
    'divinity': 'aplica su debuff a los enemigos',
    'deterministic chaos': 'debilita a los enemigos'
  };

  // Tipos de arma que no hacen precisión (itemSubType): lanzacohetes, lanzagranadas, espadas
  const NO_PRECISION = [10, 23, 18];

  /* ---------- Efectos de subclase: nombre, elemento y palabras para reconocerlos en las descripciones (inglés) ---------- */
  const VERBS = {
    scorch: { es: 'quemadura', el: 'Solar', re: /scorch/i },
    ignite: { es: 'ignición', el: 'Solar', re: /ignit/i },
    radiant: { es: 'Radiante', el: 'Solar', re: /radiant/i },
    restoration: { es: 'Restauración', el: 'Solar', re: /restoration|\bcure\b/i },
    firesprite: { es: 'chispas de fuego', el: 'Solar', re: /firesprite/i },
    jolt: { es: 'sacudida', el: 'Arco', re: /jolt/i },
    amplified: { es: 'Amplificado', el: 'Arco', re: /amplified/i },
    blind: { es: 'ceguera', el: 'Arco', re: /blind/i },
    ionic: { es: 'trazas iónicas', el: 'Arco', re: /ionic trace/i },
    volatile: { es: 'Volátil', el: 'Vacío', re: /volatile/i },
    weaken: { es: 'Debilitar', el: 'Vacío', re: /weaken/i },
    suppress: { es: 'Supresión', el: 'Vacío', re: /suppress/i },
    devour: { es: 'Devorar', el: 'Vacío', re: /devour/i },
    overshield: { es: 'sobreescudo', el: 'Vacío', re: /overshield/i },
    invis: { es: 'invisibilidad', el: 'Vacío', re: /invisib/i },
    slow: { es: 'ralentizar', el: 'Estasis', re: /\bslow/i },
    freeze: { es: 'congelar', el: 'Estasis', re: /freez|frozen/i },
    shatter: { es: 'romper', el: 'Estasis', re: /shatter/i },
    crystal: { es: 'cristales de Estasis', el: 'Estasis', re: /crystal/i },
    frost: { es: 'Armadura de escarcha', el: 'Estasis', re: /frost armor/i },
    sever: { es: 'cortar', el: 'Cuerda', re: /\bsever/i },
    unravel: { es: 'Deshilachar', el: 'Cuerda', re: /unravel/i },
    suspend: { es: 'Suspender', el: 'Cuerda', re: /suspend/i },
    woven: { es: 'Malla tejida', el: 'Cuerda', re: /woven mail/i },
    threadling: { es: 'hilillos', el: 'Cuerda', re: /threadling/i }
  };
  const VOID_DEBUFFS = ['volatile', 'weaken', 'suppress'];

  const TRIG_ES = {
    kill: 'bajas', precision_kill: 'bajas de precisión', precision_hit: 'impactos de precisión', hit: 'impactos', reload: 'recargar',
    stow: 'tener el arma guardada', grenade: 'usar la granada', melee: 'golpes cuerpo a cuerpo', combat: 'estar en combate',
    other_weapon: 'usar tus otras armas', ammo: 'juntar munición', orb: 'juntar orbes', allies: 'tener aliados cerca', nearby: 'tener enemigos cerca',
    move: 'moverte', always: 'nada (siempre activo)'
  };
  const EFF_ES = {
    reload: 'recarga', refill: 'balas de vuelta al cargador', damage: 'más daño', aoe: 'daño en área', grenade_energy: 'energía de granada',
    melee_energy: 'energía cuerpo a cuerpo', ability_energy: 'energía de habilidades', super_energy: 'energía de súper', survival: 'supervivencia',
    handling: 'manejo', stability: 'estabilidad', rof: 'cadencia', ammo: 'munición'
  };

  // "Auto-Loading Holster" → "auto loading holster"; "Fourth Time's the Charm" → "fourth times the charm"
  const normMemo = new Map();
  const norm = (s) => {
    const k = String(s || '');
    let v = normMemo.get(k);
    if (v === undefined) { v = normRaw(k); if (normMemo.size > 20000) normMemo.clear(); normMemo.set(k, v); }
    return v;
  };
  const normRaw = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

  App.d2kb = { perks, exotics, debuffWeapons, NO_PRECISION, VERBS, VOID_DEBUFFS, TRIG_ES, EFF_ES, norm, version: 1 };
})();
