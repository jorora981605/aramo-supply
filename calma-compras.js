/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Calma · «Compras del local» en el Inicio (punto 105 del dueño, 28 dic 2026)
   La tarjeta va arriba de Control y, como el Control, sale SOLO en Los Ángeles. Al tocarla: lo comprado hoy, «Anotar una compra» y lo de
   los últimos días. Los datos son de compras-local.js; el Control los muestra en «Inversiones» (control-inversiones.js).
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('calma') || window.CalmaCompras) return;
  var d = document;
  var A = function () { return window.AramoCompras; };
  var ic = function (n, t) { return typeof window.icono === 'function' ? window.icono(n, { t: t || 20 }) : ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var miles = function (n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var col = function (n) { return '₡' + miles(n); };
  var PAGA = { caja: 'La caja', bolsa: 'La bolsa', jefes: 'Los Jefes', roger: 'Roger', joseph: 'Joseph', credito: 'Se debe' };
  var PAGO_IC = { caja: 'caja', bolsa: 'billetera', jefes: 'clientes', roger: 'persona', joseph: 'persona', credito: 'reloj' };
  var COMO = { efectivo: 'efectivo', sinpe: 'SINPE', tarjeta: 'tarjeta' };
  var mas = function (f, n) { var x = new Date(f + 'T12:00:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  var diaTxt = function (f) { var h = A().hoy(); if (f === h) return 'Hoy'; if (f === mas(h, -1)) return 'Ayer'; var t = new Date(f + 'T12:00:00').toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  var horaTxt = function (t) { var x = new Date(t); return isNaN(x) ? '' : x.toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }); };
  var quien = function () { try { return (window.CalmaEntrada && window.CalmaEntrada.nombre()) || ''; } catch (e) { return ''; } };
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };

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

  /* ── 1 · Lo comprado ── */
  var hoja = null;
  function renglon(x) {
    var meta = [horaTxt(x.at), x.pago === 'credito' ? 'Se debe' : 'Pagó ' + (PAGA[x.pago] || x.pago).replace(/^L/, 'l') + (x.pago !== 'caja' && COMO[x.como] ? ' · ' + COMO[x.como] : ''), x.recibio].filter(Boolean).join(' · ');
    return '<button type="button" class="cco-fila" data-compra="' + esc(x.id) + '" aria-label="Corregir la compra a ' + esc(x.prov) + '"><span class="cco-fila-ic">' + ic(x.foto ? 'recibo' : 'tienda', 20) + '</span>' +
      '<span class="cco-fila-t"><b>' + esc(x.prov) + '</b><small>' + esc(meta) + '</small>' + (x.nota ? '<small>' + esc(x.nota) + '</small>' : '') + '</span><b class="cco-fila-m">' + col(x.total) + '</b></button>';
  }
  function pintarLista(cuerpo) {
    var c = A(), h = c.hoy(), hoyL = c.de(h), des = mas(h, -14), antes = c.lista().filter(function (x) { return x.f < h && x.f >= des; }), sin = c.enEspera(), dias = {};
    antes.forEach(function (x) { (dias[x.f] = dias[x.f] || []).push(x); });
    var html = '<div class="cco-hoy"><small>Comprado hoy en el local</small><b>' + col(c.total(h)) + '</b></div>' +
      '<button type="button" class="ui-btn ui-btn--primario ui-btn--l cco-anotar" data-nueva>' + ic('mas', 22) + '<span>Anotar una compra</span></button>' +
      (sin ? '<p class="cco-sin">' + ic('sinNube', 18) + '<span>' + (sin === 1 ? 'Una compra está' : sin + ' compras están') + ' guardada' + (sin === 1 ? '' : 's') + ' en este aparato. Se manda' + (sin === 1 ? '' : 'n') + ' al Control apenas haya internet.</span></p>' : '') +
      (hoyL.length ? '<div class="cco-lista">' + hoyL.map(renglon).join('') + '</div>' : '<p class="cco-vacio">Hoy no se ha anotado ninguna.</p>') +
      (antes.length ? '<details class="cco-antes"' + (cuerpo.querySelector('.cco-antes[open]') ? ' open' : '') + '><summary><b>Días anteriores</b><small>' + plural(antes.length, 'compra', 'compras') + '</small></summary>' +
        Object.keys(dias).sort().reverse().map(function (f) { return '<h3>' + esc(diaTxt(f)) + '<span>' + col(dias[f].reduce(function (t, x) { return t + (+x.total || 0); }, 0)) + '</span></h3><div class="cco-lista">' + dias[f].map(renglon).join('') + '</div>'; }).join('') + '</details>' : '');
    if (cuerpo.__html !== html) { cuerpo.__html = html; cuerpo.innerHTML = html; }
  }
  function abrir() {
    if (!A() || !window.AramoUI || hoja) return;
    var h = hoja = AramoUI.hoja({ titulo: 'Compras del local', sub: 'Se suman solas en el Control, en Inversiones', clase: 'cco-hoja', foco: 'titulo', alCerrar: function () { hoja = null; } });
    pintarLista(h.cuerpo); A().traer(true);
    h.cuerpo.addEventListener('click', function (e) {
      if (e.target.closest('[data-nueva]')) return anotar();
      var b = e.target.closest('[data-compra]'); if (b) { var x = A().una(b.dataset.compra); if (x) anotar(x); }
    });
  }
  addEventListener('aramo-compras', function () { if (hoja) pintarLista(hoja.cuerpo); });

  /* ── 2 · Anotar o corregir una ── */
  function catalogo() { try { return ((window.ARAMO_CAT && ARAMO_CAT.LISTA) || []).filter(function (p) { return p && p.n; }); } catch (e) { return []; } }
  function conocidos() { var v = {}, out = []; A().lista().forEach(function (x) { var k = String(x.prov || '').toLowerCase(); if (k && !v[k]) { v[k] = 1; out.push(x.prov); } }); return out.slice(0, 6); }
  function filaProd(i) {
    var un = i && i.u || 'kg', U = ['kg', 'unidad', 'caja']; if (U.indexOf(un) < 0) U.push(un);
    return '<div class="cco-prod"><input class="ui-campo-in" data-p="t" list="ccoCat" type="text" autocomplete="off" maxlength="60" aria-label="Producto" placeholder="Producto" value="' + esc(i && i.t || '') + '">' +
      '<div class="cco-p3"><input class="ui-campo-in" data-p="q" type="text" inputmode="decimal" autocomplete="off" aria-label="Cantidad" placeholder="Cantidad" value="' + (i && i.q ? esc(String(i.q).replace('.', ',')) : '') + '">' +
      '<select class="ui-campo-in" data-p="u" aria-label="Unidad">' + U.map(function (x) { return '<option' + (x === un ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' +
      '<input class="ui-campo-in" data-p="p" type="text" inputmode="numeric" autocomplete="off" aria-label="Precio de cada uno" placeholder="Precio c/u" value="' + (i && i.precio ? miles(i.precio) : '') + '"></div>' +
      '<div class="cco-prod-pie"><span data-monto></span><button type="button" class="cco-quitar" data-quitar>Quitar</button></div></div>';
  }
  function anotar(r) {
    var c = A(), h = c.hoy(), ayer = mas(h, -1), cono = conocidos();
    var S = { pago: r ? r.pago : 'caja', como: r && r.como || '', para: r && r.para || 'vender', f: r ? r.f : h, vence: 8, foto: undefined };
    if (r && r.vence) { var dd = Math.round((Date.parse(r.vence + 'T12:00:00') - Date.parse(r.f + 'T12:00:00')) / 864e5); S.vence = dd === 8 || dd === 15 ? dd : 'otra'; }
    var dias = [{ v: h, t: 'Hoy' }, { v: ayer, t: 'Ayer' }]; if (r && r.f !== h && r.f !== ayer) dias.push({ v: r.f, t: diaTxt(r.f) });
    var items = r && r.items || [];
    var html = '<datalist id="ccoCat">' + catalogo().map(function (p) { return '<option value="' + esc(p.n) + '"></option>'; }).join('') + '</datalist>' +
      campo('total', '¿Cuánto costó?', '<label class="cco-monto"><i aria-hidden="true">₡</i><input id="ccoT" type="text" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Cuánto costó" value="' + (r ? miles(r.total) : '') + '" data-ui-foco></label>') +
      campo('prov', '¿A quién se le compró?', (cono.length ? chips('prov', cono.map(function (n) { return { v: n, t: n }; }), r ? r.prov : '', 'A quién se le compró') : '') + '<input id="ccoProv" class="ui-campo-in" type="text" autocomplete="off" maxlength="60" aria-label="A quién se le compró" placeholder="' + (cono.length ? 'O escribí otro nombre' : 'Nombre del proveedor o negocio') + '" value="' + esc(r ? r.prov : '') + '">') +
      campo('que', '¿Qué se compró?', '<input id="ccoNota" class="ui-campo-in" type="text" autocomplete="off" maxlength="120" aria-label="Qué se compró" placeholder="Ej.: 2 cajas de tomate" value="' + esc(r && r.nota || '') + '">' +
        '<div id="ccoProds" class="cco-prods">' + items.map(filaProd).join('') + '</div><button type="button" class="cco-otro" data-otro>' + ic('mas', 18) + '<span>' + (items.length ? 'Agregar otro producto' : 'Anotar producto por producto') + '</span></button>') +
      campo('pago', '¿Con qué plata se pagó?', chips('pago', ['caja', 'bolsa', 'jefes', 'roger', 'joseph', 'credito'].map(function (k) { return { v: k, t: PAGA[k], ic: PAGO_IC[k] }; }), S.pago, 'Con qué plata se pagó')) +
      campo('como', '¿En qué se pagó?', chips('como', [{ v: 'efectivo', t: 'Efectivo', ic: 'efectivo' }, { v: 'sinpe', t: 'SINPE', ic: 'sinpe' }, { v: 'tarjeta', t: 'Tarjeta', ic: 'tarjeta' }], S.como, 'En qué se pagó')) +
      campo('vence', '¿Cuándo hay que pagarla?', chips('vence', [{ v: '8', t: 'En 8 días' }, { v: '15', t: 'En 15 días' }, { v: 'otra', t: 'Otra fecha' }], String(S.vence), 'Cuándo hay que pagarla') + '<input id="ccoVence" class="ui-campo-in" type="date" aria-label="Fecha para pagar" value="' + esc(r && r.vence || '') + '">') +
      campo('para', '¿Para qué es?', chips('para', [{ v: 'vender', t: 'Para vender', ic: 'canasta' }, { v: 'local', t: 'Para usar en el local', ic: 'tienda' }], S.para, 'Para qué es')) +
      campo('foto', 'Foto de la factura', '<div class="cco-foto"><label class="cco-foto-b">' + ic('foto', 22) + '<span>Sacar la foto</span><input type="file" accept="image/*" hidden data-foto></label><div class="cco-foto-v" hidden><img alt="Foto de la factura"><button type="button" data-foto-x aria-label="Quitar la foto">' + ic('cerrar', 18) + '</button></div></div>') +
      campo('dia', '¿Qué día fue?', chips('dia', dias, S.f, 'Qué día fue')) +
      (r ? '<button type="button" class="cco-borrar" data-borrar>' + ic('borrar', 18) + '<span>Borrar esta compra</span></button>' : '');
    var H = AramoUI.hoja({ titulo: r ? 'Corregir la compra' : 'Anotar una compra', sub: 'Los Ángeles', clase: 'cco-hoja cco-form' });
    var B = H.cuerpo; B.innerHTML = html;
    var $ = function (s) { return B.querySelector(s); }, sec = function (k) { return B.querySelector('[data-c="' + k + '"]'); };
    var T = $('#ccoT'), prov = $('#ccoProv'), P = $('#ccoProds'), visor = $('.cco-foto-v');
    plata(T);
    var falla = function (k, t) { B.querySelectorAll('.cco-error').forEach(function (e) { e.textContent = ''; }); if (k) { var s = sec(k); s.querySelector('.cco-error').textContent = t; s.scrollIntoView({ block: 'center' }); var i = s.querySelector('input:not([type=file]):not([hidden])'); if (i) i.focus({ preventScroll: true }); } return false; };
    var marca = function (g, v) { B.querySelectorAll('[data-g="' + g + '"] [data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === String(v))); }); };
    var ver = function () {
      sec('como').hidden = S.pago === 'credito' || S.pago === 'caja'; sec('vence').hidden = S.pago !== 'credito'; $('#ccoVence').hidden = String(S.vence) !== 'otra';
      if (S.pago === 'caja') S.como = 'efectivo'; else if (S.pago !== 'credito' && !S.tocado && !(r && r.pago === S.pago && r.como)) S.como = S.pago === 'bolsa' ? 'efectivo' : 'sinpe';
      marca('como', S.como);
    };
    var leeFila = function (f) { var q = function (k) { return f.querySelector('[data-p="' + k + '"]'); }; return { t: q('t').value.trim(), q: leeCant(q('q').value), u: q('u').value, precio: leePlata(q('p')) }; };
    var filas = function () { return Array.prototype.slice.call(P.children); };
    var sumar = function () {
      var t = 0, hay = false;
      filas().forEach(function (f) { var v = leeFila(f), m = Math.round(v.q * v.precio); f.querySelector('[data-monto]').textContent = m ? col(m) : ''; if (m) { t += m; hay = true; } });
      if (hay) { T.value = miles(t); T.readOnly = true; } else if (T.readOnly) { T.readOnly = false; }
      sec('total').classList.toggle('cco-auto', hay);
    };
    var otra = function () { P.insertAdjacentHTML('beforeend', filaProd(null)); var f = P.lastElementChild; plata(f.querySelector('[data-p="p"]')); $('[data-otro] span').textContent = 'Agregar otro producto'; f.querySelector('[data-p="t"]').focus(); };
    filas().forEach(function (f) { plata(f.querySelector('[data-p="p"]')); });
    var verFoto = function (b) { visor.hidden = !b; if (b) visor.querySelector('img').src = URL.createObjectURL(b); $('.cco-foto-b span').textContent = b ? 'Cambiar la foto' : 'Sacar la foto'; };
    if (r && r.foto) c.foto(r.id).then(function (b) { if (b && S.foto === undefined) verFoto(b); });
    prov.addEventListener('input', function () { B.querySelectorAll('[data-g="prov"] [data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v.toLowerCase() === prov.value.trim().toLowerCase())); }); });
    P.addEventListener('input', sumar);
    P.addEventListener('change', function (e) {
      if (!e.target.matches('[data-p="t"]')) return;
      var n = e.target.value.trim().toLowerCase(), p = catalogo().filter(function (x) { return x.n.toLowerCase() === n; })[0], u = e.target.closest('.cco-prod').querySelector('[data-p="u"]');
      if (p) { var un = p.u === 'unid' ? 'unidad' : p.u; if (un) { if (!Array.prototype.some.call(u.options, function (o) { return o.value === un; })) u.add(new Option(un, un)); u.value = un; } }
    });
    $('[data-foto]').addEventListener('change', function (e) {
      var a = e.target.files && e.target.files[0]; e.target.value = ''; if (!a) return;
      c.achicar(a).then(function (b) { S.foto = b; verFoto(b); }, function () { falla('foto', 'No se pudo usar esa foto. Probá con otra.'); });
    });
    B.addEventListener('click', function (e) {
      var b = e.target.closest('[data-g] [data-v]');
      if (b) {
        var g = b.parentNode.dataset.g, v = b.dataset.v; marca(g, v);
        if (g === 'prov') prov.value = v; else if (g === 'dia') S.f = v; else S[g] = v;
        if (g === 'como') S.tocado = true;
        ver(); return;
      }
      if (e.target.closest('[data-otro]')) return otra();
      var q = e.target.closest('[data-quitar]'); if (q) { q.closest('.cco-prod').remove(); sumar(); if (!P.children.length) $('[data-otro] span').textContent = 'Anotar producto por producto'; return; }
      if (e.target.closest('[data-foto-x]')) { S.foto = null; verFoto(null); return; }
      if (e.target.closest('[data-borrar]')) {
        H.cerrar(); if (A().borrar(r.id)) AramoUI.aviso('Borrada: la compra a ' + r.prov + ' por ' + col(r.total) + '.', { deshacer: function () { A().devolver(r); } });
      }
    });
    ver(); sumar();
    var guardando = false;
    function guardar() {
      if (guardando) return; falla();
      var L = [], f = filas(), i;
      for (i = 0; i < f.length; i++) {
        var v = leeFila(f[i]); if (!v.t && !v.q && !v.precio) continue;
        if (!v.t) return falla('que', 'Falta el nombre de un producto.');
        if (!(v.q > 0)) return falla('que', 'Falta la cantidad de ' + v.t + '.');
        if (!(v.precio > 0)) return falla('que', 'Falta el precio de ' + v.t + '.');
        v.monto = Math.round(v.q * v.precio); L.push(v);
      }
      var total = L.length ? L.reduce(function (t, x) { return t + x.monto; }, 0) : leePlata(T), nombre = prov.value.trim(), vence = '';
      if (!(total > 0)) return falla('total', 'Escribí cuánto costó.');
      if (!nombre) return falla('prov', 'Escribí a quién se le compró.');
      if (S.pago === 'credito') {
        vence = String(S.vence) === 'otra' ? $('#ccoVence').value : mas(S.f, +S.vence);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(vence)) return falla('vence', 'Escogé la fecha para pagarla.');
        if (vence < S.f) return falla('vence', 'Esa fecha es antes de la compra.');
      }
      var o = { f: S.f, prov: nombre, items: L, total: total, pago: S.pago, como: S.pago === 'credito' ? '' : S.como, vence: vence, para: S.para, nota: $('#ccoNota').value.trim(), recibio: r ? r.recibio || quien() : quien() };
      if (r) { o.id = r.id; if (quien() && quien() !== o.recibio) o.corrigio = quien(); }
      guardando = true;
      c.guardar(o, S.foto).then(function (x) {
        guardando = false;
        if (!x) return falla('total', 'Este aparato no pudo guardarla. Liberá espacio y probá otra vez.');
        H.cerrar();
        AramoUI.aviso((r ? 'Corregida: ' : 'Anotada: ') + col(total) + ' a ' + nombre + (S.pago === 'credito' ? '. Queda debiéndose.' : '.') + (x.fotoFallo ? ' La foto no se pudo guardar.' : ''), x.fotoFallo ? { tipo: 'info' } : {});
      }, function () { guardando = false; falla('total', 'No se pudo guardar. Probá otra vez.'); });
      return true;
    }
    var no = boton('Cancelar', 'ui-btn--secundario ui-btn--l'), si = boton('Guardar', 'ui-btn--primario ui-btn--l ui-crece');
    no.addEventListener('click', function () { H.cerrar(); }); si.addEventListener('click', guardar);
    H.pie.appendChild(no); H.pie.appendChild(si);
  }

  window.CalmaCompras = { abrir: abrir, anotar: anotar, dato: dato };
})();
