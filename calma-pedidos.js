// calma-pedidos.js — «Calma» · Pedidos de la tienda / Mostrador (APP.html?solo=pedidos).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (todo por encima, sin tocar puerta.js):
//   1 · Pone la tienda en <body data-pe-tienda="moravia|angeles|todas"> (lo lee el CSS para teñir el encabezado y el héroe).
//   2 · Parte el rótulo «Pedidos · Moravia» en dos renglones (nombre de pantalla + tienda).
//   3 · Les da su tono a los botones de herramientas y suma la entrada «Pantalla» en «Más».
//   4 · Cambia los emoji de la interfaz por íconos de trazo (los de comida son contenido y se quedan).
//   5 · Deja la acción principal FIJA al pie en Pesar, Cobro, código de retiro, Tiquete y las hojas con «Guardar».
// Todo se rehace solo cuando la app repinta (MutationObserver), sin bucles: lo que ya está listo se salta.
(function () {
  'use strict';
  if (!window.Calma) return;
  var d = document;
  function $(id) { return d.getElementById(id); }

  Calma.listo(function () {
    var mo = $('mostrador'), sh = $('moSheet');
    if (!mo || !sh) return;

    // ── 1 y 2 · la tienda y el rótulo de arriba ──
    function tiendaDe(txt) { return /ambas/i.test(txt) ? 'todas' : /ngeles/i.test(txt) ? 'angeles' : 'moravia'; }
    function rotulo() {
      var lg = $('moLugar'); if (!lg) return;
      if (lg.querySelector('b')) return;                       // ya está partido
      var t = (lg.textContent || '').trim(); if (!t) return;
      var p = t.split(' · '), tienda = p.length > 1 ? p.slice(1).join(' · ') : '';
      lg.textContent = '';
      var b = d.createElement('b'); b.textContent = p[0];
      lg.appendChild(b);
      if (tienda) { var s = d.createElement('small'); s.textContent = tienda; lg.appendChild(s); }
      d.body.setAttribute('data-pe-tienda', tiendaDe(t));
    }

    // ── 3 · herramientas ──
    var TONO = { caja: 'azul', vitrina: 'verde', clientes: 'morado', reiniciar: 'rojo', mas: 'grafito', recetario: 'tierra', ajustes: 'azul',
      compartir: 'indigo', prueba: 'grafito', promos: 'rosa', analitica: 'turquesa', personal: 'morado', pantalla: 'verde' };
    function herramientas() {
      mo.querySelectorAll('.mo-herr button[data-mo]').forEach(function (b) {
        var k = b.getAttribute('data-mo'); if (TONO[k] && !b.classList.contains('ca-t-' + TONO[k])) b.classList.add('ca-t-' + TONO[k]);
      });
      var mas = $('moMas');
      if (mas && !mas.querySelector('[data-calma="pantalla"]')) {
        mas.insertAdjacentHTML('beforeend', '<button type="button" class="ca-t-verde" data-calma="pantalla"><b aria-hidden="true">·</b>Pantalla</button>');
      }
    }

    rotulo(); herramientas();
    new MutationObserver(function () { rotulo(); }).observe($('moLugar') || mo, { childList: true, subtree: !!$('moLugar') ? false : true });
  });
})();
