// calma.js — ARAMO «Calma» (diseño de prueba · 2026-12).
// SOLO se carga con el interruptor prendido (lo decide el pedacito "Calma" del <head> de cada página).
// Con el interruptor apagado este archivo ni se baja: la app queda idéntica a la de siempre.
//
// Qué trae (window.Calma):
//   Calma.activa                → true (si este archivo corrió, el diseño nuevo está prendido)
//   Calma.icono('regalo',{t:22})→ igual que icono() de iconos.js, con íconos de más (lista en MAS)
//   Calma.pantalla()            → abre la hoja «Pantalla»: letra grande y volver al diseño de antes
//   Calma.hoja(título, html)    → una hoja sencilla que sirve en cualquier página · Calma.cerrar()
//   Calma.grande() / Calma.ponerGrande(sí)   → letra grande (solo teléfonos)
//   Calma.apagar()              → ya no hace nada (el diseño nuevo es para todos desde el 21 dic 2026)
//   Calma.listo(fn)             → corre fn cuando la página y los archivos de la app ya corrieron (usar SIEMPRE esto
//                                 en calma-<área>.js: estos archivos corren antes que los de la app)
//   Calma.colorBarra([color])   → pone la barra del teléfono del color del fondo (o del que se pase)
(function () {
  'use strict';
  var d = document, h = d.documentElement;
  function lee(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function pon(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ── Íconos de más (trazados de Lucide, licencia ISC). Se suman a los de iconos.js sin pisar ninguno. ──
  var MAS = {
    regalo: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    corazon: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    persona: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    ubicacion: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    brillo: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
    bolsa: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    carrito: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    huella: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
    pan: '<path d="M5 11.5c-1.7-.5-3-2-3-3.9C2 5.1 4.2 3 7 3h10c2.8 0 5 2.1 5 4.6 0 1.9-1.3 3.4-3 3.9V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 7.5V10"/><path d="M12 7.5V10"/><path d="M15 7.5V10"/>',
    repetir: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    escudo: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    letra: '<path d="M21 14h-5"/><path d="M16 16v-3.5a2.5 2.5 0 0 1 5 0V16"/><path d="M4.5 13h6"/><path d="m3 16 4.5-9 4.5 9"/>',
    moto: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    billetera: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    sube: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    huevo: '<path d="M12 22c6.23-.05 7.87-5.57 7.5-10-.36-4.34-3.95-9.96-7.5-10-3.55.04-7.14 5.66-7.5 10-.37 4.43 1.27 9.95 7.5 10z"/>',
    manzana: '<path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/>',
    sonrisa: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
    rayo: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    cubiertos: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    premio: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
    foto: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    ayuda: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    paquete: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    historial: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>'
  };
  function iconos() { var P = window.ARAMO_ICONOS || (window.ARAMO_ICONOS = {}); for (var k in MAS) if (!P[k]) P[k] = MAS[k]; return P; }
  function icono(nombre, o) {
    o = o || {};
    var P = iconos(), t = o.t || 20, c = o.clase ? ' ' + o.clase : '';
    return '<svg class="ic' + c + '" width="' + t + '" height="' + t + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[nombre] || '') + '</svg>';
  }

  // ── Letra grande: el teléfono se comporta como uno un poco más angosto y todo crece parejo ──
  function esTel() { return Math.min(screen.width, screen.height) < 700; }
  function grande() { return lee('aramo_grande') === '1'; }
  function ajustarVista() {
    if (!grande() || !esTel()) return;
    var m = d.querySelector('meta[name=viewport]'); if (!m) return;
    var a = Math.min(screen.width, screen.height), l = Math.max(screen.width, screen.height), o = (screen.orientation || {}).type || '';
    var ancho = Math.max(320, Math.round((/landscape/.test(o) ? l : a) / 1.15));
    var c = m.getAttribute('content') || '';
    c = /width=[\w-]+/.test(c) ? c.replace(/width=[\w-]+/, 'width=' + ancho) : 'width=' + ancho + (c ? ',' + c : '');
    m.setAttribute('content', c.replace(/,\s*(initial|maximum|minimum)-scale=[\d.]+/g, ''));
    h.classList.add('grande');
  }
  try { (screen.orientation || window).addEventListener(screen.orientation ? 'change' : 'orientationchange', ajustarVista); } catch (e) {}

  function recargar() { try { location.reload(); } catch (e) {} }
  function ponerGrande(si) { pon('aramo_grande', si ? '1' : '0'); recargar(); }
  function apagar() {}   // 21 dic 2026: el diseño nuevo es para todos; ya no hay forma de apagarlo en un aparato

  // ── Una hoja sencilla, propia, que sirve en cualquier página ──
  var H = null, V = null, antes = null, alCerrar = null;
  function cerrar() {
    if (!H) return;
    var hh = H, vv = V; H = V = null;
    hh.classList.remove('open'); vv.classList.remove('open');
    d.removeEventListener('keydown', tecla, true);
    setTimeout(function () { hh.remove(); vv.remove(); }, 360);
    try { if (antes && antes.focus) antes.focus(); } catch (e) {}
    antes = null;
    var f = alCerrar; alCerrar = null; if (f) try { f(); } catch (e) {}
  }
  function tecla(e) {
    if (e.key === 'Escape') { e.stopPropagation(); cerrar(); return; }
    if (e.key !== 'Tab' || !H) return;
    var f = H.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'); if (!f.length) return;
    var p = f[0], u = f[f.length - 1];
    if (e.shiftKey && d.activeElement === p) { e.preventDefault(); u.focus(); }
    else if (!e.shiftKey && d.activeElement === u) { e.preventDefault(); p.focus(); }
  }
  // hoja(título, html, {alCerrar, clase}) → devuelve el elemento de la hoja (para poner sus botones)
  function hoja(titulo, html, o) {
    o = o || {};
    if (H) cerrar();
    antes = d.activeElement; alCerrar = o.alCerrar || null;
    V = d.createElement('div'); V.className = 'ca-velo';
    H = d.createElement('div'); H.className = 'ca-hoja' + (o.clase ? ' ' + o.clase : '');
    H.setAttribute('role', 'dialog'); H.setAttribute('aria-modal', 'true'); H.setAttribute('aria-label', titulo); H.tabIndex = -1;
    H.innerHTML = '<div class="ca-hoja-cab"><h2>' + esc(titulo) + '</h2><button type="button" class="ca-redondo" data-ca="cerrar" aria-label="Cerrar" title="Cerrar">' + icono('cerrar', { t: 22 }) + '</button></div>' +
      '<div class="ca-hoja-cuerpo">' + html + '</div>';
    d.body.appendChild(V); d.body.appendChild(H);
    V.addEventListener('click', cerrar);
    H.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ca="cerrar"]'); if (b) cerrar(); });
    d.addEventListener('keydown', tecla, true);
    var hh = H, vv = V;
    requestAnimationFrame(function () { requestAnimationFrame(function () { hh.classList.add('open'); vv.classList.add('open'); }); });
    setTimeout(function () { try { hh.focus({ preventScroll: true }); } catch (e) {} }, 60);
    return H;
  }

  // ── La hoja «Pantalla»: letra grande y volver al diseño de antes ──
  function pantalla() {
    var g = grande();
    var el = hoja('Pantalla',
      '<div class="ca-lista ca-lista--junta">' +
        (esTel() ? '<div class="ca-ajuste"><span class="ca-ico ca-ico--suave ca-t-verde">' + icono('letra', { t: 24 }) + '</span>' +
          '<span class="ca-ajuste-t"><b>Letra grande</b><small>Todo se ve más grande y más fácil de leer.</small></span>' +
          '<button type="button" class="ca-llave" role="switch" aria-checked="' + g + '" aria-label="Letra grande" data-ca="grande"></button></div>' : '') +
        (esTel() ? '' : '<div class="ca-ajuste"><span class="ca-ajuste-t"><b>Letra grande</b><small>Solo hace falta en el teléfono.</small></span></div>') +
      '</div>' +
      '<p class="ca-hoja-pie">Al cambiar algo, la app se vuelve a abrir sola.</p>');
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ca]'); if (!b) return;
      var que = b.getAttribute('data-ca');
      if (que === 'grande') { b.setAttribute('aria-checked', String(!g)); setTimeout(function () { ponerGrande(!g); }, 220); }
    });
    return el;
  }

  // listo(fn): corre fn cuando la página Y los archivos de la app ya corrieron. Este archivo va con "defer" en el <head>,
  // o sea que corre ANTES que los de la app (que están al final): por eso se espera a DOMContentLoaded y un instante más.
  var armada = d.readyState === 'complete', cola = [];
  function soltar() { if (armada) return; armada = true; var c = cola; cola = []; c.forEach(function (f) { try { f(); } catch (e) { setTimeout(function () { throw e; }, 0); } }); }
  if (!armada) { d.addEventListener('DOMContentLoaded', function () { setTimeout(soltar, 0); }); window.addEventListener('load', soltar); }
  function listo(fn) { if (armada) { try { fn(); } catch (e) { setTimeout(function () { throw e; }, 0); } } else cola.push(fn); }
  function colorBarra(color) {
    try {
      var c = color || getComputedStyle(h).getPropertyValue('--ar-fondo').trim(); if (!c) return;
      var m = d.querySelector('meta[name="theme-color"]');
      if (!m) { m = d.createElement('meta'); m.setAttribute('name', 'theme-color'); d.head.appendChild(m); }
      m.setAttribute('content', c);
    } catch (e) {}
  }

  // ── EL DÍA DE TRABAJO (orden del dueño, 24 dic 2026: «toda la app debe funcionar al día») ──
  // Cada pantalla muestra lo de HOY. Lo de un día anterior queda guardado y, si no se terminó, avisa con máxima urgencia.
  // La tienda cierra a las 7 p. m.: un pedido hecho ayer DESPUÉS de esa hora cuenta como de hoy. (Las ventas de caja no usan
  // este corte: siguen siendo del día en que se cobraron.)
  var CORTE = 19;
  function fechaDe(ms) { var x = ms == null ? new Date() : new Date(ms); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function inicioDe(ms) { var x = ms == null ? new Date() : new Date(ms); x.setHours(0, 0, 0, 0); return x.getTime(); }
  var dia = {
    CORTE: CORTE,
    fecha: fechaDe,                                                        // 'AAAA-MM-DD' de un momento (o de ahora)
    inicio: inicioDe,                                                      // las 12 de la noche con que empezó ese día
    corteDeAyer: function (ms) { var x = new Date(inicioDe(ms)); x.setDate(x.getDate() - 1); x.setHours(CORTE, 0, 0, 0); return x.getTime(); },   // ayer a las 7 p. m.
    deHoy: function (t, ms) { return +t >= dia.corteDeAyer(ms); },         // ¿cuenta como de hoy? (de hoy, o de ayer después de las 7 p. m.)
    deAntes: function (t, ms) { return +t > 0 && +t < inicioDe(ms); }      // ¿entró antes de las 12 de la noche de hoy? (incluye lo de anoche)
  };

  // ── Aviso chiquito con un botón («Deshacer», «Sí hay»…) ── En las páginas de la app es el de siempre (AramoUI); los POS no lo traen: aquí va el mismo.
  var zonaAv = null, tAv = 0;
  function avisar(texto, o) {
    o = o || {};
    if (window.AramoUI && window.AramoUI.aviso) return window.AramoUI.aviso(texto, { tipo: 'ok', icono: false, ms: o.ms || 7000, deshacer: o.fn || null, textoDeshacer: o.txt });
    if (!zonaAv) { zonaAv = d.createElement('div'); zonaAv.className = 'ca-avi'; zonaAv.setAttribute('role', 'status'); zonaAv.setAttribute('aria-live', 'polite'); d.body.appendChild(zonaAv); }
    clearTimeout(tAv); zonaAv.innerHTML = '';
    var a = d.createElement('div'), s = d.createElement('span'); a.className = 'ca-avi-c' + (o.mal ? ' mal' : ''); s.textContent = texto; a.appendChild(s);
    var yo = { cerrar: function () { if (a.parentNode) a.parentNode.removeChild(a); } };
    if (o.fn) { var b = d.createElement('button'); b.type = 'button'; b.textContent = o.txt || 'Deshacer'; b.addEventListener('click', function (ev) { ev.stopPropagation(); yo.cerrar(); o.fn(); }); a.appendChild(b); }
    zonaAv.appendChild(a); tAv = setTimeout(yo.cerrar, o.ms || 7000);
    return yo;
  }

  // ── «No hay» / «Sí hay» de un toque (dueño, 24 dic 2026) ── La lista es una por tienda y vive en aramo-nube.js (AramoNube.noHay).
  // suc: 'moravia' | 'angeles' · x: {k} de La Feria, o {id,n} del POS o Inventario · no: true = no hay. Siempre dice la tienda y deja deshacer.
  var TIENDA = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  function noHay(suc, x, no, o) {
    var N = window.AramoNube; o = o || {};
    if (!N || !N.noHay || !TIENDA[suc]) return null;
    var antes = N.noHay.es(suc, x), que = (x.n || 'Ese producto') + (no ? ': no hay en ' : ': sí hay en ') + TIENDA[suc];
    var p = N.noHay.marcar(suc, x, no);
    avisar(que, { fn: antes === !!no ? null : function () { N.noHay.marcar(suc, x, antes); if (o.alDeshacer) o.alDeshacer(); } });
    if (p && p.then) p.then(function (subio) {
      var y = subio ? '' : N.noHay.espera(); if (!y) return;
      setTimeout(function () { avisar(que + (y === 'internet' ? '. Sin internet: a los demás les llega al volver' : '. Solo en este aparato: falta entrar con la cuenta del personal'), { ms: 6000, mal: true }); }, 1500);
    });
    return p;
  }

  window.Calma = {
    avisar: avisar, noHay: noHay,
    activa: true, icono: icono, iconos: iconos, esc: esc,
    dia: dia,
    hoja: hoja, cerrar: cerrar, pantalla: pantalla,
    grande: grande, ponerGrande: ponerGrande, apagar: apagar, esTel: esTel,
    listo: listo, colorBarra: colorBarra
  };
  // icono() para las páginas que no traen iconos.js, y los íconos de más para todas
  listo(function () { iconos(); if (!window.icono) window.icono = icono; });
  // cualquier cosa con data-calma="pantalla" abre la hoja «Pantalla» (así un área no ocupa JS propio)
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-calma="pantalla"]');
    if (b) { e.preventDefault(); pantalla(); }
  });
})();
