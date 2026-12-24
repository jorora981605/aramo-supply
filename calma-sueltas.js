// calma-sueltas.js — «Calma» · Páginas sueltas: ver-pedido, condiciones, privacidad.
// Solo se carga con el interruptor prendido, en: ver-pedido.html, condiciones.html, privacidad.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
// Qué hace:
//   · Pone el tema (claro / oscuro / automático) igual que el resto de ARAMO: estas páginas no tenían oscuro.
//   · ver-pedido: arma la pieza de arriba (héroe con los datos del pedido), cambia los emojis de los
//     estados por íconos y deja la invitación plegada. Si la página repinta, lo vuelve a armar.
//   · condiciones / privacidad: barra con salida a La Feria, héroe, índice, una tarjeta por sección.
(function () {
  'use strict';
  var D = document, H = D.documentElement;

  // ---- Tema: antes de pintar, para que no parpadee en blanco ----
  try {
    var L = window.localStorage, t = L.getItem('cn_theme') || L.getItem('aramo_theme');
    if (!H.getAttribute('data-theme')) H.setAttribute('data-theme', (t === 'light' || t === 'dark' || t === 'auto') ? t : 'auto');
  } catch (e) { if (!H.getAttribute('data-theme')) H.setAttribute('data-theme', 'auto'); }

  function el(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function ico(n, t) { return window.Calma ? window.Calma.icono(n, { t: t || 20 }) : ''; }
  function mask(n, t) { return '<i class="ca-mask" style="--i:var(--ca-i-' + n + ');width:' + (t || 22) + 'px;height:' + (t || 22) + 'px"></i>'; }

  /* =======================================================
     ver-pedido.html
     ======================================================= */
  function verPedido() {
    var hoja = D.getElementById('hoja'), cont = D.getElementById('cont');
    if (!hoja || !cont) return;
    var ocupado = false;

    function ajustar() {
      if (ocupado) return; ocupado = true;
      try {
        // 1 · Estados (no encontrado / sin conexión): ícono de trazo en vez de emoji
        var e = cont.querySelector('.estado .ico');
        if (e && !e.getAttribute('data-ca')) {
          var tx = e.textContent, est = e.parentNode;
          var sinNube = tx.indexOf('📶') >= 0; // 📶
          e.setAttribute('data-ca', '1');
          e.setAttribute('aria-hidden', 'true');
          e.innerHTML = ico(sinNube ? 'sinNube' : 'buscar', 38);
          est.classList.add(sinNube ? 'ca-t-grafito' : 'ca-t-ambar');
        }
        // 2 · Pieza de arriba: nombre, fecha y una sola línea de conteos
        var c = cont.querySelector('.cuerpo');
        if (c && !c.querySelector('.su-heroe')) {
          var para = c.querySelector('.para'), h1 = c.querySelector('h1'), cuando = c.querySelector('.cuando');
          if (para && h1 && cuando) {
            // «2:42 p. m.» no se parte en dos renglones
            cuando.textContent = cuando.textContent.replace(/(\d) ([ap])\. m\./i, '$1 $2. m.');
            var her = el('div', 'ca-heroe su-heroe');
            c.insertBefore(her, para);
            her.appendChild(para); her.appendChild(h1); her.appendChild(cuando);
            // un nombre largo baja de tamaño (nunca se corta): así la pieza no se come la pantalla
            var largo = (h1.textContent || '').length;
            her.classList.add(largo > 60 ? 'su-nom-3' : largo > 28 ? 'su-nom-2' : 'su-nom-1');
            var tiendas = [].slice.call(c.querySelectorAll('.tienda')), total = 0, conLineas = [];
            tiendas.forEach(function (s) {
              var n = s.querySelectorAll('.lin').length; total += n;
              if (n) conLineas.push({ ang: s.classList.contains('angeles'), nom: s.classList.contains('angeles') ? 'Los Ángeles' : 'Moravia', n: n });
            });
            c.classList.toggle('su-una', tiendas.length === 1);
            if (total) {
              var pie = el('div', 'su-conteo');
              pie.appendChild(el('span', '', '<b>' + total + '</b> ' + (total === 1 ? 'producto' : 'productos')));
              conLineas.forEach(function (x) {
                var sp = el('span', '', '<i class="su-pt ' + (x.ang ? 'angeles' : 'moravia') + '"></i>');
                sp.appendChild(D.createTextNode(conLineas.length > 1 ? x.nom + ' ' : 'Para '));
                var bb = el('b'); bb.textContent = conLineas.length > 1 ? x.n : x.nom; sp.appendChild(bb);
                pie.appendChild(sp);
              });
              her.appendChild(pie);
            }
          }
        }
        // 2b · Encabezado de cada tienda: el nombre grande en una línea; «#1» y el conteo, chicos debajo
        [].forEach.call(cont.querySelectorAll('.tienda h2'), function (h) {
          if (h.getAttribute('data-ca')) return;
          h.setAttribute('data-ca', '1');
          var cuenta = h.querySelector('span'), tn = null, k;
          for (k = 0; k < h.childNodes.length; k++) { if (h.childNodes[k].nodeType === 3) { tn = h.childNodes[k]; break; } }
          if (!tn) return;
          var txt = tn.nodeValue || '', m = txt.match(/\(#\s*(\d+)\)/);
          var nom = txt.replace(/\(#\s*\d+\)/, '').replace(/^\s*ARAMO\s+/i, '').replace(/\s+/g, ' ').trim() || txt;
          var ttl = el('div', 'su-ttl'), b1 = el('b', 'su-tn'), pq = el('small', 'su-tm');
          b1.textContent = nom;
          if (m) pq.appendChild(D.createTextNode('Tienda #' + m[1] + (cuenta ? ' · ' : '')));
          if (cuenta) pq.appendChild(cuenta);
          ttl.appendChild(b1); ttl.appendChild(pq);
          h.replaceChild(ttl, tn);
        });
        // 2c · «Este pedido no trae productos»: un mensaje con ícono, no un campo de formulario
        if (c) {
          [].forEach.call(c.children, function (x) {
            if (x.classList && x.classList.contains('cuando') && !x.getAttribute('data-ca')) {
              x.setAttribute('data-ca', '1'); x.classList.add('su-vacio');
              x.insertBefore(el('span', 'su-vacio-ico', ico('paquete', 30)), x.firstChild);
            }
          });
        }
        // 3 · La acción principal: fija al pie solo si hay algo que imprimir
        var lineas = cont.querySelectorAll('.lin').length, acc = cont.querySelector('.acciones');
        if (acc) {
          acc.classList.toggle('su-fija', lineas > 0);
          acc.classList.toggle('su-oculta', !lineas && !cont.querySelector('.nota'));
        }
        D.body.classList.toggle('su-hay-accion', !!acc && lineas > 0);
        // 4 · La invitación se pliega
        var inv = hoja.querySelector('.invita');
        if (inv && !inv.getAttribute('data-ca')) {
          inv.setAttribute('data-ca', '1');
          var h3 = inv.querySelector('h3');
          if (h3) {
            var env = el('span', 'su-inv-t'), et = el('span', 'su-inv-et', 'Conocé ARAMO');
            env.appendChild(et);
            while (h3.firstChild) env.appendChild(h3.firstChild);
            h3.appendChild(env);
            h3.setAttribute('role', 'button'); h3.setAttribute('tabindex', '0'); h3.setAttribute('aria-expanded', 'false');
            var alt = function () { var a = inv.classList.toggle('abierta'); h3.setAttribute('aria-expanded', a ? 'true' : 'false'); };
            h3.addEventListener('click', alt);
            h3.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alt(); } });
          }
        }
      } finally { ocupado = false; }
    }

    ajustar();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { ajustar(); });
      mo.observe(hoja, { childList: true, subtree: true });
    }
    if (window.Calma) window.Calma.colorBarra();
  }

  /* =======================================================
     condiciones.html · privacidad.html
     ======================================================= */
  function legal() {
    var b = D.body, h1 = b.querySelector('h1');
    if (!h1 || b.querySelector('.su-pagina')) return;
    var esPriv = /privacidad/i.test(location.pathname) || /privacidad/i.test(h1.textContent);
    var nodos = [].slice.call(b.children).filter(function (n) { return n.tagName !== 'SCRIPT'; });

    // Reparto: lo de antes del primer h2 (fecha, introducción) y cada sección con su h2
    var antes = [], secs = [], cur = null, vistoH1 = false;
    nodos.forEach(function (n) {
      if (n === h1) { vistoH1 = true; return; }
      if (!vistoH1) return;
      if (n.tagName === 'H2') { cur = { h2: n, cuerpo: [] }; secs.push(cur); }
      else if (cur) cur.cuerpo.push(n); else antes.push(n);
    });
    var fecha = null, intro = [];
    antes.forEach(function (n) { if (!fecha && /^\s*Actualizado/i.test(n.textContent)) fecha = n; else intro.push(n); });

    function limpia(s) { return s.replace(/\s*🍃/g, '').replace(/\s+/g, ' ').trim(); }

    // Barra de arriba: salida a La Feria y el título. La otra página queda al final, con su nombre.
    var otra = esPriv ? ['condiciones.html', 'Ver las condiciones de compra', 'recibo'] : ['privacidad.html', 'Ver el aviso de privacidad', 'escudo'];
    var barra = el('div', 'su-barra',
      '<div class="ca-barra">' +
      '<a class="ca-pastilla" href="canasta.html">' + ico('atras', 22) + 'La Feria</a>' +
      '<div class="ca-barra-centro"><b>' + (esPriv ? 'Privacidad' : 'Condiciones') + '</b><small>ARAMO</small></div>' +
      '<span class="su-barra-resto" aria-hidden="true"></span>' +
      '</div>');

    // Héroe
    var her = el('header', 'ca-heroe su-heroe-doc');
    her.appendChild(el('p', 'ca-sobre', 'ARAMO · La Feria'));
    her.appendChild(h1);
    if (fecha) { fecha.className = 'su-act'; fecha.innerHTML = ico('fecha', 18) + '<span>' + fecha.innerHTML + '</span>'; her.appendChild(fecha); }

    // Secciones
    var main = el('main', 'su-pagina');
    main.appendChild(barra);
    main.appendChild(her);
    var indice = [], tarjetaIntro = null;
    if (intro.length) {
      tarjetaIntro = el('section', 'su-sec su-lectura');
      intro.forEach(function (p) { p.className = 'su-lead'; tarjetaIntro.appendChild(p); });
    }
    secs.forEach(function (s, i) {
      var sec = el('section', 'su-sec'), id = 'seccion-' + (i + 1), nombre = limpia(s.h2.textContent);
      sec.id = id; indice.push([id, nombre]);
      if (/^Garant/i.test(nombre)) {
        sec.className += ' su-garantia ca-t-verde';
        sec.appendChild(el('span', 'ca-ico ca-ico--suave su-ico', ico('escudo', 24)));
      }
      if (/^Pendiente/i.test(nombre)) { sec.className += ' su-pendiente'; }
      sec.appendChild(s.h2);
      s.cuerpo.forEach(function (n) { sec.appendChild(n); });
      s.sec = sec;
    });
    if (indice.length > 3) {
      var det = el('details', 'su-indice');
      det.appendChild(el('summary', '', 'Ir a una sección <small>' + indice.length + '</small>'));
      var ol = el('ol');
      indice.forEach(function (x) { ol.appendChild(el('li', '', '<a href="#' + x[0] + '">' + x[1].replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</a>')); });
      ol.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('a')) setTimeout(function () { det.removeAttribute('open'); }, 60); });
      det.appendChild(ol);
      main.appendChild(det);
    }
    if (tarjetaIntro) main.insertBefore(tarjetaIntro, her.nextSibling);
    secs.forEach(function (s) { main.appendChild(s.sec); });

    // La hoja 🍃 queda solo en el título de la sección (como ícono); en medio de una frase se quita
    var w = D.createTreeWalker(main, NodeFilter.SHOW_TEXT, null), tn = [], x;
    while ((x = w.nextNode())) { if (x.nodeValue.indexOf('🍃') >= 0) tn.push(x); }
    tn.forEach(function (n) {
      var enTitulo = n.parentNode && n.parentNode.tagName === 'H2';
      if (!enTitulo) { n.nodeValue = n.nodeValue.replace(/\s*🍃/g, ''); return; }
      var partes = n.nodeValue.replace(/\s*🍃/g, '🍃').split('🍃'), fr = D.createDocumentFragment();
      partes.forEach(function (p, i) {
        if (i) fr.appendChild(el('span', 'su-hoja', ico('hoja', 18)));
        if (p) fr.appendChild(D.createTextNode(p));
      });
      n.parentNode.replaceChild(fr, n);
    });

    // Salida clara de vuelta a La Feria
    main.appendChild(el('div', 'su-salida',
      '<p>¿Listo? Volvé a La Feria y seguí con tu pedido.</p>' +
      '<a class="su-btn" href="canasta.html">' + ico('atras', 22) + 'Volver a La Feria</a>' +
      '<a class="su-btn-2" href="' + otra[0] + '">' + ico(otra[2], 20) + otra[1] + '</a>'));

    b.insertBefore(main, b.firstChild);
    if (window.Calma) window.Calma.colorBarra();
  }

  if (window.Calma) window.Calma.listo(function () {
    if (D.getElementById('hoja') && D.getElementById('cont')) verPedido(); else legal();
  });
})();

/* =========================================================
   El proveedor contesta en su enlace  (solo ver-pedido.html)
   Por cada producto: «No tengo» o «Menos o precio» (cuánto tiene y el precio de hoy). Una nota corta y un solo botón:
   «Enviar respuesta». Después queda «Respuesta enviada · hora», que se puede corregir y volver a enviar.
   Escribe con pedido_enlace_responder y lee con pedido_enlace_respuesta_ver
   (SQL: ARAMO-PEGAR-EN-SUPABASE-2026-12-13-PROVEEDOR-CONTESTA.sql). Si ese SQL no está pegado en la nube,
   no se muestra nada de esto y la página queda como siempre.
   Sin internet: lo marcado se guarda en este teléfono y el botón deja reintentar. Escrito en ES5 (celulares sencillos).
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  var D = document, hoja = D.getElementById('hoja'), cont = D.getElementById('cont');
  if (!hoja || !cont) return;   // solo la página del pedido
  var NUBE = 'https://gtzkrdefkcbrjzwoehth.supabase.co';
  var LLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
  var RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var TZ = 'America/Costa_Rica';
  var NBSP = '\u00a0';

  function el(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function txt(tag, cls, t) { var e = D.createElement(tag); if (cls) e.className = cls; e.textContent = t; return e; }
  function ico(n, t) { return window.Calma ? window.Calma.icono(n, { t: t || 20 }) : ''; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hora(ms) { return new Date(ms).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).replace(/\s/g, NBSP); }
  function colones(n) { return '₡' + Number(n).toLocaleString('es-CR', { maximumFractionDigits: 2 }); }
  function cant(n) { return Number(n).toLocaleString('es-CR', { maximumFractionDigits: 2 }); }
  // «1.500» y «1,500» son mil quinientos; «2,5» y «2.5» son dos y medio
  function numero(s) {
    s = String(s == null ? '' : s).replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); else s = s.replace(',', '.');
    var n = parseFloat(s); return isFinite(n) ? n : NaN;
  }
  function codigo() { var t = (new URLSearchParams(location.search).get('t') || '').trim(); return RE_UUID.test(t) ? t.toLowerCase() : ''; }

  function rpc(fn, args) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, reloj = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : 0;
    return fetch(NUBE + '/rest/v1/rpc/' + fn, { method: 'POST', signal: ctl ? ctl.signal : undefined,
      headers: { 'apikey': LLAVE, 'Authorization': 'Bearer ' + LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
      .then(function (r) { clearTimeout(reloj); return r.json().then(function (c) { return { ok: r.ok, status: r.status, cuerpo: c }; }, function () { return { ok: r.ok, status: r.status, cuerpo: null }; }); },
        function (e) { clearTimeout(reloj); throw e; });
  }
  function noInstalado(r) { return r.status === 404 || (r.cuerpo && (r.cuerpo.code === 'PGRST202' || r.cuerpo.code === '42883')); }

  var est = null;   // lo de la pantalla que está viva

  function activar(cuerpo) {
    if (cuerpo.getAttribute('data-su-r')) return;
    cuerpo.setAttribute('data-su-r', '1');
    var cod = codigo(), tiendas = [].slice.call(cuerpo.querySelectorAll('.tienda')), lineas = [];
    if (!cod) return;
    tiendas.forEach(function (s) {
      var k = s.classList.contains('angeles') ? 'angeles' : 'moravia';
      [].forEach.call(s.querySelectorAll('.lin'), function (f, i) {
        var nEl = f.querySelector('.n'), qEl = f.querySelector('.q'), n = '', u = '', q = NaN, j;
        if (nEl) for (j = 0; j < nEl.childNodes.length; j++) if (nEl.childNodes[j].nodeType === 3) n += nEl.childNodes[j].nodeValue;
        if (qEl) {
          var us = qEl.querySelector('small'); u = us ? us.textContent.trim() : '';
          for (j = 0; j < qEl.childNodes.length; j++) if (qEl.childNodes[j].nodeType === 3) { q = numero(qEl.childNodes[j].nodeValue); break; }
        }
        lineas.push({ id: k + '|' + i, k: k, i: i, n: n.trim(), q: q, u: u, fila: f });
      });
    });
    if (!lineas.length) return;
    est = { cod: cod, cuerpo: cuerpo, lineas: lineas, marcas: {}, nota: '', enviado: '', enviadoT: 0, fase: '', msg: '', msgTono: '', nodos: [], temporizador: 0, cerrado: false, red: false };
    leerBorrador();
    armar(cuerpo, tiendas);
    pintar();
    // En segundo plano: ¿la nube sabe recibir respuestas? ¿ya contestó antes?
    consultar(est, 0);
  }

  // ───────── lo marcado se guarda en este teléfono (por si se va la señal o se cierra la página) ─────────
  function clave() { return 'aramo_resp_' + est.cod; }
  function leerBorrador() {
    try {
      var b = JSON.parse(localStorage.getItem(clave()) || 'null');
      if (b && b.v === 1) { est.marcas = b.m || {}; est.nota = String(b.nota || '').slice(0, 200); }
    } catch (e) {}
  }
  function guardarBorrador() {
    var e = est; if (!e) return;
    clearTimeout(e.temporizador);
    e.temporizador = setTimeout(function () {
      try {
        var m = {}, hay = false;
        for (var k in e.marcas) { var x = e.marcas[k]; if (x && (x.no || x.m || x.p)) { m[k] = x; hay = true; } }
        if (hay || e.nota) localStorage.setItem('aramo_resp_' + e.cod, JSON.stringify({ v: 1, m: m, nota: e.nota }));
        else localStorage.removeItem('aramo_resp_' + e.cod);
      } catch (x) {}
    }, 250);
  }
  function borrarBorrador() { clearTimeout(est.temporizador); try { localStorage.removeItem(clave()); } catch (e) {} }

  // ───────── lo que se manda: solo los renglones que dicen algo ─────────
  function armarRespuesta() {
    var ls = [];
    est.lineas.forEach(function (l) {
      var m = est.marcas[l.id]; if (!m) return;
      var o = null, c, p;
      if (m.no) o = { e: 'no' };
      else {
        c = numero(m.m); p = numero(m.p); o = {};
        if (!isNaN(c) && c >= 0 && (isNaN(l.q) || c < l.q)) { if (c === 0) o.e = 'no'; else { o.e = 'menos'; o.m = c; } }
        if (o.e !== 'no' && !isNaN(p) && p > 0 && p <= 10000000) o.p = p;
        if (!o.e && !o.p) o = null;
      }
      if (!o) return;
      o.k = l.k; o.i = l.i; o.n = l.n.slice(0, 120); o.q = isNaN(l.q) ? null : l.q; o.u = l.u.slice(0, 30);
      ls.push(o);
    });
    var no = 0, menos = 0, precios = 0;
    ls.forEach(function (o) { if (o.e === 'no') no++; else if (o.e === 'menos') menos++; if (o.p) precios++; });
    var nota = est.nota.trim().slice(0, 200);
    return { r: { v: 1, todo: !no && !menos, lineas: ls, nota: nota }, no: no, menos: menos, precios: precios, nota: !!nota };
  }
  function firma(a) { return JSON.stringify([a.r.lineas.map(function (o) { return [o.k, o.i, o.e || '', o.m || 0, o.p || 0]; }), a.r.nota]); }

  // ───────── la pantalla ─────────
  function armar(cuerpo, tiendas) {
    var tarjeta = el('section', 'su-r-card ca-t-azul');
    tarjeta.setAttribute('role', 'status');
    tarjeta.innerHTML = '<span class="ca-ico ca-ico--suave su-r-ico" aria-hidden="true"></span><div class="su-r-tx"><b class="su-r-t"></b><small class="su-r-s"></small></div>';
    cuerpo.insertBefore(tarjeta, tiendas[0]);
    est.nodos.push(tarjeta); est.tarjeta = tarjeta;

    est.lineas.forEach(function (l) {
      var f = el('div', 'su-r-fila');
      var no = txt('button', 'su-r-no', 'No tengo'); no.type = 'button'; no.setAttribute('aria-pressed', 'false'); no.setAttribute('aria-label', 'No tengo ' + l.n);
      var mas = txt('button', 'su-r-mas', 'Menos o precio'); mas.type = 'button'; mas.setAttribute('aria-expanded', 'false'); mas.setAttribute('aria-label', 'Tengo menos o precio de hoy de ' + l.n);
      var pn = el('div', 'su-r-panel'); pn.hidden = true;
      var uTxt = l.u ? esc(l.u) : '';
      pn.innerHTML =
        '<label class="su-r-campo"><span>Cuánto tengo</span><span class="su-r-in"><input type="text" inputmode="decimal" autocomplete="off" data-c="m" maxlength="9" aria-label="Cuánto tengo de ' + esc(l.n) + '"' + (isNaN(l.q) ? '' : ' placeholder="Menos de ' + esc(cant(l.q)) + '"') + '>' + (uTxt ? '<i>' + uTxt + '</i>' : '') + '</span><em class="su-r-err" hidden></em></label>' +
        '<label class="su-r-campo"><span>Precio de hoy</span><span class="su-r-in"><b>₡</b><input type="text" inputmode="decimal" autocomplete="off" data-c="p" maxlength="9" aria-label="Precio de hoy de ' + esc(l.n) + '">' + (uTxt ? '<i>por ' + uTxt + '</i>' : '') + '</span></label>' +
        '<button type="button" class="su-r-listo">Listo</button>';
      // un renglón por producto: «Cambiar» muestra las dos opciones (24 dic 2026: pantallas más simples)
      var ab = txt('button', 'su-r-abrir', 'Cambiar'); ab.type = 'button'; ab.setAttribute('aria-expanded', 'false'); ab.setAttribute('aria-label', 'Cambiar algo de ' + l.n + ': no tengo, menos o precio');
      ab.addEventListener('click', function () { l.abierta = !l.abierta; if (!l.abierta) pn.hidden = true; pintarFila(l); if (l.abierta) no.focus(); });
      l.abrir = ab;
      l.fila.classList.add('su-r-lin'); l.fila.appendChild(ab); est.nodos.push(ab); f.appendChild(no); f.appendChild(mas); f.appendChild(pn);
      l.fila.appendChild(f);
      l.no = no; l.mas = mas; l.panel = pn; l.err = pn.querySelector('.su-r-err');
      est.nodos.push(f);
      no.addEventListener('click', function () {
        var m = est.marcas[l.id] || (est.marcas[l.id] = { no: false, m: '', p: '' });
        m.no = !m.no; if (m.no) pn.hidden = true;
        cambio();
      });
      mas.addEventListener('click', function () {
        var m = est.marcas[l.id]; if (m && m.no) { m.no = false; cambio(); }
        pn.hidden = !pn.hidden;
        pintarFila(l);
        if (!pn.hidden) { var i0 = pn.querySelector('input'); if (i0) i0.focus(); }
      });
      pn.querySelector('.su-r-listo').addEventListener('click', function () { pn.hidden = true; pintarFila(l); mas.focus(); });
      [].forEach.call(pn.querySelectorAll('input'), function (inp) {
        inp.addEventListener('input', function () {
          var m = est.marcas[l.id] || (est.marcas[l.id] = { no: false, m: '', p: '' });
          m[inp.getAttribute('data-c')] = inp.value;
          cambio();
        });
      });
    });

    var nota = el('section', 'su-r-nota');
    nota.innerHTML = '<label for="su-r-nota-t"><b>¿Querés avisar algo?</b><small>Es opcional. Una nota corta para ARAMO.</small></label>' +
      '<textarea id="su-r-nota-t" rows="2" maxlength="200" placeholder="Ej.: mañana tengo más tomate"></textarea>';
    var gracias = cuerpo.querySelector('.gracias');
    if (gracias) cuerpo.insertBefore(nota, gracias); else cuerpo.appendChild(nota);
    est.nodos.push(nota);
    var ta = nota.querySelector('textarea'); ta.value = est.nota;
    ta.addEventListener('input', function () { est.nota = ta.value; cambio(); });

    var barra = el('div', 'su-r-barra');
    barra.innerHTML = '<div class="su-r-barra-in"><p class="su-r-resumen"></p><p class="su-r-msg" role="status" aria-live="polite"></p></div>';
    var bt = el('button', 'btn su-r-enviar'); bt.type = 'button';
    barra.firstChild.appendChild(bt);
    cuerpo.appendChild(barra);
    est.nodos.push(barra); est.barra = barra; est.boton = bt;
    bt.addEventListener('click', enviar);
    D.body.classList.add('su-r-activo');
    // lo que estaba guardado en este teléfono vuelve a su sitio
    est.lineas.forEach(function (l) {
      var m = est.marcas[l.id]; if (!m) return;
      var is = l.panel.querySelectorAll('input'); is[0].value = m.m || ''; is[1].value = m.p || '';
      if ((m.m || m.p) && !m.no) l.panel.hidden = false;
    });
  }
  function cambio() {
    if (est.fase === 'fallo' || est.fase === 'listo') { est.fase = ''; est.msg = ''; est.red = false; }
    guardarBorrador();
    pintar();
  }

  function pintarFila(l) {
    var m = est.marcas[l.id] || {}, c = numero(m.m), p = numero(m.p);
    var cOk = !m.no && !isNaN(c) && c >= 0 && (isNaN(l.q) || c < l.q), pOk = !m.no && !isNaN(p) && p > 0;
    var mal = !m.no && !!m.m && !isNaN(c) && !isNaN(l.q) && c >= l.q;
    l.fila.classList.toggle('su-r-es-no', !!m.no);
    l.fila.classList.toggle('su-r-es-cambio', !m.no && (cOk || pOk));
    // con algo marcado se quedan a la vista: así el proveedor ve de un vistazo qué cambió
    var dice = !!(m.no || m.m || m.p), ab = !!(l.abierta || dice || !l.panel.hidden);
    l.fila.classList.toggle('su-r-ab', ab); l.fila.classList.toggle('su-r-dice', dice);
    l.abrir.setAttribute('aria-expanded', ab ? 'true' : 'false'); l.abrir.textContent = ab ? 'Cerrar' : 'Cambiar';
    l.no.setAttribute('aria-pressed', m.no ? 'true' : 'false');
    l.mas.setAttribute('aria-expanded', l.panel.hidden ? 'false' : 'true');
    var partes = [];
    if (cOk) partes.push(c === 0 ? 'No tengo' : 'Tengo ' + cant(c));
    if (pOk) partes.push(colones(p));
    l.mas.textContent = (!m.no && partes.length && l.panel.hidden) ? partes.join(' · ') : 'Menos o precio';
    l.mas.classList.toggle('su-r-puesto', !m.no && partes.length > 0);
    l.err.hidden = !mal;
    if (mal) l.err.textContent = 'Tiene que ser menos de ' + cant(l.q) + '.';
  }

  function pintar() {
    if (!est || est.cerrado) return;
    est.lineas.forEach(pintarFila);
    var a = armarRespuesta(), f = firma(a), hayMarcas = a.r.lineas.length > 0 || a.nota;
    var enviada = est.enviado !== '', cambios = f !== est.enviado;
    // Arriba: cómo va la respuesta
    var tono = 'ca-t-azul', ic = 'mensaje', tit, sub;
    if (enviada && !cambios) { tono = 'ca-t-verde'; ic = 'ok'; tit = 'Respuesta enviada' + (est.enviadoT ? ' · ' + hora(est.enviadoT) : ''); sub = 'ARAMO ya la ve. Si algo cambia, corregila y volvé a enviar.'; }
    else if (enviada) { tono = 'ca-t-ambar'; ic = 'nota'; tit = 'Tenés cambios sin enviar'; sub = 'Tocá «Enviar corrección» abajo para que ARAMO los vea.'; }
    else { tit = '¿Tenés todo lo que pedimos?'; sub = '¿Falta algo o cambió el precio? Tocá «Cambiar» en ese producto. Si no, solo enviá.'; }
    est.tarjeta.className = 'su-r-card ' + tono;
    est.tarjeta.querySelector('.su-r-ico').innerHTML = ico(ic, 24);
    var tt = est.tarjeta.querySelector('.su-r-t'); tt.textContent = tit; if (enviada && !cambios && est.enviadoT) { tt.textContent = 'Respuesta enviada '; var hh = D.createElement('span'); hh.className = 'su-r-h'; hh.textContent = '\u00b7 ' + hora(est.enviadoT); tt.appendChild(hh); }
    est.tarjeta.querySelector('.su-r-s').textContent = sub;
    // Abajo: resumen, aviso y el botón
    var partes = [];
    if (a.no) partes.push(a.no + ' no tengo');
    if (a.menos) partes.push(a.menos + ' con menos');
    if (a.precios) partes.push(a.precios + (a.precios === 1 ? ' precio' : ' precios'));
    if (a.nota) partes.push('con nota');
    est.barra.querySelector('.su-r-resumen').textContent = partes.length ? partes.join(' · ') : 'Tengo todo lo que pidieron';
    var msg = est.msg, tonoMsg = est.msgTono;
    if (!msg && navigator.onLine === false) { msg = 'Sin internet. Podés marcar ahora y enviar cuando vuelva la señal.'; tonoMsg = 'aviso'; }
    var pm = est.barra.querySelector('.su-r-msg');
    pm.textContent = msg || ''; pm.className = 'su-r-msg' + (msg ? ' su-r-msg--' + (tonoMsg || 'aviso') : '');
    var b = est.boton, lab, dis = false;
    if (est.fase === 'enviando') { lab = 'Enviando…'; dis = true; }
    else if (est.fase === 'fallo') lab = 'Intentar de nuevo';
    else if (enviada && !cambios) { lab = 'Respuesta enviada'; dis = true; }
    else if (enviada) lab = 'Enviar corrección';
    else lab = hayMarcas ? 'Enviar respuesta' : 'Tengo todo · Enviar respuesta';
    b.innerHTML = ((enviada && !cambios && est.fase !== 'enviando') ? ico('ok', 22) : ico('enviar', 22)) + '<span></span>';
    b.lastChild.textContent = lab;
    b.setAttribute('aria-disabled', dis ? 'true' : 'false');
    b.classList.toggle('su-r-hecho', enviada && !cambios);
    est.a = a; est.f = f;
  }

  // ───────── enviar ─────────
  function enviar() {
    var e = est;
    if (!e || e.cerrado || e.fase === 'enviando') return;
    var a = e.a || armarRespuesta(), f = firma(a);
    if (e.enviado !== '' && f === e.enviado && e.fase !== 'fallo') return;   // nada nuevo que mandar
    e.fase = 'enviando'; e.msg = ''; e.red = false; pintar();
    rpc('pedido_enlace_responder', { p_codigo: e.cod, p_respuesta: a.r }).then(function (r) {
      if (e !== est || e.cerrado) return;
      var c = r.cuerpo || {};
      if (r.ok && c.ok) {
        e.enviado = f; e.enviadoT = +c.t || Date.now(); e.fase = 'listo'; e.msg = 'Listo, ARAMO ya recibió tu respuesta.'; e.msgTono = 'ok';
        borrarBorrador();
      } else if (noInstalado(r)) {
        e.fase = 'fallo'; e.msg = 'Por ahora no se pueden recibir respuestas por aquí. Avisale a ARAMO por WhatsApp.'; e.msgTono = 'aviso';
      } else if (r.ok && c.motivo === 'tope') {
        e.fase = 'fallo'; e.msg = 'Ya mandaste muchas correcciones. Avisale a ARAMO por WhatsApp.'; e.msgTono = 'aviso';
      } else if (r.ok && c.motivo === 'codigo') {
        e.fase = 'fallo'; e.msg = 'Este enlace ya no sirve. Pedile a ARAMO que te lo mande otra vez.'; e.msgTono = 'aviso';
      } else {
        e.fase = 'fallo'; e.msg = 'No se pudo enviar. Probá de nuevo en un momento. Lo que marcaste sigue aquí.'; e.msgTono = 'aviso';
      }
      if (e.fase === 'fallo') guardarBorrador();
      pintar();
    }, function () {
      if (e !== est || e.cerrado) return;
      e.fase = 'fallo'; e.red = true; e.msg = 'No hay internet. Lo que marcaste sigue aquí: tocá «Intentar de nuevo» cuando tengas señal.'; e.msgTono = 'aviso';
      guardarBorrador(); pintar();
    });
  }
  window.addEventListener('online', function () { if (est && !est.cerrado) { if (est.fase === 'fallo' && est.red) enviar(); else pintar(); } });
  window.addEventListener('offline', function () { if (est && !est.cerrado) pintar(); });

  // ───────── lo que ya había contestado (y si la nube sabe recibir respuestas) ─────────
  function quitar(e) {
    e.cerrado = true;
    e.nodos.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    e.lineas.forEach(function (l) { ['su-r-es-no', 'su-r-es-cambio', 'su-r-lin', 'su-r-ab', 'su-r-dice'].forEach(function (c) { l.fila.classList.remove(c); }); });
    D.body.classList.remove('su-r-activo');
  }
  function consultar(e, intento) {
    rpc('pedido_enlace_respuesta_ver', { p_codigo: e.cod }).then(function (r) {
      if (e !== est || e.cerrado || !e.cuerpo.isConnected) return;
      var c = r.cuerpo;
      if (noInstalado(r)) { quitar(e); return; }                   // el SQL no está pegado: la página queda como siempre
      if (r.ok && c && c.ok === false) { quitar(e); return; }       // el código no existe: no hay a quién contestar
      if (r.ok && c && c.ok && c.r && typeof c.r === 'object') cargar(e, c);
    }, function () { if (intento < 1) setTimeout(function () { if (e === est && !e.cerrado) consultar(e, 1); }, 1500); });
  }
  function cargar(e, c) {
    var hayBorrador = !!e.nota, k;
    for (k in e.marcas) { var x = e.marcas[k]; if (x && (x.no || x.m || x.p)) hayBorrador = true; }
    var mapa = {}, marcas = {};
    (c.r.lineas || []).forEach(function (o) { mapa[o.k + '|' + o.i] = o; });
    e.lineas.forEach(function (l) {
      var o = mapa[l.id]; if (!o || String(o.n || '') !== l.n.slice(0, 120)) return;
      marcas[l.id] = { no: o.e === 'no', m: (o.e === 'menos' && o.m != null) ? String(o.m).replace('.', ',') : '', p: o.p ? String(o.p) : '' };
    });
    var borrador = { marcas: e.marcas, nota: e.nota };
    // lo que ya mandó queda como «enviado»; si en este teléfono había algo sin enviar, eso se respeta
    e.marcas = marcas; e.nota = String(c.r.nota || '').slice(0, 200);
    e.enviado = firma(armarRespuesta()); e.enviadoT = +c.t || 0;
    if (hayBorrador) { e.marcas = borrador.marcas; e.nota = borrador.nota; }
    e.lineas.forEach(function (l) {
      var m = e.marcas[l.id] || {}, is = l.panel.querySelectorAll('input');
      is[0].value = m.m || ''; is[1].value = m.p || '';
      l.panel.hidden = true;
    });
    var ta = e.cuerpo.querySelector('#su-r-nota-t'); if (ta) ta.value = e.nota;
    pintar();
  }

  // ───────── cuándo armarlo: cada vez que la página pinta un pedido ─────────
  function revisar() {
    var c = cont.querySelector('.cuerpo');
    if (!c) { if (est && !est.cuerpo.isConnected) { est.cerrado = true; est = null; D.body.classList.remove('su-r-activo'); } return; }
    if (c.querySelector('.tienda .lin')) activar(c);
  }
  Calma.listo(function () {
    revisar();
    if (window.MutationObserver) new MutationObserver(revisar).observe(cont, { childList: true });
  });
})();
