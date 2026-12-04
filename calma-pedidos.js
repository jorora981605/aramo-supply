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

  // ── Emoji de interfaz → ícono de trazo (nombres de calma.css: --ca-i-<nombre>) ──
  var EMO = {
    '🧾': 'recibo', '🏷': 'precio', '👥': 'clientes', '🔄': 'reiniciar', '📖': 'libro', '💳': 'tarjeta', '📣': 'compartir', '🧪': 'probar',
    '✨': 'brillo', '📊': 'grafico', '🔐': 'candado', '🛎': 'aviso', '🔔': 'aviso', '🔕': 'aviso-off', '😟': 'alerta', '📞': 'telefono',
    '💬': 'mensaje', '🚗': 'moto', '🛵': 'moto', '🛍': 'bolsa', '🔎': 'buscar', '📲': 'sinpe', '🖨': 'imprimir', '🔁': 'repetir',
    '⚖': 'balanza', '📱': 'telefono', '✏': 'editar', '📝': 'nota', '✅': 'ok', '⚠': 'alerta', '💵': 'efectivo', '🔀': 'repetir',
    '🎁': 'regalo', '📍': 'ubicacion', '🚚': 'camion', '🍃': 'hoja', '🥇': 'premio', '🥈': 'premio', '🥉': 'premio', '🌱': 'hoja',
    '🌿': 'hoja', '🌳': 'hoja', '🔌': 'nube', '🚶': 'persona', '🤖': 'rayo', '👁': 'ojo', '🙈': 'ojo', '🚫': 'cerrar', '⬇': 'bajar',
    '📷': 'foto', '🎉': 'brillo', '🔗': 'compartir', '💡': 'info', '🗺': 'ubicacion', '🔒': 'candado', '👋': 'persona', '🛒': 'carrito',
    '✓': 'ok', '✔': 'ok', '✕': 'cerrar', '✖': 'cerrar', '↩︎': 'deshacer', '↩': 'deshacer', '‹': 'atras', '›': 'siguiente', '↵': 'siguiente',
    '⌫': 'retroceso', '⋯': 'mas', '＋': 'mas', '▾': 'bajar', '🏠': 'tienda', '🧺': 'canasta', '📡': 'nube', '📋': 'copiar', '👀': 'ojo',
    '🔊': 'aviso', '💸': 'efectivo', '👤': 'persona', '🟠': 'mensaje', '⏱': 'reloj', '⏰': 'reloj', '📅': 'fecha', '🔥': 'rayo', '📥': 'buzon',
    '👑': 'premio', '📦': 'paquete', '🌐': 'nube', '🤝': 'persona', '🧯': 'alerta', '📈': 'sube', '🔝': 'sube'
  };
  var RE = new RegExp('(' + Object.keys(EMO).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')[\\uFE0E\\uFE0F]?', 'g');
  // Sitios donde el ícono ya lo dibuja el CSS (o donde el texto es contenido): no se tocan
  var SALTAR = '.mo-herr button > b,.mo-top .bk b,.mo-x,.mo-ck,.mo-calma .ok,.mo-drop b,.pp-banda-e,.pp-banda i,.mo-alarma .e,.mo-activar > span:first-child,' +
    '.mo-hit b,.mo-av,.mo-comp-img,pre,textarea,input,select,script,style,.pe-ico,.mo-pad button,.pk-pad button,.mo-pin';
  function aIcono(n) { var i = d.createElement('i'); i.className = 'pe-ico'; i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--i', 'var(--ca-i-' + n + ')'); return i; }
  function tocarTexto(t) {
    if (!t.nodeValue || !RE.test(t.nodeValue)) { RE.lastIndex = 0; return; }
    RE.lastIndex = 0;
    var p = t.parentNode; if (!p || (p.closest && p.closest(SALTAR))) return;
    var s = t.nodeValue, frag = d.createDocumentFragment(), ult = 0, m;
    while ((m = RE.exec(s))) {
      if (m.index > ult) frag.appendChild(d.createTextNode(s.slice(ult, m.index)));
      frag.appendChild(aIcono(EMO[m[1]]));
      ult = m.index + m[0].length;
    }
    if (ult < s.length) frag.appendChild(d.createTextNode(s.slice(ult)));
    RE.lastIndex = 0;
    p.replaceChild(frag, t);
  }
  function recorrer(raiz) {
    if (raiz.nodeType === 3) { tocarTexto(raiz); return; }
    if (raiz.nodeType !== 1 || (raiz.closest && raiz.closest(SALTAR))) return;
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), L = [], n;
    while ((n = w.nextNode())) L.push(n);
    L.forEach(tocarTexto);
  }

  Calma.listo(function () {
    var mo = $('mostrador'), sh = $('moSheet');
    if (!mo || !sh) return;

    // ── 1 y 2 · la tienda y el rótulo de arriba ──
    function tiendaDe(txt) { return /ambas/i.test(txt) ? 'todas' : /ngeles/i.test(txt) ? 'angeles' : 'moravia'; }
    function rotulo() {
      var lg = $('moLugar'); if (!lg || lg.querySelector('b')) return;
      var t = (lg.textContent || '').trim(); if (!t) return;
      var p = t.split(' · '), tienda = p.length > 1 ? p.slice(1).join(' · ') : '';
      lg.textContent = '';
      var b = d.createElement('b'); b.textContent = p[0]; lg.appendChild(b);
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
        mas.insertAdjacentHTML('beforeend', '<button type="button" class="ca-t-verde" data-calma="pantalla"><b aria-hidden="true">·</b><span class="pe-tx">Pantalla<small>Letra grande y diseño de la app</small></span></button>');
      }
    }

    // ── 5 · la acción principal, fija al pie ──
    var PRIMARIOS = ['cobrar-ok', 'pk-listo', 'prod-ok', 'rec-ok', 'lealtad-ok', 'aj-ok', 'personal-entrar', 'pp-aj-guardar'];
    function aQuieto(b) { b.className = 'mo-q'; b.removeAttribute('style'); return b; }
    function fijar() {
      if (sh.querySelector('.mo-banda') || sh.querySelector('.ca-fijo')) return;
      var pie = null;
      // Tiquete: «Entregar con código» (o «Listo») es lo principal
      if (sh.querySelector('.mo-tiq')) {
        var ent = sh.querySelector('[data-mo="entregar"]'), ok = sh.querySelector('.mo-tiq ~ [data-mo="cerrar"]');
        if (ent) { pie = d.createElement('div'); pie.className = 'ca-fijo'; pie.appendChild(ent); if (ok) { var q = d.createElement('div'); q.className = 'ca-fijo-q'; q.appendChild(aQuieto(ok)); pie.appendChild(q); } }
        else if (ok) { ok.className = 'mo-btn p'; ok.removeAttribute('style'); pie = d.createElement('div'); pie.className = 'ca-fijo'; pie.appendChild(ok); }
      } else if (sh.querySelector('#moPin')) {
        // Código de retiro: el teclado es la acción; abajo quedan «Volver» y «Entregar sin código»
        var bt = sh.querySelector('.mo-btns');
        if (bt) { pie = d.createElement('div'); pie.className = 'ca-fijo'; var g = d.createElement('div'); g.className = 'ca-fijo-2'; while (bt.firstChild) g.appendChild(bt.firstChild); bt.remove(); pie.appendChild(g); }
      } else {
        for (var i = 0; i < PRIMARIOS.length && !pie; i++) {
          var b = sh.querySelector('[data-mo="' + PRIMARIOS[i] + '"]'); if (!b) continue;
          pie = d.createElement('div'); pie.className = 'ca-fijo'; b.removeAttribute('style'); pie.appendChild(b);
          if (PRIMARIOS[i] === 'pk-listo') {          // «Ver pedido» e «Imprimir lista» quedan como enlaces debajo
            var q2 = d.createElement('div'); q2.className = 'ca-fijo-q';
            ['pk-volver', 'imprimir'].forEach(function (k) { var x = sh.querySelector('[data-mo="' + k + '"]'); if (x) q2.appendChild(aQuieto(x)); });
            var vac = sh.querySelector('.pk-panel > .mo-btns'); if (vac && !vac.children.length) vac.remove();
            pie.appendChild(q2);
          }
        }
      }
      if (pie) sh.appendChild(pie);
    }

    rotulo(); herramientas(); recorrer(mo);
    var ocupado = false;
    var obs = new MutationObserver(function (L) {
      if (ocupado) return; ocupado = true;
      try {
        L.forEach(function (r) {
          r.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) { var el = n.nodeType === 1 ? n : n.parentNode; if (el && el.closest && el.closest('#mostrador,#moSheet,#moToast,#moLight')) recorrer(n); } });
        });
        rotulo(); herramientas(); fijar();
        obs.takeRecords();                      // lo que acabo de mover yo no cuenta
      } finally { ocupado = false; }
    });
    obs.observe(d.body, { childList: true, subtree: true });
    fijar(); recorrer(sh);
  });
})();
