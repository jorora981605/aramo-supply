// calma-pedidos.js — «Calma» · Pedidos de la tienda / Mostrador (APP.html?solo=pedidos).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (todo por encima, sin tocar puerta.js):
//   1 · Pone la tienda en <body data-pe-tienda="moravia|angeles|todas"> (lo lee el CSS para teñir el encabezado y el héroe).
//   2 · Parte el rótulo «Pedidos · Moravia» en dos renglones (nombre de pantalla + tienda).
//   3 · Les da su tono a los botones de herramientas y suma la entrada «Pantalla» en «Más».
//   4 · Cambia los emoji de la interfaz por íconos de trazo (los de comida son contenido y se quedan).
//   5 · Deja la acción principal FIJA al pie en Pesar, Cobro, código de retiro, Tiquete y las hojas con «Guardar».
//   6 · «Mandados del centro comercial»: si la nota del pedido trae ese bloque (lo arma La Feria), la hoja y Pesar lo muestran como una tarjeta
//       con un renglón por local y la lista de pedidos pone la ficha «Con mandados». El texto real de la nota no se toca (solo cómo se ve).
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
    '.mo-hit b,.pd-it > .e,.pz-prod > .e,.pz-cual > .e,.pz-op > .e,.mo-av,.mo-comp-img,pre,textarea,input,select,script,style,.pe-ico,.mo-pad button,.pk-pad button,.mo-pin';
  function aIcono(n) { var i = d.createElement('i'); i.className = 'pe-ico'; i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--i', 'var(--ca-i-' + n + ')'); return i; }
  function tocarTexto(t) {
    if (!t.nodeValue || !RE.test(t.nodeValue)) { RE.lastIndex = 0; return; }
    RE.lastIndex = 0;
    var p = t.parentNode; if (!p || (p.closest && p.closest(SALTAR))) return;
    var s = t.nodeValue, frag = d.createDocumentFragment(), ult = 0, m;
    while ((m = RE.exec(s))) {
      if (m.index > ult) frag.appendChild(d.createTextNode(s.slice(ult, m.index)));
      var ic = aIcono(EMO[m[1]]); ic.setAttribute('data-e', m[0]); frag.appendChild(ic);   // data-e: el emoji de origen (para releer la nota tal cual la escribió el cliente)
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


  // ── Mandados del centro comercial · leer el bloque que La Feria deja dentro de la nota ──
  // Misma lógica que Mand.leerBloque de calma-feria.js, más tolerante: sirve con saltos de línea y sin ellos (la nube los borra),
  // y aguanta que la nota venga cortada al final (300 letras). Lo que no se lee bien se muestra tal cual, como texto.
  var M_ENC = '[Mandados del centro comercial]';
  var M_PIE = 'Se pagan aparte, con la factura del local.';
  // Los locales (iguales a CENTRO de calma-feria.js): solo para el ícono y el tono. Un local que no esté aquí sale con ícono de bolsa.
  var M_LOCALES = [
    { nombre: 'Musmanni', que: 'pan', icono: 'pan', tono: 'ambar' },
    { nombre: 'VetSmart', que: 'mascotas', icono: 'huella', tono: 'turquesa' },
    { nombre: 'El Brujo', que: 'súper', icono: 'carrito', tono: 'morado' }
  ];
  function mNorm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function mLocal(nombre, que) {
    var n = mNorm(nombre), q = mNorm(que);
    for (var i = 0; i < M_LOCALES.length; i++) if (mNorm(M_LOCALES[i].nombre) === n) return M_LOCALES[i];
    for (var j = 0; j < M_LOCALES.length; j++) if (mNorm(M_LOCALES[j].que) === q) return M_LOCALES[j];
    return null;
  }
  // El final de un renglón puede venir con el encabezado del siguiente local cortado: «… - VetSm», «… - VetSmart (masc»
  function mColaCortada(cola) {
    var m = /\s-\s*$/.exec(cola);
    if (m) return { texto: cola.slice(0, m.index), resto: cola.slice(m.index).trim() };
    var ix = cola.lastIndexOf(' - '); if (ix < 0) return null;
    var frag = cola.slice(ix + 3), f = mNorm(frag), cortada = false;
    if (frag.length > 44 || frag.indexOf(':') >= 0) return null;
    if (frag.indexOf('(') >= 0 && frag.indexOf(')') < 0) cortada = true;                    // «Nombre (masc»
    else if (/^[^()]{1,40}\s\([^()]{1,24}\)$/.test(frag)) cortada = true;                    // «Nombre (mascotas)» sin los dos puntos
    else if (f.length >= 2 && frag.indexOf('(') < 0) for (var i = 0; i < M_LOCALES.length; i++) if (mNorm(M_LOCALES[i].nombre).indexOf(f) === 0) cortada = true;   // «Vet»
    return cortada ? { texto: cola.slice(0, ix).replace(/\s+$/, ''), resto: '- ' + frag } : null;
  }
  // → null si la nota no trae el bloque (o no se le lee ni un renglón). Si lo trae: { resto, filas:[{nombre,que,texto,tope}|{crudo}] }
  function leerMandados(nota) {
    var n = String(nota == null ? '' : nota), i = n.indexOf(M_ENC); if (i < 0) return null;
    var resto = n.slice(0, i).replace(/\s+$/, ''), t = n.slice(i + M_ENC.length), despues = '', j = t.lastIndexOf(M_PIE);
    var conPie = j >= 0;   // sin el pie, el último renglón pudo venir cortado: un «hasta ₡8» podría ser «₡8.000» a medias, así que no se parte
    if (j >= 0) { despues = t.slice(j + M_PIE.length).trim(); t = t.slice(0, j); }
    else for (var k = M_PIE.length - 1; k >= 2; k--) {                                       // el pie vino cortado: «… Se pagan apa»
      if (t.slice(-k) === M_PIE.slice(0, k) && (t.length === k || /\s/.test(t.charAt(t.length - k - 1)))) { t = t.slice(0, t.length - k); break; }
    }
    var re = /(?:^|\s)-\s([^()\n]{1,40}?)\s\(([^()\n]{1,24})\):(?=\s|$)/g, marcas = [], m, filas = [];
    while ((m = re.exec(t))) marcas.push({ ini: m.index, fin: re.lastIndex, nombre: m[1].trim(), que: m[2].trim() });
    var pre = t.slice(0, marcas.length ? marcas[0].ini : t.length).trim();
    if (pre) filas.push({ crudo: pre });
    marcas.forEach(function (x, q) {
      var cola = t.slice(x.fin, q + 1 < marcas.length ? marcas[q + 1].ini : t.length).replace(/^\s+|\s+$/g, ''), sobra = '';
      if (q + 1 === marcas.length) { var cc = mColaCortada(cola); if (cc) { cola = cc.texto; sobra = cc.resto; } }
      var h = (q + 1 === marcas.length && !conPie) ? null : cola.match(/^([\s\S]*?)\s·\s+hasta\s+(₡\d{1,3}(?:\.\d{3})*)\s*$/), texto = (h ? h[1] : cola).trim();
      if (texto) filas.push({ nombre: x.nombre, que: x.que, texto: texto, tope: h ? h[2] : '' });
      else filas.push({ crudo: (t.slice(x.ini, x.fin).trim() + ' ' + cola).trim() });
      if (sobra) filas.push({ crudo: sobra });
    });
    if (despues) filas.push({ crudo: despues });
    return filas.length ? { resto: resto, filas: filas } : null;
  }
  window.CalmaPedidosMandados = { leer: leerMandados };   // solo para las pruebas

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
    var PRIMARIOS = ['cobrar-ok', 'pk-listo', 'prod-ok', 'rec-ok', 'lealtad-ok', 'aj-ok', 'personal-entrar', 'cl-wa'];   // («Guardar promos» se queda dentro de su renglón)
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
          if (PRIMARIOS[i] === 'cobrar-ok') {         // «Entregar ahora al cliente» va pegado al botón, siempre a la vista
            var sw = sh.querySelector('#moEntregar'), sl = sw && sw.closest('label');
            if (sl) pie.insertBefore(sl, b);
          }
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

    // ── 8 · mandados del centro comercial: la nota se parte en «lo del cliente» y una tarjeta con un renglón por local ──
    function piezas(raiz) {                                               // los textos y los emoji ya vueltos ícono (data-e), en orden
      var L = [], w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function (n) {
        if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
        return n.classList.contains('pe-ico') && n.hasAttribute('data-e') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      } }), n;
      while ((n = w.nextNode())) L.push({ n: n, s: n.nodeType === 3 ? n.nodeValue : n.getAttribute('data-e') });
      return L;
    }
    function filaMandado(x) {
      if (x.crudo != null) return '<li class="pe-mand-fila pe-mand-crudo ca-t-grafito"><span class="ca-ico ca-ico--suave">' + Calma.icono('nota', { t: 22 }) + '</span><span class="pe-mand-t"><span>' + Calma.esc(x.crudo) + '</span></span></li>';
      var l = mLocal(x.nombre, x.que);
      return '<li class="pe-mand-fila ca-t-' + (l ? l.tono : 'grafito') + '"><span class="ca-ico ca-ico--suave">' + Calma.icono(l ? l.icono : 'bolsa', { t: 22 }) + '</span>' +
        '<span class="pe-mand-t"><b>' + Calma.esc(x.nombre) + '</b><span>' + Calma.esc(x.texto) + '</span>' + (x.tope ? '<em class="pe-mand-hasta">hasta ' + Calma.esc(x.tope) + '</em>' : '') + '</span></li>';
    }
    function tarjetaMandados(L) {
      var c = d.createElement('section'); c.className = 'pe-mand'; c.setAttribute('aria-label', 'Mandados del centro comercial');
      c.setAttribute('data-sig', JSON.stringify(L.filas));
      c.innerHTML = '<p class="pe-mand-sobre">Mandados del centro comercial</p><ul class="pe-mand-lista">' + L.filas.map(filaMandado).join('') + '</ul>' +
        '<p class="pe-mand-pie">' + Calma.icono('recibo', { t: 20 }) + '<span>Se cobran aparte, con la factura del local. No van en el total.</span></p>';
      return c;
    }
    // Parte el texto de «raiz» en el bloque de mandados: deja en su lugar solo lo que viene ANTES (lo del cliente, con sus emoji) y devuelve la tarjeta.
    function sacarMandados(raiz, quitarSiVacia) {
      var P = piezas(raiz), S = P.map(function (p) { return p.s; }).join(''), ix = S.indexOf(M_ENC);
      if (ix < 0) return null;
      var L = leerMandados(S.slice(ix)); if (!L) return null;
      var vacia = /📝\s*$/.test(S.slice(0, ix)), pos = 0, quedan = [];
      P.forEach(function (p) {
        var fin = pos + p.s.length;
        if (pos >= ix) { if (p.n.parentNode) p.n.parentNode.removeChild(p.n); }
        else { if (fin > ix) p.n.nodeValue = p.s.slice(0, ix - pos); quedan.push(p); }
        pos = fin;
      });
      for (var i = quedan.length - 1; i >= 0; i--) {                       // de atrás para adelante: lo que sobra después de la nota (espacios, «·», el 📝 de una nota vacía)
        var p = quedan[i];
        if (p.n.nodeType === 1) { if (vacia && p.s === '📝') { p.n.remove(); continue; } break; }
        var v = p.n.nodeValue.replace(vacia ? /\s*📝\s*$/ : /\s+$/, '');
        if (vacia) v = v.replace(/[\s·]+$/, '');
        p.n.nodeValue = v;
        if (!v) { p.n.parentNode.removeChild(p.n); continue; }
        break;
      }
      if (vacia && quitarSiVacia && !raiz.textContent.trim() && !raiz.querySelector('.pe-ico')) raiz.remove();
      return tarjetaMandados(L);
    }
    function poner(card, ref) {                                            // la tarjeta va justo después de «ref»; si ya hay una igual no se repite
      var sig = ref.nextElementSibling;
      if (sig && sig.classList.contains('pe-mand')) { if (sig.getAttribute('data-sig') === card.getAttribute('data-sig')) return; sig.remove(); }
      ref.insertAdjacentElement('afterend', card);
    }
    function mandados() {
      // 1 · la hoja del pedido: la nota está debajo del total, dentro del bloque de productos
      sh.querySelectorAll('.mo-blk > .mo-tot + .mo-s, .pd-nota-cli > .mo-s').forEach(function (nota) {
        if (nota.textContent.indexOf('[Mandados') < 0 && !/\[Mandados/.test(piezas(nota).map(function (p) { return p.s; }).join(''))) return;
        var blk = nota.parentNode, card = sacarMandados(nota, true);
        if (card) poner(card, blk);
      });
      // 2 · Pesar: la nota viaja al pie de la lista
      sh.querySelectorAll('.pk-pie').forEach(function (pie) {
        if (pie.textContent.indexOf('[Mandados') < 0) return;
        var card = sacarMandados(pie, false);
        if (card) poner(card, pie);
      });
      // 3 · la lista de pedidos: la ficha «Con mandados»
      var N = window.AramoNube;
      if (!N || !N.get) return;
      d.querySelectorAll('#mostrador .mo-card[data-id]').forEach(function (c) {
        if (c.getAttribute('data-pe-m')) return;
        var o = null; try { o = N.get(c.getAttribute('data-id')); } catch (e) {}
        var si = !!(o && typeof o.nota === 'string' && leerMandados(o.nota));
        c.setAttribute('data-pe-m', si ? '1' : '0');
        if (!si) return;
        var cuerpo = c.querySelector('.mo-card-i'); if (!cuerpo || cuerpo.querySelector('.pe-mand-chip')) return;
        var chip = d.createElement('span'); chip.className = 'pe-mand-chip ca-t-indigo';
        chip.innerHTML = Calma.icono('bolsa', { t: 18 }) + '<span>Con mandados</span>';
        var faltas = cuerpo.querySelector('.mo-faltas'); if (faltas) cuerpo.insertBefore(chip, faltas); else cuerpo.appendChild(chip);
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
        rotulo(); herramientas(); pin(); cobro(); mapa(); ayuda(); filasCobro(); mandados(); fijar(); pesar();
        obs.takeRecords();                      // lo que acabo de mover yo no cuenta
      } finally { ocupado = false; }
    });
    obs.observe(d.body, { childList: true, subtree: true });
    pin(); cobro(); mapa(); ayuda(); filasCobro(); recorrer(sh); mandados(); fijar(); pesar();
  });
})();


/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MENSAJES DE WHATSAPP PARA EL CLIENTE · todos los textos están aquí (2026-12-13)
   Cambiá las palabras entre comillas. Cada renglón es una línea del mensaje. Lo que va entre {llaves} se llena solo:
     {nombre} nombre de pila · {tienda} «ARAMO Moravia» / «LASR Los Ángeles» · {ref} número del pedido · {total} total en colones
     {entrega} «Lo recogés hoy a las 3:40 p. m.» o «Te lo llevamos …» · {hora} «hoy a las 3:40 p. m.» · {sinpe} cómo pagar por SINPE
     {motivo} por qué no se pudo · {envio_nota} « (incluye ₡1.750 del envío)» · {enlace} el enlace para seguir el pedido
   Si una {llave} no tiene dato (por ejemplo no hay SINPE que cobrar), ese renglón no sale. Sin emojis, de vos y cortos.
   Lo usan «Anotar pedido» y «Avisarle por WhatsApp» (los bloques de abajo).
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!window.Calma) return;
  var TEXTOS = {
    anotado: {
      titulo: 'Pedido anotado',
      texto: 'Hola {nombre}, te anotamos tu pedido {ref} en {tienda}.\nTotal aproximado: {total}. Te lo confirmamos cuando lo pesemos.\n{entrega}\nPodés ver cómo va aquí: {enlace}'
    },
    aceptado: {
      titulo: 'Ya aceptaste su pedido',
      texto: 'Hola {nombre}, de {tienda}: ya aceptamos tu pedido {ref} y lo estamos alistando.\n{entrega}\nPodés ver cómo va aquí: {enlace}'
    },
    cotizacion: {
      titulo: 'Ya le pesaste el pedido',
      texto: 'Hola {nombre}, de {tienda}: ya pesamos tu pedido {ref}.\nEl total es {total}{envio_nota}.\nRevisalo y confirmalo aquí: {enlace}'
    },
    listo_recoger: {
      titulo: 'Su pedido está listo para recoger',
      texto: 'Hola {nombre}, tu pedido {ref} ya está listo en {tienda}. Podés pasar a recogerlo.\nTotal: {total}.\n{sinpe}\nDetalle: {enlace}'
    },
    listo_domicilio: {
      titulo: 'Su pedido está listo',
      texto: 'Hola {nombre}, tu pedido {ref} ya está listo en {tienda} y en un rato sale hacia tu casa.\nTotal: {total}.\n{sinpe}\nDetalle: {enlace}'
    },
    camino: {
      titulo: 'Su pedido va en camino',
      texto: 'Hola {nombre}, tu pedido {ref} de {tienda} ya va en camino.\nPodés verlo aquí: {enlace}'
    },
    cancelado: {
      titulo: 'No se pudo hacer su pedido',
      texto: 'Hola {nombre}, de {tienda}: no pudimos preparar tu pedido {ref}.\nMotivo: {motivo}\nDisculpá la molestia. Si querés, escribinos y lo resolvemos.\n{enlace}'
    }
  };

  var N = function () { return window.AramoNube; };
  function dig(t) { return String(t || '').replace(/\D/g, '').replace(/^506(?=\d{8}$)/, ''); }
  function fmtTel(t) { var x = dig(t); return x.length === 8 ? x.slice(0, 4) + '-' + x.slice(4) : x; }
  function telOk(o) { return !!(o && o.cliente && dig(o.cliente.tel).length === 8); }
  function pila(nombre) {
    var p = String(nombre || '').trim().split(/\s+/)[0] || '';
    return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : '';
  }
  function tiendaDe(o) {
    var n = N(), t = n.tienda(), s = (t.sucursales || []).filter(function (x) { return x.k === o.sucursal; })[0] || {};
    return [s.n || t.nombre || 'ARAMO', s.zona || ''].join(' ').replace(/\s+/g, ' ').trim();
  }
  function cuando(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    var h = d.toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }), a = new Date(), b = new Date(d);
    a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
    var n = Math.round((b - a) / 864e5);
    return (n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'el ' + d.toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'long' })) + ' a las ' + h;
  }
  function llenar(pl, datos) {
    return pl.split('\n').map(function (l) {
      var vacio = false;
      var r = l.replace(/\{(\w+)\}/g, function (_, k) { var v = datos[k]; if (v == null || v === '') { vacio = true; return ''; } return v; });
      return vacio ? null : r;
    }).filter(function (l) { return l !== null; }).join('\n');
  }
  function datosDe(o) {
    var n = N(), env = o.retiro && o.retiro.envio, hora = o.retiro && o.retiro.at ? cuando(o.retiro.at) : '';
    var sinpe = '';
    if (o.pago && o.pago.metodo === 'sinpe' && o.pago.estado !== 'verificado' && !o.cobro) {
      var sp = n.sinpeDe(o.sucursal) || {}, num = fmtTel(sp.numero);
      if (num) sinpe = 'Pagás por SINPE Móvil al ' + num + (sp.nombre ? ' (' + sp.nombre + ')' : '') + ' con la descripción ' + o.ref + '.';
    }
    return {
      nombre: pila(o.cliente && o.cliente.nombre), tienda: tiendaDe(o), ref: o.ref, total: n.colones(n.totalDe(o)),
      hora: hora, entrega: hora ? (env ? 'Te lo llevamos ' : 'Lo recogés ') + hora + (/\.$/.test(hora) ? '' : '.') : '',
      sinpe: sinpe, motivo: String(o.motivo || (o.rechazo && o.rechazo.motivo) || '').trim(),
      envio_nota: env && +env.costo ? ' (incluye ' + n.colones(env.costo) + ' del envío)' : '',
      enlace: n.enlace('canasta.html', 'e', o)
    };
  }
  // Qué mensaje le toca a un pedido según cómo está AHORA (para el botón de la hoja)
  function tipoActual(o) {
    if (!o || o.prueba) return '';
    var n = N(), env = o.retiro && o.retiro.envio, fase = n.faseDe ? n.faseDe(o) : '';
    if (o.estado === 'cancelado') return 'cancelado';
    if (o.estado === 'nuevo') return o.anotado || (o.marketing && o.marketing.source === 'tienda') ? 'anotado' : '';
    if (o.estado === 'alistando') return fase === 'confirmacion' ? 'cotizacion' : 'aceptado';
    if (o.estado === 'listo') return fase === 'confirmacion' ? 'cotizacion' : env ? (env.uber ? 'camino' : 'listo_domicilio') : 'listo_recoger';
    return '';
  }
  function armar(tipo, o) {
    var t = TEXTOS[tipo]; if (!t || !o) return null;
    return llenar(t.texto, datosDe(o));
  }
  function abrirWA(o, texto, listo) {
    // primero se ve el número del cliente (se puede cambiar o poner otro); «listo» corre cuando de verdad se abre WhatsApp
    if (window.AramoWA) { window.AramoWA.mandar({ tel: o.cliente.tel, nombre: o.cliente.nombre, id: o.id, texto: texto, alMandar: listo }); return; }
    if (listo) listo();
    var url = N().wa(o.cliente.tel, texto), w = window.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (e) {} } else location.href = url;
  }
  window.CalmaPedidosMensajes = { TEXTOS: TEXTOS, armar: armar, tipoActual: tipoActual, telOk: telOk, abrirWA: abrirWA, pila: pila, fmtTel: fmtTel, dig: dig, tiendaDe: tiendaDe, cuando: cuando };
})();


/* ═══════════════════════════════════════════════════════════════════════════════════════════
   ANOTAR PEDIDO · el pedido de quien llama o escribe por WhatsApp (2026-12-13)
   Un botón «Anotar pedido» en el tablero abre una pantalla de tres pasos:
     1 · ¿De quién es? (nombre y teléfono; se puede escoger a alguien que ya pidió)
     2 · Los productos: La Feria de siempre en «modo tienda» (calma-anotar.html, dentro de un marco). Es el MISMO camino de los
         pedidos de los clientes (buscador, lista escrita, canasta, entrega, pago, AramoNube.crear y las reglas de la nube),
         pero en un aparato de mentira: nada del cliente anotado queda en este aparato y el pedido sale como de un invitado.
     3 · «Pedido anotado»: el botón para mandarle por WhatsApp su enlace de seguimiento (no se manda nada solo).
   El pedido queda marcado: o.anotado = {por, at, via} (calma-feria.js) y aquí se ve como «Anotado por la tienda».
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!window.Calma) return;
  var d = document, $ = function (id) { return d.getElementById(id); }, MSG = function () { return window.CalmaPedidosMensajes; };
  var esc = Calma.esc, ico = function (n, t) { return Calma.icono(n, { t: t || 22 }); };

  function anotado(o) { return !!(o && (o.anotado || (o.marketing && o.marketing.source === 'tienda'))); }
  function quien() {   // igual que quienAtiende() de puerta.js: «mauricio · Moravia», o «Pedidos Moravia» si no hay cuenta de personal
    var N = window.AramoNube, a = (N.authEstado && N.authEstado()) || {}, lg = $('moLugar'), zona = '';
    try { var zs = lg && lg.querySelector('small'); zona = (zs ? zs.textContent : (lg ? lg.textContent : '').replace(/^[^·]*·?/, '')).trim().replace(/^Ambas tiendas$/i, ''); } catch (e) {}
    var who = a.personal && a.email ? String(a.email).split('@')[0] : '';
    return who ? (who + (zona ? ' · ' + zona : '')) : ('Pedidos' + (zona ? ' ' + zona : ''));
  }
  function tiendaPantalla() { var t = d.body.getAttribute('data-pe-tienda'); return t === 'angeles' ? 'angeles' : t === 'todas' ? 'todas' : 'moravia'; }

  Calma.listo(function () {
    var N = window.AramoNube, mo = $('mostrador'), hoy = $('moHoy');
    if (!N || !mo || !hoy) return;

    /* ── la entrada, a la vista (no en «Más») ── */
    function entrada() {
      if ($('caAnEntrada')) return;
      var b = d.createElement('div'); b.id = 'caAnEntrada'; b.className = 'ca-an-entrada';
      b.innerHTML = '<button type="button" class="ca-an-btn ca-t-verde" data-calma-anotar="1"><span class="ca-ico ca-ico--suave">' + ico('mas', 24) + '</span>' +
        '<span class="ca-an-btn-t"><b>Anotar pedido</b><small>De quien llamó o escribió</small></span>' + ico('siguiente', 20) + '</button>';
      hoy.insertAdjacentElement('afterend', b);
    }
    entrada();

    /* ── clientes que ya pidieron (para no escribir de más) ── */
    var hist = null, histT = 0;
    function cargarHist() {
      if (hist && Date.now() - histT < 60000) return; histT = Date.now();
      try { N.historial().then(function (L) { hist = L; pintarSug(); }).catch(function () {}); } catch (e) {}
    }
    function clientes() {
      var m = {}, L = (hist || []).concat(N.lista());
      L.forEach(function (o) {
        if (!o || o.prueba || o.borrado || !o.cliente) return;
        var t = MSG().dig(o.cliente.tel); if (t.length !== 8) return;
        var c = m[t] || (m[t] = { tel: t, nombre: o.cliente.nombre, ult: o.created || '', peds: {} });
        c.peds[o.id] = o;
        if (Date.parse(o.created || 0) >= Date.parse(c.ult || 0)) { c.ult = o.created; c.nombre = o.cliente.nombre; }
      });
      return Object.keys(m).map(function (t) {
        var c = m[t], peds = Object.keys(c.peds).map(function (k) { return c.peds[k]; }), cu = null;
        try { cu = N.cuentaCliente(peds); } catch (e) {}
        return { tel: c.tel, nombre: c.nombre, ult: c.ult, n: peds.length, hojas: cu ? cu.saldo : 0 };
      }).sort(function (a, b) { return Date.parse(b.ult || 0) - Date.parse(a.ult || 0); });
    }
    function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }

    /* ── la pantalla ── */
    var S = { paso: 'quien', nombre: '', tel: '', via: '', suc: 'moravia', cesta: 0, listoUna: false, orden: null, marco: null, previo: null };
    var cont = null;
    function abrir() {
      if (cont) return;
      cont = d.createElement('div'); cont.id = 'caAn'; cont.className = 'ca-an'; cont.setAttribute('role', 'dialog'); cont.setAttribute('aria-modal', 'true'); cont.setAttribute('aria-label', 'Anotar pedido');
      d.body.appendChild(cont); d.body.classList.add('ca-an-abierto');
      S = { paso: 'quien', nombre: '', tel: '', via: '', suc: tiendaPantalla() === 'angeles' ? 'angeles' : 'moravia', cesta: 0, orden: null, marco: null };
      cargarHist(); pintar();
    }
    function cerrar(sinPreguntar) {
      if (!cont) return;
      if (!sinPreguntar && S.paso === 'feria' && S.cesta > 0 && !confirm('¿Cerrar sin guardar el pedido de ' + (S.nombre.split(' ')[0] || 'este cliente') + '? Lo que armaste se pierde.')) return;
      try { if (S.marco) S.marco.src = 'about:blank'; } catch (e) {}
      cont.remove(); cont = null; S.marco = null; d.body.classList.remove('ca-an-abierto');
    }
    function barra(izq, tit, sub) {
      return '<header class="ca-an-barra">' + izq + '<div class="ca-an-barra-t"><b>' + esc(tit) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><span class="ca-an-barra-v" aria-hidden="true"></span></header>';
    }
    var pillCerrar = '<button type="button" class="ca-an-pill" data-an="cerrar">' + ico('cerrar', 20) + '<span>Cerrar</span></button>';
    function valido() { return S.nombre.trim().length >= 2 && MSG().dig(S.tel).length === 8; }
    function sucNombre(k) { var t = N.tienda(), s = (t.sucursales || []).filter(function (x) { return x.k === k; })[0] || {}; return [s.n, s.zona].filter(Boolean).join(' '); }

    function pintar() {
      if (!cont) return;
      if (S.paso === 'quien') return pintarQuien();
      if (S.paso === 'feria') return pintarFeria();
      pintarListo();
    }
    function pintarQuien() {
      var todas = tiendaPantalla() === 'todas';
      cont.innerHTML = barra(pillCerrar, 'Anotar pedido', 'Paso 1 de 2') +
        '<div class="ca-an-cuerpo"><div class="ca-an-col">' +
        '<h2 class="ca-an-tit">¿De quién es el pedido?</h2><p class="ca-an-sub">Escribí el nombre y el teléfono, o escogé a alguien que ya pidió.</p>' +
        '<div class="ca-an-campos"><label class="ca-an-campo"><span>Nombre</span><input id="caAnNom" type="text" autocomplete="off" autocapitalize="words" placeholder="Ana Rojas" value="' + esc(S.nombre) + '"></label>' +
        '<label class="ca-an-campo"><span>Teléfono</span><input id="caAnTel" type="tel" inputmode="tel" autocomplete="off" placeholder="8888-7777" maxlength="14" value="' + esc(S.tel) + '"></label></div>' +
        '<div class="ca-an-sug" id="caAnSug"></div>' +
        (todas ? '<p class="ca-an-sobre">¿De cuál tienda?</p><div class="ca-an-chips" role="group" aria-label="Tienda">' +
          ['moravia', 'angeles'].map(function (k) { return '<button type="button" class="ca-an-chip-b' + (S.suc === k ? ' on' : '') + '" data-an="suc" data-k="' + k + '" aria-pressed="' + (S.suc === k) + '">' + esc(sucNombre(k)) + '</button>'; }).join('') + '</div>' : '') +
        '<p class="ca-an-sobre">¿Cómo llegó? <em>(opcional)</em></p><div class="ca-an-chips" role="group" aria-label="Cómo llegó">' +
        [['llamada', 'Por llamada', 'telefono'], ['whatsapp', 'Por WhatsApp', 'mensaje']].map(function (x) { return '<button type="button" class="ca-an-chip-b' + (S.via === x[0] ? ' on' : '') + '" data-an="via" data-k="' + x[0] + '" aria-pressed="' + (S.via === x[0]) + '">' + ico(x[2], 18) + esc(x[1]) + '</button>'; }).join('') + '</div>' +
        '</div></div><div class="ca-an-pie"><div class="ca-an-col"><button type="button" class="ca-an-ir" data-an="seguir"' + (valido() ? '' : ' disabled') + '>Seguir con los productos' + ico('siguiente', 22) + '</button></div></div>';
      pintarSug();
      var n = $('caAnNom'); if (n && !S.nombre) setTimeout(function () { try { n.focus(); } catch (e) {} }, 60);
    }
    function pintarSug() {
      var el = $('caAnSug'); if (!el || S.paso !== 'quien') return;
      var q = norm(S.nombre), t = MSG().dig(S.tel), L = clientes();
      if (q || t) L = L.filter(function (c) { return (!q || norm(c.nombre).indexOf(q) >= 0) && (!t || c.tel.indexOf(t) >= 0); });
      if (L.length === 1 && c0(L[0])) { el.innerHTML = ''; return; }   // ya escribió justo a ese cliente
      L = L.slice(0, 5);
      el.innerHTML = L.length ? '<p class="ca-an-sobre">' + (q || t ? 'Clientes que coinciden' : 'Pidieron hace poco') + '</p>' + L.map(function (c) {
        return '<button type="button" class="ca-an-cli" data-an="cli" data-tel="' + esc(c.tel) + '" data-nom="' + esc(c.nombre) + '"><span class="ca-an-cli-i">' + esc((c.nombre || '?').charAt(0).toUpperCase()) + '</span><span class="ca-an-cli-t"><b>' + esc(c.nombre) + '</b><small>' +
          esc(MSG().fmtTel(c.tel)) + ' · ' + c.n + (c.n === 1 ? ' pedido' : ' pedidos') + (c.hojas ? ' · ' + c.hojas + ' hojas' : '') + '</small></span></button>';
      }).join('') : '';
    }
    function c0(c) { return norm(c.nombre) === norm(S.nombre) && c.tel === MSG().dig(S.tel); }
    function refrescarIr() { var b = cont && cont.querySelector('[data-an="seguir"]'); if (b) b.disabled = !valido(); }

    function pintarFeria() {
      var url = 'calma-anotar.html?n=' + encodeURIComponent(S.nombre.trim()) + '&t=' + encodeURIComponent(MSG().dig(S.tel)) + '&s=' + S.suc + '&q=' + encodeURIComponent(quien()) + (S.via ? '&v=' + S.via : '');
      var pill = '<button type="button" class="ca-an-pill" data-an="cliente">' + ico('atras', 20) + '<span>Cliente</span></button>';
      cont.innerHTML = barra(pill, S.nombre.trim().split(/\s+/)[0] + ' · ' + MSG().fmtTel(S.tel), 'Paso 2 de 2 · ' + (sucNombre(S.suc).split(' ').slice(1).join(' ') || sucNombre(S.suc))) +
        '<div class="ca-an-marco-caja"><iframe class="ca-an-marco" title="Productos del pedido" src="' + esc(url) + '"></iframe><div class="ca-an-guardando" id="caAnGuardando" hidden><span class="ca-an-giro" aria-hidden="true"></span><b>Guardando el pedido…</b></div></div>';
      S.marco = cont.querySelector('iframe');
    }
    function pintarListo() {
      var o = S.orden, nom = MSG().pila(o.cliente.nombre), tel = MSG().telOk(o);
      var tot = N.colones(N.totalDe(o)), pend = N.estadoEnvio && N.estadoEnvio(o.id) === 'pendiente';
      cont.innerHTML = barra(pillCerrar, 'Pedido anotado', MSG().tiendaDe(o)) +
        '<div class="ca-an-cuerpo"><div class="ca-an-col ca-an-ok">' +
        '<span class="ca-ico ca-ico--l ca-t-verde" aria-hidden="true">' + ico('ok', 30) + '</span><h2 class="ca-an-tit">Pedido anotado</h2>' +
        '<p class="ca-an-sub">' + esc(o.cliente.nombre) + ' · ' + esc(MSG().fmtTel(o.cliente.tel)) + '</p>' +
        '<div class="ca-an-resumen"><div><small>Pedido</small><b>' + esc(o.ref) + '</b></div><div><small>Total aprox.</small><b>' + esc(tot) + '</b></div><div><small>' + (o.retiro && o.retiro.envio ? 'Entrega' : 'Retiro') + '</small><b>' + esc(MSG().cuando(o.retiro.at).replace(/^el /, '')) + '</b></div></div>' +
        (pend ? '<p class="ca-an-aviso">Quedó guardado en este teléfono. Se manda a la tienda cuando vuelva la conexión.</p>' : '') +
        '<p class="ca-an-aviso ca-an-aviso--n">Ya está en Nuevos, como cualquier pedido. El regalo de primer pedido y la raspadita se dan cuando el cliente pide desde su teléfono.</p>' +
        '</div></div><div class="ca-an-pie"><div class="ca-an-col">' +
        (tel ? '<button type="button" class="ca-an-ir" data-an="wa">' + ico('mensaje', 22) + 'Mandarle el enlace a ' + esc(nom) + '</button>' : '<p class="ca-an-aviso">Sin un teléfono de 8 números no se puede mandar el enlace.</p>') +
        '<div class="ca-an-dos"><button type="button" class="ca-an-sec" data-an="ver">Abrir el pedido</button><button type="button" class="ca-an-sec" data-an="otro">Anotar otro</button></div></div></div>';
    }
    function terminar(m) {
      var o = m.orden; if (!o || !o.id) return;
      try { if (m.enviado) N.importar(o); else N.crear(o); } catch (e) { try { console.warn('[anotar]', e); } catch (x) {} }
      S.orden = N.get(o.id) || o; S.paso = 'listo';
      var g = $('caAnGuardando'); if (g) g.hidden = true;
      pintar();
    }

    /* ── lo que llega de La Feria en modo tienda ── */
    window.addEventListener('message', function (e) {
      if (!cont || !S.marco || e.source !== S.marco.contentWindow || e.origin !== location.origin) return;
      var m = e.data; if (!m || m.aramo !== 'anotar') return;
      if (m.tipo === 'cesta') S.cesta = +m.n || 0;
      else if (m.tipo === 'enviando') { var g0 = $('caAnGuardando'); if (g0) g0.hidden = false; }
      else if (m.tipo === 'anotado') terminar(m);
      else if (m.tipo === 'rechazado') { var g = $('caAnGuardando'); if (g) g.hidden = true; }
    });

    /* ── toques ── */
    d.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-calma-anotar]')) { e.preventDefault(); abrir(); return; }
      var b = t.closest('#caAn [data-an]'); if (!b) return;
      var a = b.getAttribute('data-an');
      if (a === 'cerrar') cerrar(S.paso !== 'feria');
      else if (a === 'cliente') { if (S.cesta > 0 && !confirm('Si cambiás de cliente, lo que armaste se pierde. ¿Seguir?')) return; try { if (S.marco) S.marco.src = 'about:blank'; } catch (x) {} S.paso = 'quien'; pintar(); }
      else if (a === 'suc') { S.suc = b.getAttribute('data-k'); pintar(); }
      else if (a === 'via') { var k = b.getAttribute('data-k'); S.via = S.via === k ? '' : k; pintar(); }
      else if (a === 'cli') { S.nombre = b.getAttribute('data-nom'); S.tel = MSG().fmtTel(b.getAttribute('data-tel')); pintar(); }
      else if (a === 'seguir') { if (!valido()) return; S.paso = 'feria'; S.cesta = 0; pintar(); }
      else if (a === 'wa') { var o = S.orden; if (o && MSG().telOk(o)) MSG().abrirWA(o, MSG().armar('anotado', o)); }
      else if (a === 'ver') { var id = S.orden && S.orden.id; cerrar(true); if (id && window.PedidosCola) window.PedidosCola.abrir(id); }   // en la lista puede estar compacto o no estar: se abre por su id
      else if (a === 'otro') { try { if (S.marco) S.marco.src = 'about:blank'; } catch (x) {} S = { paso: 'quien', nombre: '', tel: '', via: S.via, suc: S.suc, cesta: 0, orden: null, marco: null }; pintar(); }
    });
    d.addEventListener('input', function (e) {
      var t = e.target; if (!cont || !t) return;
      if (t.id === 'caAnNom') { S.nombre = t.value; }
      else if (t.id === 'caAnTel') { S.tel = t.value.replace(/[^\d\s-]/g, ''); if (S.tel !== t.value) t.value = S.tel; }
      else return;
      pintarSug(); refrescarIr();
    });
    d.addEventListener('keydown', function (e) {
      if (!cont) return;
      if (e.key === 'Escape') { e.stopPropagation(); cerrar(S.paso !== 'feria'); }
      else if (e.key === 'Enter' && S.paso === 'quien' && e.target && /^caAn(Nom|Tel)$/.test(e.target.id) && valido()) { e.preventDefault(); var b = cont.querySelector('[data-an="seguir"]'); if (b) b.click(); }
    }, true);

    /* ── «Anotado por la tienda»: ficha en la lista, en «Lo que urge» y en la hoja del pedido ── */
    var ocupado = false;
    function marcas() {
      d.querySelectorAll('#mostrador .mo-card[data-id]').forEach(function (c) {
        if (c.querySelector('.ca-an-chip')) return;
        var o = null; try { o = N.get(c.getAttribute('data-id')); } catch (e) {}
        if (!anotado(o)) return;
        var cuerpo = c.querySelector('.mo-card-i'); if (!cuerpo) return;
        cuerpo.insertAdjacentHTML('beforeend', '<span class="ca-an-chip ca-t-verde">' + ico('telefono', 18) + '<span>Anotado por la tienda</span></span>');
      });
      d.querySelectorAll('#mostrador .mo-urge-i[data-id]').forEach(function (c) {
        if (c.querySelector('.ca-an-chip')) return;
        var o = null; try { o = N.get(c.getAttribute('data-id')); } catch (e) {}
        if (!anotado(o)) return;
        var cuerpo = c.querySelector('.mo-urge-n'); if (cuerpo) cuerpo.insertAdjacentHTML('beforeend', '<span class="ca-an-chip ca-an-chip--h">' + ico('telefono', 18) + '<span>Anotado por la tienda</span></span>');
      });
      var sh = $('moSheet'), banda = sh && sh.querySelector('.mo-banda small'), cuerpoH = sh && sh.querySelector('.mo-cuerpo');
      if (banda && cuerpoH && !cuerpoH.querySelector('.ca-an-nota')) {
        var o2 = null; try { o2 = N.get(sh.dataset.id); } catch (e) {}
        if (anotado(o2)) {
          var a = o2.anotado || {}, partes = [a.por || '', a.via === 'llamada' ? 'por llamada' : a.via === 'whatsapp' ? 'por WhatsApp' : '', a.at ? new Date(a.at).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }) : ''].filter(Boolean);
          var nota = d.createElement('div'); nota.className = 'ca-an-nota ca-t-verde';
          nota.innerHTML = '<span class="ca-ico ca-ico--suave ca-ico--s">' + ico('telefono', 20) + '</span><span><b>Anotado por la tienda</b>' + (partes.length ? '<small>' + esc(partes.join(' · ')) + '</small>' : '') + '</span>';
          cuerpoH.insertBefore(nota, cuerpoH.firstChild);
        }
      }
    }
    var obs = new MutationObserver(function () {
      if (ocupado) return; ocupado = true;
      try { marcas(); entrada(); obs.takeRecords(); } finally { ocupado = false; }
    });
    obs.observe(mo, { childList: true, subtree: true });
    obs.observe($('moSheet') || d.body, { childList: true, subtree: true });
    marcas();
    // Promos: un pedido anotado por la tienda NO cuenta como «el primer pedido» del cliente al comprobar el regalo de bienvenida
    // (el regalo es para cuando pide desde su teléfono; si no, esta anotación se lo quitaría para siempre). Solo cambia la comprobación de la tienda.
    var PP = window.AramoPromos;
    if (PP && typeof PP.verificar === 'function' && !PP.verificar.__calmaAnotar) {
      var ver0 = PP.verificar;
      PP.verificar = function (o, todos) {
        var r = ver0.call(this, o, todos);
        try {
          if (!(o && (o.promos || []).some(function (p) { return p.k === 'bienvenida'; }))) return r;
          var sin = ver0.call(this, o, (todos || []).filter(function (x) { return x && (x.id === o.id || !anotado(x)); })).filter(function (x) { return x.p && x.p.k === 'bienvenida'; })[0];
          return sin ? r.map(function (x) { return x.p && x.p.k === 'bienvenida' ? sin : x; }) : r;
        } catch (e) { return r; }
      };
      PP.verificar.__calmaAnotar = true;
    }
    window.CalmaPedidosAnotar = { abrir: abrir, cerrar: cerrar, anotado: anotado };
  });
})();


/* ═══════════════════════════════════════════════════════════════════════════════════════════
   AVISARLE POR WHATSAPP · un toque, con el mensaje ya escrito (2026-12-13)
   Justo después de que ESTE aparato cambia un pedido (lo acepta, le manda el total nuevo después de pesar, lo deja listo,
   pide el viaje o lo rechaza) sale una tarjeta tranquila arriba: «Avisarle a Ana». Un toque abre WhatsApp con el mensaje
   (los textos están en el bloque «MENSAJES DE WHATSAPP» de arriba); la persona le da enviar. No hace nada sola:
   si no se toca, se va a los 14 segundos. Sin un teléfono de 8 números no se ofrece.
   En la hoja del pedido hay un botón «Avisarle a Ana» para volver a mandarlo, y los botones 💬 de la hoja (que ya existían) usan
   estos mismos textos cuando son el total o la cotización (en los otros estados siguen como siempre). Se sabe que el cambio fue de este aparato por el renglón de la bitácora (by «tienda», dev = N.DEV).
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!window.Calma) return;
  var d = document, $ = function (id) { return d.getElementById(id); }, MSG = function () { return window.CalmaPedidosMensajes; };
  var esc = Calma.esc, ico = function (n, t) { return Calma.icono(n, { t: t || 22 }); };
  var TIPO_DE = { aceptado: 'aceptado', 'cot-enviada': 'cotizacion', 'cot-reaviso': 'cotizacion', uber: 'camino', rechazado: 'cancelado' };   // lo que dice la bitácora → qué mensaje
  var LS = 'aramo_calma_avisos', DURA = 14000;

  function leer() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function marcar(id, tipo) {
    var m = leer(), lim = Date.now() - 3 * 864e5; Object.keys(m).forEach(function (k) { if (m[k] < lim) delete m[k]; });
    m[id + '|' + tipo] = Date.now(); try { localStorage.setItem(LS, JSON.stringify(m)); } catch (e) {}
  }
  function hora(ms) { return new Date(ms).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }); }

  Calma.listo(function () {
    var N = window.AramoNube; if (!N || !MSG()) return;
    var desde = Date.now() - 2000, vistos = {}, tarjeta = null, reloj = 0;

    function quitar() { clearTimeout(reloj); if (tarjeta) { tarjeta.remove(); tarjeta = null; } }
    function sugerir(o, tipo) {
      if (!MSG().telOk(o) || o.prueba || !MSG().TEXTOS[tipo]) return;
      quitar();
      var nom = MSG().pila(o.cliente.nombre);
      tarjeta = d.createElement('div'); tarjeta.className = 'ca-avi ca-t-verde'; tarjeta.setAttribute('role', 'status');
      tarjeta.innerHTML = '<span class="ca-ico ca-ico--suave">' + ico('mensaje', 22) + '</span><span class="ca-avi-t"><b>Avisarle a ' + esc(nom) + '</b><small>' + esc(MSG().TEXTOS[tipo].titulo) + '</small></span>' +
        '<button type="button" class="ca-avi-ir" data-avi="ir">Avisar</button><button type="button" class="ca-avi-x" data-avi="x" aria-label="Ahora no">' + ico('cerrar', 20) + '</button>';
      tarjeta.setAttribute('data-id', o.id); tarjeta.setAttribute('data-tipo', tipo);
      d.body.appendChild(tarjeta);
      reloj = setTimeout(quitar, DURA);
    }
    function mandar(o, tipo) {
      var t = MSG().armar(tipo, o); if (!t) return false;
      MSG().abrirWA(o, t, function () { marcar(o.id, tipo); botones(); }); return true;
    }
    d.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var b = t.closest('[data-avi]'); if (!b) return;
      var a = b.getAttribute('data-avi');
      if (a === 'x') { quitar(); return; }
      var id, tipo;
      if (a === 'ir') { id = tarjeta && tarjeta.getAttribute('data-id'); tipo = tarjeta && tarjeta.getAttribute('data-tipo'); }
      else { id = b.getAttribute('data-id'); tipo = b.getAttribute('data-tipo'); }
      var o = id && N.get(id); if (!o || !tipo) return;
      e.preventDefault(); mandar(o, tipo); if (a === 'ir') quitar();
    });

    /* ── el cambio acaba de pasar en este aparato ── */
    N.on(function (tipo, id) {
      if (tipo !== 'encargo' || !id) return;
      var o = N.get(id); if (!o || !o.log || !o.log.length) return;
      var l = o.log[o.log.length - 1], ms = Date.parse(l.t);
      if (!(ms > desde) || l.by !== 'tienda' || l.dev !== N.DEV) return;
      var k = id + '|' + l.t + '|' + o.log.length; if (vistos[k]) return; vistos[k] = 1;
      var tp = l.tipo === 'listo' ? MSG().tipoActual(o) : TIPO_DE[l.tipo];
      if (l.tipo === 'listo' && !/^listo_/.test(tp || '')) return;
      if (tp) sugerir(o, tp);
    });

    /* ── en la hoja del pedido: volver a avisar ── */
    function ordenDeLaHoja() {
      var sh = $('moSheet'); if (!sh || !sh.dataset.id || !sh.querySelector('.mo-banda')) return null;
      try { return N.get(sh.dataset.id) || null; } catch (e) { return null; }
    }
    function botones() {
      var sh = $('moSheet'); if (!sh) return;
      var viejo = sh.querySelector('.ca-avi-b'); if (viejo) viejo.remove();
      var o = ordenDeLaHoja(); if (!o) return;
      var tp = MSG().tipoActual(o); if (!tp || !MSG().telOk(o)) return;
      var blk = null; sh.querySelectorAll('.mo-blk').forEach(function (x) { var h = x.querySelector(':scope > h4'); if (h && /^Cliente/.test(h.textContent.trim())) blk = x; });
      if (!blk) return;
      var yaMs = leer()[o.id + '|' + tp];
      var b = d.createElement('button'); b.type = 'button'; b.className = 'ca-avi-b ca-t-verde'; b.setAttribute('data-avi', 'hoja'); b.setAttribute('data-id', o.id); b.setAttribute('data-tipo', tp);
      b.innerHTML = '<span class="ca-ico ca-ico--suave ca-ico--s">' + ico('mensaje', 20) + '</span><span class="ca-avi-b-t"><b>' + (yaMs ? 'Avisarle de nuevo a ' : 'Avisarle a ') + esc(MSG().pila(o.cliente.nombre)) + '</b><small>' +
        esc(MSG().TEXTOS[tp].titulo) + (yaMs ? ' · lo abriste a las ' + esc(hora(yaMs)) : '') + '</small></span>';
      var fila = blk.querySelector('.mo-row'); if (fila) fila.insertAdjacentElement('afterend', b); else blk.appendChild(b);
    }
    var ocupado = false;
    var obs = new MutationObserver(function () { if (ocupado) return; ocupado = true; try { botones(); obs.takeRecords(); } finally { ocupado = false; } });
    obs.observe($('moSheet') || d.body, { childList: true });

    /* ── los 💬 que ya existían (y «Mandar el total por WhatsApp») usan los mismos textos ── */
    window.addEventListener('click', function (e) {
      var t = e.target, b = t && t.closest && t.closest('#moSheet [data-mo="wa"]'); if (!b) return;
      var o = ordenDeLaHoja(), tp = o && MSG().tipoActual(o);
      // Solo donde el 💬 de siempre mandaba el total o la cotización (regla del dueño: ese es el WhatsApp de la hoja); en los demás estados sigue como antes
      if (!o || !/^(cotizacion|listo_recoger|listo_domicilio)$/.test(tp || '') || !MSG().telOk(o)) return;
      e.stopPropagation(); e.preventDefault(); mandar(o, tp);
    }, true);
    botones();
  });
})();

/* ═══════════════════════════════════════════════════════════════════════════════════════════
   VER MÁS · todos los pedidos de la tienda, con buscador y filtros (v165)
   En el teléfono es pantalla completa; en la computadora, una ventana grande encima. El detalle del pedido es el de siempre:
   se abre ARRIBA de esta vista, así al cerrarlo el filtro, la búsqueda y por dónde iba quedan como estaban.
   «Historial» es solo una vista: aquí no se archiva, no se borra ni se cambia ningún pedido.
   En el aparato quedan los de los últimos 45 días; «Ver más viejos» trae el resto de la nube, solo cuando se pide.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!window.Calma) return;
  var d = document, $ = function (id) { return d.getElementById(id); }, esc = Calma.esc;
  var TANDA = 40;   // con cientos de pedidos se dibujan de a poco
  var FILTROS = [['activos', 'Activos'], ['listos', 'Listos'], ['historial', 'Historial']];
  var caja = null, V = null, viejos = null, reloj = 0, enganchado = false;

  function N() { return window.AramoNube; }
  function ico(n, t) { return Calma.icono(n, { t: t || 20 }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function plano(s) { return norm(s).replace(/[^a-z0-9]/g, ''); }

  function todos() {
    var C = window.PedidosCola, L = C.lista(), ya = {};
    L.forEach(function (o) { ya[o.id] = 1; });
    (viejos || []).forEach(function (o) { if (!ya[o.id] && C.mia(o)) L.push(o); });
    var R = [];
    L.forEach(function (o) { try { R.push(C.resumen(o)); } catch (e) {} });   // uno muy viejo al que le falte un dato no tumba la lista
    return R;
  }
  function enFiltro(f, r) { return f === 'activos' ? r.grupo === 'activo' : f === 'listos' ? r.grupo === 'listo' : r.grupo !== 'activo'; }
  // Por nombre, número de 3 cifras, código largo o teléfono
  function coincide(r, q) {
    var t = norm(q); if (!t) return true;
    if (norm(r.nombre).indexOf(t) >= 0) return true;
    var p = plano(t), tel = t.replace(/\D/g, '').replace(/^506(?=\d{8}$)/, '');
    if (/^\d+$/.test(p) && r.num.indexOf(p) === 0) return true;
    if (p.length >= 3 && plano(r.largo).indexOf(p) >= 0) return true;
    return tel.length >= 3 && /^[\d\s()+.-]+$/.test(t) && r.tel.indexOf(tel) >= 0;
  }
  function ordenar(L, f, q) {
    var p = plano(q);
    return L.sort(function (a, b) {
      var ea = p && a.num === p ? 0 : 1, eb = p && b.num === p ? 0 : 1;
      if (ea !== eb) return ea - eb;                                    // el número exacto, de primero
      if (f !== 'historial') return a.rango - b.rango || a.fecha - b.fecha;
      var la = a.grupo === 'listo' ? 0 : 1, lb = b.grupo === 'listo' ? 0 : 1;
      return la - lb || b.fecha - a.fecha;                               // lo pendiente de entrega arriba, después lo más reciente
    });
  }
  function fila(r) {
    var marca = r.antes ? '<i class="pe-ya">URGENTE</i>' : r.tarde && r.grupo !== 'hecho' ? '<i class="pe-ya">Atrasado</i>' : '';
    var h = '<button type="button" class="pe-mini pe-e-' + r.e.k + (r.antes || (r.tarde && r.grupo !== 'hecho') ? ' pe-urg' : '') + '" data-vm="ver" data-id="' + esc(r.id) + '"' + (V.detalle === r.id ? ' aria-expanded="true"' : '') + '>' +
      '<b class="pe-mini-num">' + esc(r.num) + '</b><span class="pe-mini-n">' + esc(r.nombre) + (r.prueba ? ' <em class="mo-et">prueba</em>' : '') + '</span><b class="pe-mini-tot">' + esc(r.total) + '</b>' +
      (r.antes ? '<span class="pe-mini-q">Quién lo recibió: ' + esc(r.recibio || 'Nadie todavía') + '</span>' : '') +
      '<span class="pe-mini-s"><i class="pe-est">' + esc(r.e.txt) + '</i><small>' + esc(V.trayendo === r.id ? 'Abriendo…' : r.cuando) + '</small>' + r.crono + marca + (r.falta ? '<i class="pe-mal">' + esc(r.falta) + '</i>' : '') + '</span></button>';
    if (V.detalle !== r.id) return h;
    // uno viejo que no se pudo traer: lo que se sabe de él, solo para verlo
    return h + '<div class="pe-vm-det"><p>Teléfono: <b>' + esc(r.tel || 'sin número') + '</b></p>' + (r.recibio ? '<p>Quién lo recibió: <b>' + esc(r.recibio) + '</b></p>' : '') +
      '<ul>' + r.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="pe-vm-nota">No se pudo abrir completo: revisá el internet.</p></div>';
  }
  function pintar() {
    if (!caja || !V) return;
    var lista = $('peVmLista'), y = lista.scrollTop;
    var R = todos().filter(function (r) { return coincide(r, V.q); }), por = {};
    FILTROS.forEach(function (x) { por[x[0]] = R.filter(function (r) { return enFiltro(x[0], r); }); });
    $('peVmT').textContent = 'Pedidos · ' + window.PedidosCola.tienda();
    $('peVmF').innerHTML = FILTROS.map(function (x) { return '<button type="button" data-vm="f" data-f="' + x[0] + '" aria-pressed="' + (V.f === x[0]) + '">' + x[1] + ' <b>' + por[x[0]].length + '</b></button>'; }).join('');
    var L = ordenar(por[V.f], V.f, V.q), h = L.slice(0, V.n).map(fila).join('');
    if (!L.length) {
      h = '<p class="pe-vm-vacio">' + (V.q ? 'No hay ninguno así en este filtro.' : V.f === 'activos' ? 'Nada por aceptar ni alistar.' : V.f === 'listos' ? 'Nada esperando entrega.' : 'Todavía no hay historial.') + '</p>';
      if (V.q) FILTROS.forEach(function (x) { if (x[0] !== V.f && por[x[0]].length) h += '<button type="button" class="pe-vm-mas" data-vm="f" data-f="' + x[0] + '">Hay ' + por[x[0]].length + ' en ' + x[1] + '</button>'; });
    }
    if (L.length > V.n) h += '<button type="button" class="pe-vm-mas" data-vm="tanda">Ver ' + Math.min(TANDA, L.length - V.n) + ' más (quedan ' + (L.length - V.n) + ')</button>';
    else if (V.f === 'historial' || (V.q && !L.length)) {
      h += V.aviso ? '<p class="pe-vm-nota">' + esc(V.aviso) + '</p>' : '';
      if (!viejos) h += '<button type="button" class="pe-vm-mas" data-vm="viejos"' + (V.cargando ? ' disabled' : '') + '>' + (V.cargando ? 'Trayendo los viejos…' : 'Ver más viejos') + '</button>';
      else if (!V.q) h += '<p class="pe-vm-nota">Ya están todos, hasta los viejos.</p>';
    }
    lista.innerHTML = h;
    lista.scrollTop = y;
  }
  function deNuevo() { V.n = TANDA; V.detalle = null; pintar(); $('peVmLista').scrollTop = 0; }

  function traerViejos() {
    var n = N(), a = {};
    try { a = (n.authEstadoReal || n.authEstado)() || {}; } catch (e) {}
    if (n.modo() !== 'nube') { V.aviso = 'Ahora no hay conexión con la nube: aquí se ve lo guardado en este aparato.'; pintar(); return; }
    if (!a.personal) { V.aviso = 'Para ver pedidos más viejos, este aparato necesita la Cuenta de personal (está en «Más»).'; pintar(); return; }
    V.cargando = true; V.aviso = ''; pintar();
    var mia = V;
    n.historial().then(function (L) { viejos = L; }).catch(function () { mia.aviso = 'No se pudieron traer. Revisá el internet y probá de nuevo.'; })
      .then(function () { mia.cargando = false; pintar(); });
  }
  function abrirUno(id) {
    var n = N(), mia = V;
    if (n.get(id)) { window.PedidosCola.abrir(id); return; }
    if (V.detalle === id) { V.detalle = null; pintar(); return; }
    V.trayendo = id; pintar();   // uno viejo que ya no está en el aparato: se trae ese solo, sin volver a subirlo
    n.refrescarPedido(id).catch(function () {}).then(function () {
      if (V !== mia) return;
      V.trayendo = null;
      if (n.get(id)) { V.detalle = null; window.PedidosCola.abrir(id); } else V.detalle = id;
      pintar();
    });
  }

  function armar(mo) {
    caja = d.createElement('div'); caja.id = 'peVm'; caja.className = 'pe-vm'; caja.hidden = true;
    caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-labelledby', 'peVmT');
    caja.innerHTML = '<div class="pe-vm-caja"><div class="pe-vm-h"><h2 id="peVmT">Pedidos</h2><button type="button" class="pe-vm-x" data-vm="cerrar">' + ico('cerrar') + '<span>Cerrar</span></button></div>' +
      '<input type="search" id="peVmQ" class="pe-vm-q" placeholder="Buscar por cliente o número" aria-label="Buscar por cliente, número o teléfono" autocomplete="off" enterkeyhint="search">' +
      '<div class="pe-vm-f" id="peVmF" role="group" aria-label="Filtrar"></div><div class="pe-vm-lista" id="peVmLista"></div></div>';
    mo.appendChild(caja);   // adentro de Pedidos: si se cierra Pedidos, esta vista se va con él, y la hoja del pedido queda encima
    caja.addEventListener('click', function (e) {
      if (e.target === caja) { cerrar(); return; }   // en la computadora, tocar afuera la cierra
      var b = e.target.closest && e.target.closest('[data-vm]'); if (!b || !V) return;
      var a = b.getAttribute('data-vm');
      if (a === 'cerrar') cerrar();
      else if (a === 'f') { V.f = b.getAttribute('data-f'); deNuevo(); }
      else if (a === 'tanda') { V.n += TANDA; pintar(); }
      else if (a === 'viejos') traerViejos();
      else if (a === 'ver') abrirUno(b.getAttribute('data-id'));
    });
    $('peVmQ').addEventListener('input', function () { if (V) { V.q = this.value; deNuevo(); } });
    $('peVmLista').addEventListener('scroll', function () {   // al llegar abajo salen los siguientes solos
      if (V && this.querySelector('[data-vm="tanda"]') && this.scrollTop + this.clientHeight > this.scrollHeight - 200) { V.n += TANDA; pintar(); }
    });
  }
  function abrir(filtro) {
    var mo = $('mostrador'); if (!mo || !window.PedidosCola) return;
    if (!caja) armar(mo);
    if (!enganchado && N()) {
      enganchado = true;
      N().on(function () { if (V) { clearTimeout(reloj); reloj = setTimeout(pintar, 400); } });
    }
    V = { f: filtro || 'activos', q: '', n: TANDA, detalle: null, trayendo: null, cargando: false, aviso: '' };
    $('peVmQ').value = ''; caja.hidden = false; pintar(); $('peVmLista').scrollTop = 0;
  }
  function cerrar() { if (caja) caja.hidden = true; V = null; clearTimeout(reloj); }
  d.addEventListener('keydown', function (e) {
    var sh = $('moSheet');
    if (V && e.key === 'Escape' && !(sh && sh.classList.contains('open'))) cerrar();
  }, true);
  window.PedidosVerMas = { abrir: abrir, cerrar: cerrar };
})();
