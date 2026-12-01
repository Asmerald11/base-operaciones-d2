/* =========================================================
   Qué hace a esta herramienta "de Destiny 2"
   El núcleo (core/) y los módulos genéricos (modules/) no se tocan: lo propio del juego va en juego/.
   Se carga después de core/app.js y antes de los módulos.
   ========================================================= */
App.juego = {
  id: 'd2',
  nombre: 'Destiny 2',

  /* Aplicación registrada en bungie.net/en/Application (tipo "Public", permiso de solo lectura).
     Estos dos datos son públicos por diseño: una aplicación "Public" no tiene contraseña secreta.
     idioma: el de los nombres de ítems y perks ('es-mx', 'es' o 'en'). */
  bungie: {
    apiKey: '7b4384ebe97b4242b97141d80a37fc83',
    clientId: '57246',
    idioma: 'es-mx'
  },

  /* Rutina semanal. Horas en UTC; dia: 0 = domingo … 6 = sábado.
     Destiny 2 reinicia todo a las 17:00 UTC (14:00 en Argentina). Bungie lo anuncia como
     10:00 o 9:00 del Pacífico según el horario de verano de EE. UU., pero en UTC no cambia.
     Estado tras Monument of Triumph (9 de junio de 2026), la última actualización con contenido:
     las rotaciones siguen; el Portal, la lista de Ocasos, el rotador de misiones exóticas y los eventos de temporada ya no. */
  rutina: {
    nota: 'Horarios oficiales de Bungie (17:00 UTC)',
    ejemploTarea: 'farmear un arma de raid',
    reinicios: [
      { id: 'daily', nombre: 'Reinicio diario', grupo: 'Diarias', opcion: 'Diaria', cada: 'dia', hora: 17,
        que: 'Objetivos diarios, ofertas de Eververse, recompensas de clan, modo de Crisol rotativo' },
      { id: 'weekly', nombre: 'Reinicio semanal', grupo: 'Semanales', opcion: 'Semanal', cada: 'semana', dia: 2, hora: 17,
        que: 'Raids y mazmorras destacadas, Panteón, Gran Maestro, arma de Zavala, Ada-1, cofres y desafíos de raid' },
      { id: 'xur', nombre: 'Xûr', cada: 'semana', dia: 5, hora: 17, abiertoHoras: 96,
        que: 'Exóticos y ofertas extrañas, en el Bazar de la Torre',
        textos: { abierto: 'En la Torre · se va en ', cerrado: 'Llega en ', cierraEl: 'se va el ', abreEl: 'llega el ' } },
      { id: 'trials', nombre: 'Pruebas de Osiris', cada: 'semana', dia: 5, hora: 17, abiertoHoras: 96,
        que: 'PvP de fin de semana con Saint-14',
        textos: { abierto: 'Abiertas · cierran en ', cerrado: 'Abren en ', cierraEl: 'cierran el ', abreEl: 'abren el ' },
        nota: 'No hay Pruebas en las semanas de Bandera de Hierro (una de cada cuatro).' }
    ],
    tareas: [
      { id: 'd-objetivos', name: 'Objetivos diarios', reset: 'daily' },
      { id: 'd-eververse', name: 'Ofertas diarias de Eververse (polvo brillante)', reset: 'daily' },
      { id: 'd-clan', name: 'Recompensas de clan', reset: 'daily' },
      { id: 'w-objetivos', name: 'Objetivos semanales y pista de recompensas', reset: 'weekly' },
      { id: 'w-raids', name: 'Raids destacadas (botín farmeable)', reset: 'weekly' },
      { id: 'w-mazmorras', name: 'Mazmorras destacadas', reset: 'weekly' },
      { id: 'w-panteon', name: 'Panteón: jefes de la semana', reset: 'weekly' },
      { id: 'w-gm', name: 'Gran Maestro de la semana', reset: 'weekly' },
      { id: 'w-zavala', name: 'Arma semanal de Zavala', reset: 'weekly' },
      { id: 'w-ada', name: 'Ada-1: shaders y recompensas', reset: 'weekly' },
      { id: 'w-clan', name: 'Engrama de clan', reset: 'weekly' },
      { id: 'w-ascendente', name: 'Ciudad Ensoñada: desafío ascendente', reset: 'weekly' },
      { id: 'w-xur', name: 'Xûr (viernes a martes)', reset: 'weekly' },
      { id: 'w-trials', name: 'Pruebas de Osiris (viernes a martes)', reset: 'weekly' }
    ]
  }
};

/* Enlaces externos del menú lateral: cada uno abre en una pestaña nueva.
   "order" lo ubica entre los módulos (menor = más arriba). */
App.registerLink({
  id: 'dim',
  name: 'DIM',
  icon: '🎒',
  url: 'https://app.destinyitemmanager.com/',
  description: 'Destiny Item Manager: mover y organizar el inventario',
  order: 20
});
App.registerLink({
  id: 'lightgg',
  name: 'light.gg',
  icon: '🔎',
  url: 'https://www.light.gg/',
  description: 'Base de datos de armas, perks y god rolls',
  order: 21
});
