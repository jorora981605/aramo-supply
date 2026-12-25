// calma-inventario.js — «Calma» · Inventario: pedido a proveedores, productos y precios, Ambos (APP.html).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Lo que hace (nada de esto toca la lógica, los datos ni la nube):
//   1 · Cambia los emojis de los CONTROLES (💵 💳 📖 🧾 ⚠️ 📝…) por íconos de trazo. Los dibujos de los PRODUCTOS no se tocan,
//       ni el texto de los mensajes de WhatsApp.
//   2 · (La entrada «Pantalla» de Config se quitó el 17 dic por orden del dueño: sigue en Ajustes del Inicio.)
(function () {
  'use strict';
  if (!window.Calma) return;

  // emoji de control → nombre del ícono (los de iconos.js y los de calma.js)
  var MAPA = {
    '💵': 'efectivo', '💳': 'tarjeta', '📱': 'sinpe', '🧾': 'recibo', '📖': 'ojo', '🚚': 'camion', '📈': 'grafico', '📊': 'grafico',
    '🕒': 'reloj', '📝': 'nota', '🛒': 'carrito', '⚠': 'alerta', '✅': 'ok', '💬': 'mensaje', '📋': 'lista', '🧹': 'borrar',
    '✨': 'brillo', '❓': 'ayuda', '🔍': 'buscar', '🔎': 'buscar', '📅': 'fecha', '📥': 'descargar', '⬇': 'descargar', '🏠': 'moravia',
    '📍': 'angeles', '✏': 'editar', '🏪': 'tienda', '📶': 'sinNube', '➕': 'mas', '🗑': 'borrar'
  };
  var CLAVES = Object.keys(MAPA);
  var JUNTAS = CLAVES.join('|');
  var RE_PARTIR = new RegExp('((?:' + JUNTAS + ')\uFE0F?)', 'g');
  var RE_HAY = new RegExp('(?:' + JUNTAS + ')');
  var RE_LIMPIO = new RegExp('(?:' + JUNTAS + ')\\uFE0F?\\s*', 'g');
  // lo que NO se toca: dibujos de productos, mensajes que se mandan, campos y avisos que ya se resuelven con CSS
  var SALTAR = '.sx-chip,.sx-e,.prod-tile-emoji,.xs-emoji,.ci-e,.pv-prod-e,.xc-msg,#prevTxt,.status-badge,.prod-tile-check,.prod-tile-note,.xc-big,' +
    'pre,textarea,input,select,script,style,svg,.ca-in-ic,.price-result > span[style],#pmEmoji,.pd-hist-row';

  function saltar(n) {
    var e = n.nodeType === 1 ? n : n.parentElement;
    return !e || !!(e.closest && e.closest(SALTAR));
  }
  function cambiarTexto(t) {
    if (!t.nodeValue || !RE_HAY.test(t.nodeValue) || saltar(t) || !t.parentNode) return;
    var partes = t.nodeValue.split(RE_PARTIR), frag = document.createDocumentFragment();
    // split con grupo devuelve [texto, emoji, texto, emoji, texto…]
    for (var i = 0; i < partes.length; i++) {
      var p = partes[i];
      if (i % 2 === 1) {
        var s = document.createElement('span');
        s.className = 'ca-in-ic'; s.setAttribute('aria-hidden', 'true'); s.setAttribute('data-n', MAPA[p.replace(/️/g, '')] || '');
        // el emoji original queda escondido (para lectores y pruebas): el texto de la pantalla no cambia
        s.innerHTML = Calma.icono(MAPA[p.replace(/️/g, '')] || 'info', { t: 20 }) + '<span class="ca-in-txt">' + p + '</span>';
        frag.appendChild(s);
      } else if (p) {
        frag.appendChild(document.createTextNode(p));
      }
    }
    t.parentNode.replaceChild(frag, t);
  }
  function limpiarCampos(raiz) {
    var lista = (raiz.matches('[placeholder]') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll('[placeholder]')));
    lista.forEach(function (c) {
      var p = c.getAttribute('placeholder') || '';
      if (RE_HAY.test(p)) c.setAttribute('placeholder', p.replace(RE_LIMPIO, '').replace(/^\s+/, ''));
    });
  }
  function pasar(raiz) {
    if (!raiz) return;
    if (raiz.nodeType === 3) { cambiarTexto(raiz); return; }
    if (raiz.nodeType !== 1) return;
    limpiarCampos(raiz);
    if (saltar(raiz)) return;
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), lista = [], n;
    while ((n = w.nextNode())) lista.push(n);
    lista.forEach(cambiarTexto);
  }

  // ── Las ventanas de siempre: X arriba y los botones de abajo en una barra fija ──
  function arreglarModal(m) {
    if (!m || m.getAttribute('data-ca-in')) return;
    m.setAttribute('data-ca-in', '1');
    var ov = m.closest('.overlay');
    if (ov && ov.classList.contains('xp-ov')) return;   // la ficha de cantidad y «uno por uno» ya traen su X y su pie
    // los botones del final (Listo, Cerrar, Guardar…) juntos en una barra pegada al fondo
    var hijos = [].slice.call(m.children), fin = [];
    for (var i = hijos.length - 1; i >= 0; i--) { if (hijos[i].classList.contains('btn')) fin.unshift(hijos[i]); else break; }
    if (fin.length) {
      var pie = document.createElement('div');
      pie.className = 'ca-in-pie' + (fin.length > 1 ? ' ca-in-pie--dos' : '');
      m.insertBefore(pie, fin[0]);
      fin.forEach(function (b) { b.removeAttribute('style'); pie.appendChild(b); });
    }
    // la X: cierra igual que tocar afuera de la ventana
    if (ov) {
      var w = document.createElement('div'); w.className = 'ca-in-xw';
      var x = document.createElement('button'); x.type = 'button'; x.className = 'ca-in-x'; x.setAttribute('aria-label', 'Cerrar');
      x.innerHTML = Calma.icono('cerrar', { t: 22 });
      x.addEventListener('click', function () { ov.click(); });
      w.appendChild(x);
      var h = m.querySelector('.modal-handle');
      m.insertBefore(w, h ? h.nextSibling : m.firstChild);
    }
  }
  function modales(raiz) {
    (raiz || document).querySelectorAll('.overlay > .modal').forEach(arreglarModal);
  }

  // ── Pedido: «Más» abre «Todo en 1 mensaje» y «Lista a contactos» (la fila queda a un toque) ──
  function ponerMas() {
    var body = document.getElementById('pedidoBody');
    if (!body) return;
    body.querySelectorAll('.pdx-acc2').forEach(function (a) {
      if (a.previousElementSibling && a.previousElementSibling.classList.contains('ca-in-mas')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ca-in-mas'; b.setAttribute('aria-label', 'Más opciones para enviar'); b.setAttribute('aria-expanded', body.classList.contains('ca-in-mas-on') ? 'true' : 'false');
      b.innerHTML = Calma.icono('menu', { t: 24 });
      a.parentNode.insertBefore(b, a);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca-in-mas');
    if (!b) return;
    var body = document.getElementById('pedidoBody');
    var on = body.classList.toggle('ca-in-mas-on');
    body.querySelectorAll('.ca-in-mas').forEach(function (x) { x.setAttribute('aria-expanded', on ? 'true' : 'false'); });
  });

  // los íconos que ya estaban puestos (por si algún repintado los dejó sin nombre)
  function rotular(raiz) {
    [].slice.call((raiz.querySelectorAll ? raiz.querySelectorAll('.ca-in-ic:not([data-n])') : [])).forEach(function (s) {
      var x = s.querySelector('.ca-in-txt'); var e = x ? x.textContent.replace(/️/g, '') : '';
      if (MAPA[e]) s.setAttribute('data-n', MAPA[e]);
    });
  }

  // ── Cierre: cada pago en su renglón (sin el punto medio que los pegaba) ──
  function limpiarPagos(raiz) {
    var lista = (raiz.matches && raiz.matches('.ci-td-p') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll ? raiz.querySelectorAll('.ci-td-p') : []));
    lista.forEach(function (el) {
      [].slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && /\s*·\s*$/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/\s*·\s*$/, '');
      });
    });
  }

  // ── «sin precio» (voz baja) y el texto del enlace de lectura (más corto) ──
  function marcas(raiz) {
    var l = (raiz.matches && raiz.matches('.pv-venta b') ? [raiz] : []).concat([].slice.call(raiz.querySelectorAll ? raiz.querySelectorAll('.pv-venta b') : []));
    l.forEach(function (b) { if (/^sin precio$/i.test((b.textContent || '').trim())) b.classList.add('ca-in-sp'); });
    var ps = document.getElementById('provSearch');
    if (ps && ps.getAttribute('placeholder') === 'Buscar producto…') ps.setAttribute('placeholder', 'Buscar');
    var s = raiz.querySelector ? raiz.querySelector('.leido-cfg-t small') : null;
    if (s && /^Al final del WhatsApp va un enlace/.test(s.textContent)) s.textContent = 'Cuando lo abren, te aviso con la hora.';
  }

  Calma.listo(function () {
    marcas(document.body);
    rotular(document.body);
    limpiarPagos(document.body);
    modales();
    ponerMas();
    pasar(document.body);
    var cola = [], pendiente = false;
    function soltar() {
      pendiente = false;
      var l = cola; cola = [];
      l.forEach(function (n) { if (n.isConnected) { pasar(n); if (n.nodeType === 1) { rotular(n); limpiarPagos(n); modales(n); marcas(n); } else if (n.parentElement) limpiarPagos(n.parentElement); } });
      ponerMas();
    }
    new MutationObserver(function (rs) {
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i];
        if (r.type === 'characterData') cola.push(r.target);
        else for (var j = 0; j < r.addedNodes.length; j++) cola.push(r.addedNodes[j]);
      }
      if (cola.length && !pendiente) { pendiente = true; requestAnimationFrame(soltar); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();

/* =========================================================
   El proveedor contesta en su enlace  (lado de la tienda)
   En cada proveedor del Pedido: «Contestó · hora · 2 no hay · 3 precios nuevos» y, en cada producto, lo que dijo
   («No tiene», «Tiene 5 de 12 kg», «Hoy a ₡900/kg»). Se ve en las dos tiendas a la vez, como todo en Inventario.
   SOLO SE MUESTRA: la respuesta nunca cambia cantidades ni precios. Lo único que se puede hacer es tocar
   «Usar este precio», que es el mismo cambio de precio de «Productos y precios» (setPrice) con «Deshacer».
   Llega sin recargar: se pregunta a la nube cada minuto (igual que el «Leído»), al volver a la pantalla y al volver el internet.
   Necesita ARAMO-PEGAR-EN-SUPABASE-2026-12-13-PROVEEDOR-CONTESTA.sql. Si no está pegado, no pasa nada: no se ve nada nuevo
   y el enlace sale exactamente como siempre.
   Además: cuando el SQL ya está, el enlace que se manda lleva «&calma=1» para que el proveedor vea la página con sus botones.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  var NUBE = 'https://gtzkrdefkcbrjzwoehth.supabase.co';
  var LLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
  var K_OK = 'aramo_calma_prov_ok', K_CACHE = 'aramo_calma_prov', K_VISTOS = 'aramo_calma_prov_vistos';
  var LADOS = ['moravia', 'angeles'], NOMBRE = { moravia: 'Moravia', angeles: 'Los Ángeles' };

  function leer(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return Calma.esc(String(s == null ? '' : s)); }
  function norm(s) { return String(s || '').trim().toLowerCase(); }
  function hora(ms) { return new Date(ms).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' '); }
  function plata(n) { return '₡' + Number(n).toLocaleString('es-CR', { maximumFractionDigits: 2 }); }
  function cant(n) { return Number(n).toLocaleString('es-CR', { maximumFractionDigits: 2 }); }
  function hayS() { try { return typeof S !== 'undefined' && S && S.pedidos; } catch (e) { return false; } }

  // ── ¿Está pegado el SQL nuevo? true / false / null (todavía no se sabe) ──
  var ok = null, cache = leer(K_CACHE, {}), vistos = leer(K_VISTOS, {}), sondeando = null, trayendo = null;
  (function () {
    var g = leer(K_OK, null), edad = g ? Date.now() - g.t : Infinity;
    if (g && g.ok === true && edad < 7 * 864e5) ok = true;
    else if (g && g.ok === false && edad < 5 * 60e3) ok = false;
  })();
  function marcar(v) { ok = v; guardar(K_OK, { ok: v, t: Date.now() }); pintarConfig(); }
  function rpc(fn, args) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 9000) : 0;
    return fetch(NUBE + '/rest/v1/rpc/' + fn, { method: 'POST', signal: ctl ? ctl.signal : undefined,
      headers: { apikey: LLAVE, Authorization: 'Bearer ' + LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
      .then(function (r) { clearTimeout(t); return r.json().then(function (c) { return { ok: r.ok, status: r.status, cuerpo: c }; }, function () { return { ok: r.ok, status: r.status, cuerpo: null }; }); },
        function (e) { clearTimeout(t); throw e; });
  }
  function sondear() {
    if (sondeando) return sondeando;
    sondeando = rpc('pedido_enlace_respuestas', { p_codigos: [] }).then(function (r) {
      if (r.ok) marcar(true);
      else if (r.status === 404 || (r.cuerpo && (r.cuerpo.code === 'PGRST202' || r.cuerpo.code === '42883'))) marcar(false);
    }, function () { /* sin internet: se vuelve a intentar */ }).then(function () { sondeando = null; return ok; });
    return sondeando;
  }

  // ── Qué enlaces están vivos (un envío por proveedor y tienda; el código vive en las notas del pedido) ──
  function activos() {
    var out = {};
    if (!hayS()) return out;
    Object.keys(S.pedidos || {}).forEach(function (prov) {
      var p = S.pedidos[prov]; if (!p || !p.notes) return;
      LADOS.forEach(function (side) {
        var L = p.notes['__link_' + side], at = +p.notes['__sentAt_' + side] || 0;
        if (L && L.c && at && +L.at === at) { var o = out[L.c] || (out[L.c] = { prov: prov, sides: [] }); o.sides.push(side); }   // un pedido nuevo = un código nuevo: la respuesta vieja deja de verse sola
      });
    });
    return out;
  }
  function resumenDe(r, prov) {
    var no = 0, menos = 0, precios = 0, prods = [];
    try { prods = (getAllProviders()[prov] || {}).products || []; } catch (e) {}
    ((r && r.lineas) || []).forEach(function (o) {
      if (o.e === 'no') no++; else if (o.e === 'menos') menos++;
      if (o.p > 0) {
        var pr = null; prods.forEach(function (x) { if (!pr && norm(x.name) === norm(o.n)) pr = x; });
        var guardado = pr ? +getPrice(prov, pr.id) : 0;
        if (!guardado || guardado !== +o.p) precios++;
      }
    });
    return { no: no, menos: menos, precios: precios, nota: String((r && r.nota) || '').trim() };
  }
  function avisarNuevas(nuevas) {
    var act = activos();
    nuevas.forEach(function (c) {
      var e = cache[c]; if (!e || vistos[c] === e.t) return;
      vistos[c] = e.t;
      if (Date.now() - e.t > 6 * 3600e3) return;   // lo viejo no se vuelve a anunciar
      var prov = act[c] ? act[c].prov : 'El proveedor', a = resumenDe(e.r, prov), p = [];
      if (a.no) p.push(a.no + ' no hay'); if (a.menos) p.push(a.menos + ' con menos'); if (a.precios) p.push(a.precios + (a.precios === 1 ? ' precio nuevo' : ' precios nuevos'));
      try { window.toast && window.toast(prov + ' contestó' + (p.length ? ': ' + p.join(' · ') : ': tiene todo'), 'ok'); } catch (x) {}
    });
    guardar(K_VISTOS, vistos);
  }

  // ── Preguntar a la nube qué contestaron ──
  function traer() {
    if (trayendo) return trayendo;
    trayendo = (ok === true ? Promise.resolve(true) : sondear()).then(function () {
      if (ok !== true) return;
      var act = activos(), cods = Object.keys(act);
      if (!cods.length) return;
      return rpc('pedido_enlace_respuestas', { p_codigos: cods.slice(-100) }).then(function (r) {
        if (!r.ok || !r.cuerpo || typeof r.cuerpo !== 'object') return;
        var cambio = false, nuevas = [];
        Object.keys(r.cuerpo).forEach(function (c) {
          var e = r.cuerpo[c]; if (!e || !e.r) return;
          var antes = cache[c];
          if (!antes || antes.t !== e.t || antes.n !== e.n) { cache[c] = { t: e.t, n: e.n, r: e.r }; cambio = true; nuevas.push(c); }
        });
        Object.keys(cache).forEach(function (c) { if (!act[c]) { delete cache[c]; cambio = true; } });
        if (cambio) {
          guardar(K_CACHE, cache);
          avisarNuevas(nuevas);
          if (window.xpRefresh) window.xpRefresh();
          setTimeout(decorarTodo, 60);
        }
      });
    }).then(function () { trayendo = null; }, function () { trayendo = null; });   // sin internet: en la próxima vuelta
    return trayendo;
  }

  // ── Lo que se pinta ──
  function respDe(prov, side) {
    var p = hayS() ? pedidoVer(prov) : null, L = p && p.notes && p.notes['__link_' + side], at = p && p.notes ? +p.notes['__sentAt_' + side] || 0 : 0;
    if (!L || !L.c || !at || +L.at !== at) return null;
    var e = cache[L.c]; return e && e.r ? { c: String(L.c), t: e.t, r: e.r } : null;
  }
  function lineaDe(resp, side, nombre) {
    var ls = (resp.r.lineas || []), i, n = norm(nombre);
    for (i = 0; i < ls.length; i++) if (ls[i].k === side && norm(ls[i].n) === n) return ls[i];
    return null;
  }
  function chips(a) {
    var h = '';
    if (a.no) h += '<em class="ca-pr-c ca-pr-c-no">' + a.no + ' no hay</em>';
    if (a.menos) h += '<em class="ca-pr-c ca-pr-c-menos">' + a.menos + ' con menos</em>';
    if (a.precios) h += '<em class="ca-pr-c ca-pr-c-precio">' + a.precios + (a.precios === 1 ? ' precio nuevo' : ' precios nuevos') + '</em>';
    if (!h) h = '<em class="ca-pr-c ca-pr-c-todo">Tiene todo</em>';
    return h;
  }
  function limpiar(card) { [].forEach.call(card.querySelectorAll('.ca-pr-res,.ca-pr-dijo'), function (n) { n.parentNode.removeChild(n); }); }

  function decorar(card) {
    var prov = card.getAttribute('data-sx-drop'); if (!prov || !hayS()) return;
    var lados = [].slice.call(card.querySelectorAll('.pd2-lado[data-lado]')), sides = lados.map(function (l) { return l.getAttribute('data-lado'); });
    var grupos = {}, orden = [];
    sides.forEach(function (s) { var r = respDe(prov, s); if (!r) return; var g = grupos[r.c] || (grupos[r.c] = { r: r, sides: [] }); if (!g.sides.length) orden.push(r.c); g.sides.push(s); });
    var prods = [];
    try { prods = (getAllProviders()[prov] || {}).products || []; } catch (e) {}
    var html = '', filas = [];
    orden.forEach(function (c) {
      var g = grupos[c], a = resumenDe(g.r.r, prov), rotulo = g.sides.length < sides.length || (sides.length > 1 && orden.length > 1);
      html += '<div class="ca-pr-res" data-c="' + esc(c) + '"><span class="ca-pr-ico" aria-hidden="true">' + Calma.icono('mensaje', { t: 22 }) + '</span>' +
        '<div class="ca-pr-tx"><b>Contestó · ' + esc(hora(g.r.t)) + (rotulo ? ' <em class="ca-pr-t ' + g.sides[0] + '">' + esc(g.sides.map(function (s) { return NOMBRE[s]; }).join(' y ')) + '</em>' : '') + '</b>' +
        '<span class="ca-pr-chips">' + chips(a) + '</span>' +
        (a.nota ? '<p class="ca-pr-nota">' + Calma.icono('nota', { t: 18 }) + '<span><b>Nota de ' + esc(prov) + ':</b> ' + esc(a.nota) + '</span></p>' : '') + '</div></div>';
      g.sides.forEach(function (side) {
        var lado = card.querySelector('.pd2-lado[data-lado="' + side + '"]'); if (!lado) return;
        [].forEach.call(lado.querySelectorAll('.pd2-it'), function (it) {
          var chip = it.querySelector('.sx-chip'); if (!chip) return;
          var pid = chip.getAttribute('data-pid'), pr = null, nombre;
          if (pid) { prods.forEach(function (x) { if (x.id === pid) pr = x; }); nombre = pr ? pr.name : ''; }
          else { var sn = chip.querySelector('.sx-n'); nombre = sn ? sn.textContent : ''; }
          var l = lineaDe(g.r, side, nombre); if (!l) return;
          var h = '';
          if (l.e === 'no') h += '<span class="ca-pr-d ca-pr-d-no">' + Calma.icono('cerrar', { t: 18 }) + '<b>No tiene</b></span>';
          else if (l.e === 'menos') h += '<span class="ca-pr-d ca-pr-d-menos">' + Calma.icono('menos', { t: 18 }) + '<b>Tiene ' + esc(cant(l.m)) + (l.q ? ' de ' + esc(cant(l.q)) : '') + (l.u ? ' ' + esc(l.u) : '') + '</b></span>';
          var usar = '';
          if (l.p > 0 && l.e !== 'no') {
            var guardado = pr ? +getPrice(prov, pr.id) : 0, igual = guardado && guardado === +l.p;
            h += '<span class="ca-pr-d ca-pr-d-precio">' + Calma.icono('precio', { t: 18 }) + '<b>Hoy a ' + esc(plata(l.p)) + (l.u ? '/' + esc(l.u) : '') + '</b>' +
              '<small>' + (igual ? 'igual al guardado' : guardado ? 'guardado ' + esc(plata(guardado)) : 'sin precio guardado') + '</small></span>';
            var mismaUnidad = pr && typeof normUnit === 'function' && normUnit(l.u) === normUnit(pr.unit);
            if (pr && !igual && mismaUnidad) usar = '<button type="button" class="ca-pr-usar" data-prov="' + esc(prov) + '" data-pid="' + esc(pr.id) + '" data-p="' + (+l.p) + '" aria-label="Usar el precio de hoy de ' + esc(pr.name) + ': ' + esc(plata(l.p)) + '">Usar este precio</button>';
          }
          if (h) filas.push([it, '<div class="ca-pr-dijo">' + h + usar + '</div>']);
        });
      });
    });
    var firma = html + filas.map(function (f) { return f[1]; }).join('');
    if (card.__caPr === firma) return;
    card.__caPr = firma;
    limpiar(card);
    if (html) { var cab = card.querySelector('.sx-card-h'); if (cab) cab.insertAdjacentHTML('afterend', html); }
    filas.forEach(function (f) { f[0].insertAdjacentHTML('beforeend', f[1]); });
  }
  function decorarTodo() { [].forEach.call(document.querySelectorAll('.sx-card[data-sx-drop]'), decorar); }

  // ── «Usar este precio»: el mismo cambio de precio de «Productos y precios», con un toque claro y «Deshacer» ──
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca-pr-usar'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var prov = b.getAttribute('data-prov'), pid = b.getAttribute('data-pid'), p = +b.getAttribute('data-p');
    if (!prov || !pid || !(p > 0) || typeof setPrice !== 'function') return;
    var antes = String(getPrice(prov, pid) || '');
    setPrice(prov, pid, String(p)); if (typeof persist === 'function') persist();
    if (window.xpRefresh) window.xpRefresh();
    try {
      window.AramoUI.aviso('Precio guardado: ' + plata(p) + (antes ? ' (antes ' + plata(antes) + ')' : ''), { tipo: 'ok', ms: 6000, deshacer: function () {
        setPrice(prov, pid, antes); if (typeof persist === 'function') persist(); if (window.xpRefresh) window.xpRefresh();
      } });
    } catch (x) {}
  }, true);

  // ── El enlace que se manda lleva «&calma=1» (solo cuando el SQL nuevo ya está): el proveedor ve la página con sus botones ──
  function envolverEnlace() {
    var L = window.AramoLeido; if (!L || L.__caPr || typeof L.preparar !== 'function') return;
    var orig = L.preparar; L.__caPr = true;
    L.preparar = function () {
      var r = orig.apply(this, arguments);
      try { if (r && r.url && ok === true && !/[?&]calma=/.test(r.url)) r.url += '&calma=1'; } catch (e) {}
      return r;
    };
  }

  // ── En Config: si el SQL nuevo ya está ──
  function pintarConfig() {
    var lab = document.querySelector('#view-config .leido-cfg'); if (!lab) return;
    var p = document.getElementById('caPrCfg');
    if (ok === null || (window.AramoLeido && window.AramoLeido.estadoOk && window.AramoLeido.estadoOk() === false)) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('p'); p.id = 'caPrCfg'; p.className = 'ca-pr-cfg'; lab.parentNode.insertBefore(p, lab.nextSibling); }
    p.className = 'ca-pr-cfg ' + (ok ? 'ok' : 'falta');
    p.textContent = ok ? 'Respuestas del proveedor: listo. Lo que conteste se ve en cada pedido, antes de salir a comprar.'
      : 'Respuestas del proveedor: todavía falta pegar el SQL nuevo en la nube. Mientras tanto el enlace sale como siempre.';
  }

  Calma.listo(function () {
    envolverEnlace();
    pintarConfig();
    if (ok !== true) sondear().then(function () { envolverEnlace(); });
    decorarTodo();
    var pend = false;
    new MutationObserver(function (rs) {
      if (pend) return;
      for (var i = 0; i < rs.length; i++) for (var j = 0; j < rs[i].addedNodes.length; j++) {
        var n = rs[i].addedNodes[j];
        if (n.nodeType === 1 && (n.matches('.sx-card,#pedidoBody,#view-pedido,.pd-wrap') || n.querySelector('.sx-card') || n.id === 'view-config' || n.querySelector('.leido-cfg'))) { pend = true; requestAnimationFrame(function () { pend = false; decorarTodo(); pintarConfig(); }); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
    setTimeout(traer, 5000); setTimeout(traer, 15000);
    setInterval(function () { if (document.visibilityState === 'visible') traer(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') traer(); });
    window.addEventListener('online', traer);
    // el toque manual en «Leído» también pregunta por las respuestas
    var L = window.AramoLeido;
    if (L && typeof L.tocar === 'function' && !L.__caPrT) { var t0 = L.tocar; L.__caPrT = true; L.tocar = function () { var r = t0.apply(this, arguments); traer(); return r; }; }
    window.CalmaProveedor = { traer: traer, decorar: decorarTodo, estado: function () { return ok; } };
  });
})();

/* =========================================================
   Barra de abajo y Config  (orden del dueño, 17 dic 2026)
   · «Inicio» (volver al menú) sale de la barra de arriba y pasa a ser el primer botón de abajo, a la izquierda de «Proveedores».
     Es el MISMO botón de siempre (#puHome, con su id y su oyente): solo se cambia de lugar.
   · «Productos y precios» deja la barra de abajo y se abre desde una tarjeta chica dentro de Config; adentro hay un «← Config» para volver.
   · El enlace de lectura y «Importar lista Excel» quedan en tarjetas delgadas. Sin renglón de versión, sin fila «Pantalla» ni párrafo de ayuda.
   Nada de esto toca la lógica ni los datos: son las mismas pantallas de siempre, reacomodadas.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function $(id) { return document.getElementById(id); }

  // ── «Inicio» abajo, a la izquierda ──
  function ponerInicio() {
    var nav = document.querySelector('.nav-bottom'), h = $('puHome');
    if (!nav || !h) return;
    if (h.parentNode !== nav || nav.firstElementChild !== h) nav.insertBefore(h, nav.firstChild);
    h.classList.add('ca-in-inicio');
  }

  // ── Config: la tarjeta «Productos y precios» ──
  function ponerProductos() {
    var sec = document.querySelector('#view-config .sec');
    if (!sec || sec.querySelector('[data-calma="productos"]')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ca-in-tarj'; b.setAttribute('data-calma', 'productos');
    b.innerHTML = '<span class="ca-ico ca-ico--suave ca-t-verde">' + Calma.icono('precio', { t: 22 }) + '</span>' +
      '<span class="ca-in-tarj-t"><b>Productos y precios</b><small>Buscar, cambiar precios, agregar</small></span>' + Calma.icono('siguiente', { t: 22 });
    b.addEventListener('click', function () { if (typeof switchView === 'function') switchView('productos'); });
    sec.insertBefore(b, sec.firstChild);
  }
  // ── Productos y precios: la salida de vuelta a Config ──
  function ponerAtrasConfig() {
    var sec = document.querySelector('#view-productos .sec');
    if (!sec || sec.querySelector('[data-calma="atras-config"]')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ca-in-atras'; b.setAttribute('data-calma', 'atras-config'); b.setAttribute('aria-label', 'Volver a Config');
    b.innerHTML = Calma.icono('atras', { t: 22 }) + '<span>Config</span>';
    b.addEventListener('click', function () { if (typeof switchView === 'function') switchView('config'); });
    sec.insertBefore(b, sec.firstChild);
  }
  // ── El título del enlace de lectura, corto (la tarjeta es delgada); el estado ya explica lo demás ──
  function acortarEnlace() {
    var b = document.querySelector('#view-config .leido-cfg-t > b');
    if (!b || b.getAttribute('data-ca-corto')) return;
    var hecho = false;
    [].slice.call(b.childNodes).forEach(function (n) {
      if (n.nodeType === 3 && /enlace de lectura/i.test(n.nodeValue)) { n.nodeValue = ' Enlace de lectura'; hecho = true; }
    });
    if (hecho) b.setAttribute('data-ca-corto', '1');
  }

  // ── «Pedidos guardados» (lo que dejó «Reiniciar») pasa a Config, como otra tarjeta delgada. Es el MISMO #surtidoHistory de siempre ──
  function ponerGuardados() {
    var sec = document.querySelector('#view-config .sec'), h = $('surtidoHistory');
    if (!sec || !h) return;
    if (h.parentNode !== sec) { var ref = sec.querySelector('[data-calma="productos"]'); sec.insertBefore(h, ref ? ref.nextSibling : sec.firstChild); }
  }
  // lo guardado lo escribe express.js al entrar a Proveedores: al abrir Config se vuelve a escribir para que esté al día
  function repintarGuardados() {
    var v = $('view-config'); if (!v || !v.classList.contains('active') || typeof window.renderProveedoresNav !== 'function') return;
    var t = $('inventoryTools'), oculto = t ? t.hidden : null;
    try { window.renderProveedoresNav(); } catch (e) {}
    if (t && oculto !== null) t.hidden = oculto;   // esa función también prende «Reiniciar» de arriba: se deja como estaba
  }
  // ── En el Pedido, el título de la lista de proveedores dice «Pedido» ──
  function tituloPedido() {
    var h = document.querySelector('#pedidoBody .pdx-barra-f > h3');
    if (h && h.textContent.trim() === 'Proveedores') h.textContent = 'Pedido';
  }

  function todo() { ponerInicio(); ponerProductos(); ponerGuardados(); ponerAtrasConfig(); acortarEnlace(); tituloPedido(); }
  Calma.listo(function () {
    todo();
    // la pieza «Menú» la arma puerta.js un poco después y el título del enlace lo escribe el JS de siempre: se vuelve a mirar sin gastar
    [300, 1200, 3000].forEach(function (ms) { setTimeout(todo, ms); });
    var pend = false;
    new MutationObserver(function () {
      tituloPedido();   // sin esperar al dibujo: el título cambia antes de que se pinte
      if (pend) return; pend = true;
      requestAnimationFrame(function () { pend = false; var h = $('puHome'), nav = document.querySelector('.nav-bottom'); if (h && nav && h.parentNode !== nav) ponerInicio(); acortarEnlace(); });
    }).observe(document.body, { childList: true, subtree: true });
    var cfg = $('view-config');
    if (cfg) { new MutationObserver(function () { if (cfg.classList.contains('active')) repintarGuardados(); }).observe(cfg, { attributes: true, attributeFilter: ['class'] }); repintarGuardados(); }
  });
})();

/* =========================================================
   Proveedores para PEDIR, Pedido para VER  (orden del dueño, 17 dic 2026)
   · «Proveedores» sale en la barra de abajo en las tres vistas (también en «Ambos»): ahí se entra a cada proveedor y se ponen las cantidades.
     En «Ambos» la app de siempre manda esa pestaña al Pedido; aquí se abre por el mismo camino del botón «Ir a proveedores» del Pedido vacío
     (el botón de siempre, `data-pd="go"`, que ya sabe abrirla). Cuando se quiera, el cambio limpio es en express.js (switchView, línea
     `if(name==='proveedores'&&scopeSide()==='both'&&!XP.verProv)name='pedido'`).
   · «← Proveedores» y «Listo · volver a proveedores» de un proveedor vuelven a Proveedores también en «Ambos».
   · «Reiniciar» (el mismo #inventoryTools, con su menú de una tienda por vez, su confirmación y su copia) pasa a la pestaña «Pedido».
   · En Proveedores, lo que ya se pidió sigue a la vista: el proveedor marcado en una búsqueda muestra su cantidad.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function $(id) { return document.getElementById(id); }

  // (19 dic 2026, orden del dueño) En «Ambos» ya NO hay «Proveedores» en la barra: vuelve a mandar la app de siempre
  // (en Ambos esa pestaña cae en el Pedido; desde un Pedido vacío «Ir a proveedores» sigue abriéndola).

  // ── «Reiniciar»: arriba, en la barra del título, entre «Inventario» y la tienda. Solo se ve en la pestaña Pedido (lo decide el CSS) ──
  // Es el mismo #inventoryTools de siempre, con su menú de una tienda por vez, su confirmación y su copia.
  function ponerReiniciar() {
    var barra = document.querySelector('.topbar'), t = $('inventoryTools');
    if (!barra || !t || t.parentNode === barra) return;
    var logo = barra.querySelector('.logo');
    barra.insertBefore(t, logo ? logo.nextSibling : barra.firstChild);
  }

  // ── lo ya pedido sigue a la vista en la búsqueda de Proveedores ──
  function cantidades(raiz) {
    var lista = (raiz || document).querySelectorAll ? (raiz || document).querySelectorAll('#pvResults .pv-offer.on') : [];
    [].forEach.call(lista, function (o) {
      if (o.querySelector('.ca-in-q')) return;
      var prov = o.getAttribute('data-prov'), pid = o.getAttribute('data-pid'), p = (typeof S !== 'undefined' && S.pedidos) ? pedidoVer(prov) : null;
      if (!p || !p.qtys || typeof activeOrderSides !== 'function') return;
      var lados = activeOrderSides(), partes = [], unidad = '';
      lados.forEach(function (s) {
        var q = p.qtys[s] && p.qtys[s][pid]; if (!q || !(+q.qty > 0)) return;
        unidad = unidad || q.unit || '';
        partes.push({ s: s, n: Number(q.qty).toLocaleString('es-CR', { maximumFractionDigits: 2 }) });
      });
      if (!partes.length) return;
      var h = partes.map(function (x) { return '<b class="' + x.s + '">' + (lados.length > 1 ? (x.s === 'moravia' ? 'M ' : 'LA ') : '') + x.n + '</b>'; }).join('<i> · </i>');
      var em = document.createElement('em'); em.className = 'ca-in-q'; em.innerHTML = h + (unidad ? ' <small>' + Calma.esc(unidad) + '</small>' : '');
      o.appendChild(em);
    });
  }

  function todo() { ponerReiniciar(); cantidades(); }
  Calma.listo(function () {
    todo();
    [300, 1200, 3000].forEach(function (ms) { setTimeout(todo, ms); });
    var pend = false;
    new MutationObserver(function (rs) {
      var res = false;
      for (var i = 0; i < rs.length && !res; i++) { var t = rs[i].target; if (t && t.closest && t.closest('#pvResults')) res = true; }
      if (res) cantidades();
      if (pend) return; pend = true;
      requestAnimationFrame(function () { pend = false; ponerReiniciar(); });
    }).observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Proveedores en cuadritos, fecha corta en el Pedido  (orden del dueño, 17 dic 2026)
   · Cada cuadrito de proveedor lleva el tinte de su estado (verde = enviado, rojo = por enviar; sin tinte = nada pedido). Sin texto extra.
   · En el Pedido, la fecha va como «jueves 17/12» (día de la semana + día/mes en números).
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  var MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
  function fechaCorta() {
    var h = document.querySelector('#pedidoBody .pdx-fecha');
    if (!h || h.getAttribute('data-ca-f')) return;
    var m = h.textContent.trim().match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\s+(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóúñ]+)/);
    if (!m || !MESES[m[3].toLowerCase()]) return;
    h.textContent = m[1].toLowerCase() + ' ' + (+m[2]) + '/' + MESES[m[3].toLowerCase()];
    h.setAttribute('data-ca-f', '1');
  }
  function estados() {
    [].forEach.call(document.querySelectorAll('#providersNavList .pv-card[data-prov]'), function (c) {
      var p = c.getAttribute('data-prov'), pend = false, env = false;
      try { pend = hasData(p) && !isSent(p); env = hasData(p) && isSent(p); } catch (e) {}
      c.classList.toggle('ca-in-pend', pend); c.classList.toggle('ca-in-env', env);
    });
  }
  function todo() { fechaCorta(); estados(); }
  Calma.listo(function () {
    todo();
    new MutationObserver(function (rs) {
      for (var i = 0; i < rs.length; i++) { var t = rs[i].target; if (t && t.closest && (t.closest('#pedidoBody') || t.closest('#providersNavList') || t.id === 'providersNavList' || t.id === 'pedidoBody')) { todo(); return; } }
    }).observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Ventana de un producto tipo formulario  (orden del dueño, 17 dic 2026)
   Es la MISMA ficha de siempre (#xpSheet): mismos botones, mismo guardado. Solo cambia la cara:
   sin el teclado de números en pantalla (al tocar la cantidad sale el del teléfono), por tienda «− cantidad +» y su nota,
   y abajo, en una fila, «Precio costo» y «Pedírselo a». Fuera «Igual en ambas» y el subtotal.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function ficha() {
    [].forEach.call(document.querySelectorAll('#xpSheetBody .xs-field > span'), function (sp) {
      if (/^Precio\s*₡?$/.test(sp.textContent.trim())) sp.textContent = 'Precio costo';
    });
  }
  // al tocar la cantidad se selecciona completa: lo que se escribe la reemplaza
  document.addEventListener('focusin', function (e) {
    var t = e.target; if (t && t.matches && t.matches('#xpSheetBody [data-xs-q]')) { try { t.select(); } catch (x) {} }
  });
  Calma.listo(function () {
    ficha();
    var cuerpo = document.getElementById('xpSheetBody');
    if (cuerpo) new MutationObserver(ficha).observe(cuerpo, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Un proveedor: «+ Producto» también crea producto nuevo  (orden del dueño, 17 dic 2026)
   «Crear producto nuevo» abre la ventana de siempre de «Agregar producto nuevo» (la misma de Productos y precios, el MISMO guardado),
   con el proveedor de esta pantalla ya escogido. Al guardar, la lista del proveedor se repinta.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function $(id) { return document.getElementById(id); }
  function ponerCrear() {
    var cuerpo = $('addProductBody');
    if (!cuerpo || cuerpo.querySelector('.ca-in-crear')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ca-in-crear';
    b.innerHTML = Calma.icono('mas', { t: 22 }) + '<span class="ca-in-crear-t"><b>Crear producto nuevo</b><small>Queda en la lista de Productos y precios</small></span>';
    b.addEventListener('click', function () {
      var prov = (typeof S !== 'undefined' && S) ? S.currentProv : null;
      if (typeof closeAddProductModal === 'function') closeAddProductModal();
      if (typeof openNewCatalogProductModal !== 'function') return;
      openNewCatalogProductModal();
      var sel = $('newCatalogProductProvider');
      if (sel && prov) { sel.value = prov; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    cuerpo.insertBefore(b, cuerpo.firstChild);
  }
  // al guardar el producto nuevo, la lista del proveedor se repinta (el guardado lo hace la app de siempre)
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#saveNewCatalogProduct')) return;
    setTimeout(function () { if (window.xpRefresh) window.xpRefresh(); }, 120);
  });
  Calma.listo(function () {
    ponerCrear();
    var pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; ponerCrear(); }); }).observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Editor del proveedor (el lapicito)  (orden del dueño, 17 dic 2026)
   Más simple y ordenado: rótulo «Nombre» arriba del nombre; el WhatsApp con «+506» fijo y solo los 8 números (el verdecito se queda);
   «Eliminar» baja al final. Es PRESENTACIÓN: el dato guardado no cambia mientras nadie lo edite, y al enviar la app ya completa el 506
   (normalizeCostaRicaPhone), así que 8 números funcionan igual que hoy.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function ocho(v) {
    var d = String(v || '').replace(/\D/g, '');
    return /^506\d{8}$/.test(d) ? d.slice(3, 7) + ' ' + d.slice(7) : null;   // solo cambia lo que se MUESTRA, y solo si trae el 506 completo
  }
  function editor() {
    var cuerpo = document.getElementById('provEditBody'); if (!cuerpo) return;
    var item = cuerpo.querySelector('.prov-cfg-item');
    if (item && !item.querySelector('.ca-in-rot')) {
      var hdr = item.querySelector('.prov-cfg-hdr'), inp = hdr && hdr.querySelector('input');
      if (hdr && inp) {
        var l = document.createElement('label'); l.className = 'ca-in-rot'; l.textContent = 'Nombre';
        if (!inp.id) inp.id = 'caProvNombre'; l.setAttribute('for', inp.id);
        item.insertBefore(l, hdr);
      }
    }
    // «Eliminar» (el mismo botón, con su doble toque) baja al final del editor: arriba estorbaba al nombre
    if (item && !item.querySelector('.ca-in-eliminar')) {
      var del = item.querySelector('.prov-cfg-hdr .del-prov-btn');
      if (del) { var pie = document.createElement('div'); pie.className = 'ca-in-eliminar'; item.appendChild(pie); pie.appendChild(del); }
    }
    [].forEach.call(cuerpo.querySelectorAll('.wa-contact-row'), function (fila) {
      if (fila.getAttribute('data-ca-wa')) return;
      fila.setAttribute('data-ca-wa', '1');
      var inp = fila.querySelector('input'); if (!inp) return;
      var p = document.createElement('span'); p.className = 'ca-in-pref'; p.textContent = '+506'; p.setAttribute('aria-hidden', 'true');
      fila.insertBefore(p, inp);
      var o = ocho(inp.value); if (o) inp.value = o;
      inp.setAttribute('placeholder', '8888 8888');
      inp.setAttribute('aria-label', (inp.getAttribute('aria-label') || 'WhatsApp') + ' (sin el 506)');
    });
  }
  Calma.listo(function () {
    editor();
    var pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; editor(); }); }).observe(document.body, { childList: true, subtree: true });
  });
})();


/* =========================================================
   Productos y precios → ventana de un producto  (orden del dueño, 17 dic 2026)
   «Datos del producto» (con el nombre, que se cambia ahí mismo con «Guardar cambios») va primero. Debajo del precio de venta de cada tienda:
   el costo (se corrige ahí mismo: es el mismo campo de «Costo por proveedor», con su mismo guardado) y, EN VIVO, cuánto se gana,
   en ₡ y en % SOBRE EL COSTO. El cálculo vive en UN solo lugar: ganancia().
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function $(id) { return document.getElementById(id); }
  function num(v) { return parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')) || 0; }
  function plata(n) { return '₡' + (typeof fmt === 'function' ? fmt(Math.round(n)) : Math.round(n)); }

  // ── Ventana de un producto ──
  function ordenar() {
    var m = $('modalPriceCompare'); if (!m || m.getAttribute('data-ca-ord')) return;
    var edit = $('priceModalEdit'), venta = $('pmVentaT'); if (!edit || !venta) return;
    var sub = edit.previousElementSibling;   // el rótulo «Datos del producto»
    venta.parentNode.insertBefore(sub, venta);
    venta.parentNode.insertBefore(edit, venta);
    m.setAttribute('data-ca-ord', '1');
  }
  // ÚNICO lugar donde se calcula la ganancia. Hoy es porcentaje sobre el COSTO.
  // Si el dueño la quiere sobre la venta: pct = venta > 0 ? monto / venta * 100 : null.
  function ganancia(venta, costo) {
    var monto = venta - costo;
    return { monto: monto, pct: costo > 0 ? monto / costo * 100 : null };
  }
  function costoDestino() {
    var ins = [].slice.call(document.querySelectorAll('#priceCompareList .compare-price')), mejor = null;
    ins.forEach(function (i) { var v = num(i.value); if (v > 0 && (!mejor || v < num(mejor.value))) mejor = i; });
    return ins.length ? (mejor || ins[0]) : null;
  }
  function pintarMensaje(caja) {
    var t = caja.getAttribute('data-t'), vi = document.querySelector('#priceModalVenta [data-venta="' + t + '"]'), ci = caja.querySelector('[data-ca-costo]'), m = caja.querySelector('.ca-in-gan-m');
    if (!m) return;
    var v = vi ? num(vi.value) : 0, c = ci ? num(ci.value) : 0, cls = '', txt = '';
    if (!ci) { txt = 'Sin proveedor: no hay costo para calcular.'; cls = 'nada'; }
    else if (!(v > 0)) { txt = ''; }
    else if (!(c > 0)) { txt = 'Falta el costo para saber cuánto ganás.'; cls = 'nada'; }
    else {
      var g = ganancia(v, c);
      if (g.monto >= 0) { txt = 'Ganás ' + plata(g.monto) + ' (' + Math.round(g.pct) + ' %)'; cls = 'gana'; }
      else { txt = 'Queda ' + plata(-g.monto) + ' por debajo del costo'; cls = 'bajo'; }
    }
    m.textContent = txt; m.className = 'ca-in-gan-m' + (cls ? ' ' + cls : '');
  }
  function ganancias() {
    var box = $('priceModalVenta'); if (!box) return;
    var filas = box.querySelectorAll('.pmv-fila'), dest = costoDestino();
    [].forEach.call(filas, function (fila) {
      if (fila.querySelector('.ca-in-gan')) return;
      var t = (fila.querySelector('[data-venta]') || {}).getAttribute ? fila.querySelector('[data-venta]').getAttribute('data-venta') : '';
      var c = document.createElement('div'); c.className = 'ca-in-gan'; c.setAttribute('data-t', t);
      if (dest) {
        c.innerHTML = '<label class="ca-in-gan-c"><span>Costo</span><span class="ca-in-gan-i"><i aria-hidden="true">₡</i><input type="number" inputmode="decimal" min="0" step="0.01" data-ca-costo data-prov="' + Calma.esc(dest.getAttribute('data-prov')) + '" data-pid="' + Calma.esc(dest.getAttribute('data-pid')) + '" value="' + Calma.esc(dest.value) + '" placeholder="0" aria-label="Costo de este producto"></span></label><p class="ca-in-gan-m" role="status" aria-live="polite"></p>';
      } else c.innerHTML = '<p class="ca-in-gan-m nada" role="status"></p>';
      fila.appendChild(c); pintarMensaje(c);
    });
  }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || !t.matches) return;
    if (t.matches('[data-ca-costo]')) {
      // el costo se corrige en el mismo campo de «Costo por proveedor» (con su mismo guardado)
      var d = document.querySelector('#priceCompareList .compare-price[data-prov="' + t.getAttribute('data-prov').replace(/"/g, '\\"') + '"][data-pid="' + t.getAttribute('data-pid').replace(/"/g, '\\"') + '"]');
      if (d) { d.value = t.value; d.dispatchEvent(new Event('input', { bubbles: true })); }
      [].forEach.call(document.querySelectorAll('#priceModalVenta [data-ca-costo]'), function (o) { if (o !== t) o.value = t.value; });
      [].forEach.call(document.querySelectorAll('#priceModalVenta .ca-in-gan'), pintarMensaje);
    } else if (t.matches('#priceModalVenta [data-venta]')) {
      var caja = t.closest('.pmv-fila').querySelector('.ca-in-gan'); if (caja) pintarMensaje(caja);
    } else if (t.matches('#priceCompareList .compare-price')) {
      [].forEach.call(document.querySelectorAll('#priceModalVenta [data-ca-costo]'), function (o) { if (o.getAttribute('data-prov') === t.getAttribute('data-prov') && o.getAttribute('data-pid') === t.getAttribute('data-pid') && o !== document.activeElement) o.value = t.value; });
      [].forEach.call(document.querySelectorAll('#priceModalVenta .ca-in-gan'), pintarMensaje);
    }
  });

  function todo() { ordenar(); ganancias(); }
  Calma.listo(function () {
    todo();
    var pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; todo(); }); }).observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Pedido más ordenado  (orden del dueño, 19 dic 2026)
   «Enviar uno por uno» y los tres puntos (con «Todo en 1 mensaje» y «Lista a contactos») salen de la tarjeta verde
   y quedan en su propio renglón, justo debajo. Son los MISMOS botones de siempre (data-pd), solo cambian de lugar,
   y siguen dentro de #pedidoBody, que es quien escucha los toques. La tarjeta verde queda solo para leer.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function sacarEnvio() {
    var body = document.getElementById('pedidoBody'); if (!body) return;
    var hero = body.querySelector('.pdx-hero'); if (!hero) return;
    var piezas = hero.querySelectorAll('.pdx-cuerpo .pdx-cta, .pdx-cuerpo .ca-in-mas, .pdx-cuerpo .pdx-acc2, .pdx-cuerpo .pdx-listo');
    if (!piezas.length) return;
    var caja = body.querySelector('.ca-in-envio');
    if (caja) caja.textContent = '';
    else { caja = document.createElement('div'); caja.className = 'ca-in-envio'; hero.parentNode.insertBefore(caja, hero.nextSibling); }
    [].forEach.call(piezas, function (x) { caja.appendChild(x); });
  }
  Calma.listo(function () {
    sacarEnvio();
    var body = document.getElementById('pedidoBody');
    if (body) new MutationObserver(sacarEnvio).observe(body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   Pantallas más simples  (orden del dueño, 24 dic 2026: «simplificalas… no me refiero a que quites funcionalidades»)
   · Pedido: el proveedor que YA se envió queda recogido en un renglón (nombre, hora, total); «Ver» lo abre. Lo que falta enviar sigue abierto.
   · Lapicito del proveedor: cada producto en un renglón (nombre, unidad, precio); al tocarlo salen sus campos de siempre.
   · Ventana de un producto y producto nuevo: la categoría (y el ícono) en un renglón cerrado que dice cuál tiene puesta.
   Todo son las piezas de siempre: aquí solo se abren y se cierran.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  function $(id) { return document.getElementById(id); }
  var F = '<i class="ca-in-fl" aria-hidden="true"></i>';

  // ── Pedido: lo enviado, recogido ──
  var abiertos = {};   // los que la persona abrió: no se cierran solos cuando el pedido se vuelve a pintar
  function recoger() {
    var body = $('pedidoBody'); if (!body) return;
    [].forEach.call(body.querySelectorAll('.sx-card.enviado'), function (c) {
      if (c.querySelector('.ca-in-ver')) return;
      if (c.querySelector('.pd-late')) return;   // cambió algo después de enviarlo: eso se tiene que ver
      var h = c.querySelector('.sx-card-h'), prov = c.getAttribute('data-sx-drop'); if (!h) return;
      var tot = c.querySelectorAll('.pd2-lado-tot'), b = document.createElement('button');
      b.type = 'button'; b.className = 'ca-in-ver'; b.setAttribute('data-prov', prov);
      b.innerHTML = (tot.length === 1 ? '<b>' + Calma.esc(tot[0].textContent) + '</b>' : '') + '<span></span>' + F;
      h.appendChild(b); poner(c, b, !!abiertos[prov]);
    });
    [].forEach.call(body.querySelectorAll('.ca-in-envio .pdx-cta-t small'), function (s) {
      var t = s.textContent.replace(/ · te guío paso a paso$/, ''); if (t !== s.textContent) s.textContent = t;
    });
  }
  function poner(c, b, on) {
    c.classList.toggle('ca-in-rec', !on); b.setAttribute('aria-expanded', String(on));
    b.setAttribute('aria-label', (on ? 'Recoger' : 'Ver') + ' lo que se le pidió a ' + b.getAttribute('data-prov'));
    b.querySelector('span').textContent = on ? 'Recoger' : 'Ver';
  }

  // ── Lapicito: un renglón por producto ──
  function resumen(row) {
    var b = row.querySelector('.ca-in-pf'); if (!b) return;
    var n = row.querySelector('.prod-cfg-name'), u = row.querySelector('.prod-cfg-units .on'), p = row.querySelector('.prod-cfg-price input'), v = p ? parseFloat(p.value) : 0;
    var html = '<span class="n">' + Calma.esc((n && n.value) || 'Sin nombre') + '</span><small>' + Calma.esc(u ? u.textContent : '') + '</small>' +
      (v > 0 ? '<b>₡' + (typeof fmt === 'function' ? fmt(v) : v) + '</b>' : '<b class="no">Sin precio</b>') + F;
    if (b.innerHTML !== html) b.innerHTML = html;
  }
  function filas() {
    var box = $('provEditBody'); if (!box) return;
    [].forEach.call(box.querySelectorAll('.prod-cfg-row:not(.ca-in-pr)'), function (row) {
      var c = row.querySelector('.prod-cfg-row-content'); if (!c || !row.querySelector('.prod-cfg-units')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ca-in-pf'; b.setAttribute('aria-expanded', 'false');
      c.insertBefore(b, c.firstChild); row.classList.add('ca-in-pr'); resumen(row);
    });
  }
  function abrirFila(row) {
    [].forEach.call(document.querySelectorAll('#provEditBody .prod-cfg-row.ab'), function (r) { if (r !== row) { r.classList.remove('ab'); r.querySelector('.ca-in-pf').setAttribute('aria-expanded', 'false'); resumen(r); } });
    if (!row) return;
    var on = row.classList.toggle('ab'); row.querySelector('.ca-in-pf').setAttribute('aria-expanded', String(on)); resumen(row);
  }

  // ── Categoría (y el ícono en el producto nuevo): un renglón cerrado que dice qué tiene puesto ──
  function plegar(titulo, nodos, clase) {
    var d = document.createElement('details'); d.className = 'ca-in-pl ' + (clase || '');
    d.innerHTML = '<summary><span>' + titulo + '</span><b></b>' + F + '</summary>';
    nodos[0].parentNode.insertBefore(d, nodos[0]); nodos.forEach(function (n) { d.appendChild(n); });
    return d;
  }
  function categorias() {
    var t = $('pmCatT'), c = $('pmCat');
    if (t && c && !t.closest('.ca-in-pl')) plegar('Categoría', [t, c], 'una');
    var nt = $('newCatalogProductCatT'), nc = $('newCatalogProductCat'), nh = $('newCatalogProductCatHint'), ic = $('newCatalogProductEmoji');
    if (nt && nc && ic && !nt.closest('.ca-in-pl')) plegar('Ícono y categoría', [ic.closest('label'), nt, nc].concat(nh ? [nh] : []), 'nuevo');
    decir();
  }
  function decir() {
    [].forEach.call(document.querySelectorAll('.ca-in-pl'), function (d) {
      var on = d.querySelector('.pm-cat.on'), b = d.querySelector('summary b'), nuevo = d.classList.contains('nuevo'), ic = $('newCatalogProductEmoji');
      var txt = on ? (nuevo && ic ? ic.value + ' ' : '') + on.lastChild.textContent.trim() : (nuevo ? 'Se ponen solos' : 'Escogela');
      if (b.textContent !== txt) b.textContent = txt;
    });
  }
  function revisarNuevo() {   // escribió el nombre y la app no supo la categoría: se abre para escogerla
    var d = document.querySelector('.ca-in-pl.nuevo'), n = $('newCatalogProductName'); decir();
    if (d && n && n.value.trim().length > 3 && !d.querySelector('.pm-cat.on')) d.open = true;
  }

  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var v = t.closest('.ca-in-ver');
    if (v) { var p = v.getAttribute('data-prov'); abiertos[p] = !abiertos[p]; poner(v.closest('.sx-card'), v, abiertos[p]); return; }
    var f = t.closest('.ca-in-pf'); if (f) return abrirFila(f.closest('.prod-cfg-row'));
    if (t.closest('.pm-cat')) requestAnimationFrame(decir);
    if (t.closest('#saveNewCatalogProduct')) revisarNuevo();
  });
  var _n; document.addEventListener('input', function (e) {
    if (!e.target || !/^newCatalogProduct(Name|Emoji)$/.test(e.target.id)) return;
    requestAnimationFrame(decir); clearTimeout(_n); if (e.target.id === 'newCatalogProductName') _n = setTimeout(revisarNuevo, 900);
  });

  function todo() { recoger(); filas(); categorias(); }
  Calma.listo(function () {
    todo();
    var pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; todo(); }); }).observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   AL DÍA: la alerta grande del cierre que falta  (orden del dueño, 24 dic 2026)
   «si no se hizo el cierre aparece una alerta, sí alerta, que indique que es urgente de hacerlo. Eso es diario.»
   La tarjeta roja de Pedido, Proveedores y Cierre la pinta express.js (XPDia) y se queda hasta que se haga. Aquí va la ventana que sale
   sola una vez al día por aparato al abrir Inventario: el del pedido de ayer desde el mediodía (en la mañana todavía se está comprando);
   el de un día más viejo, a cualquier hora. Nunca en la pantalla 1 ni en el Inicio: solo con Inventario a la vista.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  var K = 'aramo_cierre_avisado';
  function aLaVista() {
    var b = document.body;
    return document.visibilityState === 'visible' && !b.classList.contains('pu-lock') && !b.classList.contains('pd-viendo') &&
      !document.querySelector('.pu.open,.mo.open,.loc.open,#loc.open,.ui-hoja,.overlay.open,.xp-ov.open,.ca-hoja,#sxCierre.open,#sxPdf.open') &&
      !document.querySelector('#view-cierre.active,#view-config.active');
  }
  function mirar() {
    var X = window.XPDia; if (!X || !window.AramoUI || !aLaVista()) return;
    var hoy = Calma.dia.fecha(), antes = null;
    try { antes = localStorage.getItem(K); } catch (e) {}
    if (antes === hoy) return;
    var L = X.urgentes();
    if (!L.length) return;
    try { localStorage.setItem(K, hoy); } catch (e) {}
    var h = AramoUI.hoja({ titulo: L.length === 1 ? 'Urgente: falta hacer un cierre' : 'Urgente: faltan ' + L.length + ' cierres', clase: 'ca-urge-h', foco: 'titulo' });
    h.cuerpo.innerHTML = X.alerta();
    h.cuerpo.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-pd]'); if (!b) return;
      h.cerrar();
      var d = b.getAttribute('data-dia'); if (b.getAttribute('data-pd') === 'cierre') X.irAlCierre(d); else X.ver(d);
    });
    var no = document.createElement('button'); no.type = 'button'; no.className = 'ui-btn ui-btn--secundario ui-btn--l ui-crece'; no.textContent = 'Más tarde';
    no.addEventListener('click', function () { h.cerrar(); }); h.pie.appendChild(no);
  }
  Calma.listo(function () { setInterval(mirar, 2500); });
  window.CalmaCierreAviso = mirar;
})();

/* =========================================================
   «No hay» en un producto de Inventario  (orden del dueño, 24 dic 2026: «súper simple y rápido desde cualquier parte de la app»)
   · Ventana del producto (Productos y precios): arriba, «No hay en: Moravia · Los Ángeles» (solo las tiendas de esta vista). Un toque la prende
     y ese producto deja de venderse en esa tienda (La Feria, Pedidos y los dos POS); otro toque lo devuelve.
   · Ventana de pedirlo a un proveedor: «No hay» al lado del nombre de cada tienda.
   No toca el pedido a proveedores ni los precios: es la lista de la tienda (AramoNube.noHay), aparte de lo que se pide.
   ========================================================= */
(function () {
  'use strict';
  if (!window.Calma) return;
  var NOMBRE = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  function nh() { return window.AramoNube && window.AramoNube.noHay; }
  function vestir(b, no, txt) {
    if (b.textContent !== txt) b.textContent = txt;
    b.classList.toggle('si', !!no && !b.classList.contains('ca-in-nh-t'));
    b.setAttribute('aria-pressed', no ? 'true' : 'false');
  }
  function productoVenta() {
    var g = document.querySelector('#priceModalVenta [data-pm="venta-guardar"]'), k = g && g.getAttribute('data-key'), it = null;
    if (k && typeof getProductosLista === 'function') getProductosLista().forEach(function (r) { if (r.key === k) it = r; });
    return it ? it.name : '';
  }
  // Ventana del producto: un renglón con las tiendas
  function enPrecio() {
    var venta = document.getElementById('priceModalVenta'), m = document.getElementById('modalPriceCompare'), tit = document.getElementById('priceModalTitle');
    if (!venta || !m || !tit || !m.classList.contains('open')) return;
    var nom = productoVenta(), ts = [].map.call(venta.querySelectorAll('[data-venta]'), function (i) { return i.getAttribute('data-venta'); }), r = m.querySelector('.ca-in-nh');
    if (!nom || !ts.length) { if (r) r.remove(); return; }
    var firma = nom + '|' + ts.join();
    if (!r || r.getAttribute('data-f') !== firma) {
      if (r) r.remove();
      r = document.createElement('div'); r.className = 'ca-in-nh'; r.setAttribute('data-f', firma); r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'No hay en');
      r.innerHTML = '<span>No hay en</span>' + ts.map(function (t) { return '<button type="button" class="ca-nh ca-in-nh-t" data-nh-t="' + t + '"></button>'; }).join('');
      var ex = tit.nextElementSibling; r.setAttribute('data-n', nom); tit.parentNode.insertBefore(r, (ex || tit).nextSibling);   // después de la explicación, que en este diseño va escondida
    }
    [].forEach.call(r.querySelectorAll('[data-nh-t]'), function (b) { var t = b.getAttribute('data-nh-t'); vestir(b, nh().es(t, { n: nom }), NOMBRE[t]); });
  }
  // Ventana de pedirlo: a la par del nombre de cada tienda
  function enFicha() {
    var c = document.getElementById('xpSheetBody'), t = c && c.querySelector('.xs-title'); if (!t) return;
    var nom = t.textContent.trim();
    [].forEach.call(c.querySelectorAll('.xs-side'), function (s) {
      var lado = s.classList.contains('angeles') ? 'angeles' : 'moravia', cab = s.querySelector('.xs-side-top'), b = s.querySelector('[data-nh-t]'); if (!cab) return;
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'ca-nh'; b.setAttribute('data-nh-t', lado); cab.appendChild(b); }
      b.setAttribute('data-n', nom);
      var no = nh().es(lado, { n: nom }); vestir(b, no, no ? 'Sí hay' : 'No hay'); b.setAttribute('aria-label', nom + (no ? ': sí hay en ' : ': no hay en ') + NOMBRE[lado]);
    });
  }
  function todo() { if (!nh()) return; enPrecio(); enFicha(); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-nh-t]'); if (!b || !nh()) return;
    e.preventDefault(); e.stopPropagation();
    var t = b.getAttribute('data-nh-t'), n = b.getAttribute('data-n') || (b.parentNode.getAttribute('data-n') || '');
    if (n) window.Calma.noHay(t, { n: n }, !nh().es(t, { n: n }));
    todo();
  }, true);
  Calma.listo(function () {
    var pend = false, pide = function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; todo(); }); };
    ['modalPriceCompare', 'xpSheet'].forEach(function (id) { var el = document.getElementById(id); if (el) new MutationObserver(pide).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); });
    // #xpSheet se arma la primera vez que se abre un producto
    if (!document.getElementById('xpSheet')) { var o = new MutationObserver(function () { var el = document.getElementById('xpSheet'); if (!el) return; o.disconnect(); new MutationObserver(pide).observe(el, { childList: true, subtree: true }); pide(); }); o.observe(document.body, { childList: true }); }
    var oir = function (n) { if (window.AramoNube && window.AramoNube.on) return window.AramoNube.on(function (t) { if (t === 'tienda') pide(); }); if (n < 40) setTimeout(function () { oir(n + 1); }, 250); }; oir(0);
  });
})();
