/* pos-entrada.js — Al POS se entra por la pantalla 1 de ARAMO (dueño, 24 dic 2026: «con solo que se inicie sesión desde la pantalla 1 ya todo
   queda registrado hacia ese usuario, no le debería de pedir más contraseñas»).
   Es lo PRIMERO que corre en los dos POS. Si alguien ya entró a ARAMO en esta pestaña (en esta tienda o en «Las dos»), no hace nada.
   Si el POS se abrió directo (desde su ícono o un enlace), va a la pantalla 1 con la tienda ya escogida; apenas dicen quién son, vuelve
   solo a este mismo POS (?volver=…, lo hace calma-aparato.js), con lo que se estaba abriendo (#pedidos=…).
   aramo_pos_directo en sessionStorage: solo para las pruebas automáticas (abre el POS sin sesión, con PIN). */
(function () {
  'use strict';
  try {
    if (/[?&]calma=0/.test(location.search) || sessionStorage.getItem('aramo_pos_directo')) return;
    var T = { moravia: 1, angeles: 1 }, q = null, s = new URLSearchParams(location.search).get('suc');
    try { q = JSON.parse(sessionStorage.getItem('aramo_quien_sesion') || 'null'); } catch (e) {}
    if (!T[s]) { s = q && T[q.k] ? q.k : sessionStorage.getItem('pos_suc'); }
    if (!T[s]) { try { s = JSON.parse(localStorage.getItem('aramo_local') || 'null'); } catch (e) { s = ''; } }
    if (!T[s]) s = '';
    if (q && q.nombre && s && (q.k === s || q.k === 'todas')) return;
    window.__aramoAEntrar = true;   // pos-web.js y pos-pedidos.js no arrancan: esta página ya se va
    document.documentElement.style.visibility = 'hidden';
    location.replace('../APP.html?volver=' + (/cobrar\.html/.test(location.pathname) ? 'celular' : 'compu') + (s ? '&suc=' + s : '') + (location.hash.length > 1 ? '&h=' + encodeURIComponent(location.hash.slice(1)) : ''));
  } catch (e) {}
})();
