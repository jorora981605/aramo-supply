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
    '.mo-hit b,.mo-av,.mo-comp-img,pre,textarea,input,select,script,style,.pe-ico,.mo-pad button,.pk-pad button,.mo-pin';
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
      sh.querySelectorAll('.mo-blk > .mo-tot + .mo-s').forEach(function (nota) {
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
