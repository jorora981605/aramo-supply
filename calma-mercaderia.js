/* calma-mercaderia.js — «Mandar fotos de mercadería» y «Fotos para revisar», en Inventario (APP.html) · v165, 30 dic 2026
   Pedido del dueño: el empleado que no sabe hacer pedidos saca fotos y las manda dentro de ARAMO; los dueños las revisan y deciden qué pedir.
   · Los datos son de mercaderia.js y las fotos de aramo-fotos.js. Aquí solo hay pantallas.
   · La foto NUNCA pide nada sola: al pedido normal de ESA tienda se agrega con window.XPLista (lo mismo que escribir la cantidad a mano),
     después de ver un resumen y confirmar. Se manda desde «Ambos» como siempre. El Cierre de compras no se toca.
   · No hay nada que reconozca fotos: las sugerencias salen de la nota que escribió quien mandó y de pedidos anteriores, y así se dice.
   · La bandeja la ve quien tiene permiso de revisar (aramo-perfiles.js). El empleado ve en Inventario SOLO «Mandar fotos» (1 ene 2027).
   · En una sola tienda se ve SOLO esa tienda; en «Ambos», las dos por aparte. */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C || window.CalmaMercaderia) return;
  var NOMBRE = { moravia: 'Moravia', angeles: 'Los Ángeles' }, TOPE_FOTOS = 12;
  var M = function () { return window.AramoMercaderia; };
  var F = function () { return window.AramoFotos; };
  var X = function () { return window.XPLista; };
  var UI = function () { return window.AramoUI; };
  var esc = function (s) { return C.esc(String(s == null ? '' : s)); };
  var ic = function (n, t) { return typeof window.icono === 'function' ? window.icono(n, { t: t || 20 }) : C.icono(n, { t: t || 20 }); };
  var quien = function () { try { return (window.CalmaEntrada && window.CalmaEntrada.nombre()) || ''; } catch (e) { return ''; } };
  var puede = function (q) { return !window.AramoPerfil || window.AramoPerfil.puede(q); };
  var soloMandar = function () { return !!(window.AramoPerfil && window.AramoPerfil.esEmpleado()); };
  var ctx = function () {                                                                    // 'moravia' | 'angeles' | 'both'
    if (soloMandar()) { var q = window.AramoPerfil.quien(); if (q && NOMBRE[q.k]) return q.k; }   // el empleado, en SU tienda
    try { return scopeSide(); } catch (e) { return 'both'; }
  };
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  var num = function (n) { return String(+(+n).toFixed(2)).replace('.', ','); };
  var leeNum = function (v) { var n = Number(String(v).replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
  var unidades = function () { try { return UNITS; } catch (e) { return ['kg', 'unidad', 'caja']; } };
  var aviso = function (t, o) { if (UI()) UI().aviso(t, o || {}); };

  /* ── Fechas ── */
  function hora(t) { return new Date(t).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' '); }
  function dia(t) {
    var f = new Date(t), h = new Date(), dif = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(f.getFullYear(), f.getMonth(), f.getDate())) / 864e5);
    if (dif <= 0) return 'Hoy'; if (dif === 1) return 'Ayer';
    var s = f.toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'short' }).replace(/\./g, '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function cuando(t) { var x = dia(t); return (x === 'Hoy' ? 'hoy' : x === 'Ayer' ? 'ayer' : x.toLowerCase()) + ', ' + hora(t); }

  /* ── En qué va cada envío, en palabras ── */
  function estadoDe(x) {
    var r = F() ? F().resumen(x.fotos) : { errores: 0, pendientes: 0, guardadas: 0, total: 0 }, sinNet = navigator.onLine === false;
    var guardada = 'Pendiente de subir. Quedó en el teléfono y se manda sola con internet.';
    if (r.errores) return { c: 'mal', t: 'No se pudo subir', otra: true };
    // «Subiendo» solo si de veras está subiendo: después de un fallo la foto espera un rato
    if (r.pendientes) return sinNet || !x.fotos.some(function (f) { return F().estado(f) === 'subiendo'; }) ? { c: 'espera', t: guardada, sin: true } : { c: 'espera', t: 'Subiendo · ' + r.guardadas + ' de ' + plural(r.total, 'foto', 'fotos') };
    if (x._p) return sinNet ? { c: 'espera', t: guardada, sin: true } : M().sinRed() ? { c: 'mal', t: 'No se pudo subir', otra: true } : { c: 'espera', t: 'Subiendo' };
    if (x.estado === 'en-pedido') return { c: 'bien', t: 'Ya sirvió para el pedido' };
    if (x.estado === 'revisada') return { c: 'bien', t: 'Ya la revisaron' };
    return { c: 'azul', t: 'Guardada · Pendiente de revisión' };
  }
  function reintentar(id) {
    var x = M().una(id); if (!x) return;
    (x.fotos || []).forEach(function (f) { if (F().estado(f) !== 'guardada') F().reintentar(f); });
    M().subir(); luego();
  }

  /* ── Las fotos en pantalla ── */
  function img(id, alt) { return '<img data-foto="' + esc(id) + '" alt="' + esc(alt || 'Foto de mercadería') + '">'; }
  function cargar(raiz) {
    if (!F() || !raiz) return;
    [].forEach.call(raiz.querySelectorAll('img[data-foto]:not([src])'), function (i) {
      var dt = i.closest('details'); if (dt && !dt.open) return;                 // lo recogido no se baja hasta abrirlo
      F().url(i.getAttribute('data-foto')).then(function (u) { if (u) { i.src = u; i.parentNode.classList.remove('mch-falta'); } else i.parentNode.classList.add('mch-falta'); });
    });
  }
  // una foto que todavía no llegó se vuelve a pedir al tocarla
  function falta(boton) { if (!boton.classList.contains('mch-falta')) return false; boton.classList.remove('mch-falta'); cargar(boton); return true; }
  function tira(ids, envio) {
    return '<div class="mch-tira">' + ids.map(function (f, i) {
      var e = F() ? F().estado(f) : 'guardada';
      return '<button type="button" class="mch-mini-b" data-mch="foto" data-id="' + esc(envio) + '" data-i="' + i + '" aria-label="Ver la foto ' + (i + 1) + '">' + img(f) +
        (e === 'guardada' ? '' : '<i class="mch-pto mch-pto--' + (e === 'error' ? 'mal' : 'sube') + '">' + (e === 'error' ? '!' : '↑') + '</i>') + '</button>';
    }).join('') + '</div>';
  }
  function visor(ids, desde) {
    var n = ids.length, i = desde || 0;
    var h = UI().hoja({ titulo: 'Foto ' + (i + 1) + ' de ' + n, clase: 'mch-visor', foco: 'titulo' });
    h.cuerpo.innerHTML = '<div class="mch-vis">' + ids.map(function (f) { return '<div class="mch-vis-f" role="button" tabindex="0" aria-label="Acercar o alejar">' + img(f) + '</div>'; }).join('') + '</div>';
    var v = h.cuerpo.querySelector('.mch-vis'), tit = h.hoja.querySelector('.ui-hoja-tit');
    var ir = function (k) { i = Math.max(0, Math.min(n - 1, k)); v.scrollTo({ left: i * v.clientWidth, behavior: 'smooth' }); };
    v.addEventListener('scroll', function () { var k = Math.round(v.scrollLeft / (v.clientWidth || 1)); if (tit && tit.firstChild) { i = k; tit.firstChild.nodeValue = 'Foto ' + (k + 1) + ' de ' + n; } });
    v.addEventListener('click', function (e) { var b = e.target.closest('.mch-vis-f'); if (b && !falta(b)) b.classList.toggle('mch-zoom'); });
    if (n > 1) {
      [['Anterior', -1], ['Siguiente', 1]].forEach(function (p) {
        var b = d.createElement('button'); b.type = 'button'; b.className = 'ui-btn ui-btn--secundario ui-btn--l ui-crece'; b.textContent = p[0];
        b.addEventListener('click', function () { ir(i + p[1]); }); h.pie.appendChild(b);
      });
    }
    cargar(h.cuerpo);
    setTimeout(function () { v.scrollLeft = i * v.clientWidth; }, 80);
  }

  /* ═══ 1 · La tarjeta en Inventario ═══ */
  function mios() {
    var s = ctx(), q = quien();
    return M().lista(s === 'both' ? null : s).filter(function (x) { return x._mio || (q && x.por === q); });
  }
  function htmlTarjeta() {
    var s = ctx(), n = M().porRevisar(s === 'both' ? null : s), mal = mios().filter(function (x) { var e = estadoDe(x); return e.c === 'mal' || e.sin; }).length;
    return '<button type="button" data-mch="mandar">' + ic('foto', 22) + '<span><b>Mandar fotos</b><small' + (mal ? ' class="mch-rojo"' : '') + '>' + (mal ? mal + ' sin subir' : 'de mercadería') + '</small></span></button>' +
      (!puede('revisar-fotos') ? '' : '<button type="button" data-mch="bandeja">' + ic('ojo', 22) + '<span><b>Fotos para revisar</b><small' + (n ? ' class="mch-hay"' : '') + '>' + (n ? plural(n, 'pendiente', 'pendientes') : 'Nada pendiente') + '</small></span></button>');
  }
  function ponerTarjetas() {
    if (!M()) return;
    var sitios = [['mchTarjP', '#view-proveedores .pv-wrap'], ['mchTarjD', '#view-pedido .scroll']], html = htmlTarjeta();
    sitios.forEach(function (s) {
      var padre = d.querySelector(s[1]); if (!padre) return;
      var t = d.getElementById(s[0]);
      if (!t) {
        t = d.createElement('div'); t.id = s[0]; t.className = 'mch-tarj';
        var tras = padre.querySelector('#calAbrir') || padre.querySelector('.pv-search');
        if (tras) tras.insertAdjacentElement('afterend', t); else padre.insertBefore(t, padre.firstChild);
      }
      if (t.__html !== html) { t.__html = html; t.innerHTML = html; }
    });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.mch-tarj [data-mch]'); if (!b) return;
    if (b.getAttribute('data-mch') === 'mandar') mandar(); else bandeja();
  });

  /* ═══ 1b · El empleado: su Inventario es SOLO esto (lo demás lo esconde calma-mercaderia.css) ═══ */
  function pintarSolo() {
    var t = d.getElementById('mchSolo');
    if (!soloMandar() || !M()) { if (t) t.remove(); return; }
    var padre = d.querySelector('#view-proveedores .pv-wrap'); if (!padre) return;
    if (!t) {
      t = d.createElement('section'); t.id = 'mchSolo'; t.className = 'mch-solo';
      t.innerHTML = '<button type="button" class="mch-solo-b" data-mch="mandar"><span>' + ic('foto', 40) + '</span><b>Mandar fotos</b></button><p class="mch-solo-p"></p><div class="mch-solo-hoy mch-enviados"></div>';
      t.addEventListener('click', clicSolo); padre.appendChild(t);
    }
    var frase = 'Sacale foto a lo que falta' + (NOMBRE[ctx()] ? ' en ' + NOMBRE[ctx()] : '') + '. Los encargados la ven y hacen el pedido.', p = t.querySelector('.mch-solo-p');
    if (p.textContent !== frase) p.textContent = frase;
    var q = quien(), hoy = new Date().toDateString();
    var L = mios().filter(function (x) { return (q ? x.por === q : x._mio) && new Date(x.at).toDateString() === hoy; });   // lo de ESTA persona, hoy
    repintarEn(t.querySelector('.mch-solo-hoy'), L.length ? '<h3>Lo que mandaste hoy</h3>' + L.map(propio).join('') : '');
  }
  function clicSolo(e) {
    var b = e.target.closest('[data-mch]'); if (!b) return;
    var a = b.getAttribute('data-mch');
    if (a === 'mandar') mandar();
    else if (a === 'otra') reintentar(b.getAttribute('data-id'));
    else if (a === 'foto') { if (falta(b)) return; var x = M().una(b.getAttribute('data-id')); if (x) visor(x.fotos, +b.getAttribute('data-i')); }
  }

  /* ═══ 2 · El empleado: mandar ═══ */
  var B = { fotos: [], nota: '', tienda: '', nombre: '' };   // si cierran la hoja sin mandar, las fotos siguen aquí
  var HM = null, leyendo = 0, mandando = false;
  function mandar() {
    if (!M() || !F() || !UI() || HM) return;
    var s = ctx();
    if (s !== 'both') B.tienda = s; else if (!B.fotos.length) B.tienda = '';
    var h = HM = UI().hoja({ titulo: 'Mandar fotos de mercadería', sub: s === 'both' ? 'Para que los dueños sepan qué pedir' : NOMBRE[s], clase: 'mch-hoja mch-mandar', foco: 'titulo', alCerrar: function () { if (HM === h) HM = null; } });
    h.cuerpo.innerHTML =
      (s === 'both' ? '<section class="mch-campo"><h3>¿De qué tienda son?</h3><div class="mch-chips">' + ['moravia', 'angeles'].map(function (k) { return '<button type="button" class="mch-chip" data-mch="tienda" data-v="' + k + '" aria-pressed="' + (B.tienda === k) + '">' + NOMBRE[k] + '</button>'; }).join('') + '</div></section>' : '') +
      (quien() ? '' : '<label class="ui-campo"><span class="ui-campo-et">¿Quién las manda?</span><input class="ui-campo-in" id="mchQuien" type="text" maxlength="30" autocomplete="off" autocapitalize="words" value="' + esc(B.nombre) + '"></label>') +
      '<div class="mch-tomar"><label class="mch-b mch-b--p">' + ic('foto', 24) + '<span>Tomar foto</span><input type="file" accept="image/*" capture="environment" hidden data-mch-file></label>' +
      '<label class="mch-b">' + ic('mas', 22) + '<span>Escoger de la galería</span><input type="file" accept="image/*" multiple hidden data-mch-file></label></div>' +
      '<div class="mch-mias"></div>' +
      '<label class="ui-campo"><span class="ui-campo-et">Nota (si querés)</span><textarea class="ui-campo-in" id="mchNota" rows="2" maxlength="400" placeholder="Ej.: queda poco culantro y no hay limón">' + esc(B.nota) + '</textarea></label>' +
      '<p class="mch-error" role="alert"></p><div class="mch-enviados"></div>';
    h.pie.innerHTML = '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-mch="cerrar">Cerrar</button><button type="button" class="ui-btn ui-btn--primario ui-btn--l ui-crece" data-mch="enviar">Mandar</button>';
    h.pie.onclick = function (e) { var b = e.target.closest('[data-mch]'); if (!b) return; if (b.getAttribute('data-mch') === 'cerrar') h.cerrar(); else enviar(); };
    h.cuerpo.addEventListener('click', clicMandar);
    h.cuerpo.addEventListener('input', function (e) { if (e.target.id === 'mchNota') B.nota = e.target.value; if (e.target.id === 'mchQuien') B.nombre = e.target.value; decir(''); });
    h.cuerpo.addEventListener('change', function (e) {
      if (!e.target.matches('[data-mch-file]')) return;
      var L = [].slice.call(e.target.files || []); e.target.value = ''; agregarFotos(L);
    });
    pintarMias(); pintarEnviados(); M().traer(true);
  }
  function decir(t) { var p = HM && HM.cuerpo.querySelector('.mch-error'); if (p) { p.textContent = t || ''; if (t) p.scrollIntoView({ block: 'center' }); } }
  function agregarFotos(archivos) {
    var libres = TOPE_FOTOS - B.fotos.length - leyendo;
    if (archivos.length > libres) { aviso('Van hasta ' + TOPE_FOTOS + ' fotos por envío. Mandá estas y después las otras.', { tipo: 'info' }); archivos = archivos.slice(0, Math.max(0, libres)); }
    // de una en una: varias fotos grandes a la vez se comen la memoria del teléfono
    var cola = Promise.resolve();
    archivos.forEach(function (a) {
      leyendo++;
      cola = cola.then(function () { return F().achicar(a, 1400).then(function (b) { B.fotos.push({ blob: b, url: URL.createObjectURL(b) }); }, function () { aviso('No se pudo usar una de las fotos.', { tipo: 'error' }); }); })
        .then(function () { leyendo--; pintarMias(); });
    });
    pintarMias(); decir('');
  }
  function pintarMias() {
    if (!HM) return;
    var caja = HM.cuerpo.querySelector('.mch-mias'), si = HM.pie.querySelector('[data-mch="enviar"]'), n = B.fotos.length;
    caja.innerHTML = (n ? '<p class="mch-cuenta">' + plural(n, 'foto lista', 'fotos listas') + ' para mandar</p>' : '') + '<div class="mch-grilla">' + B.fotos.map(function (f, i) {
      return '<div class="mch-una"><img src="' + f.url + '" alt="Foto ' + (i + 1) + '"><button type="button" data-mch="quitar" data-i="' + i + '" aria-label="Quitar la foto ' + (i + 1) + '">' + ic('cerrar', 18) + '</button></div>';
    }).join('') + (leyendo ? '<div class="mch-una mch-leyendo">Preparando…</div>' : '') + '</div>';
    si.disabled = !n || !!leyendo || mandando;
    si.textContent = mandando ? 'Guardando…' : n ? 'Mandar ' + plural(n, 'foto', 'fotos') : 'Mandar';
  }
  function clicMandar(e) {
    var b = e.target.closest('[data-mch]'); if (!b) return;
    var a = b.getAttribute('data-mch');
    if (a === 'tienda') { B.tienda = b.getAttribute('data-v'); [].forEach.call(HM.cuerpo.querySelectorAll('[data-mch="tienda"]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); decir(''); return; }
    if (a === 'quitar') { if (mandando) return; var f = B.fotos.splice(+b.getAttribute('data-i'), 1)[0]; if (f) URL.revokeObjectURL(f.url); pintarMias(); return; }
    if (a === 'otra') { reintentar(b.getAttribute('data-id')); return; }
    if (a === 'foto') { if (falta(b)) return; var x = M().una(b.getAttribute('data-id')); if (x) visor(x.fotos, +b.getAttribute('data-i')); }
  }
  function enviar() {
    if (mandando || leyendo || !HM) return;
    var s = ctx(), tienda = s === 'both' ? B.tienda : s, por = quien() || B.nombre.trim();
    if (!tienda) return decir('Escogé de qué tienda son.');
    if (!por) return decir('Escribí quién las manda.');
    if (!B.fotos.length) return decir('Sacá o escogé al menos una foto.');
    mandando = true; pintarMias();
    var ids = [], L = B.fotos.slice(), nota = B.nota.trim();
    var cola = Promise.resolve();
    L.forEach(function (f) { cola = cola.then(function () { return F().poner(f.blob, { de: 'mercaderia', tienda: tienda }).then(function (id) { ids.push(id); }); }); });
    var mal = function () { ids.forEach(function (id) { F().quitar(id); }); mandando = false; pintarMias(); if (HM) decir('Este teléfono no pudo guardar las fotos. Liberá espacio y probá otra vez.'); else aviso('No se pudieron guardar las fotos.', { tipo: 'error' }); };
    cola.then(function () {
      var x = M().crear({ tienda: tienda, por: por, nota: nota, fotos: ids });
      if (!x) return mal();
      L.forEach(function (f) { URL.revokeObjectURL(f.url); });
      B.fotos = B.fotos.filter(function (f) { return L.indexOf(f) < 0; }); B.nota = ''; mandando = false;   // lo sacado mientras se guardaba sigue aquí
      if (HM) { var t = HM.cuerpo.querySelector('#mchNota'); if (t) t.value = ''; }
      pintarMias(); luego();
      aviso(navigator.onLine === false ? 'Guardadas en el teléfono. Se mandan solas cuando haya internet.' : 'Listo, quedaron guardadas. Los dueños las ven en «Fotos para revisar».', { ms: 7000 });
      setTimeout(function () { var v = HM && HM.cuerpo.querySelector('.mch-enviados'); if (v) v.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120);
    }, mal);
  }
  function propio(x) {
    var e = estadoDe(x);
    return '<article class="mch-env"><p class="mch-env-cab"><b>' + esc(cuando(x.at)) + '</b><small>' + esc(NOMBRE[x.tienda] + ' · ' + plural(x.fotos.length, 'foto', 'fotos')) + '</small></p>' +
      tira(x.fotos, x.id) + (x.nota ? '<p class="mch-nota">' + esc(x.nota) + '</p>' : '') +
      '<p class="mch-est mch-est--' + e.c + '">' + esc(e.t) + '</p>' +
      (e.otra ? '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l mch-otra" data-mch="otra" data-id="' + esc(x.id) + '">Reintentar</button>' : '') +
      (x.respuesta ? '<p class="mch-resp"><b>' + esc(x.revisoPor || 'Respuesta') + ':</b> ' + esc(x.respuesta) + '</p>' : '') + '</article>';
  }
  function repintarEn(caja, html) {
    if (caja.__html === html) return;
    var abierto = !!caja.querySelector('details[open]');
    caja.__html = html; caja.innerHTML = html;
    var dt = caja.querySelector('details');
    if (dt) { dt.open = abierto; dt.addEventListener('toggle', function () { cargar(caja); }); }
    cargar(caja);
  }
  function pintarEnviados() {
    if (!HM) return;
    var L = mios(), antes = L.slice(4, 30);
    repintarEn(HM.cuerpo.querySelector('.mch-enviados'), !L.length ? '' : '<h3>Lo que mandaste</h3>' + L.slice(0, 4).map(propio).join('') +
      (antes.length ? '<details class="mch-antes"><summary><b>Anteriores</b><small>' + antes.length + '</small></summary>' + antes.map(propio).join('') + '</details>' : ''));
  }

  /* ═══ 3 · Los dueños: «Fotos para revisar» ═══ */
  var HB = null, V = { tienda: 'moravia', sel: {} };
  function bandeja() {
    if (!M() || !UI() || HB || !puede('revisar-fotos')) return;
    var s = ctx();
    V.tienda = s !== 'both' ? s : (!M().porRevisar('moravia') && M().porRevisar('angeles') ? 'angeles' : 'moravia'); V.sel = {};
    var h = HB = UI().hoja({ titulo: 'Fotos para revisar', sub: s === 'both' ? 'Cada tienda por aparte' : NOMBRE[s], clase: 'mch-hoja mch-bandeja', foco: 'titulo', alCerrar: function () { if (HB === h) HB = null; } });
    h.cuerpo.innerHTML = '<div class="mch-lista-b"></div>';
    h.cuerpo.addEventListener('click', clicBandeja);
    h.cuerpo.addEventListener('change', function (e) { var c = e.target.closest('input[data-sel]'); if (!c) return; if (c.checked) V.sel[c.getAttribute('data-sel')] = 1; else delete V.sel[c.getAttribute('data-sel')]; pieBandeja(); });
    h.pie.innerHTML = '<button type="button" class="ui-btn ui-btn--primario ui-btn--l ui-crece" data-mch="juntas"></button>';
    h.pie.onclick = function (e) {
      if (!e.target.closest('[data-mch="juntas"]')) return;
      var P = pendientesDe(V.tienda), ids = P.filter(function (x) { return V.sel[x.id]; });
      abrirRevision((ids.length ? ids : P).map(function (x) { return x.id; }));
    };
    pintarBandeja(); M().traer(true);
  }
  function pendientesDe(t) { return M().lista(t).filter(function (x) { return x.estado === 'por-revisar'; }); }
  function pieBandeja() {
    if (!HB) return;
    var P = pendientesDe(V.tienda), n = P.filter(function (x) { return V.sel[x.id]; }).length, b = HB.pie.querySelector('[data-mch="juntas"]');
    HB.pie.hidden = P.length < 2 && !n;
    b.textContent = n === 1 ? 'Revisar la marcada' : n ? 'Revisar las ' + n + ' juntas' : 'Revisar las ' + P.length + ' juntas';
  }
  function agrupado(L, una) {
    var dias = [], por = {};
    L.forEach(function (x) { var k = dia(x.at); if (!por[k]) { por[k] = []; dias.push(k); } por[k].push(x); });
    return dias.map(function (k) {
      var gente = [], de = {};
      por[k].forEach(function (x) { var p = x.por || 'Sin nombre'; if (!de[p]) { de[p] = []; gente.push(p); } de[p].push(x); });
      return '<h3 class="mch-dia">' + esc(k) + '</h3>' + gente.map(function (p) { return '<h4 class="mch-quien">' + ic('persona', 18) + '<span>' + esc(p) + '</span></h4>' + de[p].map(una).join(''); }).join('');
    }).join('');
  }
  function paraRevisar(x) {
    return '<article class="mch-env"><div class="mch-env-sel"><label><input type="checkbox" data-sel="' + esc(x.id) + '"' + (V.sel[x.id] ? ' checked' : '') + ' aria-label="Marcar este envío para revisarlo junto con otros">' +
      '<span><b>' + esc(hora(x.at)) + '</b><small>' + plural(x.fotos.length, 'foto', 'fotos') + '</small></span></label>' +
      '<button type="button" class="ui-btn ui-btn--primario" data-mch="revisar" data-id="' + esc(x.id) + '">Revisar</button></div>' +
      tira(x.fotos, x.id) + (x.nota ? '<p class="mch-nota">' + esc(x.nota) + '</p>' : '') + '</article>';
  }
  function yaRevisada(x) {
    var e = estadoDe(x);
    return '<article class="mch-env"><div class="mch-env-sel"><p class="mch-env-cab"><b>' + esc(hora(x.at)) + '</b><small class="mch-est--' + e.c + '">' + esc(e.t + (x.revisoPor ? ' · ' + x.revisoPor : '')) + '</small></p>' +
      '<button type="button" class="ui-btn ui-btn--secundario" data-mch="revisar" data-id="' + esc(x.id) + '">Ver</button></div>' + tira(x.fotos, x.id) + '</article>';
  }
  function pintarBandeja() {
    if (!HB) return;
    var s = ctx(), t = V.tienda, P = pendientesDe(t), viejas = M().lista(t).filter(function (x) { return x.estado !== 'por-revisar'; });
    Object.keys(V.sel).forEach(function (id) { if (!P.some(function (x) { return x.id === id; })) delete V.sel[id]; });
    var fotos = P.reduce(function (n, x) { return n + x.fotos.length; }, 0);
    repintarEn(HB.cuerpo.querySelector('.mch-lista-b'),
      (s === 'both' ? '<div class="mch-chips">' + ['moravia', 'angeles'].map(function (k) { var n = pendientesDe(k).length; return '<button type="button" class="mch-chip" data-mch="pestana" data-v="' + k + '" aria-pressed="' + (k === t) + '">' + NOMBRE[k] + (n ? ' (' + n + ')' : '') + '</button>'; }).join('') + '</div>' : '') +
      (M().sinRed() ? '<p class="mch-sin">No hay conexión con la nube: aquí puede faltar lo último.</p>' : '') +
      (P.length ? '<p class="mch-cuenta">' + plural(P.length, 'envío', 'envíos') + ' · ' + plural(fotos, 'foto', 'fotos') + ' por revisar</p>' + agrupado(P, paraRevisar) : '<p class="mch-vacio">No hay fotos pendientes en ' + NOMBRE[t] + '.</p>') +
      (viejas.length ? '<details class="mch-antes"><summary><b>Ya revisadas</b><small>' + viejas.length + '</small></summary>' + agrupado(viejas.slice(0, 80), yaRevisada) + '</details>' : ''));
    pieBandeja();
  }
  function clicBandeja(e) {
    var b = e.target.closest('[data-mch]'); if (!b) return;
    var a = b.getAttribute('data-mch');
    if (a === 'pestana') { V.tienda = b.getAttribute('data-v'); V.sel = {}; pintarBandeja(); return; }
    if (a === 'revisar') { abrirRevision([b.getAttribute('data-id')]); return; }
    if (a === 'foto') { if (falta(b)) return; var x = M().una(b.getAttribute('data-id')); if (x) visor(x.fotos, +b.getAttribute('data-i')); }
  }

  /* ── Lo que la tienda suele pedir (de los pedidos anteriores: los de la nube y los de este aparato) ── */
  var H = { t: 0, m: {}, p: null };
  function contar(prov, fecha, qtys) {
    ['moravia', 'angeles'].forEach(function (s) {
      Object.keys((qtys && qtys[s]) || {}).forEach(function (pid) {
        var v = qtys[s][pid], q = Array.isArray(v) ? +v[0] : +(v && v.qty), u = Array.isArray(v) ? v[1] : v && v.unit; if (!(q > 0)) return;
        var k = s + '|' + prov + '|' + pid, o = H.m[k] || (H.m[k] = { s: s, prov: prov, pid: pid, d: {} }); o.d[String(fecha || '').slice(0, 10)] = { q: q, u: normUnit(u) };
      });
    });
  }
  function costumbre() {
    if (H.p && Date.now() - H.t < 10 * 60e3) return H.p;
    H.t = Date.now(); H.m = {};
    try { histGet().forEach(function (h) { contar(h.provider, h.date, h.qtys); }); } catch (e) {}
    H.p = Promise.race([Promise.resolve().then(function () {
      var desde = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
      return supa.from('historico_diario').select('proveedor,fecha,detalle').gte('fecha', desde).not('detalle', 'is', null).limit(1000);
    }).then(function (r) { ((r && r.data) || []).forEach(function (f) { if (f && f.detalle && f.detalle.q) contar(f.proveedor, f.fecha, f.detalle.q); }); }), new Promise(function (ok) { setTimeout(ok, 2500); })]).catch(function () {});
    return H.p;
  }
  function usual(s, prov, pid) {
    var o = H.m[s + '|' + prov + '|' + pid]; if (!o) return null;
    var dias = Object.keys(o.d).sort().reverse(), ult = o.d[dias[0]];
    var qs = dias.slice(0, 4).map(function (k) { return o.d[k]; }).filter(function (v) { return v.u === ult.u; }).map(function (v) { return v.q; }).sort(function (a, b) { return a - b; });
    return { n: dias.length, q: qs[Math.floor(qs.length / 2)], u: ult.u };
  }

  /* ═══ 4 · Revisar: ver las fotos y decir qué hay que pedir ═══ */
  var R = null;
  function cuanto(prov, pid) { return X().cantidad(prov, pid, R.tienda); }
  function unidadHay(prov, pid) { var p = pedidoVer(prov), q = p && p.qtys && p.qtys[R.tienda] && p.qtys[R.tienda][pid]; return q ? normUnit(q.unit) : ''; }
  function otros(f) { return f.g.offers.filter(function (o) { return o.prov !== f.prov && cuanto(o.prov, o.prod.id) > 0; }); }
  function necesitaEscoger(f) {
    var hay = cuanto(f.prov, f.pid);
    if (hay > 0) return !(f.modo === 'cambiar' || (f.modo === 'sumar' && unidadHay(f.prov, f.pid) === f.unit));
    return otros(f).length > 0 && f.modo !== 'igual';
  }
  function final(f) { return +((f.modo === 'sumar' ? cuanto(f.prov, f.pid) : 0) + f.qty).toFixed(2); }
  function ofertaDe(g) {
    var s = R.tienda, ya = g.offers.filter(function (o) { return cuanto(o.prov, o.prod.id) > 0; })[0]; if (ya) return ya;
    var mejor = null, n = 0; g.offers.forEach(function (o) { var u = usual(s, o.prov, o.prod.id); if (u && u.n > n) { n = u.n; mejor = o; } });
    return mejor || X().oferta(g);
  }
  // unidad de entrada: la que ya está en el pedido, la que decía la nota, la de costumbre o la del producto
  function unidadInicial(o, pre) {
    var u = usual(R.tienda, o.prov, o.prod.id);
    return (pre && pre.unit) || (cuanto(o.prov, o.prod.id) > 0 && unidadHay(o.prov, o.prod.id)) || (u && u.u) || normUnit(o.prod.unit);
  }
  function anadir(nombre) {
    var g = X().grupo(nombre); if (!g) return;
    var i = -1; R.filas.forEach(function (f, k) { if (f.g.key === g.key) i = k; });
    if (i < 0) {
      var o = ofertaDe(g), pre = R.nota[g.key];
      R.filas.push({ g: g, prov: o.prov, pid: o.prod.id, qty: (pre && pre.qty) || 0, unit: unidadInicial(o, pre), uTocada: !!(pre && pre.unit), modo: null });
      i = R.filas.length - 1;
    } else aviso('Ya está en la lista.', { tipo: 'info' });
    pintarFilas(); pintarSug(); pieRevision();
    var li = HRc().querySelector('.mch-f[data-k="' + i + '"]'); if (li) li.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function HRc() { return R.h.cuerpo; }

  function abrirRevision(ids) {
    if (!M() || !X() || !UI() || R || !puede('revisar-fotos')) return;
    var L = ids.map(function (id) { return M().una(id); }).filter(Boolean); if (!L.length) return;
    var tienda = L[0].tienda; L = L.filter(function (x) { return x.tienda === tienda; });   // nunca se juntan las dos tiendas
    var yo = R = { tienda: tienda, ids: L.map(function (x) { return x.id; }), filas: [], nota: {}, resp: L.length === 1 ? L[0].respuesta || '' : '', respTocada: false, paso: 1, ocupado: false,
      yaEn: L.filter(function (x) { return x.estado === 'en-pedido'; }).map(function (x) { return x.id; }) };
    R.h = UI().hoja({ titulo: 'Revisar fotos', sub: NOMBRE[tienda], clase: 'mch-hoja mch-revisar mch-' + tienda, foco: 'titulo', alCerrar: function () { if (R === yo) R = null; } });
    var c = R.h.cuerpo;
    c.addEventListener('click', clicRevision); c.addEventListener('input', escribirRevision); c.addEventListener('change', cambiarRevision);
    R.h.pie.className += ' mch-pie';
    R.h.pie.onclick = function (e) {
      var b = e.target.closest('[data-mch]'); if (!b || b.disabled || !R) return;
      var a = b.getAttribute('data-mch');
      if (a === 'resumen') resumen(); else if (a === 'no') noPedir(); else if (a === 'volver') paso1(); else if (a === 'confirmar') confirmar();
    };
    paso1();
    costumbre().then(function () { if (R !== yo || R.paso !== 1) return; pintarSug(); if (!d.activeElement || !d.activeElement.closest('.mch-filas')) pintarFilas(); pieRevision(); });
  }
  function delPedido() { return R.ids.map(function (id) { return M().una(id); }).filter(Boolean); }
  function fotosDe() { var L = []; delPedido().forEach(function (x) { x.fotos.forEach(function (f) { L.push({ id: f, x: x }); }); }); return L; }

  function paso1() {
    R.paso = 1;
    var L = delPedido(), fotos = fotosDe(), dec = [], vistas = {};
    L.forEach(function (x) { (x.decisiones || []).forEach(function (q) { var k = q.at + q.prov + q.pid; if (!vistas[k]) { vistas[k] = 1; dec.push(q); } }); });
    HRc().innerHTML = '<div class="mch-carru">' + fotos.map(function (f, i) {
        return '<figure><button type="button" data-mch="grande" data-i="' + i + '" aria-label="Ver la foto ' + (i + 1) + ' en grande">' + img(f.id) + '</button><figcaption>' + (i + 1) + ' de ' + fotos.length + ' · ' + esc((f.x.por || 'Sin nombre') + ', ' + cuando(f.x.at)) + '</figcaption></figure>';
      }).join('') + '</div><p class="mch-ayuda">' + (fotos.length > 1 ? 'Deslizá para ver las ' + fotos.length + ' fotos. ' : '') + 'Tocá una foto para verla en grande.</p>' +
      L.filter(function (x) { return x.nota; }).map(function (x) { return '<p class="mch-nota"><b>' + esc(x.por || 'Nota') + ':</b> ' + esc(x.nota) + '</p>'; }).join('') +
      (dec.length ? '<div class="mch-hecho"><b>Ya se agregó al pedido</b><ul>' + dec.map(function (q) { return '<li>' + esc(q.t + ': ' + num(q.q) + ' ' + q.u + ' · ' + q.prov + ' (' + (q.por || 'sin nombre') + ', ' + cuando(q.at) + ')') + '</li>'; }).join('') + '</ul></div>' : '') +
      '<h3>¿Qué hay que pedir?</h3><input type="search" class="ui-campo-in" id="mchBusca" placeholder="Buscar producto" aria-label="Buscar producto" autocomplete="off" enterkeyhint="search">' +
      '<div class="mch-res"></div><ul class="mch-filas"></ul><div class="mch-sug"></div>' +
      '<label class="ui-campo"><span class="ui-campo-et">Respuesta para quien las mandó (si querés)</span><textarea class="ui-campo-in" id="mchResp" rows="2" maxlength="400">' + esc(R.resp) + '</textarea></label>';
    var porRevisar = L.some(function (x) { return x.estado === 'por-revisar'; });
    R.h.pie.innerHTML = '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-mch="resumen">Agregar al pedido</button>' +
      '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-mch="no">' + (porRevisar ? 'Ya la revisé, no hace falta pedir' : 'Guardar la respuesta') + '</button>';
    cargar(HRc()); leerNota(); pintarFilas(); pintarSug(); pieRevision();
  }

  /* ── Sugerencias: de la nota escrita y de lo que se suele pedir. La foto no se «lee». ── */
  function raiz(w) { if (w.length <= 3) return w; w = w.replace(/(es|s)$/, ''); return w.length > 3 ? w.replace(/[aeo]$/, '') : w; }
  function porNota() {
    var notas = delPedido().map(function (x) { return x.nota; }).filter(Boolean); if (!notas.length) return [];
    var hay = {}; X().tokens(notas.join(' ')).forEach(function (t) { hay[raiz(t)] = 1; });
    var G = X().indice().filter(function (g) { return g.tokens.length && g.tokens.every(function (t) { return hay[raiz(t)]; }); });
    // «tomate cherry» le gana a «tomate»
    return G.filter(function (g) { return !G.some(function (o) { return o !== g && o.tokens.length > g.tokens.length && g.tokens.every(function (t) { return o.tokens.some(function (u) { return raiz(u) === raiz(t); }); }); }); }).slice(0, 8);
  }
  // si la nota traía cantidad («2 cajas de tomate»), se usa al escoger ese producto
  function leerNota() {
    R.nota = {};
    delPedido().forEach(function (x) {
      if (!x.nota) return;
      try { X().parse(x.nota, R.tienda).forEach(function (r) { if (r.group && r.explicit && r.branch === R.tienda) R.nota[r.group.key] = { qty: r.qty, unit: r.unit ? normUnit(r.unit) : null }; }); } catch (e) {}
    });
  }
  function suelen() {
    var por = {};
    Object.keys(H.m).forEach(function (k) {
      var o = H.m[k]; if (o.s !== R.tienda) return;
      var p = X().prod(o.prov, o.pid), g = p && X().grupo(p.name), u = g && usual(o.s, o.prov, o.pid);
      if (u && u.n >= 2 && (!por[g.key] || por[g.key].n < u.n)) por[g.key] = { g: g, n: u.n };
    });
    return Object.keys(por).map(function (k) { return por[k]; }).filter(function (v) { return !v.g.offers.some(function (o) { return cuanto(o.prov, o.prod.id) > 0; }); })
      .sort(function (a, b) { return b.n - a.n; }).map(function (v) { return v.g; }).slice(0, 8);
  }
  function chipsProd(L) { return '<div class="mch-par">' + L.map(function (g) { return '<button type="button" data-mch="poner" data-n="' + esc(g.name) + '">' + ic('mas', 16) + '<span>' + esc(g.name) + '</span></button>'; }).join('') + '</div>'; }
  function pintarSug() {
    if (!R || R.paso !== 1) return;
    var puesto = {}; R.filas.forEach(function (f) { puesto[f.g.key] = 1; });
    var libre = function (g) { return !puesto[g.key]; };
    var n = porNota().filter(libre), deNota = {}; n.forEach(function (g) { deNota[g.key] = 1; });
    var s = suelen().filter(function (g) { return libre(g) && !deNota[g.key]; });
    HRc().querySelector('.mch-sug').innerHTML = !n.length && !s.length ? '' : '<p class="mch-sug-t"><b>Sugerencias</b> La app no reconoce lo que sale en las fotos: miralas vos.</p>' +
      (n.length ? '<p class="mch-ayuda">Nombrados en la nota:</p>' + chipsProd(n) : '') +
      (s.length ? '<p class="mch-ayuda">' + NOMBRE[R.tienda] + ' suele pedirlos y hoy no están en el pedido:</p>' + chipsProd(s) : '');
  }
  function buscar(t) {
    var q = normalizeText(String(t || '')).trim(); if (q.length < 2) return [];
    var qt = X().tokens(q);
    return X().indice().map(function (g) { var n = qt.length ? X().puntaje(qt, g) : 0; if (g.key.indexOf(q) >= 0) n = Math.max(n, g.key.indexOf(q) === 0 ? 1.2 : .7); return { g: g, n: n }; })
      .filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8).map(function (x) { return x.g; });
  }

  /* ── Los renglones ── */
  function opc(v, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(v) + '</option>'; }
  function txtCambiar(f) { return (f.qty > 0 ? 'Cambiarlo a ' + num(f.qty) + ' ' + f.unit : 'Cambiarlo'); }
  function txtSumar(f) { return f.qty > 0 ? 'Sumar (quedan ' + num(cuanto(f.prov, f.pid) + f.qty) + ' ' + f.unit + ')' : 'Sumar'; }
  function avisoHay(f) {
    var hay = cuanto(f.prov, f.pid), o = otros(f);
    var demas = o.map(function (x) { return x.prov + ': ' + num(cuanto(x.prov, x.prod.id)) + ' ' + unidadHay(x.prov, x.prod.id); }).join(', ');
    var chip = function (m, t) { return '<button type="button" class="mch-chip" data-mch="modo" data-v="' + m + '" aria-pressed="' + (f.modo === m) + '"><span data-t="' + m + '">' + esc(t) + '</span></button>'; };
    if (hay > 0) return '<div class="mch-ojo"><p>Ya está en el pedido: <b>' + esc(num(hay) + ' ' + unidadHay(f.prov, f.pid)) + '</b>' + (demas ? ' (y con ' + esc(demas) + ')' : '') + '. ¿Qué hacemos?</p><div class="mch-chips">' +
      chip('cambiar', txtCambiar(f)) + (unidadHay(f.prov, f.pid) === f.unit ? chip('sumar', txtSumar(f)) : '') + '</div></div>';
    if (o.length) return '<div class="mch-ojo"><p>Ya está pedido con ' + esc(demas) + '. ¿Pedir también a ' + esc(f.prov) + '?</p><div class="mch-chips">' + chip('igual', 'Sí, pedir a los dos') + '</div></div>';
    return '';
  }
  function fila(f, i) {
    var prod = X().prod(f.prov, f.pid) || f.g.offers[0].prod, u = usual(R.tienda, f.prov, f.pid), U = unidades();
    return '<li class="mch-f" data-k="' + i + '"><div class="mch-cab"><span class="mch-emo pv-prod-e">' + esc(smartEmoji(prod)) + '</span><b class="pv-prod-n">' + esc(f.g.name) + '</b>' +
      '<button type="button" class="mch-x" data-mch="sacar" aria-label="Quitar ' + esc(f.g.name) + '">' + ic('cerrar', 20) + '</button></div>' +
      '<label class="mch-prov"><span>Proveedor</span><select data-mf="prov">' + f.g.offers.map(function (o) { return opc(o.prov, o.prov === f.prov); }).join('') + '</select></label>' +
      '<div class="mch-cant"><button type="button" data-mch="menos" aria-label="Menos">−</button><input type="text" inputmode="decimal" data-mf="qty" placeholder="0" aria-label="Cantidad de ' + esc(f.g.name) + '" value="' + (f.qty ? esc(num(f.qty)) : '') + '"><button type="button" data-mch="mas" aria-label="Más">+</button>' +
      '<select data-mf="unit" aria-label="Unidad">' + U.map(function (x) { return opc(x, x === f.unit); }).join('') + '</select></div>' +
      (u ? '<button type="button" class="mch-usual" data-mch="usual">Suele pedir ' + esc(num(u.q) + ' ' + u.u) + ' · usar</button>' : '') + avisoHay(f) + '</li>';
  }
  function pintarFilas() {
    if (!R || R.paso !== 1) return;
    HRc().querySelector('.mch-filas').innerHTML = R.filas.map(fila).join('');
  }
  function repintarFila(i) { var li = HRc().querySelector('.mch-f[data-k="' + i + '"]'); if (li) li.outerHTML = fila(R.filas[i], i); pieRevision(); }
  function pieRevision() {
    if (!R || R.paso !== 1) return;
    var b = R.h.pie.querySelector('[data-mch="resumen"]'); if (!b) return;
    var n = R.filas.length, sin = R.filas.some(function (f) { return !(f.qty > 0); }), duda = R.filas.some(necesitaEscoger);
    b.disabled = !n || sin || duda;
    b.textContent = !n ? 'Agregar al pedido' : sin ? 'Falta una cantidad' : duda ? 'Falta escoger qué hacer' : 'Agregar al pedido (' + n + ')';
  }
  function clicRevision(e) {
    var b = e.target.closest('[data-mch]'); if (!b || !R) return;
    var a = b.getAttribute('data-mch');
    if (a === 'grande') { if (falta(b)) return; visor(fotosDe().map(function (f) { return f.id; }), +b.getAttribute('data-i')); return; }
    if (a === 'poner') { var n = b.getAttribute('data-n'), q = HRc().querySelector('#mchBusca'); if (q) q.value = ''; HRc().querySelector('.mch-res').innerHTML = ''; anadir(n); return; }
    var li = b.closest('.mch-f'); if (!li) return;
    var i = +li.getAttribute('data-k'), f = R.filas[i];
    if (a === 'sacar') { R.filas.splice(i, 1); pintarFilas(); pintarSug(); pieRevision(); return; }
    if (a === 'mas' || a === 'menos') { f.qty = Math.max(0, +(f.qty + (a === 'mas' ? 1 : -1)).toFixed(2)); repintarFila(i); return; }
    if (a === 'modo') { f.modo = b.getAttribute('data-v'); repintarFila(i); return; }
    if (a === 'usual') { var u = usual(R.tienda, f.prov, f.pid); if (u) { f.qty = u.q; f.unit = u.u; f.uTocada = true; repintarFila(i); } }
  }
  function escribirRevision(e) {
    if (!R) return;
    var t = e.target;
    if (t.id === 'mchResp') { R.resp = t.value; R.respTocada = true; return; }
    if (t.id === 'mchBusca') {
      var L = buscar(t.value);
      HRc().querySelector('.mch-res').innerHTML = L.length ? chipsProd(L) : t.value.trim().length > 1 ? '<p class="mch-ayuda">No está en el catálogo. Se puede crear en Inventario, en Productos y precios.</p>' : '';
      return;
    }
    var li = t.closest('.mch-f'); if (!li || t.getAttribute('data-mf') !== 'qty') return;
    // mientras se escribe no se redibuja el renglón: se cambiaría el botón justo cuando se va a tocar
    var f = R.filas[+li.getAttribute('data-k')]; f.qty = leeNum(t.value);
    var c = li.querySelector('[data-t="cambiar"]'), s = li.querySelector('[data-t="sumar"]');
    if (c) c.textContent = txtCambiar(f); if (s) s.textContent = txtSumar(f);
    pieRevision();
  }
  function cambiarRevision(e) {
    if (!R) return;
    var t = e.target, li = t.closest('.mch-f'), k = t.getAttribute('data-mf'); if (!li || !k) return;
    var i = +li.getAttribute('data-k'), f = R.filas[i];
    if (k === 'unit') { f.unit = t.value; f.uTocada = true; repintarFila(i); }
    if (k === 'prov') {
      var o = f.g.offers.filter(function (x) { return x.prov === t.value; })[0]; if (!o) return;
      f.prov = o.prov; f.pid = o.prod.id; f.modo = null; if (!f.uTocada) f.unit = unidadInicial(o, null); repintarFila(i);
    }
  }

  /* ── Resumen y confirmar: recién aquí se toca el pedido ── */
  function resumen() {
    if (!R.filas.length || R.filas.some(function (f) { return !(f.qty > 0) || necesitaEscoger(f); })) { pieRevision(); return; }
    R.paso = 2;
    R.vistos = R.filas.map(function (f) { return cuanto(f.prov, f.pid); });
    HRc().innerHTML = '<h3>Vas a agregar al pedido de ' + NOMBRE[R.tienda] + '</h3><ul class="mch-resumen">' + R.filas.map(function (f, i) {
      var hay = R.vistos[i];
      return '<li><b>' + esc(f.g.name) + '</b><strong>' + esc(num(final(f)) + ' ' + f.unit) + '</strong><small>' + esc(f.prov) +
        (hay > 0 ? esc(' · ' + (f.modo === 'sumar' ? 'había ' + num(hay) + ' y se suman ' + num(f.qty) : 'antes había ' + num(hay) + ' ' + unidadHay(f.prov, f.pid))) : '') + '</small></li>';
    }).join('') + '</ul><p class="mch-ayuda">Queda en el pedido normal de Inventario. Se manda desde «Ambos», como siempre.</p>';
    R.h.pie.innerHTML = '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-mch="confirmar">Sí, agregar al pedido</button><button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-mch="volver">Volver a cambiar</button>';
    HRc().scrollTop = 0;
  }
  function confirmar() {
    var yo = R; if (!yo || yo.ocupado) return;
    yo.ocupado = true;
    [].forEach.call(yo.h.pie.querySelectorAll('button'), function (b) { b.disabled = true; });
    yo.h.pie.querySelector('[data-mch="confirmar"]').textContent = 'Agregando…';
    var parar = function (t) { if (R !== yo) return; yo.ocupado = false; if (t) aviso(t, { tipo: 'info', ms: 7000 }); paso1(); };
    // se mira la nube un momento: otra persona pudo pedir ya de estas mismas fotos
    Promise.race([M().traer(true), new Promise(function (ok) { setTimeout(ok, 2500); })]).then(function () {
      if (R !== yo) return;
      var otro = delPedido().filter(function (x) { return x.estado === 'en-pedido' && yo.yaEn.indexOf(x.id) < 0; })[0];
      if (!otro) return true;
      return UI().confirmar({ titulo: 'Ya pidieron de estas fotos', texto: (otro.revisoPor || 'Otra persona') + ' ya agregó productos al pedido con estas fotos. ¿Agregar lo tuyo también?', si: 'Sí, agregar', no: 'Revisar' })
        .then(function (v) { if (!v) { yo.yaEn.push(otro.id); parar(''); } return v; });
    }).then(function (sigue) {
      if (!sigue || R !== yo) return;
      var s = yo.tienda, c = ctx();
      if (c !== 'both' && c !== s) return parar('Cambiaste de tienda: no se agregó nada.');
      if (d.body.classList.contains('pd-viendo')) return parar('Estás viendo un pedido guardado. Volvé al de hoy y probá otra vez.');
      if (yo.filas.some(function (f, i) { return !X().prod(f.prov, f.pid) || cuanto(f.prov, f.pid) !== yo.vistos[i] || necesitaEscoger(f); })) return parar('El pedido cambió mientras tanto. Revisalo otra vez.');
      var ahora = new Date().toISOString(), por = quien(), dec = [], mal = [];
      yo.filas.forEach(function (f) {
        var q = final(f);
        X().poner(f.prov, f.pid, s, q, f.unit);
        if (cuanto(f.prov, f.pid) === q) dec.push({ prov: f.prov, pid: f.pid, t: f.g.name, q: q, u: f.unit, por: por, at: ahora }); else mal.push(f.g.name);
      });
      persist(); if (window.xpRefresh) window.xpRefresh();
      var marcada = !dec.length || M().revisar(yo.ids, { estado: 'en-pedido', por: por, decisiones: dec, respuesta: yo.respTocada ? yo.resp : undefined });
      yo.h.cerrar(); V.sel = {}; luego();
      if (mal.length) { aviso('No se pudo agregar: ' + mal.join(', ') + '. Agregalo desde Inventario.', { tipo: 'error', ms: 10000 }); return; }
      aviso(plural(dec.length, 'producto quedó', 'productos quedaron') + ' en el pedido de ' + NOMBRE[s] + '.' + (marcada ? '' : ' Las fotos no se pudieron marcar.'),
        { ms: 8000, textoDeshacer: 'Ver el pedido', deshacer: function () { if (HB) HB.cerrar(); switchView('pedido'); } });
    }).catch(function (e) { console.warn('[fotos para revisar]', e); parar('No se pudo agregar. Probá otra vez.'); });
  }
  function noPedir() {
    var yo = R; if (!yo || yo.ocupado) return;
    var pend = delPedido().filter(function (x) { return x.estado === 'por-revisar'; }).map(function (x) { return x.id; });
    var seguir = function () {
      if (R !== yo) return;
      var c = { estado: 'revisada', respuesta: yo.respTocada ? yo.resp : undefined };
      if (pend.length) c.por = quien();
      if (!pend.length && !yo.respTocada) { yo.h.cerrar(); return; }
      if (!M().revisar(yo.ids, c)) { aviso('Este teléfono no pudo guardarlo. Probá otra vez.', { tipo: 'error' }); return; }
      yo.h.cerrar(); V.sel = {}; luego();
      if (pend.length) aviso('Marcadas como revisadas.', { deshacer: function () { M().revisar(pend, { estado: 'por-revisar' }); luego(); } });
      else aviso('Respuesta guardada.');
    };
    if (!yo.filas.length) return seguir();
    UI().confirmar({ titulo: '¿No pedir nada?', texto: 'Lo que anotaste no se va a agregar al pedido.', si: 'Sí, no pedir', no: 'Volver' }).then(function (v) { if (v) seguir(); });
  }

  /* ═══ Al día ═══ */
  var pend = false;
  function pintar() { ponerTarjetas(); pintarSolo(); if (HM) pintarEnviados(); if (HB) pintarBandeja(); }
  function luego() { if (pend) return; pend = true; setTimeout(function () { pend = false; pintar(); }, 100); }
  ['aramo-mercaderia', 'aramo-fotos', 'online', 'offline', 'aramo-entro'].forEach(function (n) { window.addEventListener(n, luego); });
  C.listo(function () {
    pintar();
    if (window.AramoPerfil) window.AramoPerfil.alCambiar(function () { if (!puede('revisar-fotos') && HB) HB.cerrar(); luego(); });
    [400, 1500].forEach(function (ms) { setTimeout(pintar, ms); });
    if (F()) F().lista().then(luego);   // el estado de las fotos de este teléfono se conoce un momento después
    new MutationObserver(luego).observe(d.body, { attributes: true, attributeFilter: ['data-order-scope'] });
    // al entrar a Inventario se pregunta de una vez: si no, la tarjeta dice «Nada pendiente» hasta 20 segundos
    ['view-proveedores', 'view-pedido'].forEach(function (id) {
      var v = d.getElementById(id), antes = false; if (!v) return;
      new MutationObserver(function () { var a = v.classList.contains('active'); if (a && !antes && M()) M().traer(); antes = a; }).observe(v, { attributes: true, attributeFilter: ['class'] });
    });
  });

  window.CalmaMercaderia = { mandar: mandar, bandeja: bandeja };
})();
