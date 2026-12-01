# Historial de cambios

Cada cambio a la herramienta se anota acá: qué cambió, por qué y cómo se probó.

**Numeración:** `0.M.x`. El número del medio (`M`) sube cuando se agrega o se quita un módulo; el último (`x`) sube con cada cambio dentro de un módulo existente.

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
