// calma-pos.js — «Calma» · ARAMO POS computadora (pos/index.html).
// Solo se carga con el interruptor prendido, en: pos/index.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (solo pone cosas NUEVAS: no toca nada del programa ni de pos-web.js):
//   1) pone en <html> data-ca-suc="moravia|angeles" para que el CSS pinte con el color de la tienda
//   2) crea el botón «Pantalla» (data-calma="pantalla") que abre la hoja de letra grande y diseño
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

  window.Calma.listo(function () {
    ponerTienda();
    boton();
    // la tienda se escoge un instante después de abrir: se vuelve a leer unos segundos
    var n = 0, t = setInterval(function () { ponerTienda(); if (++n > 40 || tienda()) clearInterval(t); }, 500);
  });
})();
