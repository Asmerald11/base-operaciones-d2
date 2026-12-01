/* =========================================================
   Guardado grande en IndexedDB (inventario y base de datos del juego)
   localStorage tiene ~5 MB y lo comparten todos los sitios de asmerald11.github.io (TD2 incluido),
   así que lo pesado va acá. Una base por herramienta, con el prefijo propio (ej: "bdo-d2:db").
   No entra en "Exportar datos": se vuelve a bajar de Bungie con Sincronizar.
   ========================================================= */
(function () {
  'use strict';

  const NAME = App.prefix + 'db';
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open(NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('No se pudo abrir el almacenamiento del navegador'));
      req.onblocked = () => reject(new Error('El almacenamiento está bloqueado por otra pestaña'));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }

  function tx(mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction('kv', mode);
      const st = t.objectStore('kv');
      let out;
      const req = fn(st);
      if (req) req.onsuccess = () => { out = req.result; };
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Guardado cancelado (¿sin espacio?)'));
    }));
  }

  App.d2db = {
    get: (k) => tx('readonly', (st) => st.get(k)),
    set: (k, v) => tx('readwrite', (st) => st.put(v, k)),
    del: (k) => tx('readwrite', (st) => st.delete(k))
  };
})();
