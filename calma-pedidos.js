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
    '🎁': 'regalo', '📍': 'ubicacion', '🚚': 'camion', '🍃': 'hoja', '🥇': 'premio', '🥈': 'premio', '🥉': 'premio', '🌱': 'semilla',
    '🌿': 'brote', '🌳': 'arbol', '🔌': 'nube', '🚶': 'persona', '🤖': 'rayo', '👁': 'ojo', '🙈': 'ojo', '🚫': 'cerrar', '⬇': 'bajar',
    '📷': 'foto', '🎉': 'brillo', '🔗': 'compartir', '💡': 'info', '🗺': 'ubicacion', '🔒': 'candado', '👋': 'persona', '🛒': 'carrito',
    '✓': 'ok', '✔': 'ok', '✕': 'cerrar', '✖': 'cerrar', '↩︎': 'deshacer', '↩': 'deshacer', '‹': 'atras', '›': 'siguiente', '↵': 'siguiente',
    '⌫': 'retroceso', '⋯': 'mas', '＋': 'mas', '▾': 'bajar', '🏠': 'tienda', '🧺': 'canasta', '🧑‍🌾': 'persona', '📡': 'nube', '📋': 'copiar', '👀': 'ojo',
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
        var ent = sh.querySelector('[data-mo="entregar"]'), ok = sh.querySelector('.mo-tiq ~ [data-mo="cerrar"]'), dos = sh.querySelector('.mo-tiq ~ .mo-btns');
        pie = d.createElement('div'); pie.className = 'ca-fijo';
        if (dos) {                                    // «Imprimir» y «Enviar» van en el pie, a la mano
          var fila = d.createElement('div'); fila.className = 'ca-fijo-2';
          while (dos.firstChild) { if (dos.firstChild.nodeType === 1) fila.appendChild(dos.firstChild); else dos.removeChild(dos.firstChild); }
          dos.remove(); pie.appendChild(fila);
          var wa = fila.querySelector('[data-mo="wa-tiq"]');
          if (wa) { wa.setAttribute('aria-label', 'Enviar al cliente'); for (var n = wa.lastChild; n; n = n.previousSibling) { if (n.nodeType === 3 && /Enviar al cliente/.test(n.nodeValue)) { n.nodeValue = n.nodeValue.replace('Enviar al cliente', 'Enviar'); break; } } }
        }
        if (ent) { pie.appendChild(ent); if (ok) { var q = d.createElement('div'); q.className = 'ca-fijo-q'; q.appendChild(aQuieto(ok)); pie.appendChild(q); } }
        else if (ok) { ok.className = 'mo-btn p'; ok.removeAttribute('style'); pie.appendChild(ok); }
        if (!pie.firstChild) pie = null;
      } else if (sh.querySelector('#moPin')) {
        // Código de retiro: el teclado es la acción; abajo quedan «Volver» y «Entregar sin código»
        var bt = sh.querySelector('.mo-btns');
        if (bt) { pie = d.createElement('div'); pie.className = 'ca-fijo'; var g = d.createElement('div'); g.className = 'ca-fijo-2 pe-pin'; while (bt.firstChild) g.appendChild(bt.firstChild); bt.remove(); pie.appendChild(g); }
      } else {
        for (var i = 0; i < PRIMARIOS.length && !pie; i++) {
          var b = sh.querySelector('[data-mo="' + PRIMARIOS[i] + '"]'); if (!b) continue;
          pie = d.createElement('div'); pie.className = 'ca-fijo'; b.removeAttribute('style'); pie.appendChild(b);
          if (PRIMARIOS[i] === 'pk-listo') {          // «Ver pedido» e «Imprimir lista» quedan como enlaces debajo
            var q2 = d.createElement('div'); q2.className = 'ca-fijo-q';
            var vv = sh.querySelector('[data-mo="pk-volver"]'); if (vv) q2.appendChild(aQuieto(vv));
            var imp = sh.querySelector('[data-mo="imprimir"]'), lis = sh.querySelector('.pk-lista');   // «Imprimir lista» se va al final de la lista: el pie queda más bajo
            if (imp && lis) { var w = d.createElement('div'); w.className = 'pe-pk-imp'; w.appendChild(aQuieto(imp)); lis.appendChild(w); }
            var vac = sh.querySelector('.pk-panel > .mo-btns'); if (vac && !vac.children.length) vac.remove();
            pie.appendChild(q2);
          }
        }
      }
      if (pie) sh.appendChild(pie);
    }

    // ── 6 · revisión: Pesar, código de retiro, cobro ──
    var corrigiendo = false, tkAbierto = false;
    sh.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-mo="pk-fila"]') && sh.querySelector('.pk.pe-todo')) corrigiendo = true;   // tocar un renglón con todo pesado = querer corregir
      var tg = t.closest('.pe-tk-sum');
      if (tg) { tkAbierto = !tkAbierto; var tk0 = tg.closest('.mo-ticket'); if (tk0) tk0.classList.toggle('pe-plegado', !tkAbierto); tg.setAttribute('aria-expanded', String(tkAbierto)); }
    }, true);
    d.addEventListener('keydown', function (e) { if (sh.querySelector('.pk.pe-todo') && /^[0-9.,]$/.test(e.key)) corrigiendo = true; }, true);

    function pesar() {
      var pk = sh.querySelector('.pk');
      if (!pk || !sh.classList.contains('ancho')) { corrigiendo = false; return; }
      var k = sh.querySelector(':scope > .mo-kick');
      if (k && !k.getAttribute('data-pe')) {
        var m = /Pesar en caja\s*·\s*([^·]+?)\s*·\s*([^·]+?)\s*(?:·|$)/.exec(k.textContent);
        if (m) {
          k.setAttribute('title', k.textContent.trim()); k.setAttribute('data-pe', '1'); k.textContent = '';
          k.appendChild(aIcono('balanza'));
          var sp = d.createElement('span'); sp.textContent = 'Pesar · ' + m[2].split(/\s+/).slice(0, 2).join(' '); k.appendChild(sp);
        }
      }
      var filas = pk.querySelectorAll('.pk-fila'), todo = filas.length > 0;
      filas.forEach(function (f) { if (!f.classList.contains('ok') && !f.classList.contains('no')) todo = false; });
      if (!todo) corrigiendo = false; else if (sh.querySelector('.pk-pantalla.escribiendo')) corrigiendo = true;
      pk.classList.toggle('pe-todo', todo && !corrigiendo);
      var l = sh.querySelector('[data-mo="pk-listo"]'); if (l) l.classList.toggle('pe-falta', /Terminar/.test(l.textContent));
    }
    function pin() {
      if (!$('moPin')) return;
      var h = sh.querySelector('.mo-h'), k = sh.querySelector('.mo-kick');
      if (h && k && !h.getAttribute('data-pe')) {
        var m = /^(\S+)\s·\s(.+)$/.exec(h.textContent.trim());
        if (m) { h.setAttribute('data-pe', '1'); h.textContent = m[2]; k.textContent = k.textContent.trim() + ' · ' + m[1]; }
      }
    }
    function mapa() {
      sh.querySelectorAll('.mo-mapa').forEach(function (m) {            // el mapa del Uber espera detrás de «Ver el mapa»
        if (!m.parentNode || m.parentNode.classList.contains('pe-mapa-d')) return;
        var dt = d.createElement('details'), sm = d.createElement('summary'); dt.className = 'pe-mapa-d'; sm.textContent = 'Ver el mapa';
        m.parentNode.insertBefore(dt, m); dt.appendChild(sm); dt.appendChild(m);
      });
    }
    function cobro() {
      var b = sh.querySelector('[data-mo="cobrar-ok"]');
      if (b && b.lastChild && b.lastChild.nodeType === 3 && /·\s*vuelto/.test(b.lastChild.nodeValue)) b.lastChild.nodeValue = b.lastChild.nodeValue.replace(/\s*·\s*vuelto.*$/, '');   // el vuelto ya está en su tarjeta
      var tk = sh.querySelector('.mo-ticket');
      if (!tk || !sh.querySelector('.mo-metodos')) return;
      if (!tk.querySelector('.pe-tk-sum')) {
        var n = tk.querySelectorAll('.l:not(.t)').length, bt = d.createElement('button');
        bt.type = 'button'; bt.className = 'pe-tk-sum'; bt.setAttribute('aria-expanded', String(tkAbierto));
        var sp = d.createElement('span'); sp.textContent = 'Ver el detalle (' + n + ')'; bt.appendChild(sp); bt.appendChild(aIcono('bajar'));
        tk.insertBefore(bt, tk.firstChild); tk.classList.toggle('pe-plegado', !tkAbierto);
      }
      if (!sh.querySelector('.pe-cob-izq')) {                      // en compu: recibo a la izquierda, cobro a la derecha
        var kids = Array.prototype.slice.call(sh.children), a = null;
        for (var i = 0; i < kids.length; i++) if (kids[i].classList.contains('mo-kick')) { a = i; break; }
        var z = kids.indexOf(tk);
        if (a !== null && z > a) {
          var izq = d.createElement('div'), der = d.createElement('div'); izq.className = 'pe-cob-izq'; der.className = 'pe-cob-der';
          sh.insertBefore(izq, kids[a]); sh.insertBefore(der, kids[a]);
          for (var j = a; j <= z; j++) izq.appendChild(kids[j]);
          for (var j2 = z + 1; j2 < kids.length; j2++) if (!kids[j2].classList.contains('ca-fijo')) der.appendChild(kids[j2]);
        }
      }
    }

    // ── 7 · tercera revisión: ayuda técnica plegada y filas de cobros ──
    function ayuda() {                                                    // «Cuenta de personal»: el texto técnico va detrás de una ayuda
      sh.querySelectorAll('.mo-s').forEach(function (s) {
        if (s.getAttribute('data-pe') || !s.querySelector('code')) return;
        s.setAttribute('data-pe', '1');
        var dt = d.createElement('details'), sm = d.createElement('summary');
        dt.className = 'pe-ayuda'; sm.textContent = 'Ayuda para quien configura';
        s.parentNode.insertBefore(dt, s); dt.appendChild(sm); dt.appendChild(s);
      });
    }
    function filasCobro() {                                               // «hora · A-XXXX Nombre» pasa a nombre arriba y hora · id en gris abajo
      d.querySelectorAll('#mostrador .mo-cobrable[data-mo="cobrar"] > span:first-child, #moSheet .mo-cobrable[data-mo="ver-tiq"] > span:first-child, #moSheet .mo-cobrable[data-mo="cobrar"] > span:first-child').forEach(function (sp) {
        if (sp.getAttribute('data-pe')) return;
        var b = sp.querySelector('b'); if (!b || sp.children.length !== 1) { sp.setAttribute('data-pe', '1'); return; }
        var antes = '', nombre = '', n, hit = false;
        for (n = sp.firstChild; n; n = n.nextSibling) { if (n === b) { hit = true; continue; } if (n.nodeType === 3) { if (hit) nombre += n.nodeValue; else antes += n.nodeValue; } }
        nombre = nombre.trim(); if (!nombre) { sp.setAttribute('data-pe', '1'); return; }
        var ref = b.textContent;
        sp.setAttribute('data-pe', '1'); sp.textContent = '';
        var a = d.createElement('span'); a.className = 'pe-cb-n'; a.textContent = nombre;
        var c = d.createElement('small'); c.className = 'pe-cb-r'; c.textContent = (antes.replace(/[\s·]+$/, '') ? antes.replace(/[\s·]+$/, '') + ' · ' : '') + ref;
        sp.appendChild(a); sp.appendChild(c);
      });
    }

    rotulo(); herramientas(); recorrer(mo);
    var ocupado = false;
    var obs = new MutationObserver(function (L) {
      if (ocupado) return; ocupado = true;
      try {
        L.forEach(function (r) {
          r.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) { var el = n.nodeType === 1 ? n : n.parentNode; if (el && el.closest && el.closest('#mostrador,#moSheet,#moToast,#moLight')) recorrer(n); } });
        });
        rotulo(); herramientas(); pin(); cobro(); mapa(); ayuda(); filasCobro(); fijar(); pesar();
        obs.takeRecords();                      // lo que acabo de mover yo no cuenta
      } finally { ocupado = false; }
    });
    obs.observe(d.body, { childList: true, subtree: true });
    pin(); cobro(); mapa(); ayuda(); filasCobro(); fijar(); pesar(); recorrer(sh);
  });
})();
