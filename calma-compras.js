/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Calma · «Compras del local» en el Inicio (punto 105 del dueño, 28 dic 2026)
   La tarjeta sale en las dos tiendas (en Los Ángeles, arriba de Control). Al tocarla: lo comprado hoy, «Anotar una compra» y lo de
   antes. Cada tienda ve SOLO lo suyo. Al tocar una compra: sus datos, las fotos, lo que se leyó y la comparación; de ahí se corrige
   o se borra. Los datos son de compras-local.js, las fotos de aramo-fotos.js y la lectura de aramo-lector.js; en Los Ángeles el
   Control las muestra en «Inversiones» (control-inversiones.js).
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('calma') || window.CalmaCompras) return;
  var d = document;
  var A = function () { return window.AramoCompras; };
  var FT = function () { return window.AramoFotos; };
  var LEC = function () { return window.AramoLector; };
  var ic = function (n, t) { return typeof window.icono === 'function' ? window.icono(n, { t: t || 20 }) : ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var miles = function (n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var col = function (n) { return '₡' + miles(n); };
  var PAGA = { caja: 'La caja', bolsa: 'La bolsa', jefes: 'Los Jefes', roger: 'Roger', joseph: 'Joseph', credito: 'Se debe', sinpe: 'SINPE' };
  var PAGO_IC = { caja: 'caja', bolsa: 'billetera', jefes: 'clientes', roger: 'persona', joseph: 'persona', credito: 'reloj', sinpe: 'sinpe' };
  // lo que se ofrece al anotar (dueño, 1 ene 2027: «solo deja la caja, se debe, sinpe»). La bolsa, los Jefes, Roger y Joseph quedan en lo ya anotado.
  var OFRECE = ['caja', 'credito', 'sinpe'];
  var COMO = { efectivo: 'efectivo', sinpe: 'SINPE', tarjeta: 'tarjeta' };
  var NOM = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  var mas = function (f, n) { var x = new Date(f + 'T12:00:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  var diaTxt = function (f) { var h = A().hoy(); if (f === h) return 'Hoy'; if (f === mas(h, -1)) return 'Ayer'; var t = new Date(f + 'T12:00:00').toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  var horaTxt = function (t) { var x = new Date(t); return isNaN(x) ? '' : x.toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }); };
  var cuando = function (t) { var x = new Date(t); return isNaN(x) ? '' : x.toLocaleString('es-CR', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  var fechaCorta = function (f) { var p = String(f || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; };
  var quien = function () { try { return (window.CalmaEntrada && window.CalmaEntrada.nombre()) || ''; } catch (e) { return ''; } };
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  // nombres sin tildes, mayúsculas ni «don»: solo así se dice que son el mismo proveedor
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  var provN = function (s) { return norm(s).replace(/^(don|dona|sr|sra|senor|senora) /, ''); };

  /* ── La tarjeta del Inicio (calma-inicio.js la dibuja con esto) ── */
  function dato() {
    var c = A(); if (!c) return { txt: 'Anotar una compra', n: 0 };
    var L = c.de(c.hoy());
    return L.length ? { txt: 'Hoy ' + col(c.total(c.hoy())) + ' · ' + plural(L.length, 'compra', 'compras'), n: L.length } : { txt: 'Anotar una compra', n: 0 };
  }

  /* ── Piezas ── */
  function boton(txt, clase) { var b = d.createElement('button'); b.type = 'button'; b.className = 'ui-btn ' + clase; b.textContent = txt; return b; }
  function chips(grupo, ops, sel, nombre) {
    return '<div class="cco-chips" role="group" aria-label="' + esc(nombre) + '" data-g="' + grupo + '">' + ops.map(function (o) {
      return '<button type="button" class="cco-chip" data-v="' + esc(o.v) + '" aria-pressed="' + (o.v === sel) + '">' + (o.ic ? ic(o.ic, 18) : '') + '<span>' + esc(o.t) + '</span></button>';
    }).join('') + '</div>';
  }
  function campo(id, tit, html, ayuda) { return '<section class="cco-campo" data-c="' + id + '"><h3>' + esc(tit) + '</h3>' + (ayuda ? '<p class="cco-ayuda">' + esc(ayuda) + '</p>' : '') + html + '<p class="cco-error" role="alert"></p></section>'; }
  function plata(inp) { var f = function () { var x = inp.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9); inp.value = x ? miles(x) : ''; }; inp.addEventListener('input', f); f(); }
  var leePlata = function (inp) { return Number(String(inp.value).replace(/\D/g, '')) || 0; };
  var leeCant = function (v) { var n = Number(String(v).replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n * 1000) / 1000 : 0; };
  var pagoTxt = function (x) {
    if (x.pago === 'credito') return 'Se debe' + (x.vence ? ' · pagar el ' + fechaCorta(x.vence) : '');
    if (x.pago === 'sinpe') return 'Pagó por SINPE';
    return 'Pagó ' + String(PAGA[x.pago] || x.pago || '').replace(/^L/, 'l') + (x.pago !== 'caja' && COMO[x.como] ? ' · ' + COMO[x.como] : '');
  };

  /* ── Las fotos: un cuadrito cada una, con cómo va ── */
  function estadoFoto(id) {
    var e = FT() ? FT().estado(id) : 'guardada';
    if (e === 'guardada') return { c: 'ok', t: 'Guardada' };
    if (e === 'error') return { c: 'mal', t: 'No se pudo subir' };
    return { c: 'va', t: navigator.onLine === false ? 'Espera internet' : 'Subiendo' };
  }
  // id = foto de AramoFotos · 'vieja' = la foto única de lo anotado antes (src ya viene)
  function cuadro(id, s, quitable, src) {
    return '<figure class="cco-f" data-f="' + esc(id) + '"><button type="button" class="cco-f-img" data-grande aria-label="Ver la foto en grande"><img alt="Foto de la factura" ' +
      (id === 'vieja' ? (src ? 'src="' + esc(src) + '"' : '') : 'data-afoto="' + esc(id) + '"') + '></button>' +
      (quitable ? '<button type="button" class="cco-f-x" data-quitar-foto="' + esc(id) + '" aria-label="Quitar la foto">' + ic('cerrar', 18) + '</button>' : '') +
      '<figcaption class="cco-f-e ' + s.c + '">' + s.t + '</figcaption><button type="button" class="cco-f-r" data-reintentar="' + esc(id) + '"' + (s.c === 'mal' ? '' : ' hidden') + '>Reintentar</button></figure>';
  }
  function llenarFotos(raiz) {
    Array.prototype.forEach.call(raiz.querySelectorAll('img[data-afoto]'), function (im) {
      if (!FT()) return;
      FT().url(im.dataset.afoto).then(function (u) { if (u) im.src = u; else { var f = im.closest('.cco-f'); if (f) f.classList.add('sin'); } });
    });
  }
  addEventListener('aramo-fotos', function (e) {
    var id = e.detail && e.detail.id; if (!id) return;
    Array.prototype.forEach.call(d.querySelectorAll('.cco-f[data-f="' + id + '"]'), function (fig) {
      var s = estadoFoto(id), t = fig.querySelector('.cco-f-e');
      t.className = 'cco-f-e ' + s.c; t.textContent = s.t; fig.querySelector('.cco-f-r').hidden = s.c !== 'mal';
    });
  });
  // tocar la foto (ver en grande) o «Reintentar»: sirve igual en el formulario y al consultar
  function tocaFoto(e) {
    var g = e.target.closest('[data-grande]'); if (g) { g.closest('.cco-f').classList.toggle('grande'); return true; }
    var r = e.target.closest('[data-reintentar]'); if (r) { if (FT()) FT().reintentar(r.dataset.reintentar); return true; }
    return false;
  }

  /* ── 1 · Lo comprado ── */
  var hoja = null;   // { h, tienda, desde, tope, fin, cargando, nota }
  function renglon(x) {
    var fotos = (x.fotos || []).length, mal = (x.fotos || []).some(function (id) { return estadoFoto(id).c === 'mal'; });
    var meta = [horaTxt(x.at), pagoTxt(x), x.recibio, fotos > 1 ? fotos + ' fotos' : '', mal ? 'una foto no subió' : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="cco-fila" data-compra="' + esc(x.id) + '" aria-label="Ver la compra' + (x.sinProv ? ': ' : ' a ') + esc(x.prov) + '"><span class="cco-fila-ic">' + ic(x.foto || fotos ? 'recibo' : 'tienda', 20) + '</span>' +
      '<span class="cco-fila-t"><b>' + esc(x.prov) + '</b><small>' + esc(meta) + '</small>' + (x.nota && x.nota !== x.prov ? '<small>' + esc(x.nota) + '</small>' : '') + '</span><b class="cco-fila-m">' + col(x.total) + '</b></button>';
  }
  function pintarLista() {
    var S = hoja; if (!S) return;
    var c = A(), cuerpo = S.h.cuerpo;
    var anotarB = '<button type="button" class="ui-btn ui-btn--primario ui-btn--l cco-anotar" data-nueva>' + ic('mas', 22) + '<span>Anotar una compra</span></button>';
    var html;
    if (S.tienda === 'todas') {
      html = anotarB + '<p class="cco-vacio">Estás viendo las dos tiendas. Al anotar se escoge de cuál es la compra. Para ver las compras de una, escogé esa tienda en el Inicio.</p>';
    } else {
      var h = c.hoy(), hoyL = c.de(h, S.tienda), antes = c.lista(S.tienda).filter(function (x) { return x.f < h && x.f >= S.desde; }), sin = c.enEspera(S.tienda), dias = {};
      antes.forEach(function (x) { (dias[x.f] = dias[x.f] || []).push(x); });
      html = '<div class="cco-hoy"><small>Comprado hoy en el local</small><b>' + col(c.total(h, S.tienda)) + '</b></div>' + anotarB +
        (sin ? '<p class="cco-sin">' + ic('sinNube', 18) + '<span>' + (sin === 1 ? 'Una compra está' : sin + ' compras están') + ' guardada' + (sin === 1 ? '' : 's') + ' en este aparato. Se manda' + (sin === 1 ? '' : 'n') + (S.tienda === 'angeles' ? ' al Control' : '') + ' apenas haya internet.</span></p>' : '') +
        (hoyL.length ? '<div class="cco-lista">' + hoyL.map(renglon).join('') + '</div>' : '<p class="cco-vacio">Hoy no se ha anotado ninguna.</p>') +
        '<details class="cco-antes"' + (cuerpo.querySelector('.cco-antes[open]') ? ' open' : '') + '><summary><b>Días anteriores</b><small>' + (antes.length ? plural(antes.length, 'compra', 'compras') : '') + '</small></summary>' +
        Object.keys(dias).sort().reverse().map(function (f) { return '<h3>' + esc(diaTxt(f)) + '<span>' + col(dias[f].reduce(function (t, x) { return t + (+x.total || 0); }, 0)) + '</span></h3><div class="cco-lista">' + dias[f].map(renglon).join('') + '</div>'; }).join('') +
        '<p class="cco-desde">Se ven desde el ' + fechaCorta(S.desde) + '/' + S.desde.slice(0, 4) + '.</p>' +
        (S.nota ? '<p class="cco-desde" role="alert">' + esc(S.nota) + '</p>' : '') +
        (S.fin ? '<p class="cco-desde">No hay compras más viejas.</p>' : '<button type="button" class="cco-otro cco-masv" data-mas' + (S.cargando ? ' disabled' : '') + '>' + (S.cargando ? 'Buscando…' : 'Ver más viejas') + '</button>') +
        '</details>';
    }
    if (cuerpo.__html !== html) { cuerpo.__html = html; cuerpo.innerHTML = html; }
  }
  // de a un mes hacia atrás, saltando los meses vacíos
  function masViejas() {
    var S = hoja, c = A(); if (!S || S.cargando || S.fin || S.tienda === 'todas') return;
    S.cargando = true; S.nota = ''; pintarLista();
    var cuantas = function (desde) { return c.lista(S.tienda).filter(function (x) { return x.f >= desde; }).length; };
    var habia = cuantas(S.desde), enElAparato = mas(c.hoy(), -70);
    var paso = function (n) {
      var uno = S.desde.slice(0, 7) + '-01', desde = S.desde > uno ? uno : mas(uno, -1).slice(0, 7) + '-01';
      return c.traerMes(S.tienda, desde.slice(0, 7)).then(function (ok) {
        if (hoja !== S) return;
        if (!ok) { S.nota = 'Sin internet no se pueden traer las más viejas. Probá otra vez.'; if (desde >= enElAparato) S.desde = desde; return; }
        S.desde = desde;
        if (S.tope !== undefined && (!S.tope || S.tope >= desde)) { S.fin = true; return; }
        if (cuantas(desde) === habia && n < 24) return paso(n + 1);
      });
    };
    var listo = function () { S.cargando = false; if (hoja === S) pintarLista(); };
    (S.tope !== undefined ? Promise.resolve() : c.masVieja(S.tienda).then(function (v) { if (v !== null) S.tope = v; }))
      .then(function () { return paso(0); }).then(listo, listo);
  }
  function abrir() {
    if (!A() || !window.AramoUI || hoja) return;
    var c = A(), t = c.tiendaActual();
    var S = { tienda: t, desde: mas(c.hoy(), -14), tope: undefined, fin: false, cargando: false, nota: '' };
    S.h = AramoUI.hoja({ titulo: 'Compras del local', sub: t === 'todas' ? 'Cada compra es de una sola tienda' : t === 'angeles' ? 'Los Ángeles · se suman solas en el Control, en Inversiones' : 'Moravia', clase: 'cco-hoja', foco: 'titulo', alCerrar: function () { if (hoja === S) hoja = null; } });
    hoja = S;
    pintarLista(); if (t !== 'todas') c.traer(true);
    S.h.cuerpo.addEventListener('click', function (e) {
      if (e.target.closest('[data-nueva]')) return anotar();
      if (e.target.closest('[data-mas]')) return masViejas();
      var b = e.target.closest('[data-compra]'); if (b) ver(b.dataset.compra);
    });
  }

  /* ── 2 · Consultar una ── */
  var detalle = null;   // { h, id, tienda, vieja, pidio }
  function renglonesProd(L) {
    return '<ul class="cco-items">' + L.map(function (i) {
      var m = +i.monto || Math.round((+i.q || 0) * (+i.precio || 0));
      return '<li><span><b>' + esc(i.t) + '</b><small>' + esc([i.q ? String(i.q).replace('.', ',') + ' ' + (i.u || '') : '', i.precio ? col(i.precio) + ' c/u' : ''].filter(Boolean).join(' × ')) + '</small></span><b>' + (m ? col(m) : '') + '</b></li>';
    }).join('') + '</ul>';
  }
  function pintarVer() {
    var S = detalle; if (!S) return;
    var c = A(), x = c.una(S.id); if (!x) return S.h.cerrar();
    var cuerpo = S.h.cuerpo;
    var dt = function (k, v) { return v ? '<div><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>' : ''; };
    var fotos = (x.foto ? cuadro('vieja', x._fp ? { c: 'va', t: 'Subiendo' } : { c: 'ok', t: 'Guardada' }, false, S.vieja) : '') +
      (x.fotos || []).map(function (id) { return cuadro(id, estadoFoto(id), false); }).join('');
    var L = x.lectura;
    var html = '<div class="cco-hoy"><small>' + esc(pagoTxt(x)) + '</small><b>' + col(x.total) + '</b></div>' +
      '<dl class="cco-datos">' + dt('Se le compró a', x.sinProv ? '' : x.prov) + dt('Tienda', NOM[S.tienda]) + dt('Día', diaTxt(x.f) + ' · ' + fechaCorta(x.f) + '/' + x.f.slice(0, 4)) +
      dt('Para', x.para === 'local' ? 'Usar en el local' : 'Vender') + dt('Qué fue', x.nota || (x.sinProv ? x.prov : '')) + dt('La anotó', [x.recibio, cuando(x.at)].filter(Boolean).join(' · ')) +
      (x.corrigioAt || x.corrigio ? dt('La corrigió', [x.corrigio, x.corrigioAt ? cuando(x.corrigioAt) : ''].filter(Boolean).join(' · ')) : '') + '</dl>' +
      ((x.items || []).length ? '<h3 class="cco-h3">Productos</h3>' + renglonesProd(x.items) : '') +
      '<h3 class="cco-h3">Fotos de la factura</h3>' + (fotos ? '<div class="cco-fotos">' + fotos + '</div>' : '<p class="cco-desde">No tiene fotos. Se pueden agregar con «Corregir».</p>') +
      (L ? '<details class="cco-antes cco-lect"' + (cuerpo.querySelector('.cco-lect[open]') ? ' open' : '') + '><summary><b>Lo que se leyó en la factura</b></summary><p class="cco-desde">Revisada' + (L.por ? ' por ' + esc(L.por) : '') + (L.at ? ' · ' + esc(cuando(L.at)) : '') + '</p>' +
        (L.texto ? '<pre>' + esc(L.texto) + '</pre>' : '') + ((L.lineas || []).length ? renglonesProd(L.lineas) : '') + (L.total ? '<p class="cco-desde">Total de la factura: ' + col(L.total) + '</p>' : '') + '</details>' : '') +
      (x.comparacion && LEC() ? '<h3 class="cco-h3">Contra el pedido' + (x.pedidoFecha ? ' del ' + fechaCorta(x.pedidoFecha) : '') + '</h3>' + LEC().tabla(x.comparacion) : '');
    if (cuerpo.__html !== html) { cuerpo.__html = html; cuerpo.innerHTML = html; llenarFotos(cuerpo); }
    if (x.foto && !S.pidio) {
      S.pidio = true;
      c.foto(S.id).then(function (b) {
        if (detalle !== S) return;
        if (b) { S.vieja = URL.createObjectURL(b); pintarVer(); } else { var f = cuerpo.querySelector('.cco-f[data-f="vieja"]'); if (f) f.classList.add('sin'); }
      });
    }
  }
  function ver(id) {
    var c = A(), x = c.una(id); if (!x || detalle) return;
    var S = { id: id, tienda: c.tiendaDe(x), vieja: '', pidio: false };
    S.h = AramoUI.hoja({ titulo: x.prov, sub: NOM[S.tienda] + ' · ' + diaTxt(x.f), clase: 'cco-hoja cco-ver', foco: 'titulo', alCerrar: function () { if (detalle === S) detalle = null; } });
    detalle = S;
    pintarVer();
    S.h.cuerpo.addEventListener('click', tocaFoto);
    var borrar = boton('Borrar', 'ui-btn--secundario ui-btn--l cco-pie-borrar'), corregir = boton('Corregir', 'ui-btn--primario ui-btn--l ui-crece');
    borrar.addEventListener('click', function () { var y = c.una(id); S.h.cerrar(); if (y) borrarCompra(y); });
    corregir.addEventListener('click', function () { var y = c.una(id); S.h.cerrar(); if (y) anotar(y); });
    S.h.pie.appendChild(borrar); S.h.pie.appendChild(corregir);
  }
  function borrarCompra(r) {
    if (A().borrar(r.id)) AramoUI.aviso('Borrada: la compra a ' + r.prov + ' por ' + col(r.total) + '.', { deshacer: function () { A().devolver(r); } });
  }

  // si en este aparato se cambió de tienda, lo de la otra no se queda a la vista
  function revisarTienda() {
    var c = A(); if (!c) return;
    var t = c.tiendaActual();
    if (hoja && t !== hoja.tienda) hoja.h.cerrar();
    if (detalle && t !== detalle.tienda) detalle.h.cerrar();
  }
  addEventListener('aramo-compras', function () { revisarTienda(); pintarLista(); pintarVer(); });
  addEventListener('focus', revisarTienda);
  addEventListener('storage', revisarTienda);
  d.addEventListener('visibilitychange', revisarTienda);

  /* ── 3 · Anotar o corregir una ── */
  function catalogo() { try { return ((window.ARAMO_CAT && ARAMO_CAT.LISTA) || []).filter(function (p) { return p && p.n; }); } catch (e) { return []; } }
  function conocidos(tienda, max) {
    var v = {}, out = [];
    if (tienda) A().lista(tienda).forEach(function (x) { if (x.sinProv) return; var k = provN(x.prov); if (k && !v[k]) { v[k] = 1; out.push(x.prov); } });
    return out.slice(0, max || 6);
  }
  // lo último que se compró en esa tienda, para anotarlo de un toque
  function recientes(tienda) {
    var v = {}, out = [];
    if (tienda) A().lista(tienda).forEach(function (x) { var t = String(x.nota || '').trim(), k = norm(t); if (k && t.length <= 40 && !v[k]) { v[k] = 1; out.push(t); } });
    return out.slice(0, 5);
  }
  function filaProd(i) {
    var un = i ? String(i.u || '') : 'kg', U = ['kg', 'unidad', 'caja']; if (un && U.indexOf(un) < 0) U.push(un); if (!un) U.unshift('');
    return '<div class="cco-prod"><input class="ui-campo-in" data-p="t" list="ccoCat" type="text" autocomplete="off" maxlength="60" aria-label="Producto" placeholder="Producto" value="' + esc(i && i.t || '') + '">' +
      '<div class="cco-p3"><input class="ui-campo-in" data-p="q" type="text" inputmode="decimal" autocomplete="off" aria-label="Cantidad" placeholder="Cantidad" value="' + (i && i.q ? esc(String(i.q).replace('.', ',')) : '') + '">' +
      '<select class="ui-campo-in" data-p="u" aria-label="Unidad">' + U.map(function (x) { return '<option value="' + esc(x) + '"' + (x === un ? ' selected' : '') + '>' + esc(x || 'Unidad…') + '</option>'; }).join('') + '</select>' +
      '<input class="ui-campo-in" data-p="p" type="text" inputmode="numeric" autocomplete="off" aria-label="Precio de cada uno" placeholder="Precio c/u" value="' + (i && i.precio ? miles(i.precio) : '') + '"></div>' +
      '<div class="cco-prod-pie"><span data-monto></span><button type="button" class="cco-quitar" data-quitar>Quitar</button></div></div>';
  }
  function anotar(r) {
    var c = A(); if (!c || !window.AramoUI) return;
    var h = c.hoy(), ctx = c.tiendaActual();
    var S = {
      tienda: r ? c.tiendaDe(r) : (ctx === 'todas' ? '' : ctx),   // en «Ambos» no se adivina: se escoge
      pago: r ? r.pago : 'caja', como: r && r.como || '', para: r && r.para || 'vender', f: r ? r.f : h, vence: 8,
      fotos: (r && r.fotos || []).slice(), nuevas: [], quitadas: [], preparando: 0, cola: Promise.resolve(), vieja: !!(r && r.foto), quitarVieja: false, viejaURL: '',
      manual: r && r.totalFijo ? +r.total : null,   // el monto puesto a mano (o el de la factura) cuando no es la suma de los productos
      lectura: r && r.lectura || null, lecturaNueva: false, filasTocadas: false, tocoDia: false,
      pedido: null, pedidoRef: '', comparacion: null, sug: null, cerrada: false, guardada: false
    };
    if (r && r.pedidoRef && r.comparacion) {
      S.pedidoRef = r.pedidoRef; S.comparacion = r.comparacion;
      S.pedido = { ref: r.pedidoRef, tienda: S.tienda, prov: r.prov, fecha: r.pedidoFecha || '', items: (r.comparacion.filas || []).filter(function (f) { return f.pedido; }).map(function (f) { return f.pedido; }) };
    }
    if (r && r.vence) { var dd = Math.round((Date.parse(r.vence + 'T12:00:00') - Date.parse(r.f + 'T12:00:00')) / 864e5); S.vence = dd === 8 || dd === 15 ? dd : 'otra'; }
    var items = r && r.items || [];
    // lo de todos los días a la vista (cuánto, qué, con qué se pagó y qué día); lo demás va plegado en «Más detalles»
    var pagos = OFRECE.slice(); if (r && pagos.indexOf(r.pago) < 0) pagos.push(r.pago);   // una compra vieja conserva con qué se pagó
    var abiertoMas = !!(r && (!r.sinProv || items.length || r.para === 'local' || r.comparacion || r.lectura));
    var camara = '<label class="cco-cam" aria-label="Tomar foto de la factura">' + ic('foto', 24) + '<span>Foto</span><input type="file" accept="image/*" capture="environment" hidden data-foto></label>';
    var html = '<datalist id="ccoCat">' + catalogo().map(function (p) { return '<option value="' + esc(p.n) + '"></option>'; }).join('') + '</datalist>' +
      (!r && ctx === 'todas' ? campo('tienda', '¿De cuál tienda es?', chips('tienda', [{ v: 'moravia', t: 'Moravia', ic: 'tienda' }, { v: 'angeles', t: 'Los Ángeles', ic: 'tienda' }], '', 'De cuál tienda es')) : '') +
      campo('total', '¿Cuánto costó?', '<div class="cco-montofila"><label class="cco-monto"><i aria-hidden="true">₡</i><input id="ccoT" type="text" inputmode="numeric" pattern="[0-9.]*" autocomplete="off" placeholder="0" aria-label="Cuánto costó" value="' + (r ? miles(r.total) : '') + '" data-ui-foco></label>' + camara + '</div><p class="cco-suma" data-suma hidden></p>' +
        '<div class="cco-fotos" data-fotos></div><button type="button" class="cco-otro" data-leer hidden>' + ic('ojo', 18) + '<span>Leer la factura</span></button>') +
      campo('que', '¿Qué se compró?', '<input id="ccoNota" class="ui-campo-in" type="text" autocomplete="off" enterkeyhint="done" maxlength="120" aria-label="Qué se compró" placeholder="Ej.: 2 cajas de tomate" value="' + esc(r && (r.nota || (r.sinProv && !items.length ? r.prov : '')) || '') + '"><div class="cco-sugs" data-sugs></div>') +
      campo('pago', '¿Con qué se pagó?', chips('pago', pagos.map(function (k) { return { v: k, t: PAGA[k] || k, ic: PAGO_IC[k] }; }), S.pago, 'Con qué se pagó')) +
      campo('como', '¿En qué se pagó?', chips('como', [{ v: 'efectivo', t: 'Efectivo', ic: 'efectivo' }, { v: 'sinpe', t: 'SINPE', ic: 'sinpe' }, { v: 'tarjeta', t: 'Tarjeta', ic: 'tarjeta' }], S.como, 'En qué se pagó')) +
      campo('vence', '¿Cuándo hay que pagarla?', chips('vence', [{ v: '8', t: 'En 8 días' }, { v: '15', t: 'En 15 días' }, { v: 'otra', t: 'Otra fecha' }], String(S.vence), 'Cuándo hay que pagarla') + '<input id="ccoVence" class="ui-campo-in" type="date" aria-label="Fecha para pagar" value="' + esc(r && r.vence || '') + '">') +
      campo('dia', '¿Qué día fue?', chips('dia', [{ v: h, t: 'Hoy' }, { v: 'otra', t: 'Otra fecha' }], S.f, 'Qué día fue') + '<input id="ccoDia" class="ui-campo-in" type="date" aria-label="Día de la compra" max="' + h + '" hidden>') +
      '<details class="cco-mas"' + (abiertoMas ? ' open' : '') + '><summary>' + ic('mas', 18) + '<b>Más detalles</b><small>productos, proveedor</small></summary><div class="cco-mas-c">' +
        campo('para', '¿Para qué es?', chips('para', [{ v: 'vender', t: 'Para vender', ic: 'canasta' }, { v: 'local', t: 'Para usar en el local', ic: 'tienda' }], S.para, 'Para qué es')) +
        campo('prods', 'Producto por producto', '<div id="ccoProds" class="cco-prods">' + items.map(filaProd).join('') + '</div><button type="button" class="cco-otro" data-otro>' + ic('mas', 18) + '<span>' + (items.length ? 'Agregar otro producto' : 'Anotar producto por producto') + '</span></button>') +
        campo('prov', '¿A quién se le compró?', '<div data-provs></div><input id="ccoProv" class="ui-campo-in" type="text" autocomplete="off" maxlength="60" aria-label="A quién se le compró" value="' + esc(r && !r.sinProv ? r.prov : '') + '">') +
        campo('foto', 'Factura', '<label class="cco-foto-b">' + ic('mas', 22) + '<span>Foto de la galería</span><input type="file" accept="image/*" multiple hidden data-foto></label><div data-ped></div>') +
      '</div></details>' +
      '<p class="cco-quien">' + esc(r ? ['La anotó ' + (r.recibio || 'alguien'), cuando(r.at)].filter(Boolean).join(' · ') : quien() ? 'La anota ' + quien() + '.' : '') + '</p>' +
      (r ? '<button type="button" class="cco-borrar" data-borrar>' + ic('borrar', 18) + '<span>Borrar esta compra</span></button>' : '');
    var H = AramoUI.hoja({
      titulo: r ? 'Corregir la compra' : 'Anotar una compra', sub: NOM[S.tienda] || 'Escogé la tienda', clase: 'cco-hoja cco-form',
      // si se cierra sin guardar, las fotos que se acaban de agregar no quedan sueltas
      alCerrar: function () { S.cerrada = true; if (!S.guardada && FT()) S.nuevas.forEach(function (id) { FT().quitar(id); }); }
    });
    var B = H.cuerpo; B.innerHTML = html;
    var $ = function (s) { return B.querySelector(s); }, sec = function (k) { return B.querySelector('[data-c="' + k + '"]'); };
    var T = $('#ccoT'), prov = $('#ccoProv'), P = $('#ccoProds'), dia = $('#ccoDia'), nota = $('#ccoNota'), masD = $('.cco-mas');
    plata(T);
    var falla = function (k, t) { B.querySelectorAll('.cco-error').forEach(function (e) { e.textContent = ''; }); if (k && sec(k)) { var s = sec(k); if (masD.contains(s)) masD.open = true; s.querySelector('.cco-error').textContent = t; s.scrollIntoView({ block: 'center' }); var i = s.querySelector('input:not([type=file]):not([hidden])'); if (i) i.focus({ preventScroll: true }); } return false; };
    var marca = function (g, v) { B.querySelectorAll('[data-g="' + g + '"] [data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === String(v))); }); };
    var vistaPago = function () {
      var otro = OFRECE.indexOf(S.pago) < 0;   // pagado con la bolsa o de un bolsillo (solo en lo ya anotado)
      sec('como').hidden = !otro; sec('vence').hidden = S.pago !== 'credito'; $('#ccoVence').hidden = String(S.vence) !== 'otra';
      if (S.pago === 'caja') S.como = 'efectivo'; else if (S.pago === 'sinpe') S.como = 'sinpe';
      else if (otro && !S.tocado && !(r && r.pago === S.pago && r.como)) S.como = S.pago === 'bolsa' ? 'efectivo' : 'sinpe';
      marca('como', S.como);
    };
    var pintarSugs = function () {
      var L = recientes(S.tienda), x = L.map(function (n) { return '<button type="button" class="cco-sug" data-sug="' + esc(n) + '">' + esc(n) + '</button>'; }).join(''), box = $('[data-sugs]');
      if (box.__html !== x) { box.__html = x; box.innerHTML = x; }
    };
    var marcaDia = function () {
      var esta = S.f === h;
      marca('dia', esta ? S.f : 'otra'); dia.hidden = esta; if (!esta) dia.value = S.f;
    };
    var leeFila = function (f) { var q = function (k) { return f.querySelector('[data-p="' + k + '"]'); }; return { t: q('t').value.trim(), q: leeCant(q('q').value), u: q('u').value, precio: leePlata(q('p')) }; };
    var filas = function () { return Array.prototype.slice.call(P.children); };
    var atarFilas = function () { filas().forEach(function (f) { plata(f.querySelector('[data-p="p"]')); }); };
    var sumar = function () {
      var t = 0, hay = false;
      filas().forEach(function (f) { var v = leeFila(f), m = Math.round(v.q * v.precio); f.querySelector('[data-monto]').textContent = m ? col(m) : ''; if (m) { t += m; hay = true; } });
      if (S.manual != null) { T.readOnly = false; if (d.activeElement !== T) T.value = miles(S.manual); }
      else if (hay) { T.value = miles(t); T.readOnly = true; }
      else if (T.readOnly) { T.readOnly = false; }
      sec('total').classList.toggle('cco-auto', hay && S.manual == null);
      var lt = S.lectura && +S.lectura.total, p = $('[data-suma]'), x = '';
      if (hay && S.manual != null && t !== S.manual) x = '<span>Los productos suman ' + col(t) + '.</span><button type="button" data-usar="suma">Usar la suma</button>';
      else if (hay && S.manual == null && lt && Math.abs(lt - t) > 5) x = '<span>La factura dice ' + col(lt) + '.</span><button type="button" data-usar="factura">Usar ese monto</button>';
      p.innerHTML = x; p.hidden = !x;
      return t;
    };
    var otra = function () { P.insertAdjacentHTML('beforeend', filaProd(null)); var f = P.lastElementChild; plata(f.querySelector('[data-p="p"]')); $('[data-otro] span').textContent = 'Agregar otro producto'; f.querySelector('[data-p="t"]').focus(); };
    var pintarProvs = function () {
      var L = conocidos(S.tienda), v = provN(prov.value);
      $('[data-provs]').innerHTML = L.length ? chips('prov', L.map(function (n) { return { v: n, t: n }; }), '', 'A quién se le compró') : '';
      B.querySelectorAll('[data-g="prov"] [data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!v && provN(b.dataset.v) === v)); });
      prov.placeholder = L.length ? 'O escribí otro nombre' : 'Nombre del proveedor o negocio';
      pintarSugs();
    };

    /* las fotos */
    var pintarFotos = function () {
      var box = $('[data-fotos]');
      box.innerHTML = (S.vieja && !S.quitarVieja ? cuadro('vieja', r._fp ? { c: 'va', t: 'Subiendo' } : { c: 'ok', t: 'Guardada' }, true, S.viejaURL) : '') +
        S.fotos.map(function (id) { return cuadro(id, estadoFoto(id), true); }).join('') + (S.preparando ? '<p class="cco-desde">Preparando la foto…</p>' : '');
      llenarFotos(box);
      $('[data-leer]').hidden = !S.fotos.length || !LEC();
    };
    var agregar = function (archivos) {
      if (!S.tienda) return falla('tienda', 'Primero escogé de cuál tienda es la compra.');
      if (!FT()) return falla('foto', 'Este aparato no puede guardar fotos ahora.');
      falla();
      archivos.forEach(function (a) {
        S.preparando++;
        // una por una, para que las páginas de la factura queden en el orden en que se escogieron
        S.cola = S.cola.then(function () { return FT().poner(a, { de: 'compra-local', tienda: S.tienda }); }).then(function (id) {
          S.preparando--;
          if (S.cerrada) { if (!S.guardada) FT().quitar(id); return; }
          S.nuevas.push(id); S.fotos.push(id); pintarFotos();
        }).catch(function () { S.preparando--; if (S.cerrada) return; pintarFotos(); falla('foto', 'No se pudo usar una foto. Probá con otra o liberá espacio.'); });
      });
      pintarFotos();
    };
    var quitarFoto = function (id) {
      if (id === 'vieja') S.quitarVieja = true;
      else {
        S.fotos = S.fotos.filter(function (x) { return x !== id; });
        var i = S.nuevas.indexOf(id);
        if (i >= 0) { S.nuevas.splice(i, 1); FT().quitar(id); } else S.quitadas.push(id);   // las que ya estaban se quitan al Guardar
      }
      pintarFotos();
    };

    /* el pedido de antes al mismo proveedor y tienda (si hay uno claro): solo se ofrece */
    var pintarPed = function () {
      var x = '', p = S.sug;
      if (S.pedidoRef && S.comparacion && S.pedido && provN(S.pedido.prov) === provN(prov.value) && LEC()) {
        x = '<div class="cco-ped"><p><b>Comparada con el pedido' + (S.pedido.fecha ? ' del ' + fechaCorta(S.pedido.fecha) : '') + '</b></p><details><summary>Ver la comparación</summary>' + LEC().tabla(S.comparacion) + '</details>' +
          '<button type="button" class="cco-quitar" data-nocomp>Quitar la comparación</button></div>';
      } else if (p && LEC()) {
        x = '<div class="cco-ped"><p>Hay un pedido a ' + esc(p.prov) + ' de esta tienda. Si esta compra es ese pedido, la podés comparar. Si no, dejala así.</p>' +
          (p.cerrado ? '<p class="cco-ojo">Ojo: ese pedido ya tiene Cierre de compras. Si esta factura ya entró ahí, no la anotés otra vez.</p>' : '') +
          '<button type="button" class="cco-otro" data-comparar>Comparar con el pedido' + (p.fecha ? ' del ' + fechaCorta(p.fecha) : '') + '</button></div>';
      }
      var caja = $('[data-ped]'); if (caja.__html !== x) { caja.__html = x; caja.innerHTML = x; }   // redibujar igual se comía el toque en «Comparar»
    };
    var buscarPedido = function () {
      S.sug = null;
      var PR = window.PedidosRef, n = provN(prov.value);
      if (PR && PR.lista && S.tienda && n) {
        var el = function (L) { return (L || []).filter(function (p) { return p && p.tienda === S.tienda && provN(p.prov) === n && (p.items || []).length && (!p.fecha || p.fecha <= mas(S.f, 1)); })[0] || null; };
        try { S.sug = el(PR.lista({ tienda: S.tienda, dias: 10 })) || el(PR.lista({ tienda: S.tienda, prov: prov.value.trim(), dias: 10 })); } catch (e) {}
      }
      pintarPed();
    };

    /* leer la factura: lo que la persona confirma se pone en el formulario, todavía sin guardar */
    var aplicar = function (res, ped) {
      var puso = [];
      S.lectura = { texto: res.texto || '', total: Math.round(+res.total) || 0, por: quien(), at: new Date().toISOString(),
        lineas: (res.lineas || []).map(function (l) { return { t: l.t, q: +l.q || 0, u: l.u || '', precio: +l.precio || 0, monto: +l.monto || 0, crudo: l.crudo || '' }; }) };
      S.lecturaNueva = true; S.filasTocadas = false; if (S.lectura.lineas.length) masD.open = true;
      if (S.lectura.lineas.length) {
        P.innerHTML = S.lectura.lineas.map(function (l) { return filaProd({ t: l.t, q: l.q, u: l.u, precio: l.precio || (l.q && l.monto ? Math.round(l.monto / l.q) : 0) }); }).join('');
        atarFilas(); $('[data-otro] span').textContent = 'Agregar otro producto'; puso.push('los productos');
      }
      S.manual = null;
      var suma = sumar();
      if (S.lectura.total && Math.abs(S.lectura.total - suma) > 5) { S.manual = S.lectura.total; sumar(); }
      if (S.lectura.total || suma) puso.push('el monto');
      var f = LEC().renglones(S.lectura.texto).fecha;
      if (f && !r && !S.tocoDia && mas(f, 0) === f && f <= h && f >= mas(h, -60)) { S.f = f; marcaDia(); puso.push('la fecha'); }
      if (!prov.value.trim()) {
        var texto = ' ' + norm(S.lectura.texto) + ' ';
        var nombre = ped ? ped.prov : conocidos(S.tienda, 200).filter(function (n) { var k = provN(n); return k.length > 2 && texto.indexOf(' ' + k + ' ') >= 0; })[0];
        if (nombre) { prov.value = nombre; pintarProvs(); puso.push('el proveedor'); }
      }
      if (ped && res.comparacion) { S.pedido = ped; S.pedidoRef = ped.ref; S.comparacion = res.comparacion; }
      buscarPedido(); falla();
      sec('total').scrollIntoView({ block: 'center' });
      AramoUI.aviso((puso.length ? 'Puse ' + puso.join(', ').replace(/, ([^,]*)$/, ' y $1') + ' de la factura.' : 'Quedó anotado lo que se leyó.') + ' Revisalo y tocá Guardar.', { tipo: 'info' });
    };
    var leerFactura = function (comparando) {
      if (!LEC()) return;
      if (!S.tienda) return falla('tienda', 'Primero escogé de cuál tienda es la compra.');
      var escritas = filas().map(leeFila).filter(function (v) { return v.t || v.q || v.precio; }).map(function (v) { return { crudo: '', t: v.t, q: v.q, u: v.u, precio: v.precio, monto: Math.round(v.q * v.precio), duda: [] }; });
      var leidas = S.lectura && S.lectura.lineas || [];
      var ped = comparando ? S.sug : (S.pedido && provN(S.pedido.prov) === provN(prov.value) ? S.pedido : null);
      LEC().ventana({
        titulo: 'Leer la factura', sub: [prov.value.trim(), NOM[S.tienda]].filter(Boolean).join(' · '), fotos: S.fotos.slice(), texto: S.lectura && S.lectura.texto || '',
        lineas: (S.lecturaNueva && !S.filasTocadas) || !escritas.length ? leidas : escritas,
        total: S.manual != null ? S.manual : S.lectura && +S.lectura.total || (T.readOnly ? 0 : leePlata(T)),
        pedido: ped ? { ref: ped.ref, tienda: ped.tienda, prov: ped.prov, fecha: ped.fecha, items: ped.items } : null, si: 'Poner en el formulario'
      }).then(function (res) { if (res && !S.cerrada) aplicar(res, ped); });
    };

    atarFilas(); pintarProvs(); marcaDia(); pintarFotos();
    if (S.vieja) c.foto(r.id).then(function (b) { if (S.cerrada || S.quitarVieja) return; if (b) { S.viejaURL = URL.createObjectURL(b); pintarFotos(); } });
    prov.addEventListener('input', function () { var v = provN(prov.value); B.querySelectorAll('[data-g="prov"] [data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!v && provN(b.dataset.v) === v)); }); });
    prov.addEventListener('change', buscarPedido);
    var espera; prov.addEventListener('input', function () { clearTimeout(espera); espera = setTimeout(function () { if (!S.cerrada) buscarPedido(); }, 500); });   // el pedido se ofrece sin tener que salir de la casilla
    T.addEventListener('input', function () { if (S.manual != null) { S.manual = leePlata(T); sumar(); } });
    dia.addEventListener('change', function () { if (dia.value) { S.f = dia.value; buscarPedido(); } });
    P.addEventListener('input', function () { S.filasTocadas = true; sumar(); });
    P.addEventListener('change', function (e) {
      if (!e.target.matches('[data-p="t"]')) return;
      var n = e.target.value.trim().toLowerCase(), p = catalogo().filter(function (x) { return x.n.toLowerCase() === n; })[0], u = e.target.closest('.cco-prod').querySelector('[data-p="u"]');
      if (p) { var un = p.u === 'unid' ? 'unidad' : p.u; if (un) { if (!Array.prototype.some.call(u.options, function (o) { return o.value === un; })) u.add(new Option(un, un)); u.value = un; } }
    });
    Array.prototype.forEach.call(B.querySelectorAll('[data-foto]'), function (inp) {
      inp.addEventListener('change', function (e) {
        var L = Array.prototype.slice.call(e.target.files || []); e.target.value = '';
        if (L.length) agregar(L);
      });
    });
    B.addEventListener('click', function (e) {
      var b = e.target.closest('[data-g] [data-v]');
      if (b) {
        var g = b.parentNode.dataset.g, v = b.dataset.v; marca(g, v);
        if (g === 'prov') { prov.value = v; buscarPedido(); }
        else if (g === 'tienda') {
          S.tienda = v; var sub = H.hoja.querySelector('.ui-hoja-sub'); if (sub) sub.textContent = NOM[v];
          S.pedido = null; S.pedidoRef = ''; S.comparacion = null; falla(); pintarProvs(); buscarPedido();
        } else if (g === 'dia') {
          S.tocoDia = true;
          if (v === 'otra') { dia.hidden = false; if (!dia.value) dia.value = S.f; S.f = dia.value; dia.focus(); } else { dia.hidden = true; S.f = v; }
          buscarPedido();
        } else S[g] = v;
        if (g === 'como') S.tocado = true;
        vistaPago(); return;
      }
      var sg = e.target.closest('[data-sug]'); if (sg) { nota.value = sg.dataset.sug; falla(); return; }
      if (tocaFoto(e)) return;
      var qf = e.target.closest('[data-quitar-foto]'); if (qf) return quitarFoto(qf.dataset.quitarFoto);
      if (e.target.closest('[data-leer]')) return leerFactura(false);
      if (e.target.closest('[data-comparar]')) return leerFactura(true);
      if (e.target.closest('[data-nocomp]')) { S.pedido = null; S.pedidoRef = ''; S.comparacion = null; return buscarPedido(); }
      var us = e.target.closest('[data-usar]'); if (us) { S.manual = us.dataset.usar === 'factura' ? +S.lectura.total : null; sumar(); return; }
      if (e.target.closest('[data-otro]')) { S.filasTocadas = true; return otra(); }
      var q = e.target.closest('[data-quitar]'); if (q) { q.closest('.cco-prod').remove(); S.filasTocadas = true; sumar(); if (!P.children.length) $('[data-otro] span').textContent = 'Anotar producto por producto'; return; }
      if (e.target.closest('[data-borrar]')) { H.cerrar(); borrarCompra(r); }
    });
    vistaPago(); sumar(); buscarPedido();
    var guardando = false;
    function guardar() {
      if (guardando) return; falla();
      if (!S.tienda) return falla('tienda', 'Escogé de cuál tienda es la compra.');
      if (S.preparando) return falla('foto', 'Esperá un momento: se está preparando la foto.');
      var L = [], f = filas(), i;
      for (i = 0; i < f.length; i++) {
        var v = leeFila(f[i]); if (!v.t && !v.q && !v.precio) continue;
        if (!v.t) return falla('prods', 'Falta el nombre de un producto.');
        if (!(v.q > 0)) return falla('prods', 'Falta la cantidad de ' + v.t + '.');
        if (!(v.precio > 0)) return falla('prods', 'Falta el precio de ' + v.t + '.');
        v.monto = Math.round(v.q * v.precio); L.push(v);
      }
      var suma = L.reduce(function (t, x) { return t + x.monto; }, 0), total = S.manual != null || !L.length ? leePlata(T) : suma, nombre = prov.value.trim(), vence = '';
      if (!(total > 0)) return falla('total', 'Escribí cuánto costó.');
      // sin proveedor, la compra se llama por lo que se compró
      var que = nota.value.trim(), titulo = nombre || que || (L.length ? L[0].t + (L.length > 1 ? ' y más' : '') : '');
      if (!titulo) return falla('que', 'Escribí qué se compró.');
      if (!dia.hidden) { if (!/^\d{4}-\d{2}-\d{2}$/.test(dia.value) || dia.value > h) return falla('dia', 'Escogé el día de la compra (no puede ser después de hoy).'); S.f = dia.value; }
      if (S.pago === 'credito') {
        vence = String(S.vence) === 'otra' ? $('#ccoVence').value : mas(S.f, +S.vence);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(vence)) return falla('vence', 'Escogé la fecha para pagarla.');
        if (vence < S.f) return falla('vence', 'Esa fecha es antes de la compra.');
      }
      var o = { tienda: S.tienda, f: S.f, prov: titulo.slice(0, 60), sinProv: !nombre, items: L, total: total, totalFijo: !!(L.length && total !== suma), pago: S.pago, como: S.pago === 'credito' ? '' : S.como, vence: vence, para: S.para, nota: que, recibio: r ? r.recibio || quien() : quien(), fotos: S.fotos.slice() };
      if (r) { o.id = r.id; o.corrigio = quien(); o.corrigioAt = new Date().toISOString(); }
      if (S.lectura) o.lectura = S.lectura;
      if (S.lecturaNueva && S.lectura.total) o.facturaMonto = S.lectura.total;   // lo que dice el papel: el Control lo compara con lo anotado
      if (S.pedidoRef && S.pedido && S.comparacion && provN(nombre) === provN(S.pedido.prov)) {
        o.pedidoRef = S.pedidoRef; o.pedidoFecha = S.pedido.fecha || '';
        o.comparacion = S.filasTocadas && L.length && LEC() ? LEC().comparar(S.pedido.items, L) : S.comparacion;
      } else if (r && r.pedidoRef) { o.pedidoRef = ''; o.pedidoFecha = ''; o.comparacion = null; }
      guardando = true;
      c.guardar(o, S.quitarVieja ? null : undefined).then(function (x) {
        guardando = false;
        if (!x) return falla('total', 'Este aparato no pudo guardarla. Liberá espacio y probá otra vez.');
        S.guardada = true;
        if (FT()) S.quitadas.forEach(function (id) { FT().quitar(id); });
        H.cerrar();
        AramoUI.aviso((r ? 'Corregida: ' : 'Anotada en ' + NOM[x.tienda] + ': ') + col(total) + (nombre ? ' a ' : ' · ') + titulo + (S.pago === 'credito' ? '. Queda debiéndose.' : '.'));
      }, function () { guardando = false; falla('total', 'No se pudo guardar. Probá otra vez.'); });
      return true;
    }
    var no = boton('Cancelar', 'ui-btn--secundario ui-btn--l'), si = boton('Guardar', 'ui-btn--primario ui-btn--l ui-crece');
    no.addEventListener('click', function () { H.cerrar(); }); si.addEventListener('click', guardar);
    H.pie.appendChild(no); H.pie.appendChild(si);
  }

  window.CalmaCompras = { abrir: abrir, anotar: anotar, ver: ver, dato: dato };
})();
