/* =========================================================
   Bungie: inicio de sesión, API y base de datos del juego (manifest)
   - Aplicación "Public" de Bungie: sin servidor ni contraseña secreta. Bungie no da token de refresco
     a este tipo de aplicación, así que la sesión dura una hora; alcanza para sincronizar a pedido.
   - Solo lectura: el permiso pedido es "Read your Destiny 2 information". No se mueve ni se borra nada.
   - La sesión se guarda fuera del prefijo de la herramienta para que no viaje en "Exportar datos".
   Se configura en juego/juego.js → App.juego.bungie = { apiKey, clientId, idioma }.
   ========================================================= */
(function () {
  'use strict';

  const BASE = 'https://www.bungie.net';
  const PLATFORM = BASE + '/Platform';
  const TOKEN_URL = PLATFORM + '/App/OAuth/token/';
  const AUTH_URL = BASE + '/es/OAuth/Authorize';
  const SESSION_KEY = App.prefix.replace(/:$/, '') + '-sesion';
  const STATE_KEY = App.prefix + 'bungie-state';
  const MANIFEST_SCHEMA = 3;       // subir si cambia lo que se guarda de cada definición (fuerza a rehacerla)
  const SRC_API = ['bungie-api', 'API de Bungie'];
  const SRC_MANIFEST = ['bungie-manifest', 'Base de datos del juego (Bungie)'];
  // Componentes de GetProfile: perfil, bóveda, personajes, inventarios, equipado, instancias, stats, sockets, perks posibles
  const COMPONENTS = [100, 102, 200, 201, 205, 300, 304, 305, 310];

  const cfg = () => (App.juego && App.juego.bungie) || {};
  const configured = () => !!(cfg().apiKey && cfg().clientId);

  /* ---------- Sesión ---------- */
  function readSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return s && s.token && s.expiresAt > Date.now() + 30e3 ? s : null;
    } catch (e) { return null; }
  }
  function saveSession(s) { try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* nada */ } }
  function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* nada */ } App.emit('d2:session', null); }

  function login() {
    if (!configured()) throw new Error('Falta configurar la aplicación de Bungie');
    const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    try { sessionStorage.setItem(STATE_KEY, state); } catch (e) { /* sin sessionStorage: se valida igual por formato */ }
    location.href = AUTH_URL + '?client_id=' + encodeURIComponent(cfg().clientId) + '&response_type=code&state=' + encodeURIComponent(state);
  }

  /* ---------- Errores ---------- */
  function bErr(message, extra) { return Object.assign(new Error(message), extra || {}); }
  const AUTH_CODES = new Set([99, 2111, 2112]);              // sesión vencida o revocada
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
    if (e.auth || e.config) return;   // no es la fuente: es la sesión o la configuración
    App.sources.fail(src[0], src[1], url, 'theorycrafting', e.kind || App.sources.classify(e, stage), e.message);
  }

  /** Llamada a la API. Devuelve body.Response o lanza un error con .auth / .config / .kind */
  async function api(path, o) {
    const auth = !(o && o.auth === false);
    const s = readSession();
    if (auth && !s) throw bErr('La sesión con Bungie venció. Volvé a conectar.', { auth: true });
    const headers = { 'X-API-Key': cfg().apiKey };
    if (auth) headers.Authorization = 'Bearer ' + s.token;
    let res, body, stage = 'fetch';
    try {
      res = await fetchT(PLATFORM + path, { headers });
      stage = 'format';
      try { body = await res.json(); } catch (e) {
        if (!res.ok) throw bErr('HTTP ' + res.status, { status: res.status });
        throw bErr('Bungie respondió algo que no es JSON');
      }
      if (res.status === 401 || AUTH_CODES.has(body.ErrorCode)) { clearSession(); throw bErr('La sesión con Bungie venció. Volvé a conectar.', { auth: true }); }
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

  /* ---------- Vuelta desde Bungie (?code=…&state=…) ----------
     Se atiende apenas carga el script, antes de que el núcleo elija el módulo, para abrir Theorycrafting. */
  let pending = null;          // promesa del canje del código por la sesión
  let lastError = null;
  (function handleRedirect() {
    const qs = new URLSearchParams(location.search);
    if (!qs.has('code') && !qs.has('error')) return;
    const code = qs.get('code'), state = qs.get('state'), err = qs.get('error');
    let expected = null;
    try { expected = sessionStorage.getItem(STATE_KEY); sessionStorage.removeItem(STATE_KEY); } catch (e) { /* nada */ }
    history.replaceState(null, '', location.pathname + '#/theorycrafting');
    if (err) { lastError = 'Bungie no dio permiso' + (qs.get('error_description') ? ': ' + qs.get('error_description') : '.'); return; }
    if (!expected || state !== expected) { lastError = 'La vuelta desde Bungie no coincide con el pedido (puede pasar si conectaste desde otra pestaña). Probá de nuevo.'; return; }
    // canje y primera sincronización encadenados: no queda un instante "conectado pero quieto" entre los dos
    pending = exchange(code).then(() => sync()).catch((e) => { console.warn('Bungie:', e); lastError = e.message; })
      .finally(() => { pending = null; App.emit('d2:session', readSession()); });
  })();

  async function exchange(code) {
    let res, body;
    try {
      // pedido "simple" (sin encabezados propios): no necesita permiso previo del servidor (CORS)
      res = await fetchT(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=authorization_code&code=' + encodeURIComponent(code) + '&client_id=' + encodeURIComponent(cfg().clientId) });
      body = await res.json().catch(() => ({}));
    } catch (e) {
      reportFail(SRC_API, TOKEN_URL, e, 'fetch');
      throw bErr('No se pudo conectar con Bungie para iniciar sesión (' + (e.name === 'AbortError' ? 'tiempo agotado' : e.message) + ').');
    }
    if (!res.ok || !body.access_token) {
      throw bErr('Bungie rechazó el inicio de sesión' + (body.error_description ? ': ' + body.error_description : body.error ? ' (' + body.error + ')' : ' (HTTP ' + res.status + ')') + '.');
    }
    App.sources.ok(SRC_API[0], SRC_API[1], PLATFORM, 'theorycrafting');
    saveSession({ token: body.access_token, expiresAt: Date.now() + (body.expires_in || 3600) * 1000, membershipId: body.membership_id || null });
  }

  /* ---------- Cuenta de Destiny ---------- */
  async function membership() {
    const r = await api('/User/GetMembershipsForCurrentUser/');
    const ms = r.destinyMemberships || [];
    if (!ms.length) throw bErr('Esta cuenta de Bungie no tiene personajes de Destiny 2.');
    let m = r.primaryMembershipId && ms.find((x) => x.membershipId === r.primaryMembershipId);
    if (!m) m = ms.find((x) => !x.crossSaveOverride || x.crossSaveOverride === x.membershipType) || ms[0];
    const u = r.bungieNetUser || {};
    const name = u.uniqueName || (m.bungieGlobalDisplayName ? m.bungieGlobalDisplayName + (m.bungieGlobalDisplayNameCode ? '#' + String(m.bungieGlobalDisplayNameCode).padStart(4, '0') : '') : m.displayName) || 'Guardián';
    return { type: m.membershipType, id: m.membershipId, name };
  }

  /* ---------- Base de datos del juego ---------- */
  let defsMem = null;          // { version, lang, defs } en memoria durante la apertura

  async function storedDefs() {
    if (defsMem) return defsMem;
    const m = await App.d2db.get('manifest').catch(() => null);
    if (m && m.schema === MANIFEST_SCHEMA && m.defs) defsMem = m;
    return defsMem;
  }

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

  /** Se asegura de tener la base de datos del juego al día. Baja solo si Bungie publicó otra versión. */
  async function ensureDefs(onProgress, force) {
    const info = await api('/Destiny2/Manifest/', { auth: false });
    const langs = info.jsonWorldComponentContentPaths || {};
    const lang = [cfg().idioma || 'es-mx', 'es-mx', 'es', 'en'].find((l) => langs[l]);
    if (!lang) { const e = bErr('El manifest de Bungie no trae tablas por idioma', { kind: 'format' }); reportFail(SRC_MANIFEST, PLATFORM + '/Destiny2/Manifest/', e, 'format'); throw e; }
    const have = await storedDefs();
    if (!force && have && have.version === info.version && have.lang === lang) return have;
    let defs;
    const warnings = [];
    try {
      defs = await runWorker(BASE, langs[lang], lang !== 'en' ? langs.en : null, onProgress, warnings);
    } catch (e) {
      reportFail(SRC_MANIFEST, BASE + '/common/destiny2_content/json/', e, e.kind === 'format' ? 'format' : 'fetch');
      throw bErr('No se pudo bajar la base de datos del juego: ' + e.message, { kind: e.kind });
    }
    App.sources.ok(SRC_MANIFEST[0], SRC_MANIFEST[1], BASE + '/common/destiny2_content/json/', 'theorycrafting');
    // una tabla opcional que desapareció (404) o cambió de formato también se avisa, aunque la sincronización siga
    for (const w of warnings) {
      const e = bErr(w.message, { status: w.status });
      const what = w.lang === 'en' ? 'nombres en inglés' : ({ DestinyActivityDefinition: 'mazmorras y raids', DestinyActivityModifierDefinition: 'modificadores de actividades', DestinyPlugSetDefinition: 'perks posibles de cada arma', DestinyCollectibleDefinition: 'de dónde sale cada ítem' })[w.table] || w.table;
      reportFail(['bungie-manifest-extra', 'Base de datos del juego: ' + what + ' (Bungie)'], BASE + '/common/destiny2_content/json/', e, w.status ? 'fetch' : 'format');
    }
    defsMem = { version: info.version, lang, schema: MANIFEST_SCHEMA, savedAt: Date.now(), defs, warnings: warnings.map((w) => w.table + (w.lang ? ' (' + w.lang + ')' : '') + ': ' + w.message) };
    await App.d2db.set('manifest', defsMem).catch((e) => { console.warn('No se guardó la base de datos del juego', e); });
    return defsMem;
  }

  /* ---------- Sincronizar ---------- */
  let syncing = null;
  /** onStep({ step: 'cuenta'|'manifest'|'inventario'|'guardando', bytes?, table? }) */
  function sync(onStep) {
    if (syncing) return syncing;
    const step = (s) => { App.emit('d2:sync', s); if (onStep) onStep(s); };
    syncing = (async () => {
      await null;   // primero queda anotado que hay una sincronización en curso; recién después se avisa el primer paso
      step({ step: 'cuenta' });
      const who = await membership();
      step({ step: 'manifest' });
      const m = await ensureDefs((p) => step({ step: 'manifest', table: p.table, bytes: p.bytes }));
      step({ step: 'inventario' });
      const prof = await api('/Destiny2/' + who.type + '/Profile/' + who.id + '/?components=' + COMPONENTS.join(','));
      const inv = App.d2inv.build(prof, m.defs, who);
      inv.manifest = m.version;
      step({ step: 'guardando' });
      await App.d2db.set('inventario', inv);
      App.d2inv.setCached(inv);
      App.emit('d2:inventario', inv);
      // los números de la comunidad se actualizan junto con el inventario (si fallan, no frenan la sincronización)
      if (App.d2comp) App.d2comp.load(m.defs, true).catch(() => {});
      return inv;
    })().finally(() => { syncing = null; App.emit('d2:sync', { step: 'fin' }); });
    return syncing;
  }

  App.bungie = {
    BASE,
    configured,
    session: readSession,
    login,
    logout: clearSession,
    pending: () => pending,
    takeError: () => { const e = lastError; lastError = null; return e; },
    syncing: () => syncing,
    sync,
    api,
    defs: storedDefs,
    ensureDefs,
    img: (path) => (path ? (/^https?:/.test(path) ? path : BASE + path) : '')
  };
})();
