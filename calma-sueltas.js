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
