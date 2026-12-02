/* =========================================================
   Bungie: la biblioteca del juego (manifest), sin cuenta
   - Solo se usa la API Key de la aplicación registrada en bungie.net: la base de datos del juego es pública
     y no necesita iniciar sesión. No se lee ni se guarda nada de tu cuenta.
   - La base se baja en segundo plano (manifest-worker.js), se achica y se guarda en el navegador (IndexedDB).
     Solo se vuelve a bajar si Bungie publica otra versión.
   Se configura en juego/juego.js → App.juego.bungie = { apiKey, idioma }.
   ========================================================= */
(function () {
  'use strict';

  const BASE = 'https://www.bungie.net';
  const PLATFORM = BASE + '/Platform';
  const MANIFEST_SCHEMA = 6;       // subir si cambia lo que se guarda de cada definición (fuerza a rehacerla)
  const SRC_API = ['bungie-api', 'API de Bungie'];
  const SRC_MANIFEST = ['bungie-manifest', 'Base de datos del juego (Bungie)'];

  const cfg = () => (App.juego && App.juego.bungie) || {};
  const configured = () => !!cfg().apiKey;

  // Restos de versiones anteriores que leían tu cuenta (0.2.0–0.3.4): la sesión ya no se usa
  try {
    localStorage.removeItem(App.prefix.replace(/:$/, '') + '-sesion');
    sessionStorage.removeItem(App.prefix + 'bungie-state');
  } catch (e) { /* nada */ }
  if (/[?&](code|state|error)=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);

  /* ---------- Errores ---------- */
  function bErr(message, extra) { return Object.assign(new Error(message), extra || {}); }
  const CONFIG_CODES = new Set([2101, 2102, 2107]);          // clave inválida, falta la clave, el origen no coincide
  const LIMIT_CODES = new Set([31, 36, 51]);                 // demasiados pedidos
  const CONFIG_ES = {
    2101: 'La API Key de Bungie no es válida o venció. Revisá la que está en juego/juego.js.',
    2102: 'Falta la API Key de Bungie en juego/juego.js.',
    2107: 'El "Origin Header" de la aplicación de Bungie no coincide con esta página. Debe ser https://asmerald11.github.io.'
  };

  async function fetchT(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 20000);
    try { return await fetch(url, Object.assign({ signal: ctrl.signal, cache: 'no-store' }, opts)); } finally { clearTimeout(timer); }
  }

  function reportFail(src, url, e, stage) {
    if (e.config) return;   // no es la fuente: es la configuración
    App.sources.fail(src[0], src[1], url, 'theorycrafting', e.kind || App.sources.classify(e, stage), e.message);
  }

  /** Llamada a la API con la API Key (sin cuenta). Devuelve body.Response o lanza un error con .config / .kind */
  async function api(path) {
    let res, body, stage = 'fetch';
    try {
      res = await fetchT(PLATFORM + path, { headers: { 'X-API-Key': cfg().apiKey } });
      stage = 'format';
      try { body = await res.json(); } catch (e) {
        if (!res.ok) throw bErr('HTTP ' + res.status, { status: res.status });
        throw bErr('Bungie respondió algo que no es JSON');
      }
      if (CONFIG_CODES.has(body.ErrorCode)) throw bErr(CONFIG_ES[body.ErrorCode], { config: true, code: body.ErrorCode });
      if (body.ErrorCode === 5) throw bErr('Bungie está en mantenimiento. Probá más tarde.', { kind: 'down', code: 5 });
      if (LIMIT_CODES.has(body.ErrorCode)) throw bErr('Bungie pide esperar un momento antes de volver a consultar.', { kind: 'limit', code: body.ErrorCode });
      if (body.ErrorCode !== 1) {
        if (!res.ok) throw bErr((body.Message || 'HTTP ' + res.status), { status: res.status, code: body.ErrorCode });
        throw bErr('Bungie: ' + (body.Message || body.ErrorStatus || 'error ' + body.ErrorCode), { code: body.ErrorCode, kind: 'down' });
      }
      if (!('Response' in body)) throw bErr('Bungie respondió sin datos');
    } catch (e) {
      reportFail(SRC_API, PLATFORM, e, stage);
      throw e;
    }
    App.sources.ok(SRC_API[0], SRC_API[1], PLATFORM, 'theorycrafting');
    return body.Response;
  }

  /* ---------- Biblioteca (base de datos del juego) ---------- */
  let defsMem = null;          // { version, lang, defs, savedAt } en memoria durante la apertura

  async function storedDefs() {
    if (defsMem) return defsMem;
    const m = await App.d2db.get('manifest').catch(() => null);
    if (m && m.schema === MANIFEST_SCHEMA && m.defs) defsMem = m;
    else if (m && m.defs) staleLib = true;
    return defsMem;
  }
  // hay una biblioteca guardada por una versión anterior de la herramienta (le faltan datos nuevos)
  let staleLib = false;

  function runWorker(base, paths, pathsEn, onProgress, warnings) {
    return new Promise((resolve, reject) => {
      let w;
      try { w = new Worker('juego/core/manifest-worker.js?v=' + App.version); } catch (e) { reject(e); return; }
      w.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.type === 'progress') { if (onProgress) onProgress(m); return; }
        if (m.type === 'warn') { warnings.push(m); console.warn('Base de datos del juego:', m.table, m.lang || '', m.message); return; }
        w.terminate();
        if (m.type === 'done') resolve(m.defs);
        else reject(bErr(m.message || 'Falló la descarga', { status: m.status, kind: m.format ? 'format' : undefined }));
      };
      w.onerror = (ev) => { w.terminate(); reject(bErr('Falló el proceso que lee la base de datos: ' + (ev.message || 'error'))); };
      w.postMessage({ base, paths, pathsEn });
    });
  }

  async function manifestInfo() {
    const info = await api('/Destiny2/Manifest/');
    const langs = info.jsonWorldComponentContentPaths || {};
    const lang = [cfg().idioma || 'es-mx', 'es-mx', 'es', 'en'].find((l) => langs[l]);
    if (!lang) { const e = bErr('El manifest de Bungie no trae tablas por idioma', { kind: 'format' }); reportFail(SRC_MANIFEST, PLATFORM + '/Destiny2/Manifest/', e, 'format'); throw e; }
    return { version: info.version, lang, langs };
  }

  /** ¿Hay una versión más nueva que la guardada? (consulta barata: no baja las tablas) */
  async function checkUpdate() {
    const info = await manifestInfo();
    const have = await storedDefs();
    return { latest: info.version, current: have ? have.version : null, outdated: !have || have.version !== info.version || have.lang !== info.lang };
  }

  /** Baja la biblioteca si no está o si Bungie publicó otra versión. Avisa el progreso con el evento 'd2:lib'. */
  let updating = null;
  function ensureDefs(force) {
    if (updating) return updating;
    updating = (async () => {
      await null; // así `updating` ya está asignado cuando la pantalla recibe el primer aviso
      App.emit('d2:lib', { step: 'check' });
      const info = await manifestInfo();
      const have = await storedDefs();
      if (!force && have && have.version === info.version && have.lang === info.lang) return have;
      let defs;
      const warnings = [];
      try {
        defs = await runWorker(BASE, info.langs[info.lang], info.lang !== 'en' ? info.langs.en : null, (p) => App.emit('d2:lib', { step: 'download', table: p.table, bytes: p.bytes, lang: p.lang }), warnings);
      } catch (e) {
        reportFail(SRC_MANIFEST, BASE + '/common/destiny2_content/json/', e, e.kind === 'format' ? 'format' : 'fetch');
        throw bErr('No se pudo bajar la biblioteca del juego: ' + e.message, { kind: e.kind });
      }
      App.sources.ok(SRC_MANIFEST[0], SRC_MANIFEST[1], BASE + '/common/destiny2_content/json/', 'theorycrafting');
      // una tabla opcional que desapareció (404) o cambió de formato también se avisa, aunque la descarga siga
      for (const w of warnings) {
        const e = bErr(w.message, { status: w.status });
        const what = w.lang === 'en' ? 'nombres en inglés' : ({ DestinyActivityDefinition: 'mazmorras y raids', DestinyActivityModifierDefinition: 'modificadores de actividades', DestinyPlugSetDefinition: 'perks posibles de cada arma', DestinyCollectibleDefinition: 'de dónde sale cada ítem', DestinyEquipableItemSetDefinition: 'sets de armadura', DestinySandboxPerkDefinition: 'bonos de los sets de armadura' })[w.table] || w.table;
        reportFail(['bungie-manifest-extra', 'Base de datos del juego: ' + what + ' (Bungie)'], BASE + '/common/destiny2_content/json/', e, w.status ? 'fetch' : 'format');
      }
      App.emit('d2:lib', { step: 'save' });
      defsMem = { version: info.version, lang: info.lang, schema: MANIFEST_SCHEMA, savedAt: Date.now(), defs, warnings: warnings.map((w) => w.table + (w.lang ? ' (' + w.lang + ')' : '') + ': ' + w.message) };
      await App.d2db.set('manifest', defsMem).catch((e) => { console.warn('No se guardó la biblioteca', e); });
      if (App.d2cat) App.d2cat.reset();
      // los números de la comunidad se releen con los nombres de la biblioteca nueva (si fallan, no frenan nada)
      if (App.d2comp) App.d2comp.load(defs, true).catch(() => {});
      return defsMem;
    })().finally(() => { updating = null; App.emit('d2:lib', { step: 'end' }); });
    return updating;
  }

  App.bungie = {
    BASE,
    configured,
    api,
    defs: storedDefs,
    ensureDefs,
    checkUpdate,
    updating: () => updating,
    stale: () => staleLib && !defsMem,
    img: (path) => (path ? (/^https?:/.test(path) ? path : BASE + path) : '')
  };
})();
