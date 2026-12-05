/* Formación Alba · registro de progreso
   Cada app llama a Progreso.log(acierto, tema, detalle) al corregir una respuesta.
   Las respuestas se guardan en el iPad (funciona sin internet) y se envían a la
   hoja de Google "Formación Alba · Rendimiento" en cuanto hay conexión.
   El panel principal lee de esa hoja el plan de repaso que prepara Claude. */
(function () {
  // URL de la aplicación web de Apps Script (Implementar > Nueva implementación > Aplicación web)
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzPOZU-9O9L7FL9m58Mye8uQ5fxh2HgLZMwNtIXKFpu5IfE4RgB3l_4f4Psq45WB4Trog/exec';

  const COLA = 'fa-cola', HIST = 'fa-historial', PLAN = 'fa-plan', DISP = 'fa-dispositivo';
  const AREA = {
    'english': 'English', 'deutsch': 'Deutsch', 'deutsch-ka2': 'Deutsch', 'kasus': 'Deutsch',
    'bruch-trainer': 'Mathe', 'dezimal': 'Mathe', 'komma-treppe': 'Mathe', 'winkel': 'Mathe', 'bio': 'Bio'
  };
  const app = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  const conf = ENDPOINT && ENDPOINT.indexOf('http') === 0;

  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const limpio = s => String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

  let disp = leer(DISP, null);
  if (!disp) { disp = (/iPad|iPhone|Mac/.test(navigator.userAgent) ? 'iPad-' : 'PC-') + Math.random().toString(36).slice(2, 7); guardar(DISP, disp); }

  function tema(el) {
    if (el) {
      const caja = el.closest && el.closest('section, .card, [role=tabpanel], .page');
      const h = caja && caja.querySelector('h2, h3');
      if (h) { const c = h.cloneNode(true); c.querySelectorAll('.pg, .tag, svg').forEach(x => x.remove()); return limpio(c.textContent); }
    }
    const t = document.querySelector('[aria-selected="true"], .tab.on, nav .active, .tabs .on');
    return t ? limpio(t.textContent) : limpio(document.title);
  }

  let temporizador = null;
  function log(acierto, t, detalle) {
    const it = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      fecha: new Date().toISOString(), app, area: AREA[app] || '',
      tema: limpio(t).slice(0, 80) || tema(), ok: acierto ? 1 : 0, detalle: limpio(detalle).slice(0, 160)
    };
    const c = leer(COLA, []); c.push(it); guardar(COLA, c.slice(-3000));
    const h = leer(HIST, []); h.push({ f: it.fecha, a: app, ar: it.area, t: it.tema, ok: it.ok }); guardar(HIST, h.slice(-6000));
    clearTimeout(temporizador); temporizador = setTimeout(enviar, 8000);
  }

  let enviando = false;
  function enviar() {
    if (!conf || enviando || !navigator.onLine) return;
    const c = leer(COLA, []); if (!c.length) return;
    const lote = c.slice(0, 400); enviando = true;
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ alumna: 'Alba', dispositivo: disp, items: lote }) })
      .then(() => { const ids = new Set(lote.map(x => x.id)); guardar(COLA, leer(COLA, []).filter(x => !ids.has(x.id))); })
      .catch(() => {}).finally(() => { enviando = false; if (leer(COLA, []).length && lote.length === 400) setTimeout(enviar, 1500); });
  }

  // Resumen local por tema (últimos N días)
  function resumen(dias) {
    const desde = Date.now() - (dias || 30) * 864e5, m = {};
    leer(HIST, []).forEach(x => {
      if (Date.parse(x.f) < desde) return;
      const k = x.a + '|' + x.t, r = m[k] || (m[k] = { app: x.a, area: x.ar, tema: x.t, n: 0, ok: 0, ultima: x.f });
      r.n++; r.ok += x.ok; if (x.f > r.ultima) r.ultima = x.f;
    });
    return Object.values(m).map(r => Object.assign(r, { pct: Math.round(100 * r.ok / r.n) }));
  }

  // Plan de repaso preparado por Claude en la hoja (se guarda para verlo sin internet)
  function plan() {
    const guardado = leer(PLAN, null);
    if (!conf || !navigator.onLine) return Promise.resolve(guardado);
    return fetch(ENDPOINT + '?plan=1').then(r => r.json()).then(p => { guardar(PLAN, p); return p; }).catch(() => guardado);
  }

  // Para apps con muchos tipos de ejercicio (English): registra cada pregunta en cuanto su
  // recuadro de corrección (.item .fb) pasa a "ok" o "no". Una sola vez por pregunta.
  function autoFeedback() {
    const vistos = new WeakSet();
    const revisar = fb => {
      if (vistos.has(fb) || !fb.classList || !fb.classList.contains('fb')) return;
      const ok = fb.classList.contains('ok'), no = fb.classList.contains('no');
      if (!ok && !no) return;
      const item = fb.closest('.item'); if (!item) return;
      const campos = item.querySelectorAll('input[type=text], textarea');
      if (campos.length && [...campos].every(c => !c.value.trim())) return; // sin contestar
      vistos.add(fb);
      const q = item.querySelector('.q'), tl = item.querySelector('.tagline');
      let t = tema(item);
      if (tl) { const c = tl.cloneNode(true); c.querySelectorAll('.qnum').forEach(x => x.remove()); t = limpio(c.textContent) || t; }
      log(ok, t, q ? q.textContent : '');
    };
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === 'attributes') revisar(m.target);
      else m.addedNodes.forEach(n => { if (n.querySelectorAll) { revisar(n); n.querySelectorAll('.fb').forEach(revisar); } });
    })).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }

  window.Progreso = { log, tema, enviar, resumen, plan, autoFeedback, pendientes: () => leer(COLA, []).length, configurado: conf };
  window.addEventListener('online', enviar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviar(); });
  setTimeout(enviar, 2000);
})();
