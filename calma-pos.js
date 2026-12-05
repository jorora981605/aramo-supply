// calma-pos.js — «Calma» · ARAMO POS computadora (pos/index.html).
// Solo se carga con el interruptor prendido, en: pos/index.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (solo pone cosas NUEVAS: no toca nada del programa ni de pos-web.js):
//   1) pone en <html> data-ca-suc="moravia|angeles" para que el CSS pinte con el color de la tienda
//   2) crea el botón «Pantalla» (data-calma="pantalla") que abre la hoja de letra grande y diseño
//   3) marca con data-ca-e los textos que empiezan con un emoji de interfaz (recibo, lápiz, tuerca…) para que el CSS
//      cambie ese emoji por un ícono de trazo. Solo agrega atributos: nunca cambia el texto ni mueve nada del programa.
(function () {
  'use strict';
  var d = document, h = d.documentElement;

  function tienda() {
    var s = null;
    try { s = new URLSearchParams(location.search).get('suc'); } catch (e) {}
    if (!s) { try { s = sessionStorage.getItem('pos_suc'); } catch (e) {} }
    if (!s) { try { s = JSON.parse(localStorage.getItem('aramo_local')); } catch (e) {} }
    return s === 'moravia' || s === 'angeles' ? s : '';
  }
  function ponerTienda() { var s = tienda(); if (s) h.setAttribute('data-ca-suc', s); else h.removeAttribute('data-ca-suc'); }
  ponerTienda();

  function boton() {
    if (d.querySelector('.ca-po-pantalla')) return;
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'ca-po-pantalla'; b.setAttribute('data-calma', 'pantalla');
    b.setAttribute('aria-label', 'Pantalla: letra grande y diseño de la app');
    b.innerHTML = '<i>' + window.Calma.icono('pantalla', { t: 18 }) + '</i><span>Pantalla</span>';
    d.body.appendChild(b);
  }

  /* ---- emojis de interfaz → ícono ---- */
  var EMO = /^\s*((?:\p{Extended_Pictographic}|[✓✕✎⌂▶⬇])[️‍]*)+\s*/u;
  var ICONO = { '\u{1F4B0}': 'billetera', '\u{1F4B5}': 'efectivo', '\u{1F4B3}': 'tarjeta', '\u{1F4F1}': 'sinpe', '\u{1F500}': 'repetir',
    '\u{1F4D2}': 'libro', '\u{1F5D1}': 'borrar', '\u{1F50D}': 'buscar', '➕': 'mas', '\u{1F4CB}': 'lista', '\u{1F4CA}': 'grafico',
    '\u{1F4E6}': 'paquete', '\u{1F4E5}': 'bajar', '\u{1F4E4}': 'subir', '✏': 'editar', '✎': 'editar', '⚙': 'ajustes',
    '\u{1F9FE}': 'recibo', '\u{1F504}': 'actualizar', '\u{1F513}': 'candado', '\u{1F512}': 'candado', '\u{1F510}': 'candado',
    '\u{1F464}': 'persona', '\u{1F550}': 'reloj', '\u{1F4C5}': 'fecha', '\u{1F7E2}': 'ok', '⚖': 'balanza', '\u{1F9FA}': 'canasta',
    '☁': 'nube', '\u{1F440}': 'ojo', '\u{1F4BE}': 'descargar', '\u{1F3F7}': 'precio', '✅': 'ok', '✓': 'ok', '⚠': 'alerta',
    '\u{1F4B2}': 'precio', '\u{1F6F5}': 'moto', '\u{1F4F2}': 'telefono', '✕': 'cerrar', '❌': 'cerrar', '⭐': 'estrella',
    '\u{1F6D2}': 'carrito', '\u{1F465}': 'clientes', '\u{1F4C4}': 'hoja', 'ℹ': 'info', '\u{1F514}': 'aviso', '\u{1F4DD}': 'nota',
    '\u{1F3EA}': 'tienda', '\u{1F4CD}': 'ubicacion', '\u{1F5A5}': 'pantalla', '\u{1F534}': 'alerta', '⌂': 'inicio', '▶': 'siguiente',
    '⬇': 'bajar', '\u{1F4A1}': 'info', '\u{1F381}': 'regalo', '\u{1F517}': 'copiar' };
  // lugares donde el emoji es dato (foto del producto, categoría) o ya tiene su propio dibujo en el CSS
  var FUERA = '.product-card,.bm-tr,.sdrop-item,.ent-drop-item,.nav-icon,.logo-icon,.pm-modo-icon,.cart-empty-icon,.bm-search-icon,.search-icon,' +
    '.pw-logo,.pw-pill,.pp-boton,.cajero-card,.recharts-wrapper,.apertura-card > div:nth-child(1),.ca-po-pantalla,pre,textarea,select,option,input,script,style';

  function quitar(p) {
    p.removeAttribute('data-ca-e'); p.removeAttribute('data-ca-solo'); p.removeAttribute('data-ca-fx'); p.style.removeProperty('--ca-e-i');
  }
  function marcar(t) {
    var p = t.parentNode;
    if (!p || p.nodeType !== 1 || t.previousSibling) return;
    var txt = t.nodeValue, m = txt && EMO.exec(txt);
    if (!m) { if (p.hasAttribute('data-ca-e')) quitar(p); return; }
    if (p.closest(FUERA)) return;
    var resto = txt.slice(m[0].length) + p.textContent.slice(txt.length);
    var solo = !resto.trim() && p.tagName === 'BUTTON';
    if (!resto.trim() && !solo) return;                        // un emoji suelto que no es botón: es dato (foto), se deja
    var cs = getComputedStyle(p);
    if (/flex|grid/.test(cs.display)) { if (p.children.length) return; p.setAttribute('data-ca-fx', ''); }
    var clave = Array.from(m[0].replace(/[️‍\s]/g, ''))[0] || '';
    var nombre = ICONO[clave] || '';
    p.setAttribute('data-ca-e', nombre);
    if (nombre) p.style.setProperty('--ca-e-i', 'var(--ca-i-' + nombre + ')');
    if (solo) p.setAttribute('data-ca-solo', '');
  }
  function recorrer(n) {
    if (n.nodeType === 3) return marcar(n);
    if (n.nodeType !== 1) return;
    var w = d.createTreeWalker(n, 4, null), t;
    while ((t = w.nextNode())) marcar(t);
  }
  var cola = [], pendiente = false;
  function vaciar() {
    pendiente = false; var L = cola; cola = [];
    for (var i = 0; i < L.length; i++) if (L[i].isConnected) recorrer(L[i]);
  }
  function mirar() {
    recorrer(d.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') cola.push(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) cola.push(m.addedNodes[j]);
      }
      if (cola.length && !pendiente) { pendiente = true; (window.requestAnimationFrame || setTimeout)(vaciar, 30); }
    }).observe(d.body, { childList: true, subtree: true, characterData: true });
  }

  window.Calma.listo(function () {
    ponerTienda();
    boton();
    mirar();
    // la tienda se escoge un instante después de abrir: se vuelve a leer unos segundos
    var n = 0, t = setInterval(function () { ponerTienda(); if (++n > 40 || tienda()) clearInterval(t); }, 500);
  });
})();
