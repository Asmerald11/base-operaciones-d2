# Base de Operaciones D2

Herramienta web modular para Destiny 2. Usa el mismo núcleo que la
[Base de Operaciones de The Division 2](https://github.com/Asmerald11/base-operaciones):
cada parte es un módulo independiente y todo lo que guardás queda en tu navegador.

👉 **https://asmerald11.github.io/base-operaciones-d2/**

## Módulos

- **Inicio**: resumen, estado de las fuentes de datos y cómo agregar módulos.
- **Notas**: notas con etiquetas y búsqueda.
- **Theorycrafting**: tu inventario leído de Bungie (armas y armaduras con perks, mods y stats reales), con búsqueda, filtros y detalle. Solo lectura.
  - **Mesa de pruebas**: armás una build completa (subclase con aspectos y fragmentos, exótico, tres armas con sus perks) y elegís el objetivo (mazmorra o raid con sus campeones y modificadores, rol y perillas). Builds guardadas.
  - **Diagnóstico en vivo**: sinergias, piezas que se pisan, redundancias, perks que no encajan con el arma o el objetivo, oleadas y cambios de stats. Cada aviso dice por qué y de dónde sale la regla. Base de conocimiento en `juego/core/conocimiento.js`, reglas en `juego/core/evaluador.js`.
  - **Mejoras posibles**: prueba combinaciones de perks, aspectos y fragmentos, otros exóticos y armas de todo tu inventario, y propone las que mejoran el diagnóstico (qué resuelve, qué suma, qué pierde), con botón Aplicar.
  - **Ítems que no tenés**: interruptor para usar armas y exóticos de todo el juego (con todos los perks que pueden salir y de dónde se consiguen) y aspectos y fragmentos sin desbloquear. Las sugerencias también buscan ahí. Botón **Optimizar** con Deshacer. Catálogo en `juego/core/catalogo.js`.
  - **Números de la comunidad**: porcentajes de daño de cada perk leídos en vivo del Destiny Data Compendium (hoja "Weapon Perks"), total multiplicado por arma y puntaje ponderado por daño. Lector en `juego/core/compendio.js`.
- **Rutina**: relojes de los reinicios (diario y semanal a las 17:00 UTC), Xûr y Pruebas de Osiris
  (viernes a martes), y una checklist que se desmarca sola en cada reinicio.
- Enlaces: DIM y light.gg.

## Estructura

| Carpeta | Qué hay | ¿Se toca? |
| --- | --- | --- |
| `core/` | Núcleo: menú, guardado, cargador de datos, avisos de fuentes | No: se trae del repo de TD2 |
| `modules/` | Módulos genéricos (Inicio, Notas, Rutina) | No: se trae del repo de TD2 |
| `scripts/` | Motor del robot de datos | No: se trae del repo de TD2 |
| `juego/` | Todo lo de Destiny 2: `juego.js` (relojes, tareas, enlaces, aplicación de Bungie), `core/` (Bungie, inventario, guardado en IndexedDB, lector del manifest, mesa de pruebas, base de conocimiento, evaluador, piezas visuales), `modules/` (Theorycrafting), `robot.mjs`, `estilos.css` | Sí |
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

- Aplicación registrada en bungie.net/en/Application: tipo **Public**, permiso *Read your Destiny 2 information*,
  Redirect URL `https://asmerald11.github.io/base-operaciones-d2/` y Origin Header `https://asmerald11.github.io`.
- La API Key y el client_id están en `juego/juego.js` (`App.juego.bungie`). En una aplicación Public son públicos por diseño: no hay contraseña secreta.
- Un cliente Public no recibe token de refresco: la sesión dura una hora. Los datos sincronizados quedan guardados.
- La base de datos del juego (manifest) se baja de Bungie y se guarda en el navegador; no se copia al repo.

## Destiny Data Compendium

- Planilla comunitaria de números del juego. Se lee en vivo desde el navegador (consultas de Google Sheets, con JSONP si no hay CORS) y queda una copia local de 24 h. No se copia al repo: la planilla no declara licencia y su autor pide donaciones; la herramienta solo la lee y la enlaza.

## Próximos pasos

- Correcciones propias a las reglas. Después: PvP (TTK y umbrales del stat Armas).
- Después, de a un módulo: lista de god rolls, builds, asesor.
