/* =========================================================
   Guías de farmeo (Destiny 2, estado tras Monument of Triumph, actualización 9.7.0 del 9 de junio de 2026)
   Lo que no está en la base de datos del juego: cómo se consigue cada tipo de botín, qué tier da cada cosa y cómo
   hacer heroico cada evento público. Texto propio, resumido de las fuentes que figuran al final de cada sección.
   Si algo no coincide con el juego, se corrige acá (cada guía tiene su id).
   ========================================================= */
(function () {
  'use strict';

  const SRC = {
    notas: { n: 'Notas de la actualización 9.7.0 (Bungie)', url: 'https://www.bungie.net/7/en/News/Article/destiny_update_9_7_0' },
    eventos: { n: 'Guía de eventos públicos heroicos (Shattered Vault)', url: 'https://shatteredvault.com/kb/public-events/' },
    distorsiones: { n: 'Distorsiones y eventos públicos (Shattered Vault)', url: 'https://shatteredvault.com/the-portal/' }
  };

  // Reglas generales que valen para todo el botín
  const GENERAL = [
    { t: 'Sintonía (Attune Anywhere)', d: 'Desde el inventario (Accesorios, arriba de Consumibles) elegís un arma por categoría de actividad: esa arma pasa a tener mucha más chance de salir en las recompensas de esa actividad. Se cambia cuando quieras, así que conviene sintonizar el arma antes de cada sesión de farmeo.', src: ['notas'] },
    { t: 'Dificultad y tier', d: 'En las Ops la dificultad define el tier del botín: Normal → tier 1, Avanzada → tier 2, Experto → tier 3, Maestro → tier 4, Gran Maestro y Definitiva → tier 5. Los modificadores "Prime" suman un tier. Las Ops con emparejamiento van de Experto a Gran Maestro y piden 300 de poder.', src: ['notas'] },
    { t: 'Tier 5', d: 'Es el techo del juego: el arma o la armadura con más perks y stats. Las armas creadas y las Adeptas se pueden subir de tier a mano hasta el 5.', src: ['notas'] }
  ];

  /* Tipos de fuente. "re" se prueba contra el texto de la fuente del ítem (en español de la biblioteca y en inglés).
     El primero que coincide es el que se usa. "attune": es una actividad, así que conviene sintonizar el arma. */
  const CATS = [
    { id: 'raid', attune: true, n: 'Raid', re: /\b(raid|incursi[oó]n)\b/i,
      pasos: [
        'Fijate si la raid está destacada esta semana (Director → Raids y mazmorras): cada semana se destacan dos raids y dos mazmorras.',
        'Destacada, en Estándar: armas con Visión profunda (Deepsight) o armadura tier 5 en los encuentros y desafíos. En Maestro, los desafíos además dan armas Adeptas.',
        'El Desafío del Director y los cofres ocultos dan Visión profunda o armadura tier 5, con límite semanal.',
        'Vendedor de la raid: una compra de Visión profunda por semana. En Maestro vende las Adeptas por 25 Botines de conquista (Spoils of Conquest).',
        'Si no está destacada: Estándar tiene chance de Visión profunda y armadura tier 3; Maestro, los desafíos y el cofre de Visión profunda dan Visión profunda y armadura tier 5.',
        'Gestas (Feats): las recompensas por encuentro van de 1 pieza tier 3 (grado 0) a 3 piezas tier 5 (grado 5). Combatientes despiadados suma 4 grados, Desafíos 3, Tropas de choque 2, y límite de fichas o de fase 1.',
        'Armadura 2.0 de raid: se enfoca en Hawthorne por 10 Botines de conquista cada pieza.'
      ], src: ['notas'] },
    { id: 'dungeon', attune: true, n: 'Mazmorra', re: /\b(dungeon|mazmorra)\b/i,
      pasos: [
        'Fijate si la mazmorra está destacada esta semana (Director → Raids y mazmorras).',
        'Destacada: en Estándar y en Maestro da armas y armadura tier 5. El Desafío del Director y los cofres ocultos dan lo mismo, con límite semanal.',
        'Si no está destacada: Estándar da tier 3 y Maestro tier 5.',
        'Las mazmorras anteriores a The Edge of Fate ahora dan botín por tiers, con bonos de set propios y rasgos de origen nuevos en las armas.'
      ], src: ['notas'] },
    { id: 'trials', attune: true, n: 'Pruebas de Osiris', re: /\b(trials|pruebas de osiris|osiris)\b/i,
      pasos: [
        'Las Pruebas abren de viernes a martes (no en las semanas de Bandera de Hierro).',
        'El arma destacada de la semana (la del cofre del Faro) sale de un grupo destacado que cambia cada semana.',
        'Saint-14 enfoca todo el botín de Pruebas por tiers con engramas de Pruebas.'
      ], src: ['notas'] },
    { id: 'ironbanner', attune: true, n: 'Bandera de Hierro', re: /\b(iron banner|bandera de hierro|estandarte de hierro)\b/i,
      pasos: [
        'Solo cuando está activa (una semana de cada cuatro).',
        'Las recompensas de MVP y de botín adicional dan un arma de la Bandera de Hierro.',
        'Saladin enfoca el botín por tiers con Cifras de la Bandera de Hierro, que se ganan terminando partidas.'
      ], src: ['notas'] },
    { id: 'crucible', attune: true, n: 'Crisol', re: /\b(crucible|crisol|competitiv[oa]|competitive)\b/i,
      pasos: [
        'Jugá Crucible Ops: el botín sale por tiers según la dificultad.',
        'Shaxx enfoca el botín de Crisol y Competitivo con engramas de Crisol. El de Competitivo además pide Cifras del Crisol.'
      ], src: ['notas'] },
    { id: 'gambit', attune: true, n: 'Gambito', re: /\b(gambit|gambito)\b/i,
      pasos: [
        'Jugá Gambit Ops: dan botín por tiers.',
        'El Vagabundo (Drifter) enfoca todo el botín de Gambito con engramas de Gambito.'
      ], src: ['notas'] },
    { id: 'vanguard', attune: true, n: 'Vanguardia y Ops', re: /\b(vanguard|vanguardia|ocaso|nightfall|ops|strike|asalto|pinnacle|c[uú]spide)\b/i,
      pasos: [
        'Jugá las Ops (Solo, Fireteam, Arena o Pinnacle) en la dificultad del tier que buscás: Maestro da tier 4, Gran Maestro tier 5.',
        'Zavala enfoca todo el botín de las Ops con engramas de Vanguardia. El de Arena y Pinnacle Ops además pide Cifras de Vanguardia (las Cifras de Ocaso que te sobraban se convirtieron).',
        'Sintonizá el arma antes de jugar.'
      ], src: ['notas'] },
    { id: 'exoticmission', n: 'Misión exótica', re: /\b(exotic mission|misi[oó]n ex[oó]tica|whisper|zero hour|hora cero|susurro|seraph|serafín)\b/i,
      pasos: [
        'Las misiones exóticas ahora están en Pinnacle Ops (el rotador semanal ya no existe). La Susurro (The Whisper), Hora Cero (Zero Hour) y Operación: Escudo de Serafín dan su exótico al terminarlas.',
        'El equipo de temporada de esas misiones se consigue con el modificador "Coleccionista clásico", si tenés el pase de temporada o la edición Deluxe correspondiente.'
      ], src: ['notas'] },
    { id: 'xur', n: 'Xûr', re: /\bx[uû]r\b/i,
      pasos: [
        'Xûr está de viernes a martes en el Bazar de la Torre.',
        'Vende exóticos, catalizadores y armadura por tiers: lo que ofrece cambia cada semana.'
      ], src: ['notas'] },
    { id: 'gunsmith', n: 'Armero (Banshee-44)', re: /\b(banshee|gunsmith|armero|world drop|engrama|engram|legendary engram)\b/i,
      pasos: [
        'Banshee-44 enfoca las armas del grupo compartido de versiones anteriores y el botín por tiers de The Edge of Fate, Ash & Iron y Renegades.',
        'Si es un arma de engramas del mundo, también sale de engramas legendarios en cualquier actividad.'
      ], src: ['notas'] },
    { id: 'season', n: 'Temporada o evento anterior', re: /\b(season|temporada|solsticio|solstice|dawning|alba|festival|guardian games|juegos de guardianes|eververse|event|evento(?! p[uú]blico))\b/i,
      pasos: [
        'Las temporadas y eventos ya no rotan: Bungie sacó el reinicio de temporada en la 9.7.0.',
        'Muchas recompensas de temporadas y eventos pasaron a caminos permanentes: los vendedores de la Torre que cambian Marcas Legendarias (se ganan con los Triunfos del Monumento) y el enfoque de engramas.',
        'Revisá también el Centro de temporada y la Tarjeta de evento, que ahora están en la pestaña Destinos.'
      ], src: ['notas'], dudoso: true },
    { id: 'destination', attune: true, n: 'Destino', re: null,   // se elige si la fuente nombra un destino (ver DESTINOS)
      pasos: [
        'Los eventos públicos son de las mejores fuentes de botín de destino: terminarlos da tier 3 (con chance de 4 o 5) y hacerlos heroicos da tier 4 (con chance de 5).',
        'Cada hora un destino del sistema Sol está Distorsionado (se ve en la pantalla de Destinos): los enemigos pegan más y los eventos públicos dan un tier más (normal tier 4, heroico tier 5). Puede haber eventos propios de la Distorsión con recompensas únicas.',
        'Sintonizá el arma antes de entrar: así sale mucho más seguido.',
        'En el Mundo trono, el Corazón Pálido y Neomuna las armas dejan de salir cuando ya desbloqueaste todos sus patrones de creación.'
      ], src: ['notas', 'distorsiones'] }
  ];

  /* Destinos: cómo se reconocen en el texto de la fuente y qué eventos públicos tienen (según la guía de Shattered Vault) */
  const DESTINOS = [
    { id: 'edz', n: 'Zona Muerta Europea', re: /\b(zona muerta europea|european dead zone|edz)\b/i },
    { id: 'cosmo', n: 'Cosmódromo', re: /\b(cosm[oó]dromo|cosmodrome)\b/i },
    { id: 'moon', n: 'Luna', re: /\b(luna|moon)\b/i },
    { id: 'nessus', n: 'Nessus', re: /\bnessus\b/i },
    { id: 'europa', n: 'Europa', re: /\beuropa\b(?! dead| muerta)/i },
    { id: 'dreaming', n: 'Ciudad Ensoñada', re: /\b(ciudad enso[nñ]ada|dreaming city)\b/i },
    { id: 'tangled', n: 'Costa Enredada', re: /\b(costa enredada|tangled shore)\b/i },
    { id: 'throne', n: 'Mundo trono de Savathûn', re: /\b(mundo trono|throne world)\b/i },
    { id: 'neomuna', n: 'Neomuna', re: /\bneomuna\b/i },
    { id: 'paleheart', n: 'El Corazón Pálido', re: /\b(coraz[oó]n p[aá]lido|pale heart)\b/i },
    { id: 'kepler', n: 'Kepler', re: /\bkepler\b/i }
  ];

  /* Eventos públicos: nombre en inglés (como lo nombran las guías), qué hay que hacer y cómo hacerlo heroico */
  const EVENTOS = [
    { id: 'glimmer', n: 'Glimmer Extraction', es: 'Extracción de lumen', d: ['edz', 'cosmo', 'europa', 'nessus'],
      obj: 'Capturar el lumen en tres fases mientras peleás con los Caídos.',
      heroico: ['En cada fase, destruí el nodo de lumen de cada zona de extracción (son tres por fase).', 'Después parate en la pileta de lumen mientras enfrentás a los enemigos.'],
      tip: 'Si te salteás una fase, la siguiente trae un nodo extra.' },
    { id: 'excavation', n: 'Cabal Excavation', es: 'Excavación cabal', d: ['edz', 'nessus', 'neomuna'],
      obj: 'Capturar el taladro.',
      heroico: ['Al llegar a 32 % de captura, destruí la nave Thresher cabal.', 'Eso hace aparecer un jefe cabal: eliminalo.'],
      tip: 'La Thresher sigue rotando hasta que termina el evento: dejá de capturar hasta derribarla.' },
    { id: 'ether-resupply', n: 'Ether Resupply', es: 'Reabastecimiento de éter', d: ['edz', 'europa', 'nessus', 'moon'],
      obj: 'Dañar al Servidor de éter.',
      heroico: ['Cerca del 60 % de vida, el Servidor genera tres servidores de élite más chicos.', 'Destruí los tres antes de que desaparezcan.'],
      tip: 'Munición especial o pesada lo acelera. La guía no confirma del todo que ese sea el disparador del heroico.', dudoso: true },
    { id: 'weapons-exchange', n: 'Weapons Exchange', es: 'Intercambio de armas', d: ['edz', 'cosmo', 'nessus', 'moon'],
      obj: 'Desactivar tres campos de fuerza.',
      heroico: ['Cuando llega el Caminante (Arsenal Walker), rompele una pata: suelta tres cargas de Arco.', 'Hacen falta seis cargas para desactivar los tres campos.', 'Al volverse heroico llega un segundo Caminante: eliminá los dos.'],
      tip: 'Cada campo de fuerza tiene un cañón de Abrasar para romper patas si te falta munición.' },
    { id: 'injection-rig', n: 'Injection Rig', es: 'Plataforma de inyección', d: ['edz', 'nessus'],
      obj: 'Destruir las ventilaciones abiertas de la plataforma.',
      heroico: ['Eliminá al Psión de élite para que se abran las ventilaciones.', 'Destruí las ventilaciones (hasta en tres fases).', 'Al volverse heroico llega un jefe cabal: eliminalo.'],
      tip: 'Parate justo en el borde del aura de calor para dañar las ventilaciones sin quemarte.' },
    { id: 'vex-spire', n: 'Vex Spire Integration', es: 'Integración de la aguja vex', d: ['europa', 'nessus', 'neomuna'],
      obj: 'Defender la aguja hasta que se termine el tiempo.',
      heroico: ['Capturá las tres placas vex.', 'El heroico trae una Hidra y dos Cíclopes vex.'],
      tip: 'Si se sacrifican diez Vex, perdés el evento.' },
    { id: 'witches-ritual', n: 'Witches Ritual', es: 'Ritual de las brujas', d: ['moon', 'throne'],
      obj: 'Matar a los Magos con escudo.',
      heroico: ['Parate en las dos placas de sigilo para matar a los Magos.', 'Seguí parado para que los dos cristales pierdan el escudo y destruí los dos.', 'El heroico trae un Campeón abismal y un jefe de la Colmena: destruilo.'],
      tip: 'Tirá una granada al portal cuando mueren los Magos. Aparecen muchos Esclavos.' },
    { id: 'taken-blight', n: 'Taken Blight', es: 'Plaga de los Poseídos', d: ['edz', 'dreaming'],
      obj: 'Encargarse de la plaga grande que flota sobre tres plagas chicas.',
      heroico: ['Entrá y salí de una plaga chica para ganar el efecto "Plaga en retroceso" (5 segundos).', 'Con ese efecto, dañá la plaga grande hasta destruirla.', 'Aparece un jefe Poseído: destruilo.'],
      tip: 'No mates a los enemigos de alrededor o el evento se muda a otra zona. La plaga grande se debilita en cada fase: si estás solo, esperá a la última.' },
    { id: 'warsat', n: 'Warsat Down', es: 'Satélite de guerra caído', d: ['moon', 'cosmo'],
      obj: 'Capturar el satélite de guerra.',
      heroico: ['Cada 25 % aparecen dos Magos con escudo: matalos para poder dañar los tres Chilladores (Shriekers).', 'Destruí los tres Chilladores.'],
      tip: 'Si se te escapa un Chillador, lo podés dañar después de matar la siguiente tanda de Magos. La guía no confirma del todo que ese sea el disparador del heroico.', dudoso: true },
    { id: 'ether-ritual', n: 'Ether Ritual', es: 'Ritual de éter', d: ['tangled', 'dreaming', 'throne'],
      obj: 'Evitar que las esporas de éter lleguen al servidor atrapado.',
      heroico: ['Eliminá a cada Cacique que aparece.', 'Dispará a cada espora blanca de éter antes de que llegue al servidor; se repite tres veces.', 'Aparece la variante heroica con un Barón de los Desechados: eliminalo.'],
      tip: 'Si una sola espora llega al servidor, no hay heroico.' },
    { id: 'rift-generator', n: 'Rift Generator', es: 'Generador de grieta', d: ['dreaming'],
      obj: 'Defender el generador de grieta.',
      heroico: ['Al final de cada oleada aparecen plagas sobre el agua; después de tres, aparece una plaga gigante sobre el generador con tres Magos.', 'Matá a los tres Magos antes de que destruyan el generador (si no, te mandan al Reino Ascendente).', 'Dañá a cada Mago que rodea al jefe Poseído para activar el heroico y destruí al jefe antes de que se acabe el tiempo.'],
      tip: 'Las Abominaciones sueltan cargas de Arco: depositalas en el generador para curarlo.' },
    { id: 'crux', n: 'Crux Convergence', es: 'Convergencia del Crux', d: ['europa'],
      obj: 'En tres fases de captura, destruir los drones caídos que analizan el Crux (suelen ser dos quietos y uno que se mueve).',
      heroico: ['Destruí los tres drones en cada fase, antes de que las placas lleguen al 100 %.', 'Al volverse heroico aparece un Comodoro caído: destruilo.'] },
    { id: 'resonant', n: 'Resonant Destruction', es: 'Destrucción resonante', d: ['throne'],
      obj: 'Escoltar el fragmento de la Pirámide mientras peleás.',
      heroico: ['Agarrá las cargas resonantes que sueltan los grupos de enemigos y tirale 5 o 6 al superarma de la Pirámide.', 'Al final aparecen jefes extra.'] },
    { id: 'supernumerary', n: 'Vex Strike Force: Supernumerary Blitz', es: 'Fuerza de ataque vex', d: ['neomuna'],
      obj: 'Derrotar 6 Minotauros Supernumerarios en 10 minutos. Solo en la Zona de Incursión Vex de la semana, y es raro.',
      heroico: ['No se sabe si tiene variante heroica.'],
      tip: 'Da un exótico garantizado. Hubo reportes de caídas de cuadros fuertes.', dudoso: true }
  ];

  /** Clasifica el texto de la fuente de un ítem: { cat, dest } */
  function classify(text, extra) {
    const t = String(text || '') + ' ' + String(extra || '');
    const dest = DESTINOS.find((d) => d.re.test(t)) || null;
    let cat = CATS.find((c) => c.re && c.re.test(t)) || null;
    // una fuente que nombra un destino y ninguna actividad es botín de destino (eventos públicos, patrullas…)
    if (dest && (!cat || cat.id === 'season')) cat = CATS.find((c) => c.id === 'destination');
    return { cat, dest };
  }
  const eventsIn = (destId) => EVENTOS.filter((e) => e.d.includes(destId));
  const destName = (id) => (DESTINOS.find((d) => d.id === id) || {}).n || id;

  App.d2farm = { SRC, GENERAL, CATS, DESTINOS, EVENTOS, classify, eventsIn, destName, revisado: '9.7.0 (Monument of Triumph); eventos públicos según Shattered Vault' };
})();
