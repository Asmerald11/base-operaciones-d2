# Base de Operaciones D2

Herramienta web modular para Destiny 2. Usa el mismo núcleo que la
[Base de Operaciones de The Division 2](https://github.com/Asmerald11/base-operaciones):
cada parte es un módulo independiente y todo lo que guardás queda en tu navegador.

👉 **https://asmerald11.github.io/base-operaciones-d2/**

## Módulos

- **Inicio**: resumen, estado de las fuentes de datos y cómo agregar módulos.
- **Notas**: notas con etiquetas y búsqueda.
- **Theorycrafting**: una hoja en blanco con todo el juego a mano. No usa tu cuenta de Bungie.
  - **Biblioteca**: todas las armas, exóticos de armadura, sets de armadura (con sus bonos de 2 y 4 piezas) y artefactos (con sus perks por tier) del juego, con todos los perks que pueden salir en cada columna, stats base y de dónde se consiguen. Búsqueda por nombre, tipo o perks ("frenzy incandescent"), filtros y botón **Usar en la mesa**. Catálogo en `juego/core/catalogo.js`.
  - **Mesa de pruebas**: armás una build desde cero (clase, subclase con súper, aspectos y fragmentos, exótico de armadura, las otras cuatro piezas con su set y sus mods, tres armas con los perks que elijas) y elegís el objetivo (mazmorra o raid con sus campeones y modificadores, rol y perillas). Stats de cada arma con los perks elegidos. Builds guardadas: la que está abierta avisa si tiene cambios sin guardar y se puede sobrescribir o descartar.
  - **Diagnóstico en vivo**: sinergias, piezas que se pisan, redundancias, perks que no encajan con el arma o el objetivo, oleadas y cambios de stats. Cada aviso dice por qué y de dónde sale la regla. Base de conocimiento en `juego/core/conocimiento.js`, reglas en `juego/core/evaluador.js`.
  - **Armadura**: set de cada pieza con sus bonos activos, mods de cada pieza con su costo de energía (11 por pieza) y **objetivo de stats**: ponés a cuánto querés llegar en cada stat y calcula qué arquetipo buscar en cada pieza, qué mods de stat y qué ajustes completan, contando lo que suman los fragmentos. Lógica en `juego/core/armadura.js`.
  - **Artefacto**: uno de los siete artefactos (Artefactos 2.0), con un perk en cada una de sus siete ranuras (1–2 tier 1, 3–5 hasta tier 2, 6–7 cualquiera, sin repetir). El diagnóstico los evalúa como al resto: perks que piden otra subclase, armas de un elemento o tipo, campeones de la actividad, Radiante que se pisa. Lógica en `juego/core/artefacto.js`.
  - **Arma objetivo**: marcás con 🎯 el arma (y el roll) que estás farmeando y la mesa busca 2 armas distintas para usar mientras tanto, cada una con su mejor roll, cuánto rinden respecto del objetivo y qué pierden o ganan. Si rinden parecido, primero las que salen de otra actividad. "Probar en la mesa" y "Volver al objetivo".
  - **Importar build**: pegás un link de DIM (`dim.gg/…`, se lee de la API pública de DIM, o `app.destinyitemmanager.com/loadouts?loadout=…`) y la build llega exacta: subclase, armas, exótico, sets, mods, artefacto y stats buscados. También acepta el texto copiado de una build de Mobalytics u otra página: reconoce los nombres (inglés o español) contra la biblioteca. Se ve qué se reconoció antes de cargarla y se puede deshacer. Lógica en `juego/core/importar.js`.
  - **Pieza de armadura objetivo**: en cada pieza se elige arquetipo y tercer stat (el plan de stats respeta lo elegido). Con 🎯 se marca la pieza que estás farmeando y se ven los 2 mejores rolls de esa misma pieza del set (mantienen el bono) según tus objetivos de stats.
  - **Mejoras posibles**: prueba combinaciones de perks, aspectos, fragmentos, exóticos, sets, mods de armadura, perks del artefacto, otros artefactos y armas de todo el juego, y propone las que mejoran el diagnóstico (qué resuelve, qué suma, qué pierde), con botón Aplicar. Botón **Optimizar** con Deshacer.
  - **Números de la comunidad**: porcentajes de daño de cada perk leídos en vivo del Destiny Data Compendium (hoja "Weapon Perks"), total multiplicado por arma y puntaje ponderado por daño. Lector en `juego/core/compendio.js`.
- **Farmeo**: elegís un ítem objetivo (arma, exótico o set de armadura; también aparecen los 🎯 objetivos de la mesa) y te dice:
  - de dónde sale (fuente del juego, raid o mazmorra con sus campeones, y si está destacada esta semana según los hitos públicos de Bungie);
  - la mejor forma de farmearlo según el tipo de fuente (sintonía, tiers por dificultad, vendedores que enfocan, cofres y Gestas de raid);
  - si es de un destino, sus eventos públicos con cómo hacerlos heroicos y las Distorsiones.
  
  Tiene una lista de farmeo con "conseguido". Las guías son texto propio, resumido de las notas de la 9.7.0 de Bungie y de la guía de eventos públicos de Shattered Vault (con links), en `juego/core/farmeo-guia.js`. Desde la biblioteca de Theorycrafting, **🗺️ Cómo conseguirlo** abre el ítem acá.
- **Rutina**: relojes de los reinicios (diario y semanal a las 17:00 UTC), Xûr y Pruebas de Osiris
  (viernes a martes), y una checklist que se desmarca sola en cada reinicio.
- Enlaces: DIM y light.gg.

## Estructura

| Carpeta | Qué hay | ¿Se toca? |
| --- | --- | --- |
| `core/` | Núcleo: menú, guardado, cargador de datos, avisos de fuentes | No: se trae del repo de TD2 |
| `modules/` | Módulos genéricos (Inicio, Notas, Rutina) | No: se trae del repo de TD2 |
| `scripts/` | Motor del robot de datos | No: se trae del repo de TD2 |
| `juego/` | Todo lo de Destiny 2: `juego.js` (relojes, tareas, enlaces, aplicación de Bungie), `core/` (biblioteca de Bungie, catálogo, armadura, artefacto, guardado en IndexedDB, lector del manifest, mesa de pruebas, base de conocimiento, evaluador, piezas visuales), `modules/` (Theorycrafting y Farmeo), `core/farmeo-guia.js` (guías de farmeo), `robot.mjs`, `estilos.css` | Sí |
| `config.js` | Nombre y prefijo de guardado (`bdo-d2`) | Rara vez |

El prefijo propio (`bdo-d2`) hace que los datos de esta herramienta no se mezclen con los de TD2,
aunque las dos estén publicadas en `asmerald11.github.io`.

**Traer mejoras del núcleo:** copiar de nuevo `core/`, `modules/` y `scripts/` desde el repo de TD2.

## Versiones

La versión está en el `?v=` de cada `<script>` y `<link>` de `index.html`.
Cambios dentro de lo que ya existe suben el último número (0.1.x); un módulo nuevo sube el del medio.

## Robot de datos

Todavía no hace falta: ningún módulo de D2 baja datos externos. Cuando haga falta, se suma
`.github/workflows/actualizar-datos.yml` (el mismo que en el repo de TD2) y se completa `juego/robot.mjs`.

## Bungie

- Solo se usa la base de datos pública del juego (manifest): no hay inicio de sesión ni se lee ninguna cuenta.
- La API Key está en `juego/juego.js` (`App.juego.bungie`). Es pública por diseño; Bungie solo controla que el pedido venga de `https://asmerald11.github.io` (Origin Header de la aplicación en bungie.net/en/Application).
- La biblioteca se baja una vez desde Theorycrafting y se guarda en el navegador (IndexedDB); no se copia al repo. Una vez por día la herramienta consulta si Bungie publicó otra versión y ofrece actualizarla.

## Destiny Data Compendium

- Planilla comunitaria de números del juego. Se lee en vivo desde el navegador (consultas de Google Sheets, con JSONP si no hay CORS) y queda una copia local de 24 h. No se copia al repo: la planilla no declara licencia y su autor pide donaciones; la herramienta solo la lee y la enlaza.

## Próximos pasos

- Correcciones propias a las reglas. Después: PvP (TTK y umbrales del stat Armas).
- Después, de a un módulo: lista de god rolls, builds, asesor.
