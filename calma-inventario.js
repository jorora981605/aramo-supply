// calma-inventario.js — «Calma» · Inventario: pedido a proveedores, productos y precios, Ambos (APP.html).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Lo que hace (nada de esto toca la lógica, los datos ni la nube):
//   1 · Cambia los emojis de los CONTROLES (💵 💳 📖 🧾 ⚠️ 📝…) por íconos de trazo. Los dibujos de los PRODUCTOS no se tocan,
//       ni el texto de los mensajes de WhatsApp.
//   2 · Pone en «Config» la entrada «Pantalla» (letra grande y diseño de la app).
(function () {
  'use strict';
  if (!window.Calma) return;

  // emoji de control → nombre del ícono (los de iconos.js y los de calma.js)
  var MAPA = {
    '💵': 'efectivo', '💳': 'tarjeta', '📱': 'sinpe', '🧾': 'recibo', '📖': 'ojo', '🚚': 'camion', '📈': 'grafico', '📊': 'grafico',
    '🕒': 'reloj', '📝': 'nota', '🛒': 'carrito', '⚠': 'alerta', '✅': 'ok', '💬': 'mensaje', '📋': 'lista', '🧹': 'borrar',
    '✨': 'brillo', '❓': 'ayuda', '🔍': 'buscar', '🔎': 'buscar', '📅': 'fecha', '📥': 'descargar', '⬇': 'descargar', '🏠': 'moravia',
    '📍': 'angeles', '✏': 'editar', '🏪': 'tienda', '📶': 'sinNube', '➕': 'mas', '🗑': 'borrar'
  };
  var CLAVES = Object.keys(MAPA);
  var JUNTAS = CLAVES.join('|');
  var RE_PARTIR = new RegExp('((?:' + JUNTAS + ')\uFE0F?)', 'g');
  var RE_HAY = new RegExp('(?:' + JUNTAS + ')');
  var RE_LIMPIO = new RegExp('(?:' + JUNTAS + ')\\uFE0F?\\s*', 'g');
  // lo que NO se toca: dibujos de productos, mensajes que se mandan, campos y avisos que ya se resuelven con CSS
  var SALTAR = '.sx-chip,.sx-e,.prod-tile-emoji,.xs-emoji,.ci-e,.pv-prod-e,.xc-msg,#prevTxt,.status-badge,.prod-tile-check,.prod-tile-note,.xc-big,' +
    'pre,textarea,input,select,script,style,svg,.ca-in-ic,.price-result > span[style],#pmEmoji,.pd-hist-row';

  function saltar(n) {
    var e = n.nodeType === 1 ? n : n.parentElement;
    return !e || !!(e.closest && e.closest(SALTAR));
  }
  function cambiarTexto(t) {
    if (!t.nodeValue || !RE_HAY.test(t.nodeValue) || saltar(t) || !t.parentNode) return;
    var partes = t.nodeValue.split(RE_PARTIR), frag = document.createDocumentFragment();
    // split con grupo devuelve [texto, emoji, texto, emoji, texto…]
    for (var i = 0; i < partes.length; i++) {
      var p = partes[i];
      if (i % 2 === 1) {
        var s = document.createElement('span');
        s.className = 'ca-in-ic'; s.setAttribute('aria-hidden', 'true'); s.setAttribute('data-n', MAPA[p.replace(/️/g, '')] || '');
        // el emoji original queda escondido (para lectores y pruebas): el texto de la pantalla no cambia
        s.innerHTML = Calma.icono(MAPA[p.replace(/️/g, '')] || 'info', { t: 20 }) + '<span class="ca-in-txt">' + p + '</span>';
        frag.appendChild(s);
      } else if (p) {
        frag.appendChild(document.createTextNode(p));
      }
    }
    t.parentNode.replaceChild(frag, t);
  }
  function limpiarCampos(raiz) {
    var lista = (raiz.matches('[placeholder]') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll('[placeholder]')));
    lista.forEach(function (c) {
      var p = c.getAttribute('placeholder') || '';
      if (RE_HAY.test(p)) c.setAttribute('placeholder', p.replace(RE_LIMPIO, '').replace(/^\s+/, ''));
    });
  }
  function pasar(raiz) {
    if (!raiz) return;
    if (raiz.nodeType === 3) { cambiarTexto(raiz); return; }
    if (raiz.nodeType !== 1) return;
    limpiarCampos(raiz);
    if (saltar(raiz)) return;
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), lista = [], n;
    while ((n = w.nextNode())) lista.push(n);
    lista.forEach(cambiarTexto);
  }

  // ── La entrada «Pantalla» en Config ──
  function ponerPantalla() {
    var sec = document.querySelector('#view-config .sec');
    if (!sec || sec.querySelector('[data-calma="pantalla"]')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ca-in-pantalla'; b.setAttribute('data-calma', 'pantalla');
    b.innerHTML = '<span class="ca-ico ca-ico--suave ca-t-verde">' + Calma.icono('letra', { t: 24 }) + '</span>' +
      '<span class="ca-fila-t"><b>Pantalla</b><small>Letra grande y diseño de la app</small></span>' + Calma.icono('siguiente', { t: 22 });
    sec.appendChild(b);
  }

  // ── Las ventanas de siempre: X arriba y los botones de abajo en una barra fija ──
  function arreglarModal(m) {
    if (!m || m.getAttribute('data-ca-in')) return;
    m.setAttribute('data-ca-in', '1');
    var ov = m.closest('.overlay');
    if (ov && ov.classList.contains('xp-ov')) return;   // la ficha de cantidad y «uno por uno» ya traen su X y su pie
    // los botones del final (Listo, Cerrar, Guardar…) juntos en una barra pegada al fondo
    var hijos = [].slice.call(m.children), fin = [];
    for (var i = hijos.length - 1; i >= 0; i--) { if (hijos[i].classList.contains('btn')) fin.unshift(hijos[i]); else break; }
    if (fin.length) {
      var pie = document.createElement('div');
      pie.className = 'ca-in-pie' + (fin.length > 1 ? ' ca-in-pie--dos' : '');
      m.insertBefore(pie, fin[0]);
      fin.forEach(function (b) { b.removeAttribute('style'); pie.appendChild(b); });
    }
    // la X: cierra igual que tocar afuera de la ventana
    if (ov) {
      var w = document.createElement('div'); w.className = 'ca-in-xw';
      var x = document.createElement('button'); x.type = 'button'; x.className = 'ca-in-x'; x.setAttribute('aria-label', 'Cerrar');
      x.innerHTML = Calma.icono('cerrar', { t: 22 });
      x.addEventListener('click', function () { ov.click(); });
      w.appendChild(x);
      var h = m.querySelector('.modal-handle');
      m.insertBefore(w, h ? h.nextSibling : m.firstChild);
    }
  }
  function modales(raiz) {
    (raiz || document).querySelectorAll('.overlay > .modal').forEach(arreglarModal);
  }

  // ── Pedido: «Más» abre «Todo en 1 mensaje» y «Lista a contactos» (la fila queda a un toque) ──
  function ponerMas() {
    var body = document.getElementById('pedidoBody');
    if (!body) return;
    body.querySelectorAll('.pdx-acc2').forEach(function (a) {
      if (a.previousElementSibling && a.previousElementSibling.classList.contains('ca-in-mas')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ca-in-mas'; b.setAttribute('aria-label', 'Más opciones para enviar'); b.setAttribute('aria-expanded', body.classList.contains('ca-in-mas-on') ? 'true' : 'false');
      b.innerHTML = Calma.icono('menu', { t: 24 });
      a.parentNode.insertBefore(b, a);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca-in-mas');
    if (!b) return;
    var body = document.getElementById('pedidoBody');
    var on = body.classList.toggle('ca-in-mas-on');
    body.querySelectorAll('.ca-in-mas').forEach(function (x) { x.setAttribute('aria-expanded', on ? 'true' : 'false'); });
  });

  // los íconos que ya estaban puestos (por si algún repintado los dejó sin nombre)
  function rotular(raiz) {
    [].slice.call((raiz.querySelectorAll ? raiz.querySelectorAll('.ca-in-ic:not([data-n])') : [])).forEach(function (s) {
      var x = s.querySelector('.ca-in-txt'); var e = x ? x.textContent.replace(/️/g, '') : '';
      if (MAPA[e]) s.setAttribute('data-n', MAPA[e]);
    });
  }

  // ── Cierre: cada pago en su renglón (sin el punto medio que los pegaba) ──
  function limpiarPagos(raiz) {
    var lista = (raiz.matches && raiz.matches('.ci-td-p') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll ? raiz.querySelectorAll('.ci-td-p') : []));
    lista.forEach(function (el) {
      [].slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && /\s*·\s*$/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/\s*·\s*$/, '');
      });
    });
  }

  // ── «sin precio» (voz baja) y el texto del enlace de lectura (más corto) ──
  function marcas(raiz) {
    var l = (raiz.matches && raiz.matches('.pv-venta b') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll ? raiz.querySelectorAll('.pv-venta b') : []));
    l.forEach(function (b) { if (/^sin precio$/i.test((b.textContent || '').trim())) b.classList.add('ca-in-sp'); });
    var ps = document.getElementById('provSearch');
    if (ps && ps.getAttribute('placeholder') === 'Buscar producto…') ps.setAttribute('placeholder', 'Buscar');
    var s = raiz.querySelector ? raiz.querySelector('.leido-cfg-t small') : null;
    if (s && /^Al final del WhatsApp va un enlace/.test(s.textContent)) s.textContent = 'Cuando lo abren, te aviso con la hora.';
  }

  Calma.listo(function () {
    ponerPantalla();
    marcas(document.body);
    rotular(document.body);
    limpiarPagos(document.body);
    modales();
    ponerMas();
    pasar(document.body);
    var cola = [], pendiente = false;
    function soltar() {
      pendiente = false;
      var l = cola; cola = [];
      l.forEach(function (n) { if (n.isConnected) { pasar(n); if (n.nodeType === 1) { rotular(n); limpiarPagos(n); modales(n); marcas(n); } else if (n.parentElement) limpiarPagos(n.parentElement); } });
      ponerMas();
    }
    new MutationObserver(function (rs) {
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i];
        if (r.type === 'characterData') cola.push(r.target);
        else for (var j = 0; j < r.addedNodes.length; j++) cola.push(r.addedNodes[j]);
      }
      if (cola.length && !pendiente) { pendiente = true; requestAnimationFrame(soltar); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
