// calma-feria.js — «Calma» · La Feria (canasta.html).
// Solo se carga con el interruptor prendido, en: canasta.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (sin tocar canasta.js ni feria-promos.js):
//   · Después de cada pintado de #tlMesa y de #tlSheet (MutationObserver), acomoda DENTRO de cada pantalla lo que hace falta:
//     el inicio (saludo, pieza héroe, «Lo de siempre», categorías, UNA tarjeta de promos + vecino), el medidor de regalos,
//     «quién lo atiende» en el pedido, la hoja del producto (primero la cantidad), la hoja del perfil («Pantalla»).
//   · Cambia los emojis de interfaz por íconos de trazo (los de comida sin foto, por un ícono suave de su pasillo).
//   · Todo es idempotente: si la app repinta, se vuelve a acomodar; nunca se tocan los ganchos (data-act, ids).
// Datos: solo lee lo que la app YA calcula (window.FeriaApp, window.AramoNube). No guarda nada ni cambia lógica.
Calma.listo(function () {
  'use strict';
  var A = window.FeriaApp, N = window.AramoNube, d = document;
  if (!A || !N) return;
  var $ = function (id) { return d.getElementById(id); };
  var esc = Calma.esc, ico = function (n, t, c) { return Calma.icono(n, { t: t || 20, clase: c || '' }); };
  var mesa = $('tlMesa'), hoja = $('tlSheet'), barra = $('tlBar');
  if (!mesa) return;
  var html = d.documentElement;

  // Íconos de más (Lucide, ISC) que no trae calma.js
  (function () {
    var P = Calma.iconos();
    var mas = {
      laugh: '<circle cx="12" cy="12" r="10"/><path d="M18 13a6 6 0 0 1-6 5 6 6 0 0 1-6-5h12Z"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
      meh: '<circle cx="12" cy="12" r="10"/><line x1="8" x2="16" y1="15" y2="15"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
      zanahoria: '<path d="M2.27 21.7s9.87-3.5 12.73-6.36a4.5 4.5 0 0 0 0-6.36 4.5 4.5 0 0 0-6.36 0C5.77 11.84 2.27 21.7 2.27 21.7z"/><path d="M8.64 14l-2.05-2.04M15.34 15l-2.46-2.46"/><path d="M22 9s-1.33-2-3.5-2C16.86 7 15 9 15 9s1.33 2 3.5 2S22 9 22 9z"/><path d="M15 2s-2 1.33-2 3.5S15 9 15 9s2-1.84 2-3.5C17 3.33 15 2 15 2z"/>'
    };
    for (var k in mas) if (!P[k]) P[k] = mas[k];
  })();

  /* ───────────────────────── utilidades ───────────────────────── */
  function nombreCorto() {
    try { if (!A.cuentaActiva()) return ''; var n = String((A.C.perfil && A.C.perfil.nombre) || '').trim().split(/\s+/)[0] || ''; return n.charAt(0).toUpperCase() + n.slice(1); } catch (e) { return ''; }
  }
  function saludo() {
    var h = 12; try { h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Costa_Rica' }).format(new Date()) % 24; } catch (e) {}
    var s = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches', n = nombreCorto();
    return n ? s + ', ' + esc(n) : s;
  }
  var colones = function (n) { try { return N.colones(n); } catch (e) { return '₡' + n; } };
  function ultimoLog(o, fn) { var L = (o && o.log) || []; for (var i = L.length - 1; i >= 0; i--) if (fn(L[i])) return L[i]; return null; }
  // «Marta lo está alistando»: solo si la tienda dejó quién atiende en la bitácora del pedido
  function quienAtiende(o) {
    var l = ultimoLog(o, function (x) { return x.q && x.by !== 'cliente' && (x.s === 'alistando' || x.s === 'recibido' || x.s === 'confirmacion'); });
    var q = l && String(l.q || '').trim().split(/\s+/)[0]; return q ? q.charAt(0).toUpperCase() + q.slice(1) : '';
  }
  function pasos4(o) {
    try {
      var F = N.FASES4 || [], p = N.paso4De(o), idx = -1; F.forEach(function (x, i) { if (x.k === p) idx = i; });
      return '<ol class="ca-fe-pasos" aria-label="Avance del pedido">' + F.map(function (x, i) { return '<li class="' + (i < idx || (i === idx && p === 'entregado') ? 'si' : i === idx ? 'ya' : '') + '"><span class="sr">' + esc(x.n) + '</span></li>'; }).join('') + '</ol>';
    } catch (e) { return ''; }
  }
  var CAT_FOTO = { frutas: 'manzana', verduras: 'lechuga', hierbas: 'culantro', despensa: 'huevos', raices: 'papa' };
  var CAT_ICO = { frutas: 'manzana', verduras: 'hoja', hierbas: 'hoja', raices: 'zanahoria', despensa: 'huevo', recetas: 'libro' };

  /* ───────────────────────── INICIO ───────────────────────── */
  function heroeDe(ini) {
    var fr = ini.querySelector('.franja'), card = ini.querySelector('.pm-inicio .pm-card.oro:not(.suave),.pm-inicio .pm-card.gano,.pm-inicio .pm-card.verde,.pm-inicio .pm-card.regalo[data-act="perfil"]');
    var box = d.createElement('section');
    box.className = 'ca-fe-heroe';
    if (fr) { // un pedido en curso
      var o = N.get(fr.getAttribute('data-id')); if (!o) return null;
      var k = (fr.className.match(/\bf-(\w+)/) || [])[1] || 'enviado', conf = /cotizaci/i.test(fr.textContent || '');
      var q = k === 'alistando' ? quienAtiende(o) : '', env = !!(o.retiro && o.retiro.envio);
      var tit = conf ? 'Revisá tu cotización' : k === 'enviado' ? 'Ya se lo mandamos a la tienda' : k === 'recibido' ? 'La tienda ya lo recibió' : k === 'alistando' ? (q ? q + ' lo está alistando' : 'Lo estamos alistando') : k === 'listo' ? (env ? 'Tu pedido va en camino' : 'Tu pedido está listo') : 'Tu pedido';
      var def = false; try { def = !!N.definitivo(o); } catch (e) {}
      var tot = 0; try { tot = N.totalDe(o); } catch (e) {}
      box.className += ' ca-fe-h-pedido';
      box.innerHTML = '<p class="ca-fe-sobre"><i></i>Tu pedido ' + esc(o.ref) + '</p><h3 class="ca-fe-h-tit">' + esc(tit) + '</h3>' +
        '<p class="ca-fe-h-txt">' + colones(tot) + ' · ' + (def ? 'total definitivo' : 'total estimado') + '</p>' + pasos4(o) +
        '<button type="button" class="ca-fe-h-btn" data-act="ver" data-id="' + esc(o.id) + '">' + (conf ? 'Ver la cotización' : 'Ver cómo va') + ico('siguiente', 20) + '</button>';
      fr.classList.add('ca-fe-oculta');
      return box;
    }
    if (card) { // un premio o una reposición esperando
      var act = card.getAttribute('data-act') || 'pm-promos', id = card.getAttribute('data-id');
      var go = card.querySelector('.pm-go'), lab = go && !go.hasAttribute('aria-hidden') ? go.textContent.trim() : 'Ver mis premios';
      var b = card.querySelector('.pm-t b'), s = card.querySelector('.pm-t small');
      var invita = card.classList.contains('regalo'); if (invita) lab = 'Crear mi cuenta'; // el invitado: su primer pedido va con regalo
      box.className += ' ca-fe-h-premio';
      box.innerHTML = '<p class="ca-fe-sobre"><i></i>' + (invita ? 'Tu primer pedido' : 'Para vos') + '</p><h3 class="ca-fe-h-tit">' + (b ? b.innerHTML : '') + '</h3><p class="ca-fe-h-txt">' + (s ? s.innerHTML : '') + '</p>' +
        '<button type="button" class="ca-fe-h-btn" data-act="' + esc(act) + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + esc(lab) + ico('siguiente', 20) + '</button>';
      card.classList.add('ca-fe-sr'); card.setAttribute('aria-hidden', 'true'); card.tabIndex = -1; // sigue en el texto de la página (lo lee el recorrido), pero no se ve
      return box;
    }
    return null; // sin nada que contar: el buscador y las categorías ya invitan a elegir
  }

  function loDeSiempre(ini) {
    if (ini.querySelector('.ca-fe-siempre')) return;
    var menu = ini.querySelector('#tlMenu'); if (!menu) return;
    var rep = menu.querySelector('.renglon.repetir'), o = null, express = '';
    if (rep) { o = N.get(rep.getAttribute('data-id')); express = rep.getAttribute('data-express') || ''; }
    else {
      try {
        if (Object.keys(A.C.cesta || {}).length || A.C.cambio) return;
        var L = A.misPedidos(); for (var i = 0; i < L.length; i++) if (L[i].estado === 'entregado') { o = L[i]; break; }
        express = '1';
      } catch (e) {}
    }
    if (!o || !o.items || !o.items.length) return;
    var fotos = o.items.slice(0, 3).map(function (it) { return '<i>' + A.foto(it.k, it.e) + '</i>'; }).join('');
    var tot = 0; try { tot = N.totalDe(o); } catch (e) {}
    var n = o.items.length, b = d.createElement('button');
    b.type = 'button'; b.className = 'ca-fe-siempre'; b.setAttribute('data-act', 'repetir'); b.setAttribute('data-id', o.id); if (express) b.setAttribute('data-express', express);
    b.innerHTML = '<span class="ca-fe-pila">' + fotos + '</span><span class="ca-fe-siempre-t"><small>Lo de siempre</small><b>' + n + (n === 1 ? ' producto' : ' productos') + ' · ' + colones(tot) + '</b></span><span class="ca-fe-siempre-b">' + ico('repetir', 18) + 'Pedir lo mismo</span>';
    if (rep) { rep.hidden = true; rep.classList.add('ca-fe-oculta'); }
    menu.insertBefore(b, menu.firstChild);
  }

  function inicio() {
    var ini = $('tlIni'); if (!ini || ini.getAttribute('data-ca')) return; ini.setAttribute('data-ca', '1');
    // 1 · saludo
    var t = ini.querySelector('.ini-t'); if (t) t.innerHTML = saludo();
    // 2 · pieza héroe
    var h = null; try { h = heroeDe(ini); } catch (e) { h = null; }
    if (h) (t || ini.firstChild).insertAdjacentElement('afterend', h);
    // 3 · «Más ideas» pasa a ser la sexta categoría
    var nav = $('tlPasillos'), ideas = $('tlIdeas');
    if (nav && ideas) {
      ideas.className = 'qd qd-recetas ca-fe-ideas';
      ideas.innerHTML = '<span class="qd-e">' + ico('libro', 34) + '</span><b>Recetas</b><small>Para armar tu canasta</small>';
      nav.appendChild(ideas);
    }
    // 4 · Lo de siempre
    try { loDeSiempre(ini); } catch (e) {}
    // 5 · UNA tarjeta: promos + invitar a un vecino
    var menu = ini.querySelector('#tlMenu'), ref = ini.querySelector('.referir-card'), pm = ini.querySelector('.pm-inicio');
    if (menu && (ref || pm)) {
      var ex = d.createElement('section'); ex.className = 'ca-fe-extra'; ex.setAttribute('aria-label', 'Para vos');
      if (pm) ex.appendChild(pm);
      if (ref) ex.appendChild(ref);
      menu.appendChild(ex);
    }
    // la promesa (precio de la tienda · pagás lo que pesó · se repone) baja junto a las categorías
    var pr = ini.querySelector('.pm-promesa');
    if (pr && !pr.querySelector('.ca-fe-pr-t')) { // una sola fila: «Nuestra promesa» (abre la hoja de siempre)
      pr.classList.add('ca-fe-promesa');
      var pt = d.createElement('span'); pt.className = 'ca-fe-pr-i'; pt.innerHTML = ico('escudo', 24); pr.insertBefore(pt, pr.firstChild);
      var tx = d.createElement('span'); tx.className = 'ca-fe-pr-t'; tx.innerHTML = '<b>Nuestra promesa</b><small>Mismo precio que la tienda · pagás lo que pesó · si llega feo, se repone</small>'; pr.insertBefore(tx, pt.nextSibling);
    }
    if (pr && menu) { var antes = menu.querySelector('.ca-fe-extra'); if (antes) menu.insertBefore(pr, antes); else menu.appendChild(pr); }
  }
  // «Pantalla» junto a Privacidad y Condiciones (lo arma mejorarHome después del inicio)
  function procesarExtras() {
    var pie = mesa.querySelector('#tlHomeExtras .legal-foot');
    if (pie && !pie.querySelector('.ca-fe-pantalla')) {
      var b = d.createElement('button'); b.type = 'button'; b.className = 'ca-fe-pantalla'; b.setAttribute('data-calma', 'pantalla'); b.textContent = 'Pantalla';
      pie.appendChild(d.createTextNode(' · ')); pie.appendChild(b);
    }
  }

  /* ───────────────────────── CATEGORÍA ───────────────────────── */
  function categoria() {
    mesa.querySelectorAll('.cat-switch-btn').forEach(function (b) {
      if (b.getAttribute('data-ca')) return; b.setAttribute('data-ca', '1');
      var k = b.getAttribute('data-k'), s = b.querySelector('span'), f = CAT_FOTO[k];
      if (s && f) { try { s.innerHTML = A.foto(f, '', 'ca-fe-cs-f'); } catch (e) {} }
    });
    mesa.querySelectorAll('.cat-switch').forEach(function (nav) {
      if (!nav.querySelector('[data-k="recetas"]')) { // Recetas también es un pasillo
        var r = d.createElement('button'); r.type = 'button'; r.className = 'cat-switch-btn ca-fe-cs-rec'; r.setAttribute('data-act', 'pasillo'); r.setAttribute('data-k', 'recetas'); r.setAttribute('data-ca', '1');
        r.innerHTML = '<span>' + ico('libro', 22) + '</span><small>Recetas</small>'; nav.appendChild(r);
      }
      var on = nav.querySelector('.on'); if (on && !nav.getAttribute('data-vista')) { nav.setAttribute('data-vista', '1'); try { nav.scrollLeft = Math.max(0, on.offsetLeft - 16); } catch (e) {} }
    });
  }

  /* ───────────────────────── TU CANASTA ───────────────────────── */
  function canasta() {
    var pagar = $('tlPagar'); if (!pagar || pagar.getAttribute('data-ca')) return; pagar.setAttribute('data-ca', '1');
    // las notas del total pasan a un renglón calmo ARRIBA del resumen; el pie queda solo con total y botón
    var notas = pagar.querySelectorAll('.bq-nota');
    if (notas.length) {
      var w = d.createElement('div'); w.className = 'ca-fe-notas';
      notas.forEach(function (p) { w.appendChild(p); });
      var res = mesa.querySelector('.resumen'); if (res) res.parentNode.insertBefore(w, res); else pagar.parentNode.insertBefore(w, pagar);
    }
    // medidor suave de lo que falta para el regalo o el envío gratis (el dato lo calcula FeriaPromos.canasta())
    var nudge = mesa.querySelector('.pm-lleva .pm-nudge b');
    if (nudge) {
      var falta = parseInt(String(nudge.textContent).replace(/[^\d]/g, ''), 10), tot = 0; try { tot = A.cestaTotal(); } catch (e) {}
      var p = nudge.closest('.pm-nudge');
      if (falta > 0 && p) {
        var pct = Math.max(.04, Math.min(1, tot / (tot + falta)));
        var m = d.createElement('div'); m.className = 'ca-fe-medidor';
        m.innerHTML = '<p>' + p.innerHTML + '</p><div class="ca-fe-med-bar" role="img" aria-label="Llevás ' + Math.round(pct * 100) + ' % del camino"><i style="--p:' + pct.toFixed(3) + '"></i></div>';
        p.replaceWith(m);
      }
    }
  }

  /* ───────────────────────── TU PEDIDO ───────────────────────── */
  function pedido() {
    var est = mesa.querySelector('.mp-estado'); if (!est || est.getAttribute('data-ca')) return; est.setAttribute('data-ca', '1');
    var id = A.C && A.C.actual, o = id && N.get(id);
    if (o && o.estado !== 'cancelado') {
      var q = /\bf-alistando\b/.test(est.className) ? quienAtiende(o) : '';
      if (q) { var p = d.createElement('p'); p.className = 'mp-quien'; p.textContent = q + ' lo está alistando'; var ref = est.querySelector('.mp-ref'); (ref || est.lastChild).insertAdjacentElement('afterend', p); }
    }
    // raspadita y garantía: UNA sola tarjeta (no compiten con el héroe ni entre sí)
    var cuerpo = mesa.querySelector('.mp-cuerpo');
    if (cuerpo) {
      var a = cuerpo.querySelector(':scope > .pm-card.grande,:scope > .pm-card.gano.quieta'), g = cuerpo.querySelector(':scope > .pm-gar');
      if (a && g) { var u = d.createElement('section'); u.className = 'ca-fe-post'; a.parentNode.insertBefore(u, a); u.appendChild(a); u.appendChild(g); }
    }
  }

  // «Precio al pesar» (sin precio todavía) en una línea; el código del pedido (A-XXXXX) nunca se parte
  function detalles(raiz) {
    raiz.querySelectorAll('.pt-p').forEach(function (e) { if (e.textContent.trim() === 'Precio al pesar') e.classList.add('ca-fe-pesar'); });
    var RF = /(?<![A-Za-z0-9])[A-Z]-[A-Z0-9]{4,6}(?![A-Za-z0-9])/g;
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), L = [], n;
    while ((n = w.nextNode())) { var pe = n.parentNode; RF.lastIndex = 0; if (pe && pe.closest && !pe.closest('script,style,textarea,input,.ca-fe-ref') && RF.test(n.nodeValue) && pe.closest('.franja-cambio,.franja,.ca-fe-sobre,.mp-ref,.cot-kick')) L.push(n); }
    L.forEach(function (t) {
      var p = t.parentNode, s = t.nodeValue, frag = d.createDocumentFragment(), i = 0, m;
      RF.lastIndex = 0;
      while ((m = RF.exec(s))) { if (m.index > i) frag.appendChild(d.createTextNode(s.slice(i, m.index))); var sp = d.createElement('span'); sp.className = 'ca-fe-ref'; sp.textContent = m[0]; frag.appendChild(sp); i = m.index + m[0].length; }
      if (i < s.length) frag.appendChild(d.createTextNode(s.slice(i)));
      p.replaceChild(frag, t);
    });
  }

  /* ───────────────────────── PROCESO ───────────────────────── */
  var trabajando = false;
  function procesarMesa() {
    if (trabajando) return; trabajando = true;
    try {
      var p = d.body.dataset.pantalla;
      // «Tu canasta» sale completa y quieta al instante: si la pantalla anterior seguía con su animación de entrada, se le quita
      if (p === 'canasta') mesa.classList.remove('adelante', 'atras', 'fade');
      if (p === 'armar') { inicio(); procesarExtras(); } else if (p === 'cat') categoria(); else if (p === 'canasta') canasta(); else if (p === 'pedido') pedido();
      iconizar(mesa); detalles(mesa);
    } catch (e) { try { console.warn('[calma-feria]', e); } catch (x) {} }
    trabajando = false;
  }

  /* ───────────────────────── HOJAS ───────────────────────── */
  function procesarHoja() {
    if (!hoja || trabajando) return; trabajando = true;
    try {
      // el producto: PRIMERO la cantidad (grande); lo demás debajo
      var big = hoja.querySelector('.big-step'), fic = hoja.querySelector('.ficha');
      if (big && fic && !big.getAttribute('data-ca')) {
        big.setAttribute('data-ca', '1');
        var lab = big.previousElementSibling, conv = big.nextElementSibling, ref = fic;
        if (lab && lab.classList.contains('grupo-h')) { ref.after(lab); ref = lab; }
        ref.after(big); ref = big;
        if (conv && conv.classList.contains('conv')) ref.after(conv);
      }
      // el perfil: una entrada a «Pantalla» (letra grande y volver al diseño de antes)
      hoja.querySelectorAll('.grupo > [data-act="tema"]').forEach(function (t) {
        var g = t.parentNode; if (g.querySelector('[data-calma="pantalla"]')) return;
        var b = d.createElement('button'); b.type = 'button'; b.className = 'fila-link'; b.setAttribute('data-calma', 'pantalla');
        b.innerHTML = '<span class="e">' + ico('pantalla', 22) + '</span><span class="t"><b>Pantalla</b><small>Letra grande y diseño de la app</small></span><span class="go" aria-hidden="true">›</span>';
        t.after(b);
      });
      var cp = hoja.querySelector('.perfil-acceso #tlCuentaPerfil'), cb = cp && cp.querySelector(':scope > b');
      if (cp && cb && /Iniciar sesi/.test(cb.textContent)) cp.classList.add('ca-fe-sin-titulo'); // el título y el párrafo ya están arriba
      iconizar(hoja); detalles(hoja);
    } catch (e) { try { console.warn('[calma-feria hoja]', e); } catch (x) {} }
    trabajando = false;
  }

  /* ───────────────────────── Emojis → íconos de trazo ───────────────────────── */
  var MAPA = {
    '🎁': 'regalo', '🎟': 'premio', '🍃': 'hoja', '🌱': 'hoja', '🌿': 'hoja', '🔁': 'repetir', '🔄': 'actualizar', '🔥': 'rayo', '🤝': 'corazon', '🏷': 'precio',
    '⚖': 'balanza', '📖': 'libro', '🧺': 'canasta', '🛍': 'bolsa', '🛵': 'moto', '📍': 'ubicacion', '⚡': 'rayo', '🗓': 'fecha', '📅': 'fecha', '✅': 'ok', '✔': 'ok',
    '✖': 'cerrar', '❌': 'cerrar', '✕': 'cerrar', '✏': 'editar', '📷': 'foto', '🔔': 'aviso', '💬': 'mensaje', '🔐': 'candado', '🔒': 'candado', '🗺': 'ubicacion', '📲': 'telefono',
    '📞': 'telefono', '🧾': 'recibo', '🙏': 'sonrisa', '😍': 'laugh', '🙂': 'sonrisa', '😐': 'meh', '🔍': 'buscar', '🧑': 'persona', '👤': 'persona', '📨': 'enviar',
    '💸': 'efectivo', '⚠': 'alerta', '🔗': 'compartir', '💳': 'tarjeta', '📧': 'mensaje', '🚗': 'camion', '🚶': 'persona', '🏠': 'inicio', '🎉': 'brillo', '✨': 'brillo',
    '👑': 'premio', '⏳': 'reloj', '❓': 'ayuda', '📤': 'enviar', '📥': 'recibo', '🔢': 'lista', '🙋': 'persona', '📱': 'telefono', '🛒': 'carrito',
    '🌙': 'luna', '☀': 'brillo', '📝': 'nota', '👉': 'siguiente', '🔀': 'repetir', '🥑': 'estrella'
  };
  var VS = String.fromCharCode(0xFE0F), ZW = String.fromCharCode(0x200D);
  var RX = new RegExp('(?:\\p{Extended_Pictographic}' + VS + '?(?:' + ZW + '\\p{Extended_Pictographic}' + VS + '?)*)|' + String.fromCharCode(0x2715), 'gu');
  var SALTAR = 'script,style,textarea,input,select,svg,canvas';
  // Dónde un emoji hace de «foto» (comida sin foto) → se cambia por un ícono suave de su pasillo
  var COMIDA = '.pt-e,.em,.re-e,.ficha-e,.li-e,.mp-e,.tp-f,.cot-cambio .e,.it .e,.ing .e,.pm-rec-i .e';
  var PREMIO = '.pm-premio-e,.pm-e,.qd-e,.rg-e,.pf-ico';
  function iconoDe(nodo) {
    var c = nodo.closest && nodo.closest('[class*="c-"],[class*="rc-"]');
    var m = c && String(c.className).match(/\b(?:c|rc)-(frutas|verduras|hierbas|raices|despensa)\b/);
    return CAT_ICO[m ? m[1] : 'verduras'] || 'hoja';
  }
  function flechas(raiz) { // «‹ Volver…» de los botones grandes: un ícono de trazo, no un carácter
    if (!raiz.querySelectorAll) return;
    raiz.querySelectorAll('.cot-b').forEach(function (b) {
      var t = b.firstChild; if (t && t.nodeType === 3 && t.nodeValue.trim().charAt(0) === String.fromCharCode(0x2039)) { t.nodeValue = t.nodeValue.trim().slice(1).trim(); var sp = d.createElement('span'); sp.className = 'ca-fe-i'; sp.innerHTML = Calma.icono('atras', { t: 20 }); b.insertBefore(sp, t); }
    });
  }
  function iconizar(raiz) {
    if (!raiz || !raiz.nodeType) return;
    flechas(raiz);
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), L = [], n;
    while ((n = w.nextNode())) { RX.lastIndex = 0; if (RX.test(n.nodeValue)) L.push(n); }
    RX.lastIndex = 0;
    L.forEach(function (t) {
      var p = t.parentNode; if (!p || !p.closest || p.closest(SALTAR)) return;
      var enComida = p.closest(COMIDA), enPremio = p.closest(PREMIO);
      var s = t.nodeValue, frag = d.createDocumentFragment(), i = 0, m, puesto = 0;
      RX.lastIndex = 0;
      while ((m = RX.exec(s))) {
        var primero = Array.from(m[0].split(VS).join(''))[0], nom = MAPA[primero] || '';
        if (m.index > i) frag.appendChild(d.createTextNode(s.slice(i, m.index)));
        if (!nom && enComida) nom = iconoDe(enComida);
        else if (!nom && enPremio) nom = 'regalo';
        if (nom) { var sp = d.createElement('span'); sp.className = 'ca-fe-i'; sp.innerHTML = Calma.icono(nom, { t: 20 }); frag.appendChild(sp); puesto++; }
        i = m.index + m[0].length;
      }
      RX.lastIndex = 0;
      if (i < s.length) frag.appendChild(d.createTextNode(s.slice(i)));
      // un cuadro de ícono NUNCA queda vacío: si el emoji no tiene ícono propio, va uno de la casa
      if (!puesto && !frag.textContent.trim() && p.children.length === 0) {
        var sp2 = d.createElement('span'); sp2.className = 'ca-fe-i'; sp2.innerHTML = Calma.icono('estrella', { t: 20 }); frag.appendChild(sp2);
      }
      p.replaceChild(frag, t);
    });
  }

  /* ───────────────────────── Observadores ───────────────────────── */
  function conBarra() { html.classList.toggle('ca-fe-barra', !!barra && !barra.classList.contains('hide')); }
  conBarra();
  if (barra) new MutationObserver(conBarra).observe(barra, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(function () { procesarMesa(); }).observe(mesa, { childList: true, subtree: true });
  if (hoja) new MutationObserver(function () { procesarHoja(); }).observe(hoja, { childList: true, subtree: true });
  // avisos, cotización a pantalla completa y lo que se agrega después
  new MutationObserver(function (L) {
    if (trabajando) return;
    trabajando = true;
    try { L.forEach(function (r) { r.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !mesa.contains(n) && !(hoja && hoja.contains(n))) iconizar(n); }); }); } catch (e) {}
    trabajando = false;
  }).observe(d.body, { childList: true, subtree: true });
  procesarMesa(); procesarHoja(); iconizar(d.body);
});
