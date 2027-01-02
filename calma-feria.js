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

/* ═══════════════════════════════════════════════════════════════════════════════════════════════
   MANDADOS DEL CENTRO COMERCIAL · los locales (el ÚNICO lugar donde se cambian) · SOLO Los Ángeles
   Los nombres son de prueba hasta que el dueño hable con los vecinos. Sin horarios, teléfonos ni logos.
     id      · llave corta (no se cambia una vez que hay pedidos)
     nombre  · cómo se llama el local (sale en la hoja y en la nota del pedido)
     que     · una palabra: qué es (sale en la nota: «Musmanni (pan)»)
     sub     · frase corta bajo el nombre en la hoja
     icono   · nombre de ícono de Calma.icono (pan · huella · carrito · bolsa …)
     tono    · ambar · turquesa · morado · azul · indigo · rosa · tierra …
     ideas   · 3 a 5 sugerencias de un toque
   ═══════════════════════════════════════════════════════════════════════════════════════════════ */
var CENTRO = {
  titulo: 'Mandados del centro comercial',
  locales: [
    { id: 'pan', nombre: 'Musmanni', que: 'pan', sub: 'Pan y repostería', icono: 'pan', tono: 'ambar',
      ideas: ['Baguette', 'Pan cuadrado', 'Bollitos', 'Pan dulce', 'Queque'] },
    { id: 'mascotas', nombre: 'VetSmart', que: 'mascotas', sub: 'Cosas para tu mascota', icono: 'huella', tono: 'turquesa',
      ideas: ['Comida para perro', 'Comida para gato', 'Arena para gato', 'Premios para perro'] },
    { id: 'super', nombre: 'El Brujo', que: 'súper', sub: 'Minisúper', icono: 'carrito', tono: 'morado',
      ideas: ['Leche', 'Huevos', 'Arroz', 'Café', 'Papel higiénico'] }
  ]
};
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
  var CAT_FOTO = { frutas: 'manzana', verduras: 'cat_verduras', hierbas: 'cat_hierbas', despensa: 'huevos', raices: 'papa', recetas: 'cat_recetas' };
  var hayFoto = function (k) { return !!(window.ARAMO_FOTOS && window.ARAMO_FOTOS[k]); };
  var CAT_ICO = { frutas: 'manzana', verduras: 'hoja', hierbas: 'hoja', raices: 'zanahoria', despensa: 'huevo', recetas: 'libro' };

  /* ───────────────────────── INICIO ───────────────────────── */
  // UNA sola tarjeta de pedido, chata, arriba del saludo (dueño, 1 ene 2027: «que solo se vea la primera tarjeta»). canasta.js ya escogió
  // cuál (la que pide respuesta o la más reciente) y deja el «y N más» que lleva a «Mis pedidos». Se toca entera.
  function pedidosArriba(ini) {
    var fr = ini.querySelector('.franja'); if (!fr) return null;
    var box = d.createElement('section'); box.className = 'ca-fe-pedidos'; box.setAttribute('aria-label', 'Tu pedido');
    var t = tarjetaPedido(fr); if (t) box.appendChild(t);
    var mas = ini.querySelector('.fe-mas'); if (mas) box.appendChild(mas);
    return box.children.length ? box : null;
  }
  function tarjetaPedido(fr) {
    var o = N.get(fr.getAttribute('data-id')); if (!o) return null;
    var k = (fr.className.match(/\bf-(\w+)/) || [])[1] || 'enviado', pide = fr.getAttribute('data-pide') || '';
    var q = k === 'alistando' ? quienAtiende(o) : '', env = !!(o.retiro && o.retiro.envio);
    var tit = pide || (k === 'cancelado' ? (fr.querySelector('span').textContent.split('·').pop() || '').trim() : k === 'enviado' ? 'Ya se lo mandamos a la tienda' : k === 'recibido' ? 'La tienda ya lo recibió' : k === 'alistando' ? (q ? q + ' lo está alistando' : 'Lo estamos alistando') : k === 'listo' ? (env ? 'Tu pedido va en camino' : 'Tu pedido está listo') : 'Tu pedido');
    var tot = 0; try { tot = N.totalDe(o); } catch (e) {}
    var paso = '', F = N.FASES4 || [], idx = -1, avance = '';
    try { paso = N.paso4De(o); } catch (e) {}
    F.forEach(function (x, i) { if (x.k === paso) idx = i; });
    if (k !== 'cancelado') avance = '<span class="ca-fe-pasos" aria-hidden="true">' + F.map(function (x, i) { return '<i class="' + (i < idx || (i === idx && paso === 'entregado') ? 'si' : i === idx ? 'ya' : '') + '"></i>'; }).join('') + '</span>';
    var box = d.createElement('button'); box.type = 'button';
    box.className = 'ca-fe-heroe ca-fe-h-pedido ca-fe-chico' + (pide ? ' pide' : '');
    box.setAttribute('data-act', 'ver'); box.setAttribute('data-id', o.id);
    box.innerHTML = '<span class="ca-fe-sobre"><i></i>Pedido ' + esc(o.ref) + (tot ? ' · ' + colones(tot) : '') + '</span><span class="ca-fe-h-tit">' + esc(tit) + '</span>' + avance +
      '<span class="ca-fe-h-btn"><span class="sr">Ver cómo va</span>' + ico('siguiente', 22) + '</span>';
    fr.classList.add('ca-fe-oculta');
    return box;
  }
  function heroeDe(ini) {
    var card = ini.querySelector('.pm-inicio .pm-card.oro:not(.suave),.pm-inicio .pm-card.gano,.pm-inicio .pm-card.verde,.pm-inicio .pm-card.regalo[data-act="perfil"]');
    var box = d.createElement('section');
    box.className = 'ca-fe-heroe';
    if (card) { // un premio o una reposición esperando
      var act = card.getAttribute('data-act') || 'pm-promos', id = card.getAttribute('data-id');
      var go = card.querySelector('.pm-go'), lab = go && !go.hasAttribute('aria-hidden') ? go.textContent.trim() : 'Ver mis premios';
      var b = card.querySelector('.pm-t b'), s = card.querySelector('.pm-t small');
      var invita = card.classList.contains('regalo'); if (invita) lab = 'Crear mi cuenta'; // el invitado: su primer pedido va con regalo
      box.className += ' ca-fe-h-premio';
      box.innerHTML = '<p class="ca-fe-sobre"><i></i>' + (invita ? 'Tu primer pedido' : 'Para vos') + '</p><h3 class="ca-fe-h-tit">' + (b ? b.innerHTML : '') + '</h3><p class="ca-fe-h-txt">' + (s ? s.innerHTML : '') + '</p>' +
        '<button type="button" class="ca-fe-h-btn" data-act="' + esc(act) + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + (invita ? ' data-v="crear"' : '') + '>' + esc(lab) + ico('siguiente', 20) + '</button>';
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
    var fotos = o.items.slice().sort(function (a, b) { return String(a.n || '').localeCompare(String(b.n || ''), 'es', { sensitivity: 'base' }); }).slice(0, 3).map(function (it) { return '<i>' + A.foto(it.k, it.e) + '</i>'; }).join('');
    var tot = 0; try { tot = N.totalDe(o); } catch (e) {}
    var n = o.items.length, b = d.createElement('button');
    b.type = 'button'; b.className = 'ca-fe-siempre'; b.setAttribute('data-act', 'repetir'); b.setAttribute('data-id', o.id); if (express) b.setAttribute('data-express', express);
    b.innerHTML = '<span class="ca-fe-pila">' + fotos + '</span><span class="ca-fe-siempre-t"><small>Lo de siempre</small><b>' + n + (n === 1 ? ' producto' : ' productos') + ' · ' + colones(tot) + '</b></span><span class="ca-fe-siempre-b">' + ico('repetir', 18) + 'Pedir lo mismo</span>';
    if (rep) { rep.hidden = true; rep.classList.add('ca-fe-oculta'); }
    return b;
  }

  function inicio() {
    var ini = $('tlIni'); if (!ini || ini.getAttribute('data-ca')) return; ini.setAttribute('data-ca', '1');
    // 1 · saludo
    var t = ini.querySelector('.ini-t'); if (t) t.innerHTML = saludo();
    // 2 · los pedidos en curso, arriba del saludo; si no hay, la pieza héroe de siempre (un premio)
    var ps = null; try { ps = pedidosArriba(ini); } catch (e) { ps = null; }
    if (ps) ini.insertBefore(ps, ini.firstChild);
    var h = null; try { h = ps ? null : heroeDe(ini); } catch (e) { h = null; }
    // 3 · «Más ideas» pasa a ser la sexta categoría
    var nav = $('tlPasillos'), ideas = $('tlIdeas');
    if (nav && ideas) {
      var fr = hayFoto(CAT_FOTO.recetas);
      ideas.className = 'qd qd-recetas ca-fe-ideas' + (fr ? ' qd-foto' : '');
      ideas.innerHTML = '<span class="qd-e">' + (fr ? A.foto(CAT_FOTO.recetas, '', 'cat-f') : ico('libro', 34)) + '</span><b>Recetas</b><small>Para armar tu canasta</small>';
      nav.appendChild(ideas);
    }
    // 4 · UNA tarjeta: promos + invitar a un vecino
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
    // 5 · el premio (o «Crear mi cuenta») y «Lo de siempre» van DEBAJO de las categorías: arriba nada estorba para llegar a comprar
    var siempre = null; try { siempre = loDeSiempre(ini); } catch (e) {}
    if (menu) {
      var ref2 = menu.querySelector(':scope > .pm-promesa') || menu.querySelector(':scope > .ca-fe-extra');
      [h, siempre].forEach(function (x) { if (x) menu.insertBefore(x, ref2); });
    }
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
      var on = nav.querySelector('.on'); if (on && !nav.getAttribute('data-vista')) { nav.setAttribute('data-vista', '1'); try { nav.scrollLeft = Math.max(0, nav.scrollLeft + on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2); } catch (e) {} }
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
    var RF = /(^|[^A-Za-z0-9])([A-Z]-[A-Z0-9]{4,6})(?![A-Za-z0-9])/g;
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), L = [], n;
    while ((n = w.nextNode())) { var pe = n.parentNode; RF.lastIndex = 0; if (pe && pe.closest && !pe.closest('script,style,textarea,input,.ca-fe-ref') && RF.test(n.nodeValue) && pe.closest('.franja-cambio,.franja,.ca-fe-sobre,.mp-ref,.cot-kick')) L.push(n); }
    L.forEach(function (t) {
      var p = t.parentNode, s = t.nodeValue, frag = d.createDocumentFragment(), i = 0, m;
      RF.lastIndex = 0;
      while ((m = RF.exec(s))) { var ini = m.index + m[1].length; if (ini > i) frag.appendChild(d.createTextNode(s.slice(i, ini))); var sp = d.createElement('span'); sp.className = 'ca-fe-ref'; sp.textContent = m[2]; frag.appendChild(sp); i = m.index + m[0].length; }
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
      try { Mand.sinc(p); } catch (e) { try { console.warn('[calma-feria mandados]', e); } catch (x) {} }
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
  var SALTAR = 'script,style,textarea,input,select,svg,canvas,.wa-crudo';   // lo que escribió la persona se muestra tal cual, con sus dibujitos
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

  /* ───────────────────────── MANDADOS DEL CENTRO COMERCIAL ─────────────────────────
     Solo con Los Ángeles. Lo que el cliente encarga se guarda en el aparato (aramo_calma_mandados) y viaja como TEXTO
     dentro de la NOTA del pedido, en un bloque al final. Nada de columnas, tablas ni nube nueva.
       · notaFinal(nota, est)      arma la nota que se envía (idempotente: quita el bloque viejo antes de poner el nuevo)
       · AramoNube.crear           se envuelve aquí: es el único punto por donde sale un pedido nuevo (canasta.js no se toca)
       · AramoNube.guardarSuscripcion  se envuelve para que el pedido semanal NO repita los mandados
     La nota que el cliente ve y edita (C.nota) nunca lleva el bloque. */
  var Mand = (function () {
    var KEY = 'aramo_calma_mandados';
    var ENC = '[Mandados del centro comercial]';
    var PIE = 'Se pagan aparte, con la factura del local.';
    var NOTA_MAX = 300;   // lo que acepta la nube: supabase-taller-validaciones.sql → aramo_texto(nota, 300)
    var BLOQUE_MAX = 240; // lo que puede medir el bloque; al cliente le quedan ≥ 57 letras para su propia nota
    var ESP = ' ';        // la nube borra los saltos de línea de la nota: con este espacio antes de cada salto, sin saltos igual se lee
    var SEP = ESP + '\n\n';
    var TOPE_MAX = 999999;
    var vista = null, hojaEl = null;

    function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    function pesos(n) { return '₡' + String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
    function local(id) { for (var i = 0; i < CENTRO.locales.length; i++) if (CENTRO.locales[i].id === id) return CENTRO.locales[i]; return null; }
    function minusc(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

    /* ── lo guardado en el aparato ── */
    function leer() {
      var e = null; try { e = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (x) {}
      if (!e || typeof e !== 'object') e = {};
      if (!e.items || typeof e.items !== 'object') e.items = {};
      if (!e.bor || typeof e.bor !== 'object') e.bor = {};
      return e;
    }
    function guardar(e) { try { localStorage.setItem(KEY, JSON.stringify(e)); } catch (x) {} }
    function borrarTodo() { try { localStorage.removeItem(KEY); } catch (x) {} }

    /* ── el texto del bloque ── */
    function limpioTexto(t) {
      return String(t == null ? '' : t).replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
        .split(/[\r\n]+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join(', ').replace(/,\s*,/g, ',').trim();
    }
    function lineaDe(l, m) { return '- ' + l.nombre + ' (' + l.que + '): ' + m.texto + (m.tope ? ' · hasta ' + pesos(m.tope) : ''); }
    // El bloque, línea por línea:
    //   [Mandados del centro comercial]
    //   - Musmanni (pan): 1 baguette, 6 bollitos
    //   - VetSmart (mascotas): comida perro adulto 2 kg · hasta ₡8.000
    //   Se pagan aparte, con la factura del local.
    function bloque(est) {
      var L = [];
      CENTRO.locales.forEach(function (l) { var m = est.items[l.id]; if (m && m.texto) L.push(lineaDe(l, m)); });
      if (!L.length) return '';
      return ENC + ESP + '\n' + L.join(ESP + '\n') + ESP + '\n' + PIE;
    }
    // Lo guardado puede venir viejo o a mano: se deja limpio y dentro del tope
    function ajustar(est) {
      var limpio = { items: {}, bor: est.bor || {} };
      CENTRO.locales.forEach(function (l) {
        var m = est.items[l.id]; if (!m || typeof m !== 'object') return;
        var t = limpioTexto(m.texto), tope = Math.max(0, Math.min(TOPE_MAX, Math.floor(+m.tope || 0)));
        if (!t) return;
        var libre = libres(limpio, l.id, tope); if (t.length > libre) t = t.slice(0, Math.max(0, libre)).replace(/[\s,;]+$/, '');
        if (t) limpio.items[l.id] = { texto: t, tope: tope };
      });
      return limpio;
    }
    // Cuántas letras puede tener el texto de ESTE local (lo que ya ocupan el encabezado, el pie y los otros locales se descuenta)
    function libres(est, id, tope) {
      var c = { items: {} }, k;
      for (k in est.items) if (k !== id) c.items[k] = est.items[k];
      c.items[id] = { texto: 'x', tope: tope || 0 };
      return Math.max(0, BLOQUE_MAX - bloque(c).length + 1);
    }
    function recortar(t, n) {
      if (n <= 0) return '';
      if (t.length <= n) return t;
      var c = t.slice(0, n - 1), sp = c.lastIndexOf(' ');
      if (sp > n * 0.6) c = c.slice(0, sp);
      return c.replace(/[\s,;.:\-]+$/, '') + '…';
    }
    function sinBloque(nota) {
      var n = String(nota == null ? '' : nota), i = n.indexOf(ENC);
      return i < 0 ? n : n.slice(0, i).replace(/\s+$/, '');
    }
    // La nota que se envía = la nota del cliente + (si hay) una línea en blanco + el bloque. Sin mandados y sin bloque viejo: la misma nota, letra por letra.
    function notaFinal(nota, est) {
      var base = sinBloque(nota), b = bloque(est);
      if (!b) return base;
      var lugar = NOTA_MAX - b.length - SEP.length;
      if (base.length > lugar) base = recortar(base, lugar);
      return base ? base + SEP + b : b;
    }
    // Lo que el cliente alcanza a escribir en su propia nota cuando hay mandados
    function lugarNota(est) { var b = bloque(est); return b ? Math.max(0, NOTA_MAX - b.length - SEP.length) : NOTA_MAX; }

    /* ── ¿es Los Ángeles? ── */
    function esLA(k) {
      var s = null; try { s = k && A.suc(k); } catch (e) {}
      if (!s) return false;
      var n = norm((s.k || '') + ' ' + (s.zona || '') + ' ' + (s.n || ''));
      return n.indexOf('angeles') >= 0 || n.indexOf('lasr') >= 0;
    }
    function habilitado() { try { return !A.C.cambio && esLA(A.C.retiro.suc); } catch (e) { return false; } }
    function seUne() { try { return !!A.unir(); } catch (e) { return false; } }

    /* ── envolver AramoNube.crear y guardarSuscripcion (los dos únicos puntos de salida) ── */
    function alEnviar(id, antes) {
      var fin = function () { try { if (N.rechazo && N.rechazo(id)) { guardar(antes); } } catch (e) {} sincTodo(); };
      try { Promise.resolve(N.esperarEnvio(id)).then(fin, fin); } catch (e) { fin(); }
    }
    if (typeof N.crear === 'function' && !N.crear.__calmaMandados) {
      var crear0 = N.crear;
      N.crear = function (o) {
        var antes = null;
        try {
          if (o && typeof o === 'object' && esLA(o.sucursal)) {
            var est = ajustar(leer()), n2 = notaFinal(o.nota, est);
            if (n2 !== o.nota) o = Object.assign({}, o, { nota: n2 });
            if (bloque(est)) { antes = leer(); borrarTodo(); }
          }
        } catch (e) { try { console.warn('[calma-feria mandados]', e); } catch (x) {} }
        var r = crear0.call(this, o);
        if (antes && r && r.id) alEnviar(r.id, antes);
        return r;
      };
      N.crear.__calmaMandados = true;
    }
    if (typeof N.guardarSuscripcion === 'function' && !N.guardarSuscripcion.__calmaMandados) {
      var sus0 = N.guardarSuscripcion;
      N.guardarSuscripcion = function (dd) {
        try {
          if (dd && dd.data && typeof dd.data.nota === 'string' && dd.data.nota.indexOf(ENC) >= 0) dd = Object.assign({}, dd, { data: Object.assign({}, dd.data, { nota: sinBloque(dd.data.nota) }) });
        } catch (e) {}
        return sus0.call(this, dd);
      };
      N.guardarSuscripcion.__calmaMandados = true;
    }

    /* ── leer el bloque de una nota (para mostrarlo en «Tu pedido») ── */
    function leerBloque(nota) {
      var n = String(nota || ''), i = n.indexOf(ENC); if (i < 0) return null;
      var t = n.slice(i + ENC.length), j = t.lastIndexOf(PIE); if (j >= 0) t = t.slice(0, j);
      var re = /(?:^|\s)-\s([^()\n]{1,40}?)\s\(([^()\n]{1,24})\):\s/g, marcas = [], m;
      while ((m = re.exec(t))) marcas.push({ ini: m.index, fin: re.lastIndex, nombre: m[1].trim(), que: m[2].trim() });
      if (!marcas.length) return null;
      return marcas.map(function (x, k) {
        var cola = t.slice(x.fin, k + 1 < marcas.length ? marcas[k + 1].ini : t.length).replace(/\s+$/, '');
        var h = cola.match(/^([\s\S]*?)\s·\s+hasta\s+(₡[\d.]+)\s*$/);
        return { nombre: x.nombre, que: x.que, texto: (h ? h[1] : cola).trim(), tope: h ? h[2] : '' };
      });
    }
    function porNombre(nombre) { var n = norm(nombre); for (var i = 0; i < CENTRO.locales.length; i++) if (norm(CENTRO.locales[i].nombre) === n) return CENTRO.locales[i]; return null; }

    /* ── piezas de pantalla ── */
    function nombresHay(est) { return CENTRO.locales.filter(function (l) { return est.items[l.id] && est.items[l.id].texto; }); }
    function unirNombres(L) {
      var n = L.map(function (l) { return l.nombre; });
      return n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1];
    }
    function htmlEntrada(est, chica) {
      var hay = nombresHay(est);
      var tit = hay.length ? 'Mandados anotados' : '¿Algo más del centro comercial?';
      var sub = hay.length ? esc(unirNombres(hay)) + ' · se pagan al recibir' : (chica ? 'Pan, mascotas o súper, en el mismo viaje.' : 'Pan, mascotas o súper: te lo traemos en el mismo viaje.');
      return '<button type="button" class="ca-ce-entrada ca-t-indigo' + (hay.length ? ' ca-ce-hay' : '') + (chica ? ' ca-ce-chica' : '') + '" data-ca-ce="abrir">' +
        '<span class="ca-ce-ico">' + ico(hay.length ? 'ok' : 'bolsa', 24) + '</span>' +
        '<span class="ca-ce-t"><b>' + tit + '</b><small>' + sub + '</small></span>' +
        '<span class="ca-ce-pil">' + (hay.length ? 'Cambiar' : 'Agregar') + '</span></button>';
    }
    function textoLocal(m) { return esc(m.texto) + (m.tope ? ' <span class="ca-ce-hasta">· hasta ' + esc(pesos(m.tope)) + '</span>' : ''); }
    function htmlBloque(est) {
      var hay = nombresHay(est), unir = seUne(), largo = false;
      try { largo = String(A.C.nota || '').trim().length > lugarNota(est); } catch (e) {}
      var filas = hay.map(function (l) {
        var m = est.items[l.id];
        return '<li class="ca-ce-fila ca-t-' + l.tono + '"><span class="ca-ico ca-ico--suave">' + ico(l.icono, 24) + '</span>' +
          '<span class="ca-ce-fila-t"><b>' + esc(l.nombre) + '</b><span>' + textoLocal(m) + '</span></span>' +
          '<span class="ca-ce-acc"><button type="button" data-ca-ce="local" data-id="' + esc(l.id) + '">Cambiar</button>' +
          '<button type="button" data-ca-ce="quitar" data-id="' + esc(l.id) + '">Quitar</button></span></li>';
      }).join('');
      return '<div class="ca-ce-cab"><p class="ca-ce-sobre">Mandados</p><button type="button" class="ca-ce-otro" data-ca-ce="abrir">' + ico('mas', 18) + 'Otro local</button></div>' +
        '<ul class="ca-ce-lista">' + filas + '</ul>' +
        '<p class="ca-ce-pago">' + ico('recibo', 20) + '<span>Se pagan aparte al recibir, con la factura del local. Sin recargo. El total de tu pedido no cambia.</span></p>' +
        (unir ? '<p class="ca-ce-aviso">' + ico('info', 20) + '<span>Con este pedido sumado al que ya tenés abierto no viajan. Tocá «Prefiero un pedido aparte» y salen juntos.</span></p>' : '') +
        (largo ? '<p class="ca-ce-aviso">' + ico('info', 20) + '<span>Tu nota es larga: al enviar se acorta para que quepan los mandados.</span></p>' : '');
    }
    // pone, cambia o quita UNA pieza dentro de la pantalla (idempotente: si no cambió nada, no toca el DOM)
    function asegura(clase, tag, firma, html, colocar) {
      var viejo = mesa.querySelector('.' + clase);
      if (!firma) { if (viejo) viejo.remove(); return; }
      if (viejo && viejo.getAttribute('data-sig') === firma) return;
      var el = d.createElement(tag); el.className = clase; el.setAttribute('data-sig', firma); el.innerHTML = html;
      if (viejo) viejo.replaceWith(el); else if (!colocar(el)) return;
    }
    function sincInicio() {
      var est = ajustar(leer()), nav = $('tlPasillos');
      var ver = habilitado() && !seUne() && !!nav;
      asegura('ca-ce-inicio', 'section', ver ? 'i|' + JSON.stringify(est.items) : '', htmlEntrada(est, false), function (el) { nav.insertAdjacentElement('afterend', el); return true; });
    }
    function sincCanasta() {
      var est = ajustar(leer()), hay = nombresHay(est).length, ok = habilitado();
      var ancla = mesa.querySelector('.canasta-preview') || $('tlSecBloques');
      var largo = ''; try { largo = String(A.C.nota || '').trim().length > lugarNota(est) ? 'L' : ''; } catch (e) {}
      var unir = seUne();
      var firma = !ok || !ancla ? '' : hay ? 'b|' + JSON.stringify(est.items) + '|' + largo + (unir ? 'U' : '') : (unir ? '' : 'v');
      asegura('ca-ce-canasta', 'section', firma, hay ? htmlBloque(est) : htmlEntrada(est, true), function (el) { ancla.insertAdjacentElement('afterend', el); return true; });
      var cc = mesa.querySelector('.ca-ce-canasta'); if (cc) cc.classList.toggle('ca-ce-lleno', hay > 0);
    }
    // En «Canasta» (la lista con la nota): la nota ya no admite tanto, y se avisa con calma
    function sincLista() {
      var inp = $('tlNota'); if (!inp) return;
      var est = ajustar(leer()), lug = lugarNota(est), ver = habilitado() && !seUne() && nombresHay(est).length > 0;
      var g = inp.closest('.grupo'), viejo = mesa.querySelector('.ca-ce-notalim');
      if (!ver) { if (inp.hasAttribute('data-ca-ce-ml')) { inp.removeAttribute('maxlength'); inp.removeAttribute('data-ca-ce-ml'); } if (viejo) viejo.remove(); return; }
      if (inp.getAttribute('data-ca-ce-ml') !== String(lug)) { inp.setAttribute('maxlength', String(lug)); inp.setAttribute('data-ca-ce-ml', String(lug)); }
      var txt = 'Con los mandados, tu nota admite hasta ' + lug + ' letras.';
      if (viejo && viejo.getAttribute('data-sig') === txt) return;
      var p = d.createElement('p'); p.className = 'ca-ce-notalim'; p.setAttribute('data-sig', txt); p.textContent = txt;
      if (viejo) viejo.replaceWith(p); else if (g) g.insertAdjacentElement('afterend', p);
    }
    // En «Tu pedido»: el bloque de la nota, como una tarjetita tranquila
    function sincPedido() {
      var cuerpo = mesa.querySelector('.mp-cuerpo'); if (!cuerpo) return;
      var o = null; try { o = A.C && A.C.actual && N.get(A.C.actual); } catch (e) {}
      var L = o ? leerBloque(o.nota) : null;
      var firma = L ? 'p|' + JSON.stringify(L) : '';
      var html = '';
      if (L) {
        html = '<p class="ca-ce-sobre">Mandados del centro comercial</p><ul class="ca-ce-lista">' + L.map(function (x) {
          var l = porNombre(x.nombre);
          return '<li class="ca-ce-fila ca-t-' + (l ? l.tono : 'grafito') + '"><span class="ca-ico ca-ico--suave">' + ico(l ? l.icono : 'bolsa', 24) + '</span>' +
            '<span class="ca-ce-fila-t"><b>' + esc(x.nombre) + '</b><span>' + esc(x.texto) + (x.tope ? ' <span class="ca-ce-hasta">· hasta ' + esc(x.tope) + '</span>' : '') + '</span></span></li>';
        }).join('') + '</ul><p class="ca-ce-pago">' + ico('recibo', 20) + '<span>Se pagan aparte al recibir, con la factura del local. Sin recargo.</span></p>';
      }
      asegura('ca-ce-pedido', 'section', firma, html, function (el) {
        var det = cuerpo.querySelector('.mp-filas,#tlDetalle,.mp-detalle'), seg = cuerpo.querySelector('.seguir');
        if (det) det.insertAdjacentElement('beforebegin', el); else if (seg) seg.insertAdjacentElement('beforebegin', el); else cuerpo.appendChild(el);
        return true;
      });
    }
    function sinc(p) {
      if (p === 'armar') sincInicio();
      else if (p === 'canasta') sincCanasta();
      else if (p === 'lista') sincLista();
      else if (p === 'pedido') sincPedido();
    }
    function sincTodo() { try { sinc(d.body.dataset.pantalla); } catch (e) { try { console.warn('[calma-feria mandados]', e); } catch (x) {} } }

    /* ── la hoja: primero los locales, después lo que se quiere de uno ── */
    function htmlLista(est) {
      var hay = nombresHay(est).length;
      var filas = CENTRO.locales.map(function (l) {
        var m = est.items[l.id];
        return '<button type="button" class="ca-fila ca-ce-local ca-t-' + l.tono + (m ? ' ca-ce-ya' : '') + '" data-ca-ce="local" data-id="' + esc(l.id) + '">' +
          '<span class="ca-ico">' + ico(l.icono, 24) + '</span>' +
          '<span class="ca-fila-t"><b>' + esc(l.nombre) + '</b><small>' + (m ? textoLocal(m) : esc(l.sub)) + '</small></span>' +
          (m ? '<span class="ca-ce-marca">' + ico('ok', 18) + 'Anotado</span>' : ico('siguiente', 20)) + '</button>';
      }).join('');
      return '<p class="ca-ce-intro">Elegí un local y escribí qué querés. Te lo compramos allá y llega en el mismo viaje.</p>' +
        '<div class="ca-lista">' + filas + '</div>' +
        '<p class="ca-ce-pago">' + ico('recibo', 20) + '<span>Se pagan aparte al recibir, con la factura del local. Sin recargo. El total de tu pedido no cambia.</span></p>' +
        '<div class="ca-ce-pie"><button type="button" class="ca-ce-boton" data-ca-ce="cerrar">' + (hay ? 'Listo' : 'Cerrar') + '</button></div>';
    }
    function htmlLocal(l, est) {
      var ya = est.items[l.id], b = est.bor[l.id] || ya || { texto: '', tope: 0 };
      var tope = +b.tope || 0, texto = String(b.texto || '');
      var chips = l.ideas.map(function (t, i) { return '<button type="button" class="ca-chip" aria-pressed="false" data-ca-ce="idea" data-i="' + i + '">' + esc(t) + '</button>'; }).join('');
      return '<button type="button" class="ca-pastilla ca-ce-volver" data-ca-ce="lista">' + ico('atras', 20) + 'Locales</button>' +
        '<p class="ca-ce-intro ca-ce-intro--local ca-t-' + l.tono + '"><span class="ca-ico ca-ico--suave">' + ico(l.icono, 24) + '</span><span>Te lo compramos en <b>' + esc(l.nombre) + '</b> y llega con tu pedido.</span></p>' +
        '<label class="ca-ce-et" for="caCeTexto">Escribilo como en una lista de papel</label>' +
        '<textarea id="caCeTexto" class="ca-ce-texto" rows="4" autocomplete="off" placeholder="Ej.: ' + esc(l.ideas.slice(0, 2).map(minusc).join(', ')) + '">' + esc(texto) + '</textarea>' +
        '<p class="ca-ce-cuenta" id="caCeCuenta" role="status" aria-live="polite"></p>' +
        '<p class="ca-ce-et">Un toque para sumar</p><div class="ca-chips ca-ce-ideas">' + chips + '</div>' +
        '<label class="ca-ce-et" for="caCeTope">Gastar hasta <small>opcional</small></label>' +
        '<div class="ca-ce-tope"><span aria-hidden="true">₡</span><input id="caCeTope" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="Sin tope" value="' + (tope ? esc(String(tope).replace(/\B(?=(\d{3})+(?!\d))/g, '.')) : '') + '"></div>' +
        '<p class="ca-ce-apoyo">Es lo máximo que querés gastar. Se paga aparte, con la factura del local.</p>' +
        '<p class="ca-ce-error" id="caCeError" role="alert" hidden>Escribí qué querés que te traigamos.</p>' +
        '<div class="ca-ce-pie"><button type="button" class="ca-ce-boton" data-ca-ce="agregar">' + (ya ? 'Guardar cambios' : 'Agregar al pedido') + '</button>' +
        (ya ? '<button type="button" class="ca-ce-sec" data-ca-ce="quitar" data-id="' + esc(l.id) + '" data-vuelve="1">Quitar de mi pedido</button>' : '') + '</div>';
    }
    function pintarHoja(id) {
      if (!hojaEl) return;
      var est = ajustar(leer()), l = id ? local(id) : null;
      var cab = hojaEl.querySelector('.ca-hoja-cab h2'), cu = hojaEl.querySelector('.ca-hoja-cuerpo');
      vista = l ? l.id : null;
      est.bor = leer().bor;
      cab.textContent = l ? '¿Qué te traemos de ' + l.nombre + '?' : CENTRO.titulo;
      hojaEl.setAttribute('aria-label', cab.textContent);
      cu.innerHTML = l ? htmlLocal(l, est) : htmlLista(est);
      cu.scrollTop = 0;
      if (l) { actualizarLocal(); if (!Calma.esTel()) { var ta = $('caCeTexto'); if (ta) try { ta.focus({ preventScroll: true }); } catch (e) {} } }
    }
    function abrir(id) {
      if (!habilitado()) return;
      if (hojaEl) { pintarHoja(id || null); return; }
      hojaEl = Calma.hoja(CENTRO.titulo, '', { clase: 'ca-ce-hoja', alCerrar: function () { hojaEl = null; vista = null; sincTodo(); } });
      pintarHoja(id || null);
    }
    function cerrarHoja() { if (hojaEl) Calma.cerrar(); }

    // lo que hay escrito ahora en la hoja de un local
    function estadoLocal() {
      var ta = $('caCeTexto'), tp = $('caCeTope'); if (!ta || !vista) return null;
      return { id: vista, texto: ta.value, tope: Math.min(TOPE_MAX, parseInt(String(tp ? tp.value : '').replace(/\D/g, ''), 10) || 0) };
    }
    function actualizarLocal() {
      var e = estadoLocal(); if (!e) return;
      var ta = $('caCeTexto'), est = ajustar(leer()), lib = libres(est, e.id, e.tope);
      ta.maxLength = lib;
      var resta = lib - ta.value.length, cu = $('caCeCuenta');
      if (cu) {
        cu.textContent = resta < 0 ? 'Se pasa por ' + (-resta) + ' letras. Quitá algo para que quepa en el pedido.' : resta === 0 ? 'Llegaste al tope de lo que cabe en un pedido. Para más, hacé otro pedido.' : resta <= 60 ? 'Te caben ' + resta + ' letras más.' : '';
        cu.classList.toggle('ca-ce-tope-ya', resta <= 0);
      }
      var bajo = norm(ta.value);
      hojaEl.querySelectorAll('[data-ca-ce="idea"]').forEach(function (b) {
        var t = CENTRO.locales.filter(function (x) { return x.id === e.id; })[0].ideas[+b.getAttribute('data-i')];
        b.setAttribute('aria-pressed', String(bajo.split(/\s*,\s*/).indexOf(norm(t)) >= 0));
      });
    }
    function borrador() {
      var e = estadoLocal(); if (!e) return;
      var est = leer(); est.bor[e.id] = { texto: e.texto, tope: e.tope }; guardar(est);
    }
    function sumarIdea(i) {
      var ta = $('caCeTexto'), l = local(vista); if (!ta || !l) return;
      var t = l.ideas[i], v = ta.value.replace(/\s+$/, ''), partes = v ? v.split(/\s*,\s*/) : [], k = -1;
      partes.forEach(function (p, n) { if (norm(p) === norm(t)) k = n; });
      if (k >= 0) { partes.splice(k, 1); ta.value = partes.join(', '); }
      else {
        var nuevo = v ? v.replace(/[,\s]+$/, '') + ', ' + minusc(t) : t;
        if (nuevo.length > ta.maxLength) { actualizarLocal(); var cu = $('caCeCuenta'); if (cu) { cu.textContent = 'Llegaste al tope de lo que cabe en un pedido. Para más, hacé otro pedido.'; cu.classList.add('ca-ce-tope-ya'); } return; }
        ta.value = nuevo;
      }
      var er = $('caCeError'); if (er) er.hidden = true;
      actualizarLocal(); borrador();
    }
    function agregar() {
      var e = estadoLocal(), l = e && local(e.id); if (!l) return;
      var t = limpioTexto(e.texto);
      if (!t) { var er = $('caCeError'); if (er) er.hidden = false; var ta = $('caCeTexto'); if (ta) ta.focus(); return; }
      if (t.length > libres(ajustar(leer()), l.id, e.tope)) { actualizarLocal(); var ta2 = $('caCeTexto'); if (ta2) ta2.focus(); return; }
      var est = leer(); est.items[l.id] = { texto: t, tope: e.tope }; delete est.bor[l.id];
      est = Object.assign({}, est, { items: ajustar(est).items }); guardar(est);
      pintarHoja(null); sincTodo();
    }
    function quitar(id, vuelve) {
      var l = local(id); if (!l) return;
      var est = leer(), antes = est.items[id], bor = est.bor[id];
      delete est.items[id]; delete est.bor[id]; guardar(est);
      sincTodo();
      if (vuelve && hojaEl) pintarHoja(null);
      if (antes && !hojaEl) { // con la hoja abierta no hay aviso: la lista ya muestra que se quitó
        try {
          A.toast('Quitamos lo de ' + l.nombre, { txt: 'Deshacer', fn: function () { var e2 = leer(); e2.items[id] = antes; if (bor) e2.bor[id] = bor; guardar(e2); sincTodo(); if (hojaEl && vista == null) pintarHoja(null); } });
        } catch (x) {}
      }
    }

    d.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-ca-ce]'); if (!b) return;
      e.preventDefault();
      var a = b.getAttribute('data-ca-ce'), id = b.getAttribute('data-id');
      if (a === 'abrir') abrir(null);
      else if (a === 'local') abrir(id);
      else if (a === 'lista') { borrador(); pintarHoja(null); }
      else if (a === 'cerrar') cerrarHoja();
      else if (a === 'idea') sumarIdea(+b.getAttribute('data-i'));
      else if (a === 'agregar') agregar();
      else if (a === 'quitar') quitar(id, b.getAttribute('data-vuelve') === '1');
    });
    d.addEventListener('input', function (e) {
      var t = e.target; if (!t || !hojaEl || !hojaEl.contains(t)) return;
      if (t.id === 'caCeTexto') {
        if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[ \t]*[\r\n]+[ \t]*/g, ', '); // Enter = coma, como en una lista
      } else if (t.id === 'caCeTope') {
        var dig = t.value.replace(/\D/g, '').slice(0, 6); t.value = dig ? dig.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
      } else return;
      var er = $('caCeError'); if (er) er.hidden = true;
      actualizarLocal(); borrador();
    });

    return { sinc: sinc, sincTodo: sincTodo, notaFinal: notaFinal, bloque: bloque, leerBloque: leerBloque, abrir: abrir, esLA: esLA, NOTA_MAX: NOTA_MAX, BLOQUE_MAX: BLOQUE_MAX };
  })();
  window.CalmaFeria = window.CalmaFeria || {}; window.CalmaFeria.mandados = Mand; // solo para las pruebas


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

/* ═════════════════════════════════════════════════════════════════════════════════════════════
   AVISOS AL TELÉFONO · «Avisame al teléfono cuando esté listo» (Web Push) · en «Tu pedido»
   Qué hace: una tarjeta tranquila en «Tu pedido» invita al cliente a recibir avisos de ESE pedido en su teléfono aunque no
   tenga ARAMO abierto (lo estamos alistando · ya está el total · listo / en camino). El permiso del navegador se pide SOLO
   cuando el cliente toca «Avisame»; nunca al abrir la app.
   Solo sale si la parte de la nube está instalada: la nube tiene que contestar a aramo_avisos_listo() con la llave pública
   de los avisos (supabase-avisos.sql + la función avisos-enviar). Si no contesta o no hay llave, la tarjeta NO sale y la app
   queda como siempre. El teléfono se suscribe con ESA llave (si algún día cambia, se vuelve a suscribir solo). No toca el service worker: el aviso lo muestra el que ya existe (evento push) y al tocarlo
   abre este mismo pedido (#ver=…, aquí abajo).
   Los textos de lo que se VE están en AVISOS_TEXTOS (el ÚNICO lugar). Los textos de los avisos que llegan al teléfono
   están en la función de la nube (nube/avisos-enviar/index.ts, objeto TEXTOS).
   ═════════════════════════════════════════════════════════════════════════════════════════════ */
var AVISOS_TEXTOS = {
  titulo: 'Avisame al teléfono cuando esté listo',
  ayuda: 'Te avisamos aunque no tengás ARAMO abierto: cuando lo alistemos, cuando esté el total y cuando esté listo.',
  boton: 'Avisame',
  prendiendo: 'Prendiendo…',
  prendidoTitulo: 'Te vamos a avisar al teléfono',
  prendidoAyuda: 'Te llega un aviso aunque ARAMO esté cerrado.',
  apagar: 'Apagar los avisos',
  apagando: 'Apagando…',
  negadoTitulo: 'Los avisos están apagados',
  negadoAyuda: 'Lo apagaste en tu teléfono: se prende en los ajustes del navegador.',
  iosTitulo: 'Avisos al teléfono',
  iosAyuda: 'Para recibirlos, instalá ARAMO: tocá Compartir, después «Agregar a pantalla de inicio» y abrilo desde ahí.',
  noTitulo: 'Avisos al teléfono',
  noAyuda: 'Este teléfono no puede recibir avisos con la app cerrada. Seguí tu pedido desde aquí.',
  errorPrender: 'No se pudieron prender los avisos. Probá de nuevo en un rato.',
  errorApagar: 'No se pudieron apagar ahora. Probá de nuevo en un rato.'
};
Calma.listo(function () {
  'use strict';
  var A = window.FeriaApp, N = window.AramoNube, d = document, html = d.documentElement, T = AVISOS_TEXTOS;
  if (!A || !N) return;
  var mesa = d.getElementById('tlMesa'); if (!mesa) return;
  var esc = Calma.esc;
  // La nube de los pedidos (la misma que usa aramo-nube.js; es la llave PÚBLICA de lectura, nunca la de servicio)
  var NUBE_URL = 'https://gtzkrdefkcbrjzwoehth.supabase.co';
  var NUBE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
  var LS_AV = 'aramo_calma_avisos', LS_NUBE = 'aramo_calma_av_nube';
  var S = { nube: null, sub: null, ocupado: '', error: '', sincronizados: {}, auto: {} };

  /* ── lo guardado en este teléfono: {pref, on:{<pedido>: <endpoint>}} ── */
  function leerAv() { try { var v = JSON.parse(localStorage.getItem(LS_AV) || '{}') || {}; return { pref: v.pref || '', on: v.on && typeof v.on === 'object' ? v.on : {} }; } catch (e) { return { pref: '', on: {} }; } }
  function guardarAv(v) { try { localStorage.setItem(LS_AV, JSON.stringify(v)); } catch (e) {} }

  /* ── ¿está lista la nube? aramo_avisos_listo() devuelve la llave pública de los avisos (o nada si todavía no existe) ── */
  var cacheNube = function () { try { return JSON.parse(localStorage.getItem(LS_NUBE) || 'null'); } catch (e) { return null; } };
  function llave() { var c = cacheNube(); return c && typeof c.k === 'string' ? c.k : ''; } // la llave que dijo la nube (guardada unas horas)
  function rpc(nombre, args) {
    return fetch(NUBE_URL + '/rest/v1/rpc/' + nombre, {
      method: 'POST', headers: { apikey: NUBE_KEY, Authorization: 'Bearer ' + NUBE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}), signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined
    }).then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { ok: r.ok, status: r.status, data: j }; }); });
  }
  // una llave pública de verdad: 65 bytes en base64url, el primero es 4
  function llaveBuena(k) {
    if (typeof k !== 'string' || !/^[A-Za-z0-9_-]{86,90}$/.test(k)) return '';
    try { var b = b64uBytes(k); return b.length === 65 && b[0] === 4 ? k : ''; } catch (e) { return ''; }
  }
  var sondeando = false;
  function sondear() {
    if (sondeando) return; sondeando = true;
    var antes = llave(), ahora = Date.now();
    var guardar = function (k, t) { try { localStorage.setItem(LS_NUBE, JSON.stringify({ k: k || null, t: t })); } catch (e) {} };
    rpc('aramo_avisos_listo').then(function (r) {
      var k = r.ok ? llaveBuena(r.data) : '';
      if (r.ok || r.status) guardar(k, ahora);        // la nube contestó: con llave se guarda unas horas; sin llave se vuelve a preguntar en 5 minutos
      else guardar(antes, ahora - 6 * 3600e3 + 5 * 60e3); // sin señal: lo de antes, y se vuelve a preguntar en 5 minutos
      if (k && antes && k !== antes) { S.sincronizados = {}; S.auto = {}; } // la llave cambió: el teléfono se vuelve a suscribir solo
    }, function () { guardar(antes, ahora - 6 * 3600e3 + 5 * 60e3); })
      .then(function () { sondeando = false; sincAv(); });
  }
  function nubeFresca() { var c = cacheNube(); return !!c && Date.now() - c.t < (c.k ? 6 * 3600e3 : 5 * 60e3); }
  function nubeLista() {
    if (!nubeFresca()) sondear();
    return !!llave(); // mientras no se sabe, no se ofrece nada (si ya había una llave guardada, se sigue ofreciendo mientras se vuelve a preguntar)
  }

  /* ── ¿este teléfono puede recibir avisos? ── */
  function soporte() {
    var todo = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (todo) return 'ok';
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var instalada = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return ios && !instalada ? 'ios' : 'no';
  }
  var permiso = function () { try { return Notification.permission; } catch (e) { return 'denied'; } };
  var MINI = /[?&]mini=1/.test(location.search);
  var esTienda = function () { try { return !!JSON.parse(localStorage.getItem('aramo_local') || 'null'); } catch (e) { return false; } };
  function elegible(o) {
    if (MINI || esTienda() || !o || o.borrado || ['entregado', 'cancelado'].indexOf(o.estado) >= 0) return false;
    try { if (N.estadoEnvio && N.estadoEnvio(o.id) === 'pendiente') return false; } catch (e) {} // la nube todavía no lo recibió
    return true;
  }
  function miSuscripcion() {
    if (soporte() !== 'ok' || permiso() !== 'granted') { S.sub = false; return Promise.resolve(null); }
    return Promise.race([navigator.serviceWorker.getRegistration(), new Promise(function (r) { setTimeout(function () { r(null); }, 2500); })])
      .then(function (reg) { return reg && reg.pushManager ? reg.pushManager.getSubscription() : null; })
      .then(function (sub) { S.sub = !!sub; return sub; }, function () { S.sub = false; return null; });
  }
  var b64uBytes = function (s) { var r = s.replace(/-/g, '+').replace(/_/g, '/'), b = atob(r + '='.repeat((4 - r.length % 4) % 4)); return Uint8Array.from(b, function (c) { return c.charCodeAt(0); }); };
  function mismaLlave(buf, bytes) { var a = new Uint8Array(buf); if (a.length !== bytes.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== bytes[i]) return false; return true; }
  function pedirPermiso() {
    return new Promise(function (res) {
      var r; try { r = Notification.requestPermission(res); } catch (e) { return res('denied'); }
      if (r && r.then) r.then(res, function () { res('denied'); });
    });
  }
  function suscribir() {
    var k = b64uBytes(llave());
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error('sin service worker')); }, 8000); })]).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        // una suscripción hecha con OTRA llave no sirve: se cambia
        if (sub && sub.options && sub.options.applicationServerKey && !mismaLlave(sub.options.applicationServerKey, k)) return sub.unsubscribe().then(function () { return null; });
        return sub;
      }).then(function (sub) { return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); });
    });
  }
  var baseUrl = function () { return location.origin + location.pathname; };
  function mandarSub(o, sub) {
    var j = sub.toJSON ? sub.toJSON() : sub;
    return rpc('aramo_avisos_prender', { p_id: o.id, p_pin: String(o.pin || ''), p_phone: String((o.cliente && o.cliente.tel) || ''), p_sub: j, p_url: baseUrl() })
      .then(function (r) { if (!r.ok) throw new Error('nube ' + r.status); return { endpoint: j.endpoint, activo: r.data === true }; });
  }

  /* ── prender y apagar (los dos botones) ── */
  function prender(o, auto) {
    if (S.ocupado) return;
    S.error = '';
    var pide = !auto && permiso() === 'default';
    var pP = pide ? pedirPermiso() : Promise.resolve(permiso()); // se pide AQUÍ, dentro del toque
    if (!auto) { S.ocupado = 'prender'; sincAv(); }
    pP.then(function (perm) {
      if (perm !== 'granted') return null;
      return suscribir().then(function (sub) { return mandarSub(o, sub); });
    }).then(function (r) {
      if (r && r.activo) { var v = leerAv(); v.on[o.id] = r.endpoint; v.pref = '1'; guardarAv(v); S.sub = true; S.sincronizados[o.id] = 1; }
    }, function () { if (!auto) S.error = T.errorPrender; })
      .then(function () { S.ocupado = ''; return miSuscripcion(); }).then(function () { sincAv(); });
  }
  function apagar(o) {
    if (S.ocupado) return;
    S.error = ''; S.ocupado = 'apagar'; sincAv();
    var v = leerAv(), ep = v.on[o.id];
    (ep ? Promise.resolve(ep) : miSuscripcion().then(function (s) { return s && s.endpoint; })).then(function (endpoint) {
      if (!endpoint) return true;
      return rpc('aramo_avisos_apagar', { p_id: o.id, p_pin: String(o.pin || ''), p_phone: String((o.cliente && o.cliente.tel) || ''), p_endpoint: endpoint }).then(function (r) { if (!r.ok) throw new Error('nube ' + r.status); return true; });
    }).then(function () {
      var w = leerAv(); delete w.on[o.id]; w.pref = '0'; guardarAv(w);
      // si ya no queda ningún pedido con avisos, el teléfono también deja de estar suscrito
      if (!Object.keys(w.on).length) return miSuscripcion().then(function (s) { return s ? s.unsubscribe() : null; }).then(function () { S.sub = false; }, function () {});
    }, function () { S.error = T.errorApagar; }).then(function () { S.ocupado = ''; sincAv(); });
  }

  /* ── la tarjeta de «Tu pedido» ── */
  function tarjeta(o) {
    var s = soporte(), per = permiso(), v = leerAv(), on = !!v.on[o.id] && per === 'granted' && S.sub !== false;
    var k, tono = 'azul', icono = 'aviso', titulo, ayuda, boton = '';
    if (s === 'ios') { k = 'ios'; tono = 'grafito'; icono = 'telefono'; titulo = T.iosTitulo; ayuda = T.iosAyuda; }
    else if (s === 'no') { k = 'no'; tono = 'grafito'; icono = 'avisoOff'; titulo = T.noTitulo; ayuda = T.noAyuda; }
    else if (per === 'denied') { k = 'negado'; tono = 'grafito'; icono = 'avisoOff'; titulo = T.negadoTitulo; ayuda = T.negadoAyuda; }
    else if (on) {
      k = 'on'; tono = 'verde'; titulo = T.prendidoTitulo; ayuda = T.prendidoAyuda;
      boton = '<button type="button" class="ca-av-sec" data-ca-av="apagar"' + (S.ocupado ? ' disabled' : '') + '>' + esc(S.ocupado === 'apagar' ? T.apagando : T.apagar) + '</button>';
    } else {
      k = 'invitar'; titulo = T.titulo; ayuda = T.ayuda;
      boton = '<button type="button" class="ca-av-boton" data-ca-av="prender"' + (S.ocupado ? ' disabled' : '') + '>' + esc(S.ocupado === 'prender' ? T.prendiendo : T.boton) + '</button>';
    }
    var err = S.error ? '<p class="ca-av-error" role="alert">' + esc(S.error) + '</p>' : '';
    return {
      firma: [k, o.id, S.ocupado, S.error].join('|'), clase: 'ca-t-' + tono + ' ca-av--' + k,
      html: '<span class="ca-ico ca-ico--suave" aria-hidden="true">' + Calma.icono(icono, { t: 24 }) + '</span>' +
        '<div class="ca-av-t"><b>' + esc(titulo) + '</b><span>' + esc(ayuda) + '</span></div>' + boton + err
    };
  }
  var enOrden = false;
  function sincAv() {
    if (enOrden) return; enOrden = true;
    try {
      var el = mesa.querySelector('.ca-av'), o = null;
      if (d.body.dataset.pantalla === 'pedido') { var id = A.C && A.C.actual; o = id ? N.get(id) : null; }
      // limpieza: un pedido que ya terminó no necesita su marca
      try { var v0 = leerAv(), ids = Object.keys(v0.on), ch = false; ids.forEach(function (i) { var x = N.get(i); if (!x || ['entregado', 'cancelado'].indexOf(x.estado) >= 0) { delete v0.on[i]; ch = true; } }); if (ch) guardarAv(v0); } catch (e) {}
      var t = o && elegible(o) && nubeLista() ? tarjeta(o) : null;
      if (!t) { if (el) el.remove(); html.classList.remove('ca-av-on'); return; }
      html.classList.add('ca-av-on');
      // lo ya prendido se refresca una vez por visita (por si el navegador cambió la dirección del teléfono); y si el cliente ya dijo que sí antes, el pedido nuevo también
      var v = leerAv();
      if (S.sub === null && !S.mirando) { S.mirando = true; miSuscripcion().then(function () { S.mirando = false; sincAv(); }); }
      else if (permiso() === 'granted' && S.sub === true && !S.ocupado && nubeFresca()) { // (con la llave recién confirmada por la nube)
        if (v.on[o.id] && !S.sincronizados[o.id]) { S.sincronizados[o.id] = 1; prender(o, true); }
        else if (!v.on[o.id] && v.pref === '1' && !S.auto[o.id]) { S.auto[o.id] = 1; prender(o, true); }
      }
      if (el && el.getAttribute('data-firma') === t.firma) return;
      var n = d.createElement('section'); n.className = 'ca-av ' + t.clase; n.setAttribute('data-firma', t.firma); n.setAttribute('aria-label', 'Avisos al teléfono'); n.innerHTML = t.html;
      if (el) { el.replaceWith(n); return; }
      var ref = mesa.querySelector('.mp-filas,#tlDetalle,.mp-detalle') || mesa.querySelector('.mp-cuerpo>.seguir');
      if (ref) ref.insertAdjacentElement('beforebegin', n); else (mesa.querySelector('.mp-cuerpo') || mesa).appendChild(n);
    } catch (e) { try { console.warn('[calma-feria avisos]', e); } catch (x) {} }
    finally { enOrden = false; }
  }
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-ca-av]'); if (!b || b.disabled) return;
    e.preventDefault();
    var id = A.C && A.C.actual, o = id && N.get(id); if (!o) return;
    if (b.getAttribute('data-ca-av') === 'prender') prender(o, false); else apagar(o);
  });
  new MutationObserver(function () { sincAv(); }).observe(mesa, { childList: true, subtree: true });

  /* ── al tocar un aviso: abrir ESE pedido (la página nueva trae #ver=…; si ya estaba abierta, el service worker manda un mensaje) ── */
  function abrirPedido(id) {
    id = String(id || ''); if (!id) return;
    try { if (window.ARAMO_CANASTA_APP && N.get(id)) { window.ARAMO_CANASTA_APP.ver(id); if (N.refrescarPedido) N.refrescarPedido(id); } } catch (e) {}
  }
  function hashVer() {
    var m = /^#ver=(.+)$/.exec(location.hash); if (!m) return;
    var id = ''; try { id = decodeURIComponent(m[1]); } catch (e) { return; }
    abrirPedido(id);
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  }
  window.addEventListener('hashchange', hashVer);
  try { navigator.serviceWorker.addEventListener('message', function (ev) { if (ev.data && ev.data.tipo === 'abrir') abrirPedido(ev.data.id); }); } catch (e) {}
  hashVer();
  sincAv();
  window.CalmaFeria = window.CalmaFeria || {}; window.CalmaFeria.avisos = { sinc: sincAv, textos: T, estado: S }; // solo para las pruebas
});


/* ═══════════════════════════════════════════════════════════════════════════════════════════
   Anotar pedido · La Feria en «modo tienda» (2026-12-13)
   Solo corre dentro de calma-anotar.html (la página que abre «Anotar pedido» de Pedidos), que le deja a la ventana
   window.__ARAMO_ANOTAR = {nombre, tel, suc, quien, via} y un almacenamiento en memoria. En La Feria de verdad
   (canasta.html) esto no hace nada: no existe window.__ARAMO_ANOTAR.
   Hace tres cosas:
     1 · deja el pedido marcado «Anotado por la tienda»:  o.anotado = {por, at, via}  y  o.marketing.source = 'tienda'
         (La nube solo borra una lista de campos; estos dos viajan con el pedido. Pedidos los lee de cualquiera de los dos);
     2 · le avisa a Pedidos (la ventana de afuera) cuándo el pedido ya salió y cuántas cosas lleva la canasta;
     3 · sin métricas: la visita de una anotación no cuenta como un cliente que entró a La Feria.
   Lo demás (buscador, lista escrita, canasta, entrega, pago) es La Feria de siempre, tal cual.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var T = window.__ARAMO_ANOTAR;
  if (!T || !window.Calma) return;
  document.documentElement.classList.add('ca-tienda');
  function avisar(m) {
    try { if (window.parent && window.parent !== window) window.parent.postMessage(Object.assign({ aramo: 'anotar' }, m), location.origin); } catch (e) {}
  }
  Calma.listo(function () {
    var N = window.AramoNube, A = window.FeriaApp;
    if (!N || !A) return;
    try { N.registrarEvento = function () {}; } catch (e) {}
    if (typeof N.crear === 'function' && !N.crear.__calmaAnotar) {
      var crear1 = N.crear;
      N.crear = function (o) {
        if (o && typeof o === 'object') {
          o = Object.assign({}, o, {
            anotado: { por: T.quien || 'Tienda', at: new Date().toISOString(), via: T.via || '' },
            marketing: Object.assign({}, o.marketing, { source: 'tienda', referrer: '', refCode: '' })
          });
        }
        var r = crear1.call(this, o);
        if (r && r.id) {
          var id = r.id, fin = function (ok) {
            var rz = ''; try { rz = (N.rechazo && N.rechazo(id)) || ''; } catch (e) {}
            var cur = null; try { cur = JSON.parse(JSON.stringify(N.get(id) || r)); } catch (e) { cur = r; }
            avisar({ tipo: rz ? 'rechazado' : 'anotado', id: id, enviado: !!ok, rechazo: rz, orden: cur });
          };
          avisar({ tipo: 'enviando', id: id });
          try { Promise.resolve(N.esperarEnvio(id)).then(fin, function () { fin(false); }); } catch (e) { fin(false); }
        }
        return r;
      };
      N.crear.__calmaAnotar = true;
    }
    // cuántas cosas lleva la canasta (para que Pedidos no cierre una anotación a medias sin preguntar)
    var ult = -1;
    setInterval(function () {
      var n = 0; try { n = Object.keys((A.C && A.C.cesta) || {}).length; } catch (e) {}
      if (n !== ult) { ult = n; avisar({ tipo: 'cesta', n: n }); }
    }, 900);
    avisar({ tipo: 'listo' });
  });
})();
