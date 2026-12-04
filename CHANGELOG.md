# Historial de cambios

Cada cambio a la herramienta se anota acá: qué cambió, por qué y cómo se probó.

**Numeración:** `0.M.x`. El número del medio (`M`) sube cuando se agrega o se quita un módulo; el último (`x`) sube con cada cambio dentro de un módulo existente.

## 0.4.0 — 04/12/2026
- **Módulo nuevo: 🗺️ Farmeo.** Elegís un ítem objetivo y te dice dónde sale y cómo conseguirlo.
  - **Qué se puede elegir:** se busca cualquier arma, exótico de armadura o set de armadura de la biblioteca. Además:
    - aparecen solos los **🎯 objetivos de la mesa** de Theorycrafting (armas y piezas);
    - hay una **lista de farmeo** propia, con "conseguido";
    - en la Biblioteca de Theorycrafting, **🗺️ Cómo conseguirlo** abre el ítem en Farmeo.
  - **Dónde sale:** la fuente que trae la base del juego, de qué tipo es (raid, mazmorra, destino, Ops, Crisol, Gambito, Pruebas, Bandera de Hierro, misión exótica, Xûr, Armero, temporada o evento anterior) y el destino. Si es de una raid o mazmorra, muestra:
    - la actividad con su imagen;
    - los campeones posibles;
    - si está **destacada esta semana**, según los hitos públicos de Bungie.
  - **Cómo farmearlo:** pasos según el tipo de fuente:
    - sintonizar el arma (solo para actividades);
    - qué tier da cada dificultad;
    - qué da una raid o mazmorra destacada o no destacada, los cofres y el límite semanal;
    - el vendedor de raid y las Adeptas por Botines de conquista;
    - las Gestas;
    - qué vendedor enfoca cada botín y con qué moneda;
    - qué pasó con las temporadas y los eventos.
  - **Eventos públicos del destino:** cada uno con qué hay que hacer, **cómo hacerlo heroico** paso a paso, un consejo y en qué otros destinos aparece. Incluye qué tier dan normal y heroico, y las Distorsiones (un tier más, un destino distinto cada hora).
  - **Fuentes:** las guías son texto propio, resumido de las notas de la actualización 9.7.0 de Bungie y de la guía de eventos públicos de Shattered Vault, con links al pie de cada sección. Lo que esas fuentes no confirman del todo se marca con ⚠.
- Cómo se probó:
  - **En el navegador, contra el Bungie de prueba:**
    - primera vez sin biblioteca;
    - búsqueda;
    - una fuente de cada tipo: raid destacada, mazmorra no destacada, destino con sus 6 eventos públicos, temporada, Xûr (sin el paso de sintonía) y una fuente desconocida;
    - un evento desplegado;
    - lista con "conseguido" que se mantiene al recargar;
    - objetivos de armas y armadura desde la mesa;
    - el botón desde la Biblioteca;
    - hitos de Bungie caídos;
    - celular sin desborde.
  - Las pruebas anteriores siguen pasando.

## 0.3.13 — 03/12/2026
- **Roll de cada pieza de armadura.** En cada pieza (también el exótico) se puede elegir el **arquetipo** y, si querés, el **tercer stat**. Las que dejás en "lo elige el plan" las sigue eligiendo el plan de stats, que ahora respeta las elegidas (aparecen con la marca "tu roll").
- **Pieza objetivo y alternativas del mismo set.** Con el set (o el exótico) y el arquetipo elegidos, **🎯 Objetivo** marca esa pieza como la que estás farmeando. Debajo aparece **"⏳ Mientras conseguís…"** con los **2 mejores rolls de esa misma pieza**, que mantienen el bono de set.
  - **Cómo se ordenan:** primero los que llegan a tus objetivos de stats (o los que quedan más cerca), después los que necesitan menos mods de stat y ajustes, y después los más parecidos al objetivo: mismo arquetipo, y luego los que comparten más stats altos.
  - **Qué muestra de cada uno:** si llega a todos los objetivos, y con cuántos mods y ajustes, o cuánto falta de cada stat. Arriba muestra lo mismo para el objetivo, para comparar.
  - **Sin objetivo de stats** avisa que cualquier pieza de ese set mantiene el bono, y sugiere poner un objetivo para comparar rolls.
  - **Probar en la mesa** pone ese roll en la pieza. Un aviso muestra qué estás usando mientras tanto (y si es otro set, que no suma al bono), y **Volver al objetivo** restaura el set y el roll. Las alternativas se rehacen al cambiar el objetivo de stats, y los objetivos se guardan con la mesa.
- Cómo se probó:
  - **Plan de stats:** casco fijo, piezas con solo arquetipo, las 5 fijas.
  - **En el navegador:**
    - selects de arquetipo y tercer stat; 🎯 deshabilitado sin arquetipo;
    - objetivo sin y con objetivo de stats;
    - la marca "tu roll" en el plan;
    - Probar en la mesa, cambiar a otro set (avisa que no suma al bono) y Volver al objetivo;
    - objetivo con solo arquetipo, recargar, desmarcar;
    - celular sin desborde.
  - Las pruebas anteriores siguen pasando.

## 0.3.12 — 02/12/2026
- **Sobrescribir una build guardada.** Al cargar o guardar una build, queda **abierta** en la mesa: la tarjeta Builds guardadas muestra su nombre, y en la lista aparece marcada.
  - Si le cambiás algo (un perk, la subclase, la armadura, el artefacto, el objetivo de stats o la actividad), avisa **"cambios sin guardar"** y ofrece **💾 Sobrescribir «nombre»** o **↶ Descartar cambios**, que la vuelve a como estaba guardada.
  - El botón de guardar pasa a decir **Guardar como nueva** cuando hay una build abierta. Si el nombre ya existe, la sobrescribe y lo avisa.
  - **Cargar otra build con cambios sin guardar** ya no los pierde sin preguntar: ofrece Sobrescribir y cargar, Cargar sin guardar o Cancelar.
  - La build abierta se recuerda al recargar la página. Importar una build o borrar la abierta la cierra.
- Corrección: las builds guardadas con versiones anteriores a la armadura y el artefacto (0.3.5 a 0.3.8) podían romper la mesa al cargarlas, porque les faltaban esos datos. Ahora se completan al cargar, y eso no cuenta como un cambio.
- Cómo se probó: en el navegador, guardar y ver la build abierta, cambiar un perk, sobrescribir (sigue habiendo una sola build), cambiar el objetivo de stats y descartar, guardar como nueva, cargar otra con cambios (cancelar, y después sobrescribir y cargar), recargar la página, cargar una build vieja sin armadura ni artefacto, guardar con un nombre que ya existe, borrar la abierta y celular sin desborde. Las pruebas anteriores siguen pasando.

## 0.3.11 — 02/12/2026
- **Importar builds a la mesa de pruebas** (tarjeta "📥 Importar build", al lado de Builds guardadas):
  - **Link de DIM** (`dim.gg/…`, que traen muchas builds de Mobalytics y de guías, o el link largo `app.destinyitemmanager.com/loadouts?loadout=…`). La build llega exacta, con los mismos ítems que eligió el autor:
    - subclase con súper, aspectos y fragmentos;
    - armas, con perks si el link los trae;
    - exótico y piezas de set (o cantidad de piezas por set);
    - mods, cada uno en su pieza;
    - artefacto, con cada perk en una ranura de su tier;
    - stats buscados, que pasan al objetivo de stats;
    - las notas del autor.
    
    El link corto se lee de la API pública de DIM (`/loadout_share`), que no pide clave ni cuenta.
  - **Texto copiado de una página** (en Mobalytics: seleccionar toda la build y copiar). Reconoce los nombres en inglés o en español contra la biblioteca: subclase (por sus aspectos y fragmentos, más la clase y el elemento si aparecen), armas (aunque vengan con "Legendary Pulse Rifle" al lado), exótico, mods, perks del artefacto y bonos de set.
  - **Antes de cargar** muestra qué reconoció, qué falta y qué no reconoció. **Cargar en la mesa** reemplaza la build pero mantiene la actividad y el rol elegidos, y **Deshacer la importación** vuelve a la mesa anterior. Después el diagnóstico, las sugerencias, el plan de stats y Optimizar trabajan sobre la build importada.
  - **Un link de la página de Mobalytics** no se puede leer directamente: la herramienta explica que hay que pegar su link de DIM o el texto.
- Cómo se probó:
  - **Prueba del motor (25 casos):**
    - detección de links (dim.gg dentro de un texto, Mobalytics, otro link, link de DIM roto);
    - build de DIM completa: fragmento, perk elegido, perk de modsByBucket, exótico, piezas de set, mods por pieza y de stat, artefacto por tier, stats con minStat y minTier, notas;
    - 4 piezas pedidas de un set;
    - texto en inglés estilo Mobalytics (clase por "Hunter", lo no reconocido sin los títulos de sección), texto en español y texto sin nada.
  - **En el navegador:**
    - vacío, link de Mobalytics, link de DIM inexistente y DIM caído;
    - dim.gg leído de la API de DIM sin clave;
    - cargar, ver el diagnóstico y el plan de stats, y deshacer;
    - texto pegado;
    - celular sin desborde.
  - Las pruebas anteriores siguen pasando.

## 0.3.10 — 02/12/2026
- **Theorycrafting en el celular, revisado de punta a punta.** Se revisaron a 360, 390 y 768 px de ancho las cuatro secciones de la biblioteca (con el detalle abierto) y la mesa completa: armadura, objetivo de stats, artefacto, arma objetivo con sus alternativas y una lista de mods abierta. En ninguna hay desborde horizontal.
- **Plan de stats en el celular:** la tabla de 5 columnas se cortaba y la de Ajuste quedaba escondida. Ahora cada pieza es una tarjeta con sus datos uno debajo del otro (arquetipo, tercer stat, mod de stat y ajuste).
- **Alternativas en el celular:** el botón "Probar en la mesa" apretaba el nombre y los perks. Ahora va abajo, a lo ancho.
- **Pantallas táctiles:** los perks, mods y botones chicos pasan a tener al menos 36 px de alto (antes 28), con un poco más de espacio entre perks, para no tocar el de al lado.

## 0.3.9 — 02/12/2026
- **Arma objetivo y alternativas mientras la farmeás.** Cada arma de la mesa tiene un botón **🎯 Objetivo**: marca esa arma, con los perks elegidos, como la que estás buscando. Debajo aparece **"⏳ Mientras conseguís…"** con las 2 armas distintas que mejor rinden en esta build para esa ranura. De cada una muestra:
  - el mejor roll que puede tener;
  - cuánto rinde respecto del objetivo (igual, mejor o cuántos puntos menos);
  - de dónde sale;
  - qué pierde, qué suma y qué avisos nuevos trae.
- **Cómo se eligen:** entre las que rinden parecido (hasta 1 punto menos que la mejor), van primero las que salen de **otra actividad** que el objetivo, para no depender del mismo farmeo. Después, las que rinden más, las del mismo tipo, elemento y munición. No repite el arma objetivo ni sus versiones Adepto o Atormentada. Si otra ranura ya tiene un arma exótica, no propone exóticas.
- **Probar en la mesa** pone la alternativa en la ranura y el objetivo queda guardado. Un aviso muestra qué estás probando, y **Volver al objetivo** trae de nuevo el arma con su roll. Las alternativas se siguen calculando contra el objetivo. Si cambiás un perk del objetivo, se actualiza. El objetivo se guarda con la mesa.
- Cómo se probó:
  - **Prueba del motor:** dos alternativas distintas al objetivo y entre sí, cada una con su roll, y que rinden parecido. Las de otra fuente van primero. Sin exóticas si ya hay una.
  - **En el navegador:**
    - marcar el objetivo con un roll propio;
    - las 2 alternativas con fuente y diferencias;
    - Probar en la mesa y el aviso, recargar y Volver al objetivo con el mismo roll;
    - cambiar un perk del objetivo;
    - objetivo en dos ranuras y desmarcar;
    - celular sin desborde.
  - Las pruebas anteriores siguen pasando.

## 0.3.8 — 02/12/2026
- **Artefacto en la mesa de pruebas**, con el sistema de Artefactos 2.0 de Monument of Triumph:
  - elegís uno de los artefactos (se usa uno por vez);
  - ponés un perk en cada una de sus siete ranuras: 1–2 tier 1 (◆), 3–5 hasta tier 2 (◆◆), 6–7 cualquier tier (◆◆◆);
  - cada ranura muestra solo lo que puede llevar, y un perk que ya está en otra ranura aparece deshabilitado.
- **El diagnóstico evalúa los perks del artefacto**, igual que a los bonos de set y los mods:
  - si piden otra subclase ("solo con Vacío o Prismática");
  - si piden armas de un elemento o tipo que llevás o no llevás;
  - si sirven contra los campeones que la actividad puede tener;
  - si dan Radiante y se pisan con otra fuente;
  - si devuelven energía o te curan.
  
  Lo que no reconoce queda "sin evaluar".
- **Sugerencias y Optimizar:**
  - ponen un perk en la primera ranura libre que lo toma;
  - proponen sacar un perk que no encaja;
  - prueban los otros artefactos, cada uno llenado con los perks que más suman ("Usá el artefacto X con A, B y C").
- **Biblioteca: Artefactos**, con búsqueda por perk ("overload", "radiant"), los perks de cada tier con las ranuras que los toman y **🧪 Usar en la mesa**.
- **Cómo se lee el artefacto:** cada ranura de perks del artefacto tiene un plug set, y cada plug set nuevo, en el orden de las ranuras, suma un tier. Es el mismo criterio que usa Loopsmith. Los artefactos viejos sin ranuras quedan afuera. Hace falta **volver a bajar la biblioteca** (la pantalla lo avisa).
- Cómo se probó:
  - **Prueba del motor (+11 casos):**
    - dos artefactos, y el viejo queda afuera;
    - tier máximo por ranura y opciones 7/14/21;
    - ni un perk de tier 3 en la ranura 1 ni un repetido cuentan;
    - perk que pide Vacío con subclase Solar, perk contra Sobrecarga con campeones en la actividad, Radiante que se pisa, perk de armas Solar con lanzacohetes Solar, perk desconocido;
    - sugerencias de perks y de artefacto.
  - **En el navegador:**
    - la biblioteca de artefactos y Usar en la mesa;
    - las opciones de cada ranura y el perk repetido deshabilitado;
    - los avisos con la subclase y con campeones;
    - Optimizar, que saca el perk que no encaja y llena ranuras;
    - recarga, propuesta sin artefacto, aviso de biblioteca vieja y celular sin desborde.
  - Las pruebas anteriores siguen pasando.

## 0.3.7 — 02/12/2026
- **Bonos de set que piden una munición o crecen con un stat.** Ejemplo: Primary Honing (Iron Battalion) mejora las armas de munición primaria y hace más daño según tu stat de Armas. Antes quedaba "sin evaluar"; ahora el diagnóstico:
  - marca sinergia si llevás un arma primaria, y aviso si no llevás ninguna;
  - avisa que conviene ponerle objetivo al stat de Armas, y suma cuando el objetivo es 100 o más. El diagnóstico se actualiza al cambiar el objetivo.
- Las frases del tipo "Primary Ammo Weapons" ahora se reconocen también en los bonos de set, no solo en el nombre de los mods. Lo que un bono da ("grant Heavy ammo") se sigue sin confundir con lo que pide.
- Cómo se probó: la prueba del motor suma 6 casos con los textos de Primary Honing y Supercyclical: arma primaria, sin primarias, sin objetivo de Armas y con objetivo 150. Las pruebas de la 0.3.5 y la 0.3.6 en el navegador siguen pasando.

## 0.3.6 — 02/12/2026
- **Armadura legendaria en la mesa de pruebas.** Además del exótico, ahora están las otras cuatro piezas:
  - **Sets con bonos:** elegís el set de cada pieza y se muestran los bonos de 2 y 4 piezas (activos o no). El diagnóstico los evalúa: si se pisan con otra cosa (por ejemplo, dos fuentes de Radiante), si trabajan con tu subclase (quemadura, debilitar…), si piden un tipo de arma que no llevás, si una pieza suelta no activa nada o si con una más activás el bono de 4.
  - **Mods de cada pieza** con su costo de energía (⚡ usada/11). Los que no entran aparecen deshabilitados, y pasarse de energía es un problema. Mods que piden un tipo de arma, un elemento o una munición (Hand Cannon Loader, Solar Siphon, Heavy Ammo Finder…): sinergia si llevás esa arma, aviso si no.
  - **Objetivo de stats:** ponés a cuánto querés llegar en Armas, Salud, Clase, Granada, Súper y Cuerpo a cuerpo (hasta 200). Calcula el mejor plan con piezas tier 5 con obra maestra:
    - qué arquetipo buscar en cada pieza y si importa el tercer stat;
    - qué mod de stat va en cada pieza, según la energía que le queda;
    - qué ajustes (+5/−5) completan lo que falta.
    
    Cuenta lo que suman o restan los fragmentos y avisa cuánto falta si no se llega. Botón **Poner estos mods de stat en la armadura**.
  - Las **sugerencias y Optimizar** también cambian sets (una pieza, o 2 y 4 piezas del mismo set en las ranuras donde menos se pierde) y mods.
- **Biblioteca: Sets de armadura**, con búsqueda por nombre o por bono ("grenade"), filtro por clase, bonos, piezas por clase y de dónde salen. **🧪 Usar en la mesa (4 piezas)** las pone en las ranuras libres.
- **La biblioteca baja dos tablas más** de Bungie: los sets y los perks de sus bonos (de la tabla de perks se guardan solo los de los sets). Además guarda el costo de energía de los mods, los arquetipos y el tipo de munición de cada arma. Hace falta **volver a bajar la biblioteca**: la pantalla lo avisa y las builds no se pierden.
- Correcciones:
  - Al elegir una subclase, todas las ranuras de aspectos y de fragmentos arrancaban con la misma opción, que en el juego no se puede repetir. Ahora cada una arranca con una distinta.
  - Las sugerencias ya no repiten el mismo cambio para dos ranuras iguales.
- Cómo se probó:
  - **Lector:** contra un Bungie de prueba con 4 sets (uno solo para una clase y sin piernas), uno sin bonos (queda afuera) y 4.000 perks de relleno (se guardan solo los 8 de los sets). También 12 arquetipos, mods de stat y de cada ranura con energía, y una ranura de ajuste que no se mezcla con los mods.
  - **Prueba del motor (34 casos):**
    - Se pisan: el bono "Radiante" con Ember of Torches. Sinergia con quemadura. Pieza suelta. Energía de habilidades por un bono.
    - Bono de lanzacohetes con y sin lanzacohetes. Hand Cannon Loader sin cañón de mano. Heavy Ammo Finder con arma pesada.
    - 11 de energía entra justo y 14 es un problema.
    - Planes de stats: con fragmentos, imposible y sin energía.
    - Sugerencias de sets y mods sin repetidos.
  - **En el navegador:**
    - Sets en la biblioteca y Usar en la mesa.
    - Selección de sets y mods.
    - Objetivo de stats: 100/150 sin mods; 160/170 con un mod de +10 y uno de +5, que el botón pone; 200 en tres stats avisa lo que falta.
    - Optimizar con cambios de set y mods.
    - Al recargar la armadura queda igual. Cambiar de clase limpia sets y mods pero conserva el objetivo.
    - Aviso de biblioteca vieja.
    - En celular no hay desborde.
  - Las pruebas anteriores (biblioteca, mesa, fallas de Bungie, Rutina) siguen pasando.

## 0.3.5 — 01/12/2026
- **Theorycrafting ya no usa tu cuenta de Bungie.** Ahora es una hoja en blanco con todo el juego disponible:
  - **📚 Biblioteca:** todas las armas y exóticos de armadura del juego. Cada uno muestra sus stats base, todos los perks que pueden salir en cada columna (solo los que todavía salen) y de dónde se consigue. Se busca por nombre, tipo o perks: "frenzy incandescent" muestra las armas que pueden tener los dos. Filtros por ranura, tipo, elemento, rareza, clase y ranura de armadura. **🧪 Usar en la mesa** la lleva a la mesa de pruebas.
  - **🧪 Mesa de pruebas en blanco:** elegís clase, subclase (con todos los aspectos y fragmentos), exótico y tres armas buscando en la biblioteca, y cada arma con los perks que quieras de su lista. Nuevo: stats del arma con los perks elegidos (aproximado, con la diferencia contra la base).
  - Diagnóstico, números del Compendium, sugerencias y **Optimizar** trabajan sobre todo el juego. Las sugerencias dicen "Usá X…" y de dónde sale.
- **La biblioteca se baja una vez** con el botón "⬇ Bajar la biblioteca" (base de datos pública de Bungie, solo con la API Key) y queda guardada. Una vez por día se consulta si hay versión nueva y aparece "↻ Actualizar la biblioteca".
- **Se sacaron** el inicio de sesión, la sincronización del inventario y el interruptor "Incluir ítems que no tengo". Al abrir, se borran la sesión vieja y el inventario guardado.
- **Builds viejas:** se convierten solas. Cada arma pasa a ser la del juego con los mismos perks que tenía elegidos; la clase se conserva.
- Corrección: el progreso de la descarga a veces no se veía porque el primer aviso llegaba antes de que la pantalla supiera que estaba bajando.
- Cómo se probó:
  - Contra el Bungie de prueba: la primera descarga no pide nada de la cuenta (ni inicio de sesión, ni perfil, ni encabezado Authorization).
  - Biblioteca: búsqueda por perks, filtros, detalle con stats y fuente, un perk retirado que no aparece, Usar en la mesa (el lanzacohetes va a armas de poder; un exótico de otra clase cambia la clase).
  - Mesa: subclases y exóticos por clase, fragmentos, buscador de armas, stats que cambian al cambiar el cañón, sugerencias, Optimizar (de -3 a +12,5), números del Compendium, builds guardadas y recarga de la página sin volver a bajar nada.
  - Conversión de una mesa y una build de la 0.3.4. Fallas: mantenimiento, API Key que Bungie no reconoce, tabla borrada (con aviso de fuentes) y versión nueva publicada.
  - Pruebas del motor (lector, reglas, sugerencias, Compendium, rendimiento) y de Rutina. En celular no hay desborde.

## 0.3.4 — 01/12/2026
- **Ítems que no tenés en la mesa de pruebas.** Interruptor **"Incluir ítems que no tengo"**:
  - **Armas de todo el juego:** cada ranura tiene un buscador (por nombre o tipo) con tus armas primero y después las del juego. Cada arma que no tenés trae todos los perks que pueden salir en cada columna (solo los que todavía salen) y **de dónde se consigue**.
  - **Exóticos de armadura de todo el juego** para tu clase.
  - **Subclase completa:** aspectos y fragmentos sin desbloquear, marcados con borde punteado.
  - Lo que no tenés queda marcado "No lo tenés" con su fuente, también si apagás el interruptor.
- **Sugerencias en todo el juego:** con el interruptor prendido, también buscan armas que no tenés, con el mejor perk de cada columna para tu objetivo ("Conseguí X como arma de poder, con A y B"), y exóticos que no tenés. Cada una dice de dónde sale.
- **✨ Optimizar para este objetivo:** aplica los cambios que mejoran la build (primero perks, aspectos, fragmentos y exótico; después busca armas mejores) hasta que no queda nada. Muestra la lista de cambios, cuánto subió el puntaje y un botón **Deshacer**.
- **La sincronización trae dos tablas más** de Bungie: los conjuntos de perks que puede tener cada arma y de dónde sale cada ítem. La primera sincronización después de actualizar vuelve a bajar la base de datos del juego. Si alguna de las dos falla, la sincronización sigue y entra en el aviso de fuentes.
- **Más rápido:** el diagnóstico guarda lo que no cambia de cada pieza (su perfil y su tipo) en vez de recalcularlo en cada prueba. Recorrer 1.800 armas con 5 columnas de 8 perks pasó de 6,6 s a 1,8 s, con los mismos resultados.
- Cómo se probó:
  - Contra el Bungie de prueba, ahora con conjuntos de perks, fuentes, 24 armas y 2 exóticos que no tenés, aspectos y fragmentos sin desbloquear, un perk que ya no sale (no aparece) y una versión vieja de un arma sin perks aleatorios (no aparece).
  - Buscador, armas y exóticos que no tenés, subclase completa, sugerencias, y Optimizar: de "Hay problemas" (0) a "Buena combinación" (+14) en 0,45 s. Deshacer vuelve a la build de antes. Apagar el interruptor saca lo que no tenés de las sugerencias.
  - Prueba del motor: para un arma que no tenés elige el mejor perk de cada columna; sin perks útiles no propone nada.
  - En celular no hay desborde. Las pruebas anteriores siguen pasando.

## 0.3.3 — 01/12/2026
- **Números de la comunidad en la mesa de pruebas**, leídos del Destiny Data Compendium (hoja "Weapon Perks").
  - Cada perk muestra su porcentaje de daño al pasar el mouse. Si el valor depende del caso (precisión o cuerpo, primarias o pesadas, cargas), muestra el rango, por ejemplo "+10 a +20%".
  - Bloque **📊 Números de la comunidad** en el diagnóstico: los perks de cada arma con su número y, si tiene más de un perk de daño, el total con todos activos. Los perks de daño se **multiplican** entre sí ((1 + a) × (1 + b) − 1): Frenzy +15% y Kill Clip +30% dan +49,5%, no +45%. Para el total se usa el valor más bajo de cada rango, así que dice "al menos".
  - Los avisos de objetivo dicen cuánto suma cada perk ("Frenzy … (Compendium: +15% de daño)"), y el puntaje pondera por ese número. Así las sugerencias prefieren el perk que más daño da para el objetivo.
- **Cómo se lee.** En vivo desde tu navegador, con el sistema de consultas de Google Sheets: no se copia nada al repo. Si el navegador no deja leer la respuesta directa, usa el modo para páginas de Google (JSONP).
  - Queda una copia en el navegador por 24 h, y se actualiza al tocar Sincronizar.
  - El lector no depende del orden de las columnas: en cada fila busca el nombre en inglés de un perk que la herramienta conoce o que está en la base de datos del juego, y toma los porcentajes de daño de esa fila. Si la fila separa PvE y PvP, usa PvE, e ignora porcentajes de otras cosas (recarga, manejo, resistencia…).
  - Atribución y enlace a la planilla en el bloque. La planilla no declara licencia; su autor pide donaciones, así que solo se lee y se enlaza.
- **Aviso de fuentes:** si la hoja desaparece o cambia de nombre, la página da error o no responde, o ya no se reconoce ningún perk, aparece el aviso. El diagnóstico sigue funcionando sin números.
- Corrección: la mesa de pruebas ahora limpia sus escuchas y búsquedas al redibujarse o al salir del módulo.
- Cómo se probó:
  - El lector de porcentajes, con diez maneras distintas de escribirlos (incluidas resistencia y recarga, que no tienen que contar).
  - Contra una planilla de prueba con dos diseños (nombre en la 1ª o la 2ª columna), con y sin permiso CORS (el modo JSONP funciona cuando el pedido directo falla), y con hoja inexistente, 404, caída y filas irreconocibles. Cada falla muestra su mensaje y el aviso de fuentes sin romper el diagnóstico.
  - La caché evita consultar al recargar y Sincronizar vuelve a consultar.
  - Las sugerencias eligen el perk que más suma según los números.
  - En celular no hay desborde. Las pruebas anteriores siguen pasando.

## 0.3.2 — 01/12/2026
- **Mejoras posibles en la mesa de pruebas.** Debajo del diagnóstico, la herramienta prueba alternativas por su cuenta y propone las que lo mejoran, ordenadas por cuánto suben el puntaje.
  - **Con lo que ya está en la build:** todas las combinaciones de perks que cada arma puede tener; cambiar un aspecto o un fragmento por otro desbloqueado, sin repetir fragmentos; tus otros exóticos de la clase.
  - **En todo tu inventario:** un arma que encaje mejor en cada ranura (con su mejor cambio de perk), con dónde está (bóveda o qué personaje). Corre sola, por partes, sin congelar la página. Si cambiás algo mientras busca, se cancela y arranca de nuevo.
  - Cada sugerencia dice qué **resuelve** (problemas y avisos que desaparecen), qué **suma** (sinergias nuevas), qué **pierde** y si aparece algún **aviso nuevo**. Tiene un botón **Aplicar**.
  - Solo se propone lo que sube el puntaje al menos 1 punto, y una sugerencia por arma (la mejor). Si no hay nada mejor, lo dice.
- **Reglas nuevas que suman según el objetivo:**
  - perks de daño que no dependen de bajas en el arma de poder, para daño a jefes;
  - perks de daño en área, para limpieza;
  - perks que curan o protegen, para supervivencia.
  Así las sugerencias apuntan a lo que priorizás.
- Cómo se probó:
  - Prueba del motor: propone el cambio de perks que resuelve los dos problemas de un lanzacohetes; en la subclase resuelve la doble fuente de Radiante sin repetir fragmentos; cambia el exótico redundante; no propone nada cuando no hay mejora; encuentra en el inventario el arma con Vorpal Weapon. Tarda 1,4 ms por cálculo y 37 ms para 300 armas.
  - En el navegador, aplicando las sugerencias una tras otra, la build de prueba pasa de "Hay problemas" (−4,5) a "Buena combinación" (+13). Queda un único aviso, que el inventario no puede resolver, y lo dice.
  - Mover las perillas rápido no deja resultados viejos. En celular no hay desborde. Las pruebas anteriores siguen pasando.

## 0.3.1 — 01/12/2026
- **Diagnóstico en la mesa de pruebas.** Se recalcula con cada cambio (perk, fragmento, arma, objetivo o perilla). Muestra un semáforo (buena combinación, se puede mejorar, hay problemas), un puntaje y cada aviso con las piezas que nombra, el porqué y de dónde sale la regla.
  - **No encaja:** perks de precisión en lanzacohetes, lanzagranadas o espadas; Bait and Switch sin las tres armas; Repulsor Brace sin nada que aplique debuffs de Vacío; piezas que mejoran "mientras sos Radiante" sin nada que te lo dé.
  - **Objetivo:** perks de daño que necesitan bajas en el arma de poder cuando el objetivo es daño a jefes (aviso o problema según las perillas); Vorpal Weapon suma; falta de energía de habilidades o de supervivencia cuando el objetivo las prioriza.
  - **Se pisan:** dos fuentes de Radiante, o dos debuffs al enemigo (Debilitar, Divinity, Tractor Cannon…). Según la guía de Court, esos bonus no se suman entre sí y cuenta el mayor.
  - **Redundante:** dos perks de recarga en la misma arma, o un perk de recarga cuando tu exótico ya la cubre (Peacekeepers, Actium War Rig, Ophidian Aspect).
  - **Sinergias:** un arma que aplica un efecto de subclase (quemadura, sacudida, Volátil, ralentizar…) con aspectos o fragmentos que trabajan con ese efecto; Radiante con piezas que lo aprovechan; explosiones que consiguen bajas para otro perk de la misma arma. Si el efecto es de otro elemento que tu subclase, lo aclara.
  - **Contexto:** oleadas de la actividad que tu daño aprovecha (o no) y campeones posibles.
  - **Stats:** cuánto cambian los stats del arma con los perks que elegiste respecto de cómo la tenés.
  - **Sin evaluar:** los perks que todavía no conoce. Prefiere decirlo antes que adivinar.
- **Base de conocimiento** con unos 50 perks de armas, 3 exóticos de armadura y 3 armas que aplican debuffs, reconocidos por su nombre en inglés. Aspectos, fragmentos y perks que no están en la base se reconocen por su descripción en inglés: efectos de subclase, Radiante, Debilitar, precisión y bajas.
- Cómo se probó:
  - Prueba del motor con builds armadas a mano, una por regla, incluidos los casos que no deben avisar. Pasan todas.
  - En el navegador, una build con problemas conocidos (precisión en lanzacohetes, Kill Clip contra jefes, dos fuentes de Radiante, dos debuffs, exótico redundante) da exactamente esos avisos y las sinergias esperadas. Sacar el arma o mover una perilla actualiza el diagnóstico en el momento.
  - Sin nombres en inglés no evalúa nada por error.
  - En celular no hay desborde. Las pruebas anteriores siguen pasando.

## 0.3.0 — 01/12/2026
- **Mesa de pruebas**, una pestaña nueva en Theorycrafting para armar una build completa con tus ítems:
  - Personaje.
  - Subclase con súper, aspectos y fragmentos. Se cambian entre los que tenés desbloqueados, y un fragmento ya puesto en otra ranura no se puede repetir.
  - Exótico de armadura (para mirar sus perks).
  - Las tres armas, con los perks que cada una puede tener. Lo cambiado queda marcado.
  - Arranca con lo que el personaje tiene equipado.
- **Objetivo**, armado en tres partes:
  - **Dónde:** general, o una mazmorra o raid con su dificultad. De cada una muestra los campeones posibles (y qué hace falta contra cada uno), las oleadas de elemento y otros modificadores. Todo sale de la base de datos de Bungie, así que están todas sin cargarlas a mano. Bungie lista los modificadores posibles, no solo los de esta semana.
  - **Rol:** daño a jefes, limpieza, campeones o soporte.
  - **Perillas** de cuánto pesa cada cosa. Si tocás una, el rol pasa a "Personalizado".
- **Builds guardadas** con nombre: se guardan, se cargan y viajan en "Exportar datos". Si una usa un ítem que ya no está en tu inventario, se avisa.
- **Resumen** de lo que va a revisar el diagnóstico: subclase y su elemento, elementos de las armas, piezas reconocibles y oleadas que aprovechás. El diagnóstico de sinergias y conflictos llega en la 0.3.1.
- **La sincronización trae más datos:**
  - las subclases de cada personaje con sus opciones;
  - los nombres en inglés de cada pieza, para reconocerla en la base de conocimiento sin depender de la traducción;
  - las mazmorras y raids con sus modificadores.
  La primera sincronización después de actualizar vuelve a bajar la base de datos del juego, esta vez con esas tablas.
- Si la tabla de actividades o la de nombres en inglés falla o cambia de formato, la sincronización sigue sin esa parte y entra en el aviso de fuentes.
- Cómo se probó: contra el Bungie de prueba, ahora con subclases, tablas en inglés, mazmorras y raids. Se incluyeron trampas: una actividad de otro modo, el modo 84, una actividad sin nombre y un modificador que no existe.
  - Armado de la build, cambio de fragmentos y perks, objetivo con campeones y oleadas, perillas, builds guardadas, recarga y exportar.
  - Un ítem que desaparece del inventario, Bungie sin tablas en inglés, y celular sin desborde.
  - Las pruebas anteriores (inventario, inicio de sesión, errores, Rutina, convivencia con TD2 y lector por pedazos) siguen pasando.

## 0.2.0 — 01/12/2026
- **Nuevo módulo: Theorycrafting.** Tu inventario de Destiny 2 adentro de la herramienta, leído directo de Bungie. El enlace a DIM sigue en el menú.
  - **Conectar con Bungie:** inicio de sesión con la aplicación registrada en bungie.net (tipo "Public", permiso de solo lectura). La sesión dura una hora; los datos sincronizados quedan guardados y se pueden mirar sin sesión.
  - **Sincronizar:** lee tu cuenta (con Cross Save elige la principal), la base de datos del juego y tu perfil: bóveda, inventario y equipo de cada personaje.
  - **Armas y armaduras** con poder, tier, elemento, ranura, ubicación, obra maestra, fabricada y bloqueada. Se puede buscar por nombre, tipo o perk (también entre los perks que se pueden poner) y filtrar por ubicación, ranura, tipo, elemento o clase. Se ordena por poder, rareza, nombre o, en armaduras, por total de stats.
  - **Detalle de cada ítem:** stats reales con barras (en el orden del juego) y cada ranura con el perk o mod puesto y las otras opciones de esa ranura. La descripción y el efecto en los stats aparecen al pasar el mouse. Los cosméticos (shaders, ornamentos, rastreadores) no se muestran.
- La base de datos del juego (el "manifest" de Bungie, decenas de MB) se baja en segundo plano y se lee por pedazos, quedándose solo con armas, armaduras, perks y mods. Así la página no se congela ni llena la memoria del celular. Se guarda en el navegador y solo se vuelve a bajar si Bungie publica otra versión.
- El inventario y la base de datos se guardan en IndexedDB, no en el almacenamiento chico que comparten todas las páginas de asmerald11.github.io. La sesión no viaja en "Exportar datos".
- Bungie entra en el aviso de fuentes: si la base de datos desaparece o cambia de formato, aparece el aviso de arriba. Si Bungie está en mantenimiento o la sesión venció, se explica en el módulo.
- Núcleo de la 0.9.6 de TD2: el aviso de fuente borrada dice "¿la borraron o la movieron?" en vez de nombrar un repo.
- Cómo se probó: contra un Bungie de prueba con manifest, inicio de sesión, cuenta y perfil (634 armas y armaduras, 3 personajes, correo, un ítem sin definición y textos con llaves y comillas escapadas):
  - Recorrido completo desde "Conectar" hasta la lista. El canje del código sale sin pedido previo (CORS) y todos los pedidos llevan la clave y la sesión.
  - Filtros, búsqueda, orden y detalle. Recargar la página conserva la copia y no vuelve a bajar la base de datos; si Bungie publica otra versión, sí la baja.
  - Casos con problemas: mantenimiento, sesión vencida, tabla borrada (aparece el aviso), vuelta desde Bungie que no coincide con el pedido y permiso denegado.
  - En celular no hay desborde.
  - El lector por pedazos da exactamente lo mismo que leer todo de una, aunque el texto llegue cortado en cualquier punto. Con 110 MB tarda menos de un segundo.

## 0.1.0 — 01/12/2026
- Primera versión, armada desde la plantilla de la Base de Operaciones con el núcleo de la 0.9.5 de The Division 2: Inicio, Notas y Rutina.
- Prefijo de guardado propio (`bdo-d2`): aunque las dos herramientas estén en asmerald11.github.io, no comparten datos.
- **Rutina de Destiny 2**, con lo que sigue rotando después de Monument of Triumph (la última actualización con contenido, 9/6/2026):
  - Reinicio diario y semanal (martes) a las 17:00 UTC, 14:00 en Argentina.
  - Xûr y Pruebas de Osiris: de viernes a martes, a las 17:00 UTC. Las Pruebas no están en las semanas de Bandera de Hierro.
  - 14 tareas: 3 diarias y 11 semanales.
- Enlaces del menú a DIM y light.gg.
- Acento dorado para distinguirla de la de TD2 de un vistazo.
- Cómo se probó: con el reloj del navegador fijado en distintos momentos (martes 30 s antes del reinicio, el reinicio mismo, sábado al mediodía) los cuatro relojes dan la hora correcta y las tareas marcadas se desmarcan al pasar el reinicio; con datos de TD2 en el mismo navegador, cada herramienta ve solo los suyos y exportar copia solo las claves `bdo-d2`; en celular no hay desborde; sin errores en consola y sin pedidos a otros sitios.
