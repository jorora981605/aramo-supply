/* calma-lista.js — «Agregar lista» en Inventario → Proveedores (orden del dueño, 22 dic 2026): se pega el mensaje de WhatsApp tal como se
   escribe («3 kilos de hoja», «4K zanahoria», «una caja tomate», «8 papa»), ARAMO lo desglosa y la persona lo revisa ANTES de que entre al pedido.
   · El lector es el de siempre (xpParse, en express.js · window.XPLista); aquí se le da un renglón a la vez para que NINGÚN renglón se pierda
     callado: lo que no se entiende sale marcado, para escribirlo de nuevo, dejarlo como nota en «Otros» o quitarlo.
   · Si el mensaje no dice la unidad ni el proveedor, se pone lo que esa tienda suele pedir (pedidos anteriores: los de la nube y los del teléfono).
   · Es de UNA tienda, la que está abierta. Si el mensaje trae un título de la otra («Moravia:»), esos renglones NO entran: se avisa.
   · Lo que la persona corrige se recuerda en este teléfono (aramo_lista_aprendido): la próxima vez «hoja» ya sale bien.
   · Guarda con xpSet, igual que escribir la cantidad a mano (queda «por enviar» y sube a la nube); y se puede deshacer. */
(function () {
  'use strict';
  var C = window.Calma, d = document;
  if (!C) return;
  var esc = function (s) { return C.esc(String(s == null ? '' : s)); };
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }
  function X() { return window.XPLista; }
  function norm(s) { return normalizeText(String(s || '')).replace(/\s+/g, ' ').trim(); }
  function lado() { var L = X().lados(); return L.length === 1 ? L[0] : null; }
  var NOMBRE = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  var K_AP = 'aramo_lista_aprendido', K_TX = 'aramo_lista_borrador';
  function jl(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function js(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ── Lo que se suele pedir (unidad y proveedor de cada producto), por tienda ── */
  var H = { t: 0, porLado: null, p: null };
  function contarEn(M, prov, lados) {
    ['moravia', 'angeles'].forEach(function (s) {
      Object.keys((lados && lados[s]) || {}).forEach(function (pid) {
        var v = lados[s][pid], q = Array.isArray(v) ? +v[0] : +(v && v.qty), u = Array.isArray(v) ? v[1] : v && v.unit; if (!(q > 0)) return;
        var k = s + '|' + prov + '|' + pid, o = M[k] || (M[k] = { n: 0, u: {} }); o.n++; if (u) { u = normUnit(u); o.u[u] = (o.u[u] || 0) + 1; }
      });
    });
  }
  function costumbre() {
    if (H.p && Date.now() - H.t < 10 * 60e3) return H.p;
    H.t = Date.now(); var M = {};
    try { histGet().forEach(function (h) { contarEn(M, h.provider, h.qtys); }); } catch (e) {}
    H.porLado = M;
    H.p = Promise.race([Promise.resolve().then(function () {
      var desde = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
      return supa.from('historico_diario').select('proveedor,detalle').gte('fecha', desde).not('detalle', 'is', null).limit(1000);
    }).then(function (r) { (r && r.data || []).forEach(function (f) { if (f && f.detalle && f.detalle.q) contarEn(M, f.proveedor, f.detalle.q); }); }), new Promise(function (ok) { setTimeout(ok, 2500); })]).catch(function () {});   // sin internet: con lo del teléfono
    return H.p;
  }
  function veces(o, s) { return (H.porLado && H.porLado[s + '|' + o.prov + '|' + o.prod.id]) || null; }
  function unidadDe(o, s) {
    var ya = pedidoVer(o.prov), q = ya && ya.qtys && ya.qtys[s] && ya.qtys[s][o.prod.id]; if (q && +q.qty > 0 && q.unit) return normUnit(q.unit);
    var v = veces(o, s), m = null; if (v) Object.keys(v.u).forEach(function (u) { if (!m || v.u[u] > v.u[m]) m = u; });
    return m || normUnit(o.prod.unit);
  }
  function ofertaDe(g, s, pref) {
    var yaEsta = g.offers.filter(function (o) { return X().tiene(o.prov, o.prod.id); })[0], mejor = null, mn = 0;
    if (pref) { var p = g.offers.filter(function (o) { return o.prov === pref; })[0]; if (p) return p; }
    if (yaEsta) return yaEsta;
    g.offers.forEach(function (o) { var v = veces(o, s); if (v && v.n > mn) { mn = v.n; mejor = o; } });
    return mejor || X().oferta(g);
  }

  /* ── Del mensaje a los renglones ── */
  // Una tienda nombrada en CUALQUIER parte del renglón cuenta («Pedido Moravia», «8 papa para moravia»): las tiendas nunca se mezclan.
  var TIENDA = /\b(moravia|aramo|los angeles|angeles|lasr|las dos(?: tiendas| sucursales| locales)?|ambos|ambas)\b/;
  function tiendaDe(t) { var m = t.match(TIENDA); return !m ? null : /moravia|aramo/.test(m[1]) ? 'moravia' : /angeles|lasr/.test(m[1]) ? 'angeles' : 'both'; }
  function sinTienda(t) { return t.replace(new RegExp(TIENDA.source, 'gi'), ' '); }
  // Medidas como se escriben a la carrera: «4 kg. papa», «5 u. limón», «2 kilos y 1/2», «500 g culantro» (el pedido va en kilos).
  function medidas(l) {
    return l.replace(/(\d\s*(?:kgs?|kilos?|k|u|unid|und|unds|g|grs?|gramos?|lbs?|libras?|cajas?))\.(?=\s|$)/gi, '$1')
      .replace(/(\d+)\s*(kgs?|kilos?|k|cajas?)\s+y\s+1\/2\b/gi, '$1.5 $2').replace(/(\d+)\s*(kgs?|kilos?|k|cajas?)\s+y\s+1\/4\b/gi, '$1.25 $2')
      .replace(/(\d+)\s*(kgs?|kilos?|k)\s+y\s+(?:un\s+)?cuarto\b/gi, '$1.25 $2')
      .replace(/(\d+(?:[.,]\d+)?)\s*(?:gramos?|grs?|g)\b/gi, function (m, n) { return +(parseFloat(n.replace(',', '.')) / 1000).toFixed(3) + ' kg'; });
  }
  var SALUDO = /^(hola|buenas?|buenos?|gracias|muchas gracias|porfa(vor)?|por favor|pedido|lista|para (hoy|manana|el \w+)|ok|dale|listo|feliz|saludos)\b[^\d]*$/;
  function renglones(txt) {
    return String(txt || '').replace(/\r/g, '').split('\n').map(function (l) {
      return l.replace(/^\s*\[?\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?\s*m\.?)?\s*\]?\s*[-–]?\s*[^:\n]{1,40}:\s*/i, '')   // «[22/12, 10:31 a. m.] Roger: 8 papa»
        .replace(/^[\s\-–—*•·✅☑✔▪►>]+\uFE0F?\s*/, '').replace(/^\d{1,2}\)\s*/, '').replace(/\uFE0F/g, '');
    }).join('\n').split(/[\n;]+|,(?!\d)/).map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function fila(raw, r, s, pref) {
    var g = r.group, o = null, ap = jl(K_AP, {})[norm(r.raw)];
    if (ap) { var ga = X().grupo(ap.n); if (ga) { g = ga; } }
    if (g) o = ofertaDe(g, s, pref) || null;
    if (o && ap && !pref) { var oa = g.offers.filter(function (x) { return x.prov === ap.p; })[0]; if (oa) o = oa; }
    return { raw: raw, dijo: r.raw, g: o ? g : null, prov: o && o.prov, pid: o && o.prod.id, qty: r.qty, conCant: !!r.explicit, unit: r.unit ? normUnit(r.unit) : o ? unidadDe(o, s) : 'kg', dijoU: !!r.unit, nota: r.note || '', suma: 1 };
  }
  function leer(txt) {
    var s = lado(), pref = null, paso = s, out = [], otra = [], provs = {};
    getProvNames().forEach(function (n) { provs[norm(n)] = n; });
    renglones(txt).forEach(function (l) {
      var n = norm(l), limpio = n.replace(/[:.]+$/, '').replace(/^(para|a|de|proveedor|donde)\s+/, '').trim();
      if (provs[limpio] && !/\d/.test(limpio)) { pref = provs[limpio]; return; }                  // «Alex:» → lo que sigue es de Alex
      var t = tiendaDe(n), de = paso;
      if (t) {
        var solo = norm(sinTienda(n)).replace(/[^a-z0-9]+/g, ' ').trim();
        var titulo = !/\d/.test(solo) && solo.split(' ').every(function (w) { return !w || /^(pedido|lista|para|de|del|la|el|a|en|tienda|local|sucursal|sede|hoy|manana|es|esto|va|lo|con|y|por|favor|porfa|hola|buenas|lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/.test(w); });
        if (titulo) { paso = t; return; }                                           // «Pedido Moravia:» → lo que sigue es de Moravia
        if (n.search(TIENDA) === 0) paso = t;                                       // «Moravia 8 papa, 4 yuca» → desde aquí es de Moravia
        de = t;                                                                    // «8 papa para moravia» → solo ese renglón
        l = sinTienda(l.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC')).replace(/\s+(?:para|de|en)\s*$/i, '').trim();
      }
      if (SALUDO.test(n)) return;
      if (de !== 'both' && de !== s) { otra.push(l); return; }
      var rs = X().parse(medidas(l), s).filter(function (r) { return r.raw || r.group; });
      if (!rs.length) rs = [{ raw: n.replace(/^[\d.,\/\s]+/, '') || n, qty: 1, unit: null, group: null, explicit: false, note: '' }];   // no se entendió: que se vea
      rs.forEach(function (r) {
        var f = fila(l, r, s, pref), ya = f.g && out.filter(function (x) { return x.g && x.prov === f.prov && x.pid === f.pid && x.unit === f.unit; })[0];
        if (ya) { ya.qty = +(ya.qty + f.qty).toFixed(2); ya.suma++; } else out.push(f);
      });
    });
    return { filas: out, otra: otra };
  }
  function parecidos(t, menos) {
    var qt = X().tokens(t); if (!qt.length) return [];
    return X().indice().map(function (g) { var n = X().puntaje(qt, g); if (!n) qt.forEach(function (q) { if (q.length > 2 && g.key.indexOf(q.replace(/(es|s)$/, '')) >= 0) n = Math.max(n, .4); }); return { g: g, n: n }; })
      .filter(function (x) { return x.n > 0 && (!menos || x.g.key !== menos); }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6).map(function (x) { return x.g; });
  }

  /* ── La hoja: 1) pegar · 2) revisar ── */
  var E = null;
  function abrir() {
    if (!X() || !lado()) return;
    var s = lado(), h = AramoUI.hoja({ titulo: 'Agregar lista', sub: 'Para ' + NOMBRE[s], clase: 'cal-hoja cal-' + s, foco: 'titulo' });
    E = { h: h, s: s, filas: [], otra: [], paso: 1, sin: null };
    costumbre(); pintarPegar();
    h.cuerpo.addEventListener('click', clic); h.cuerpo.addEventListener('input', escribir); h.cuerpo.addEventListener('change', cambiar);
  }
  function boton(cls, txt, f) { var b = d.createElement('button'); b.type = 'button'; b.className = 'ui-btn ui-btn--l ' + cls; b.innerHTML = txt; b.addEventListener('click', f); return b; }
  function pintarPegar() {
    E.paso = 1;
    E.h.cuerpo.innerHTML = '<p class="cal-ayuda">Pegá el mensaje como lo escribís en WhatsApp. Después lo revisás.</p>' +
      '<textarea class="cal-tx" id="calTx" rows="9" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="3 kilos de hoja&#10;4K zanahoria&#10;8 papa&#10;una caja tomate&#10;5 mandarinas" aria-label="La lista"></textarea>' +
      (navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l cal-pegar" data-cal="pegar">' + ic('lista', 20) + 'Pegar lo copiado</button>' : '');
    var tx = E.h.cuerpo.querySelector('#calTx'); tx.value = jl(K_TX, '') || '';
    var pie = E.h.pie; pie.textContent = '';
    E.sig = boton('ui-btn--primario ui-crece', 'Ver el pedido', function () { js(K_TX, tx.value); revisar(tx.value); });
    pie.appendChild(E.sig); E.sig.disabled = !tx.value.trim();
  }
  function revisar(txt) {
    E.sig.disabled = true; E.sig.textContent = 'Leyendo…';
    costumbre().then(function () { if (!E) return; var r = leer(txt); E.filas = r.filas; E.otra = r.otra; if (!r.filas.length && !r.otra.length) { E.sig.disabled = false; E.sig.textContent = 'Ver el pedido'; AramoUI.aviso('No encontré productos en ese mensaje', { tipo: 'info' }); return; } pintarRevisar(); try { E.h.cuerpo.scrollTop = 0; } catch (e) {} });
  }
  function opc(v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  // El pedido guarda UNA cantidad por producto y proveedor: con «2 cajas tomate» y «3 kilos tomate» la segunda pisaría a la primera.
  function repetido(f) { return !!f.g && E.filas.some(function (x) { return x !== f && x.g && x.qty > 0 && f.qty > 0 && x.prov === f.prov && x.pid === f.pid; }); }
  function hechas() { return E.filas.filter(function (f) { return (f.g || f.libre) && f.qty > 0; }); }
  function tarjeta(f, i) {
    if (!f.g && !f.libre) {
      var P = parecidos(f.dijo);
      return '<li class="cal-f cal-f--no" data-i="' + i + '"><div class="cal-cab"><span class="cal-duda" aria-hidden="true">?</span><span class="cal-n"><b>«' + esc(f.raw) + '»</b><small>No lo encontré. ¿Cuál es?</small></span><button type="button" class="cal-x" data-cal="quitar" aria-label="Quitar">' + ic('cerrar', 20) + '</button></div>' +
        (P.length ? '<div class="cal-par">' + P.slice(0, 4).map(function (g) { return '<button type="button" data-cal="es" data-n="' + esc(g.name) + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="cal-otro"><input type="text" class="cal-busca" placeholder="Escribí el producto" aria-label="Escribí el producto" autocomplete="off"><button type="button" data-cal="libre">Dejarlo así</button></div></li>';
    }
    var s = E.s, prod = f.g ? X().prod(f.prov, f.pid) || f.g.offers[0].prod : null, hay = f.g ? X().cantidad(f.prov, f.pid, s) : 0, av = [];
    if (!f.conCant) av.push('No decía cuánto: revisá la cantidad');
    if (f.suma > 1) av.push('Venía ' + f.suma + ' veces: lo sumé');
    if (hay > 0 && hay !== f.qty) av.push('En el pedido ya hay ' + hay + ' ' + normUnit(pedidoVer(f.prov).qtys[s][f.pid].unit) + ': queda en ' + f.qty);
    if (repetido(f)) av.push('Este producto está dos veces con distinta unidad. Dejá una sola: el pedido lleva una por producto.');
    if (f.nota) av.push('Nota: ' + f.nota);
    var otros = f.g ? parecidos(f.dijo, f.g.key) : [];
    return '<li class="cal-f' + (f.conCant ? '' : ' cal-f--ojo') + (repetido(f) ? ' cal-f--dos' : '') + '" data-i="' + i + '"><div class="cal-cab"><span class="cal-foto pv-prod-e">' + (prod ? smartEmoji(prod) : '🧺') + '</span><span class="cal-n"><b class="pv-prod-n">' + esc(f.g ? f.g.name : f.libre) + '</b><small>Escribiste «' + esc(f.raw) + '»</small></span>' +
      '<button type="button" class="cal-x" data-cal="quitar" aria-label="Quitar ' + esc(f.g ? f.g.name : f.libre) + '">' + ic('cerrar', 20) + '</button></div>' +
      '<div class="cal-cant"><button type="button" data-cal="menos" aria-label="Menos">−</button><input type="text" inputmode="decimal" value="' + esc(String(f.qty)) + '" data-calf="qty" aria-label="Cantidad"><button type="button" data-cal="mas" aria-label="Más">+</button>' +
      '<select data-calf="unit" aria-label="Unidad">' + UNITS.map(function (u) { return opc(u, u, u === f.unit); }).join('') + '</select></div>' +
      (f.g ? '<div class="cal-det"><label><span>Producto</span><select data-calf="prod">' + opc(f.g.name, f.g.name, true) + otros.map(function (g) { return opc(g.name, g.name); }).join('') + opc('__otro', 'Otro…') + '</select></label>' +
        '<label><span>Proveedor</span><select data-calf="prov">' + f.g.offers.map(function (o) { return opc(o.prov, o.prov, o.prov === f.prov); }).join('') + '</select></label></div>' : '<p class="cal-av">Queda anotado en «Otros», tal como lo escribiste.</p>') +
      av.map(function (a) { return '<p class="cal-av">' + esc(a) + '</p>'; }).join('') + '</li>';
  }
  function pintarRevisar() {
    E.paso = 2;
    var no = E.filas.filter(function (f) { return !f.g && !f.libre; }).length;
    E.h.cuerpo.innerHTML = (E.otra.length ? '<div class="cal-otra">' + ic('alerta', 20) + '<span>Esto es de ' + NOMBRE[E.s === 'moravia' ? 'angeles' : 'moravia'] + ' y no entra aquí: ' + esc(E.otra.join(', ')) + '</span></div>' : '') +
      (no ? '<p class="cal-ayuda cal-falta">' + (no === 1 ? 'Hay 1 que no entendí. Está de primero.' : 'Hay ' + no + ' que no entendí. Están de primero.') + '</p>' : '<p class="cal-ayuda">Revisá que todo esté bien.</p>') +
      '<ul class="cal-l">' + E.filas.map(function (f, i) { return [f, i]; }).sort(function (a, b) { return (!a[0].g && !a[0].libre ? 0 : 1) - (!b[0].g && !b[0].libre ? 0 : 1) || a[1] - b[1]; }).map(function (x) { return tarjeta(x[0], x[1]); }).join('') + '</ul>';
    var pie = E.h.pie; pie.textContent = '';
    pie.appendChild(boton('ui-btn--secundario', 'Cambiar', pintarPegar));
    E.si = boton('ui-btn--primario ui-crece', '', poner); pie.appendChild(E.si); contar();
  }
  function contar() {
    if (E.paso !== 2) return; var L = hechas(), n = L.length, dos = L.some(repetido);
    E.si.textContent = dos ? 'Hay un producto repetido' : n ? 'Agregar ' + n + (n === 1 ? ' producto' : ' productos') : 'Nada para agregar'; E.si.disabled = !n || dos;
  }
  // si dos renglones quedaron iguales (mismo producto, proveedor y unidad) se suman en uno; si la unidad es distinta, los dos lo avisan
  function repintar(i) {
    var f = E.filas[i] || {}, ya = f.g && E.filas.filter(function (x) { return x !== f && x.g && x.qty > 0 && f.qty > 0 && x.prov === f.prov && x.pid === f.pid && x.unit === f.unit; })[0];
    if (ya) { f.qty = +(f.qty + ya.qty).toFixed(2); f.suma += ya.suma; ya.qty = 0; ya.g = null; ya.libre = ' '; var v = E.h.cuerpo.querySelector('.cal-f[data-i="' + E.filas.indexOf(ya) + '"]'); if (v) v.remove(); }
    E.h.cuerpo.querySelectorAll('.cal-f').forEach(function (li) { var k = +li.getAttribute('data-i'), x = E.filas[k]; if (k === i || (x && x.g && li.classList.contains('cal-f--dos') !== repetido(x))) li.outerHTML = tarjeta(x, k); });
    contar();
  }
  function escoger(f, nombre) { var g = X().grupo(nombre); if (!g) return false; var o = ofertaDe(g, E.s, null); f.g = g; f.libre = null; f.prov = o.prov; f.pid = o.prod.id; if (!f.dijoU) f.unit = unidadDe(o, E.s); f.cambio = true; return true; }
  function clic(e) {
    var b = e.target.closest && e.target.closest('[data-cal]'); if (!b) return;
    var a = b.getAttribute('data-cal');
    if (a === 'pegar') { navigator.clipboard.readText().then(function (t) { var tx = E.h.cuerpo.querySelector('#calTx'); if (!tx) return; if (!t) { AramoUI.aviso('No hay nada copiado', { tipo: 'info' }); return; } tx.value = (tx.value.trim() ? tx.value.trim() + '\n' : '') + t; E.sig.disabled = false; }, function () { var tx = E.h.cuerpo.querySelector('#calTx'); if (tx) tx.focus(); AramoUI.aviso('Dejá el dedo sobre el cuadro y tocá Pegar', { tipo: 'info' }); }); return; }
    var li = b.closest('.cal-f'), i = +li.getAttribute('data-i'), f = E.filas[i];
    if (a === 'quitar') { f.qty = 0; f.g = null; f.libre = ' '; li.remove(); repintar(-1); return; }
    if (a === 'mas' || a === 'menos') { f.qty = Math.max(0, +(f.qty + (a === 'mas' ? 1 : -1)).toFixed(2)); f.conCant = true; repintar(i); return; }
    if (a === 'es') { escoger(f, b.getAttribute('data-n')); repintar(i); return; }
    if (a === 'libre') { f.libre = f.dijo.charAt(0).toUpperCase() + f.dijo.slice(1); repintar(i); return; }
  }
  function escribir(e) {
    var t = e.target;
    if (t.id === 'calTx') { E.sig.disabled = !t.value.trim(); return; }
    var li = t.closest('.cal-f'); if (!li) return; var f = E.filas[+li.getAttribute('data-i')];
    if (t.getAttribute('data-calf') === 'qty') { f.qty = +String(t.value).replace(',', '.') || 0; f.conCant = true; contar(); }   // al salir del cuadro se repinta
    if (t.classList.contains('cal-busca')) {
      var P = parecidos(t.value), c = li.querySelector('.cal-par'); if (!c) { c = d.createElement('div'); c.className = 'cal-par'; li.insertBefore(c, li.querySelector('.cal-otro')); }
      c.innerHTML = P.slice(0, 5).map(function (g) { return '<button type="button" data-cal="es" data-n="' + esc(g.name) + '">' + esc(g.name) + '</button>'; }).join('');
    }
  }
  function cambiar(e) {
    var t = e.target, li = t.closest('.cal-f'), k = t.getAttribute('data-calf'); if (!li || !k) return;
    var i = +li.getAttribute('data-i'), f = E.filas[i];
    if (k === 'qty') repintar(i);
    if (k === 'unit') { f.unit = t.value; f.dijoU = true; repintar(i); }
    if (k === 'prov') { var o = f.g.offers.filter(function (x) { return x.prov === t.value; })[0]; if (o) { f.prov = o.prov; f.pid = o.prod.id; if (!f.dijoU) f.unit = unidadDe(o, E.s); f.cambio = true; repintar(i); } }
    if (k === 'prod') { if (t.value === '__otro') { f.g = null; f.libre = null; repintar(i); var b = E.h.cuerpo.querySelector('.cal-f[data-i="' + i + '"] .cal-busca'); if (b) b.focus(); } else { escoger(f, t.value); repintar(i); } }
  }
  function poner() {
    var L = hechas(), s = E.s, antes = {}, ap = jl(K_AP, {}); if (!L.length || L.some(repetido)) return;
    if (lado() !== s) { E.h.cerrar(); return; }                                   // cambió la tienda por debajo: no se escribe nada
    var pend = E.filas.filter(function (f) { return !f.g && !f.libre; });
    var guardar = function (prov) { if (!antes[prov]) antes[prov] = JSON.parse(JSON.stringify(getPedido(prov))); };
    L.forEach(function (f) {
      if (f.g) {
        guardar(f.prov); X().poner(f.prov, f.pid, s, f.qty, f.unit);
        var prod = X().prod(f.prov, f.pid); if (f.nota && prod) syncProductNote(f.prov, prod, s, f.nota);
        if (f.cambio) ap[norm(f.dijo)] = { n: f.g.name, p: f.prov };
      } else {
        guardar('Otros'); pedidoEstrenar('Otros', s); var p = getPedido('Otros'); p.extras[s] = (p.extras[s] || []).filter(function (x) { return x && (x.name || x.qty); }); p.extras[s].push({ name: f.libre.trim(), qty: String(f.qty), unit: f.unit, price: '' }); markUnsent('Otros', s); markProvDirty('Otros');
      }
    });
    js(K_AP, ap); try { localStorage.removeItem(K_TX); } catch (e) {}
    persist(); if (window.xpRefresh) window.xpRefresh(); E.h.cerrar(); E = null;
    AramoUI.aviso('✓ ' + L.length + (L.length === 1 ? ' producto agregado' : ' productos agregados') + ' a ' + NOMBRE[s] + (pend.length ? '. Quedaron ' + pend.length + ' sin poner' : ''), { tipo: 'ok', ms: 9000, deshacer: function () {
      Object.keys(antes).forEach(function (prov) { S.pedidos[prov] = antes[prov]; markProvDirty(prov); }); persist(); if (window.xpRefresh) window.xpRefresh(); AramoUI.aviso('Listo, quedó como estaba', { tipo: 'info' });
    } });
  }

  function botonLista() {
    var b = d.querySelector('#view-proveedores .pv-search'); if (!b || d.getElementById('calAbrir')) return;
    var x = d.createElement('button'); x.type = 'button'; x.id = 'calAbrir'; x.className = 'cal-abrir'; x.innerHTML = ic('lista', 20) + '<span>Agregar lista</span>';
    x.addEventListener('click', abrir); b.insertAdjacentElement('afterend', x);
  }
  C.listo(function () { botonLista(); [400, 1500].forEach(function (ms) { setTimeout(botonLista, ms); }); });
  window.CalmaLista = { abrir: abrir, leer: leer, costumbre: costumbre };
})();
