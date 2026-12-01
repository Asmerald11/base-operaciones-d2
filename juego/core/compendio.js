/* =========================================================
   Números de la comunidad: Destiny Data Compendium (planilla pública de Google)
   - Se lee EN VIVO desde tu navegador con el sistema de consultas de Google Sheets; no se copia al repo.
     Queda una copia en el navegador (IndexedDB) por 24 h para no consultar en cada apertura.
   - El lector no depende de cómo estén ordenadas las columnas: en cada fila busca el nombre (en inglés) de un
     perk conocido y, en el resto de la fila, los porcentajes de daño con un pedacito del texto que los rodea.
   - Si la planilla desaparece, cambia de formato o deja de reconocer perks, entra en el aviso de fuentes.
   La planilla no declara licencia; su autor pide donaciones y contacto por Discord. Por eso solo se lee y se enlaza.
   ========================================================= */
(function () {
  'use strict';

  const ID = '1WaxvbLx7UoSZaBqdFr1u32F2uWVLo-CJunJB4nlGUE4';
  const SHEET = 'Weapon Perks';
  const BASE = 'https://docs.google.com/spreadsheets/d/' + ID;
  const LINK = BASE + '/edit';
  const SRC = ['compendio', 'Destiny Data Compendium (planilla de la comunidad)'];
  const TTL = 24 * 3600e3;

  const queryUrl = (cb) => BASE + '/gviz/tq?tqx=' + encodeURIComponent('out:json' + (cb ? ';responseHandler:' + cb : '')) + '&headers=0&sheet=' + encodeURIComponent(SHEET);
  const err = (m, x) => Object.assign(new Error(m), x || {});

  // La respuesta de Google viene envuelta: "/*O_o*/ google.visualization.Query.setResponse({...});"
  function unwrap(txt) {
    const i = txt.indexOf('('), j = txt.lastIndexOf(')');
    if (i < 0 || j < i) throw err('la respuesta de Google no tiene el formato esperado', { format: true });
    try { return JSON.parse(txt.slice(i + 1, j)); } catch (e) { throw err('la respuesta de Google no se pudo leer', { format: true }); }
  }

  async function viaFetch() {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(queryUrl(), { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw err('HTTP ' + res.status, { status: res.status });
      return unwrap(await res.text());
    } finally { clearTimeout(t); }
  }

  // Si el navegador no deja leer la respuesta (sin permiso CORS), se usa el modo para páginas que ofrece Google (JSONP)
  function viaScript() {
    return new Promise((resolve, reject) => {
      const cb = '__bdoCompendio' + Date.now().toString(36);
      const s = document.createElement('script');
      const done = () => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); };
      const t = setTimeout(() => { done(); reject(err('tiempo agotado', { name: 'AbortError' })); }, 15000);
      window[cb] = (data) => { done(); resolve(data); };
      s.onerror = () => { done(); reject(err('no se pudo cargar la planilla')); };
      s.src = queryUrl(cb);
      document.head.append(s);
    });
  }

  async function query() {
    let data;
    try { data = await viaFetch(); } catch (e) {
      if (e.status || e.format) throw e;
      data = await viaScript();
    }
    if (!data || data.status === 'error') {
      const r = (data && data.errors && data.errors[0]) || {};
      throw err('Google respondió con un error: ' + (r.detailed_message || r.message || r.reason || 'desconocido'), { kind: /not found|invalid|no existe/i.test(r.reason + ' ' + r.message) ? 'removed' : 'format' });
    }
    const rows = ((data.table && data.table.rows) || []).map((r) => (r.c || []).map((c) => (c ? String(c.f !== undefined && c.f !== null ? c.f : c.v !== undefined && c.v !== null ? c.v : '') : '').trim()));
    if (!rows.length) throw err('la hoja llegó vacía', { format: true });
    return rows;
  }

  /* ---------- Lectura de porcentajes de daño ---------- */
  const NUM = '(\\d+(?:[.,]\\d+)?)';
  const PATTERNS = [
    new RegExp(NUM + '\\s*%\\s*(?:increased |bonus |more |extra |additional )?(?:weapon |precision |body |base )?damage(?!\\s*resist)', 'gi'),
    new RegExp('damage(?: bonus| buff| increase| increased)?\\s*(?:of|by|:|=)?\\s*\\+?' + NUM + '\\s*%', 'gi')
  ];

  function damage(text) {
    // si la fila separa PvE y PvP, se usa la parte de PvE
    let seg = text;
    const pve = text.search(/\bPvE\b/i);
    if (pve >= 0) {
      const after = text.slice(pve);
      const pvp = after.slice(3).search(/\bPvP\b/i);
      seg = pvp >= 0 ? after.slice(0, pvp + 3) : after;
    }
    const found = [];
    for (const re of PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(seg))) {
        const v = parseFloat(m[1].replace(',', '.'));
        if (v > 0 && v <= 300) found.push({ v, at: m.index, len: m[0].length });
      }
    }
    if (!found.length) return null;
    found.sort((a, b) => a.at - b.at);
    // listas del tipo "20% (Primaries), 15% (Specials), 10% (Heavies)": los demás porcentajes de la misma oración,
    // salvo los que hablan de otra cosa (recarga, manejo, resistencia…)
    const f1 = found[0];
    const cut = (i) => (i < 0 ? Infinity : i);
    const start = Math.max(seg.lastIndexOf('. ', f1.at), seg.lastIndexOf(' · ', f1.at), 0);
    const end = Math.min(cut(seg.indexOf('. ', f1.at)), cut(seg.indexOf(' · ', f1.at)), seg.length);
    const sentence = seg.slice(start, end);
    const OTHER = /^\s*(?:\)\s*)?(?:faster |slower |more |less |increased |bonus )?(?:reload|handling|range|stability|reserve|ammo|resist|duration|chance|movement|speed|DR\b|aim|zoom|recoil|airborne)/i;
    const reBare = new RegExp(NUM + '\\s*%', 'g');
    let mb;
    while ((mb = reBare.exec(sentence))) {
      const v = parseFloat(mb[1].replace(',', '.'));
      if (v > 0 && v <= 300 && !OTHER.test(sentence.slice(mb.index + mb[0].length, mb.index + mb[0].length + 25))) found.push({ v, at: start + mb.index, len: mb[0].length });
    }
    found.sort((a, b) => a.at - b.at);
    const vals = [...new Set(found.map((f) => f.v))];
    const f0 = found[0];
    const ctx = seg.slice(Math.max(0, f0.at - 50), f0.at + f0.len + 50).replace(/\s+/g, ' ').trim();
    return { min: Math.min(...vals), max: Math.max(...vals), ctx: (f0.at > 50 ? '…' : '') + ctx + (f0.at + f0.len + 50 < seg.length ? '…' : '') };
  }

  /** De las filas, los perks reconocidos: { nombreNormalizado: { name, dmg: {min,max,ctx} | null, text } } */
  function extract(rows, names) {
    const norm = App.d2kb.norm;
    const out = {};
    for (const cells of rows) {
      let ni = -1, key = null;
      for (let i = 0; i < Math.min(cells.length, 4); i++) {
        const k = norm(cells[i]);
        if (k && names.has(k)) { ni = i; key = k; break; }
      }
      if (key === null) continue;
      const rest = cells.filter((c, i) => i !== ni && c).join(' · ');
      if (!rest) continue;
      const dmg = damage(rest);
      if (!out[key] || (dmg && !out[key].dmg)) out[key] = { name: cells[ni], dmg, text: rest.slice(0, 400) };
    }
    return out;
  }

  // Nombres a buscar: perks de la base de conocimiento y rasgos de armas de la base de datos del juego (en inglés)
  function namesFrom(defs) {
    const norm = App.d2kb.norm;
    const set = new Set(Object.keys(App.d2kb.perks));
    for (const p of Object.values((defs && defs.item) || {})) {
      if (p.en && p.t !== 2 && p.t !== 3 && p.t !== 16 && /frames|origins|intrinsics/i.test(p.pc || '')) set.add(norm(p.en));
    }
    return set;
  }

  /* ---------- Carga con caché ---------- */
  let mem = null;       // { at, perks, count, stale }
  let loading = null;

  async function load(defs, force) {
    if (loading) return loading;
    loading = (async () => {
      const cache = await App.d2db.get('compendio').catch(() => null);
      let rows = cache && cache.rows, at = cache && cache.at, stale = false;
      if (force || !rows || Date.now() - at > TTL) {
        try {
          const fresh = await query();
          // en el navegador solo quedan las filas con algún porcentaje: el resto no aporta números
          rows = fresh.filter((r) => r.some((c) => c.includes('%')));
          at = Date.now();
          await App.d2db.set('compendio', { at, rows }).catch(() => {});
        } catch (e) {
          App.sources.fail(SRC[0], SRC[1], LINK, 'theorycrafting', e.kind || (e.format ? 'format' : App.sources.classify(e, 'fetch')), e.message);
          if (!rows) throw e;
          stale = true;
        }
      }
      const perks = extract(rows, namesFrom(defs));
      const count = Object.values(perks).filter((p) => p.dmg).length;
      if (!stale) {
        if (!Object.keys(perks).length) App.sources.fail(SRC[0], SRC[1], LINK, 'theorycrafting', 'format', 'no se reconoció ningún perk en la hoja "' + SHEET + '"');
        else App.sources.ok(SRC[0], SRC[1], LINK, 'theorycrafting');
      }
      mem = { at, perks, count, stale, total: Object.keys(perks).length };
      App.emit('d2:comp', mem);
      return mem;
    })().finally(() => { loading = null; });
    return loading;
  }

  App.d2comp = {
    LINK, SHEET,
    load,
    cached: () => mem,
    get: (en) => (mem && en ? mem.perks[App.d2kb.norm(en)] || null : null),
    damage, extract   // para las pruebas
  };
})();
