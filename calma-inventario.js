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
        s.className = 'ca-in-ic'; s.setAttribute('aria-hidden', 'true');
        // el emoji original queda escondido (para lectores y pruebas): el texto de la pantalla no cambia
        s.innerHTML = Calma.icono(MAPA[p.replace(/️/g, '')] || 'info', { t: 20 }) + '<span class="ca-in-oculto">' + p + '</span>';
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
    sec.insertBefore(b, sec.firstChild);
  }

  Calma.listo(function () {
    ponerPantalla();
    pasar(document.body);
    var cola = [], pendiente = false;
    function soltar() {
      pendiente = false;
      var l = cola; cola = [];
      l.forEach(function (n) { if (n.isConnected) pasar(n); });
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
