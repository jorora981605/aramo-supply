// calma-inicio.js — «Calma» · Inicio, selector de tienda y Ajustes (APP.html).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (todo desde aquí: no se toca ningún archivo que ya existía):
//   1 · El Inicio: reemplaza el dibujo de la portada (AramoPortadas.pintar) por el de Calma: saludo, la pieza «Hoy»
//       (pedidos nuevos → «Atender»; si no → «Todo al día» con 3 datos) y las puertas como cuadros con su dato.
//       Los datos salen de lo que puerta.js ya calcula (datosPuerta): aquí no se calcula nada nuevo.
//   2 · La foto de arranque (#puFoto): con Calma se guarda como portada «7» (la 6 es la de siempre) para que
//       nunca aparezca una portada con el otro estilo; este archivo la pinta apenas carga.
//   3 · Ajustes: lista corta (Este equipo · La tienda · Más ajustes), el renglón «Pantalla», cada formulario en tarjetas.
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C) return;
  var VERSION = 7;                      // la portada de Calma (la 6 es la de siempre; con Calma apagado no existe)
  var esc = C.esc;
  function lee(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }

  /* ─────────────────────────────────────────────────────────────────────────────
     2 · FOTO DE ARRANQUE. Corre en cuanto carga este archivo (antes que puerta.js).
     El script de APP.html solo pinta fotos con v:6. Con Calma:
       · una foto vieja (v:6) se quita: tiene el otro estilo;
       · una foto de Calma (v:7: puerta.js guarda el número que devuelve pintar) se pinta aquí.
     ───────────────────────────────────────────────────────────────────────────── */
  (function foto() {
    try {
      var pf = d.getElementById('puFoto'), f = null;
      try { f = JSON.parse(lee('aramo_portada_foto') || 'null'); } catch (e) {}
      var entra = !location.hash && !/[?&](pos|portada)=/.test(location.search) && sessionStorage.getItem('aramo_local_sesion');
      if (pf) {
        pf.remove();
        addEventListener('load', function () { if (!d.querySelector('.pu.open,.mo.open')) d.body.classList.remove('pu-lock'); });
        if (!(f && f.v === VERSION)) return;
      }
      if (!entra || !f || f.v !== VERSION || !f.html) return;
      var t = lee('aramo_theme') || 'light';
      if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      d.documentElement.dataset.theme = t;
      d.body.insertAdjacentHTML('afterbegin', '<div class="pu open" id="puFoto" data-portada="' + VERSION + '" aria-hidden="true"><div class="' + f.cls + '">' + f.html + '</div></div>');
      d.body.classList.add('pu-lock');
      d.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('#puFoto [data-pu]');
        if (b) { window.__puPend = b.getAttribute('data-pu'); b.classList.add('po-esperando'); }
      }, true);
      addEventListener('load', function () {
        var e = d.getElementById('puFoto');
        if (e) { e.remove(); if (!d.querySelector('.pu.open,.mo.open')) d.body.classList.remove('pu-lock'); }
      });
    } catch (e) {}
  })();

  /* ─────────────────────────────────────────────────────────────────────────────
     1 · EL INICIO
     ───────────────────────────────────────────────────────────────────────────── */
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  function num(s) { var m = String(s == null ? '' : s).match(/\d+/); return m ? +m[0] : 0; }

  // Un cuadro (puerta) con su dato
  function puerta(o) {
    return '<button type="button" class="po6-door cai-puerta ca-t-' + o.tono + (o.fotos ? '' : ' cai-puerta--deco') + (o.clase ? ' ' + o.clase : '') + '" data-pu="' + o.k + '" aria-label="' + esc(o.aria) + '" style="--cai-i:var(--ca-i-' + o.i + ')"' + (o.oculta ? ' hidden' : '') + '>' +
      '<span class="cai-puerta-ico ca-ico">' + ic(o.i, 24) + '</span>' +
      (o.tecla ? '<kbd aria-hidden="true">' + o.tecla + '</kbd>' : '') +
      '<span class="cai-puerta-tx">' + (o.kicker ? '<small class="cai-kicker">' + o.kicker + '</small>' : '') + '<b class="cai-nom">' + esc(o.n) + '</b>' + o.dato + '</span>' +
      (o.fotos ? '<span class="cai-fotos" aria-hidden="true">' + o.fotos.map(function (f) { return '<img src="fotos/' + f + '.webp" alt="" width="64" height="64" decoding="async">'; }).join('') + '</span>' : '') +
      (o.flecha ? '<span class="cai-ir" aria-hidden="true">' + ic('siguiente', 18) + '</span>' : '') +
      '</button>';
  }
  var pastilla = function (tono, icono, txt) { return '<span class="cai-pastilla cai-pastilla--' + tono + '">' + (icono ? ic(icono, 16) : '') + esc(txt) + '</span>'; };

  function armar(D) {
    var t = D.t || {}, s = D.s || {}, caja = D.caja || {};
    var zona = String((D.p6 && D.p6.sub) || '').replace(/^Caja de /, '') || 'tu tienda';
    var nuevos = +t.nuevos || 0, activos = +t.activos || 0;
    var porEnviar = num(s.alerta), prods = +s.prods || 0;
    var cajaTxt = caja.total || '₡0';

    /* La pieza «Hoy» */
    var hoy;
    if (nuevos > 0) {
      var resto = activos - nuevos;
      hoy = '<section class="cai-heroe ca-heroe cai-heroe--nuevo" aria-label="Hoy">' +
        '<p class="ca-sobre"><i class="cai-pulso"></i>Hoy · ' + esc(zona) + '</p>' +
        '<p class="cai-cifra"><b>' + nuevos + '</b><span>' + (nuevos === 1 ? 'pedido nuevo' : 'pedidos nuevos') + '</span></p>' +
        '<p class="ca-heroe-txt">' + (nuevos === 1 ? 'Un cliente está esperando.' : 'Hay ' + nuevos + ' clientes esperando.') + (resto > 0 ? ' ' + resto + ' más en curso.' : '') + '</p>' +
        '<button type="button" class="cai-atender" data-pu="mostrador"><span>Atender</span>' + ic('flecha', 22) + '</button>' +
        '</section>';
    } else {
      hoy = '<section class="cai-heroe ca-heroe cai-heroe--dia" aria-label="Hoy">' +
        '<span class="cai-ok" aria-hidden="true">' + ic('ok', 28) + '</span>' +
        '<div class="cai-dia-tx"><p class="ca-sobre">Hoy · ' + esc(zona) + '</p>' +
        '<h2 class="ca-heroe-tit">Todo al día</h2>' +
        '<p class="ca-heroe-txt">' + (activos > 0 ? 'Ningún pedido nuevo. ' + plural(activos, 'va en curso', 'van en curso') + '.' : 'Sin pedidos de clientes.') + '</p></div>' +
        '</section>';
    }

    /* Las puertas */
    var dInv = '<span class="cai-dato"><strong>' + (prods ? plural(prods, 'producto', 'productos') : 'Pedido vacío') + '</strong>' +
      (porEnviar > 0 ? pastilla('az', 'reloj', porEnviar + ' por enviar') : (prods ? pastilla('ok', 'ok', 'Enviado') : '')) + '</span>';
    var dFer = '<span class="cai-dato"><strong>' + (activos ? activos + ' en curso' : 'Sin pedidos') + '</strong>' + (+caja.n > 0 ? '<em>Caja web hoy ' + esc(cajaTxt) + '</em>' : '') + '</span>';
    var dPosC = '<span class="cai-dato"><em>Caja de ' + esc(zona) + '</em></span>';
    var dPosM = '<span class="cai-dato"><em>Cobrar rápido</em></span>';
    var dCtl = '<span class="cai-dato"><em>Cierres y gastos</em></span>';
    var puertas =
      puerta({ k: 'surtido', n: 'Inventario', tono: 'naranja', i: 'camion', tecla: '1', aria: '1 · Abrir Inventario', dato: dInv, fotos: ['tomate', 'zanahoria'] }) +
      puerta({ k: 'canasta', n: 'La Feria', tono: 'indigo', i: 'canasta', tecla: '2', aria: '2 · Abrir La Feria', dato: dFer, fotos: ['aguacate', 'banano'] }) +
      '<div class="po6-pos2 dos cai-pos2" data-pos2><p class="cai-sobre-pos">ARAMO POS</p>' +
      puerta({ k: 'pos-compu', n: 'Computadora', tono: 'grafito', i: 'pantalla', tecla: '3', aria: 'Abrir ARAMO POS computadora', dato: dPosC, clase: 'po6-door--pos' }) +
      puerta({ k: 'pos-celular', n: 'Celular', tono: 'grafito', i: 'telefono', aria: 'Abrir ARAMO POS celular', dato: dPosM, clase: 'po6-door--pos' }) +
      '</div>' +
      puerta({ k: 'control', n: 'Control', tono: 'azul', i: 'grafico', tecla: '4', aria: '4 · Abrir Control', dato: dCtl, clase: 'cai-puerta--ancha po6-door--control', oculta: true });

    var nums = '<section class="cai-nums" aria-label="Hoy en números"><p class="ca-sobre">Hoy en números</p><ul>' +
      '<li><span>Caja web hoy</span><b>' + esc(cajaTxt) + '</b></li>' +
      '<li><span>Pedidos en curso</span><b>' + activos + '</b></li>' +
      '<li><span>Productos por pedir</span><b>' + prods + '</b></li></ul></section>';

    var avisos = D.avisos6
      ? '<div class="cai-avisos" role="group" aria-label="Avisos"><span class="ca-ico ca-ico--suave ca-t-ambar">' + ic('aviso', 22) + '</span>' +
        '<span class="cai-avisos-t"><b>Activá los avisos</b><small>Oí cada pedido</small></span>' +
        '<button type="button" class="ui-btn ui-btn--s ui-btn--primario" data-pu="avisos-on">Activar</button>' +
        '<button type="button" class="ui-btn-ico" data-pu="avisos-cerrar" aria-label="Ahora no" title="Ahora no">' + ic('cerrar', 18) + '</button></div>'
      : '';

    return '<header class="po6-cab cai-cab">' +
      '<div class="cai-logo" aria-label="ARAMO">ARAMO' + ic('hoja', 16) + '</div>' +
      '<div class="cai-der">' + (D.tienda6 || '') + (window.CalmaCuenta ? window.CalmaCuenta.boton() : '') +
      '<button type="button" class="ca-redondo cai-ajustes" data-pu="ajustes-app" aria-label="Ajustes" title="Ajustes">' + ic('ajustes', 22) + '</button></div>' +
      '</header>' +
      '<div class="cai-cuerpo">' +
      '<div class="cai-hoy">' +
      '<div class="cai-saludo"><h1>' + esc(D.saludo) + '</h1><p><span>' + esc(D.fecha) + '</span>' +
      '<button type="button" class="cai-nube' + (D.nubeOn ? ' on' : '') + '" data-pu="compartir" data-nube title="Compartir La Feria"' + (D.nubeOn ? ' hidden' : '') + '><i></i>' + (D.nubeOn ? esc(D.nube) : 'Sin conexión') + '</button></p></div>' +
      hoy + avisos + nums + '</div>' +
      '<div class="cai-puertas">' + puertas + '</div>' +
      '</div>';
  }

  function pintar(root, D) {
    var html = armar(D);
    if (root.dataset.v !== String(VERSION) || !root.firstElementChild || root.__cai !== html) {
      root.dataset.v = String(VERSION); root.className = 'pu-in po cai';
      root.innerHTML = html; root.__cai = html;
    }
    var pu = d.getElementById('puerta'); if (pu) pu.setAttribute('data-portada', String(VERSION));
    return VERSION;
  }
  // portadas.js crea window.AramoPortadas MÁS TARDE que este archivo: se engancha justo cuando la asigna,
  // así la primera vez que puerta.js dibuja el Inicio ya sale el de Calma (sin pasar por el de siempre).
  function envolver(P) { if (P && typeof P.pintar === 'function' && !P.__calma) { P.__calma = true; P.pintar = pintar; } }
  (function () {
    var val = window.AramoPortadas;
    if (val) { envolver(val); return; }
    try {
      Object.defineProperty(window, 'AramoPortadas', { configurable: true, enumerable: true, get: function () { return val; }, set: function (v) { val = v; envolver(v); } });
    } catch (e) {}
  })();

  /* ─────────────────────────────────────────────────────────────────────────────
     3 · AJUSTES (hoja #moSheet). Se reacomoda lo que puerta.js ya dibujó: los nodos se MUEVEN (con sus
     escuchas y ids), no se recrean; así Guardar y los interruptores siguen siendo los de siempre.
     ───────────────────────────────────────────────────────────────────────────── */
  var TONOS = {};                       // un solo tono (gris) para los íconos de Ajustes: el color queda para tiendas y estados
  var masAbierto = false;
  function el(tag, cls, html) { var e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function lista(arr) { var l = el('div', 'ui-lista'); arr.forEach(function (x) { if (x) l.appendChild(x); }); return l; }
  function grupo(txt) { var h = el('h3', 'ui-grupo-tit'); h.textContent = txt; return h; }
  function conIcono(fila, tono) {
    if (!fila || fila.querySelector('.cai-fico')) return;
    var s = fila.firstElementChild;
    if (s && s.tagName.toLowerCase() === 'svg') {
      var w = el('span', 'cai-fico ca-ico ca-ico--suave ca-t-' + tono);
      fila.insertBefore(w, s); w.appendChild(s);
    }
  }

  // «Tienda de este equipo · Moravia»: el valor baja a un renglón debajo del título, así ningún título se parte
  function valorDebajo(fila) {
    if (!fila) return;
    var em = fila.querySelector(':scope > em'), tx = fila.querySelector(':scope > span:not(.cai-fico)');
    if (!em || !tx || tx.querySelector('.cai-val')) return;
    var v = el('small', 'cai-val'); v.textContent = em.textContent; tx.appendChild(v); em.remove();
  }
  function ajPrincipal(a) {
    var tit = a.querySelector('.aj6-tit'), grupos = a.querySelectorAll(':scope > .ui-grupo-tit'), ver = a.querySelector('.aj6-ver');
    var nomTienda = grupos[1] ? grupos[1].textContent : 'La tienda';
    var f = {}; a.querySelectorAll('[data-sec]').forEach(function (b) { f[b.getAttribute('data-sec')] = b; });
    var sw = a.querySelector('.aj6-fila-sw');
    Object.keys(f).forEach(function (k) { conIcono(f[k], TONOS[k] || 'grafito'); valorDebajo(f[k]); });
    conIcono(sw, 'grafito');
    var pan = el('button', 'ui-lista-fila', '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic('letra', 22) + '</span><span>Pantalla<small>Letra grande y diseño de la app</small></span>' + ic('siguiente', 20));
    pan.type = 'button'; pan.setAttribute('data-calma', 'pantalla');
    var zona = f.tienda && f.tienda.querySelector('em') ? f.tienda.querySelector('em').textContent : '';
    var sub = el('p', 'cai-aj-sub'); sub.textContent = zona ? 'Este equipo trabaja en ' + zona + '.' : '';
    // «Más ajustes»: una fila como las demás (ícono, nombre, qué trae y flecha), no un botón aparte
    var mas = el('button', 'ui-lista-fila cai-mas', '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic('mas', 22) + '</span><span>Más ajustes<small>Hojas, legales y avanzado</small></span>' + ic('bajar', 20));
    mas.type = 'button'; mas.setAttribute('aria-expanded', String(masAbierto)); mas.setAttribute('aria-controls', 'caiMas');
    var masL = lista([f.programa, sw, f.actualizar, f.legales, f.avanzado]); masL.id = 'caiMas'; masL.classList.add('cai-mas-lista'); masL.hidden = !masAbierto;
    mas.addEventListener('click', function () {
      masAbierto = !masAbierto; masL.hidden = !masAbierto; mas.setAttribute('aria-expanded', String(masAbierto));
      if (masAbierto) setTimeout(function () { try { masL.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 30);
    });
    var nodos = [tit, sub, grupo('Este equipo'), lista([window.CalmaCuenta ? window.CalmaCuenta.fila() : null, f.tienda, f.tema, f.avisos, pan, f.clave]), grupo(nomTienda), lista([f.contacto, f.horario, f.pagos, f.envio, f.compartir]), lista([mas]), masL, ver];
    a.replaceChildren.apply(a, nodos.filter(Boolean));
    a.setAttribute('data-cai', 'lista');
  }

  // Una sección de formulario: los campos se agrupan en tarjetas; «Guardar» queda al pie, siempre igual
  var CORTES = { ajFeriados: 'Días especiales', ajLink: 'Pago con tarjeta' };
  var PRIMERA = { ajAbre: 'Horario', ajSinpe: 'SINPE Móvil', ajEnvio: 'Cobro y zona', ajAct: 'Esta tienda', ajPriv: 'Textos para el cliente', ajNombre: 'Nombre y compartir', acSw: 'Entrada a la app' };
  function ajForm(a) {
    var c = a.querySelector('.aj6-campos'); a.setAttribute('data-cai', 'form');
    sinEmoji(a);
    // «Guardar ubicación»: un renglón y un pin de mapa (no el ícono de tienda)
    a.querySelectorAll('[data-mo="tienda-gps"]').forEach(function (b) {
      var txt = b.textContent.trim(), nuevo = /actualizar/i.test(txt) ? 'Actualizar ubicación' : 'Guardar ubicación aquí';
      b.innerHTML = ic('ubicacion', 20) + '<span>' + nuevo + '</span>'; b.title = txt;
    });
    // dos campos lado a lado solo si son cortos (números, horas, claves): los de texto largo van uno debajo del otro
    a.querySelectorAll('.aj6-dos').forEach(function (g) {
      if (g.querySelector('input.ui-campo-in[type="text"], textarea')) g.classList.add('cai-uno');
    });
    // «Descripción al compartir» es una frase larga: en una sola línea se corta. Pasa a caja de texto (mismo id y valor)
    var dsc = a.querySelector('input#ajShareDesc');
    if (dsc) {
      var ta = d.createElement('textarea'); ta.className = 'ui-campo-in aj6-area'; ta.id = dsc.id; ta.rows = 2; ta.value = dsc.value; ta.placeholder = dsc.placeholder || '';
      dsc.parentNode.replaceChild(ta, dsc);
    }
    // las cajas de texto crecen con lo que dicen: nunca una última línea cortada a la mitad
    a.querySelectorAll('textarea.ui-campo-in').forEach(function (t) {
      var crecer = function () { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
      t.addEventListener('input', crecer); requestAnimationFrame(crecer); setTimeout(crecer, 120);
    });
    if (!c || c.querySelector('.ui-opciones')) return;
    var hijos = [].slice.call(c.children), cards = [], cur = null, guardar = null;
    function nueva(titulo) {
      cur = el('section', 'cai-card'); cards.push(cur);
      if (titulo) { var h = el('h3', 'ui-grupo-tit cai-tit'); h.textContent = titulo; cur.appendChild(h); }
    }
    function tiene(nodo, mapa) { var r = null; Object.keys(mapa).forEach(function (id) { if (nodo.id === id || nodo.querySelector('#' + id)) r = mapa[id]; }); return r; }
    hijos.forEach(function (h) {
      if (h.classList.contains('aj6-guardar')) { guardar = h; return; }
      if (h.classList.contains('ui-grupo-tit')) { nueva(); h.classList.add('cai-tit'); cur.appendChild(h); return; }
      var corte = tiene(h, CORTES);
      if (corte && cur && cur.children.length) nueva(corte);
      else if (!cur) nueva(tiene(h, PRIMERA));
      cur.appendChild(h);
    });
    c.replaceChildren.apply(c, cards.concat(guardar ? [guardar] : []));
  }

  // Programa de hojas y Compartir La Feria: son de la hoja vieja (.mo-*). Se les da la barra «‹ Ajustes»,
  // se quitan los emojis de color y el texto técnico queda tras un toque.
  var EMOJI = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}]️?\s?/gu;
  function sinEmoji(raiz) {
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), n, L = [];
    while ((n = w.nextNode())) { EMOJI.lastIndex = 0; if (EMOJI.test(n.nodeValue)) L.push(n); }
    L.forEach(function (n) { EMOJI.lastIndex = 0; n.nodeValue = n.nodeValue.replace(EMOJI, ''); });
  }
  // De dónde se abrió «Programa de hojas»: de Ajustes (vuelve a Ajustes) o de la lista de clientes (vuelve a clientes)
  var origenPrograma = 'ajustes';
  d.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-mo="programa"],[data-mo="aj-sec"]');
    if (!t) return;
    if (t.getAttribute('data-mo') === 'programa') origenPrograma = 'clientes';
    else if (t.getAttribute('data-sec') === 'programa') origenPrograma = 'ajustes';
  }, true);
  function hojaVieja(sh) {
    var esProg = !!sh.querySelector('#lgAct'), esComp = !!sh.querySelector('.mo-qr, .mo-code');
    if (!esProg && !esComp) return;
    if (sh.querySelector('.cai-vuelta')) return;
    var x = sh.querySelector('.mo-x'), aClientes = esProg && origenPrograma === 'clientes';
    var b = el('button', 'aj6-volver cai-vuelta', ic('atras', 20) + (aClientes ? 'Clientes' : 'Ajustes'));
    b.type = 'button'; b.setAttribute('data-mo', aClientes ? 'clientes' : 'ajustes-app');
    sinEmoji(sh);
    // lo de adentro va en un rollo que se desplaza; la ✕ queda siempre a la vista
    var rollo = el('div', 'aj6 cai-rollo'); rollo.setAttribute('data-cai', 'viejo');
    var hijos = [].slice.call(sh.children).filter(function (n) { return n !== x && !n.classList.contains('mo-grip'); });
    var dentro = el('div', 'cai-rollo-in');
    rollo.appendChild(b); rollo.appendChild(dentro); hijos.forEach(function (n) { dentro.appendChild(n); });
    sh.appendChild(rollo);
    // «Volver a clientes» repetía la salida de arriba: queda solo la pastilla
    var volver = dentro.querySelector('button.mo-btn[data-mo="clientes"]'); if (esProg && volver) volver.remove();
    if (esComp) {
      var btns = dentro.querySelector('.mo-btns'), ver = dentro.querySelector('a.mo-btn.w');
      if (btns && ver) { btns.appendChild(ver); ver.removeAttribute('style'); ver.textContent = 'Ver como cliente'; }
    }
    if (esComp) {
      // «Pedidos por WhatsApp»: una línea clara; el detalle de la nube queda tras «Más información»
      var bw = [].slice.call(dentro.querySelectorAll('.mo-blk')).filter(function (b) { var h = b.querySelector('h4'); return h && /por WhatsApp/i.test(h.textContent); })[0];
      if (bw) {
        var dts = el('details', 'cai-tecnico', '<summary>Más información</summary>');
        [].slice.call(bw.querySelectorAll('.mo-s')).forEach(function (p) { dts.appendChild(p); });
        var l1 = el('p', 'mo-s', 'Los clientes te mandan el pedido por WhatsApp.');
        bw.appendChild(l1); bw.appendChild(dts);
      }
    }
    dentro.querySelectorAll('.mo-s').forEach(function (p) {
      if (/supabase\.com/i.test(p.textContent) && !p.closest('details')) {
        var dt = el('details', 'cai-tecnico', '<summary>Para quien arma el sistema</summary>');
        p.parentNode.insertBefore(dt, p); dt.appendChild(p);
      }
    });
  }

  // el aro de foco del selector de tienda solo se ve cuando se usa el teclado
  d.addEventListener('keydown', function (e) { if (e.key === 'Tab') d.documentElement.classList.add('cai-teclado'); }, true);
  d.addEventListener('pointerdown', function () { d.documentElement.classList.remove('cai-teclado'); }, true);

  // Los avisos que salen arriba (toast de puerta.js) llevaban un emoji de prefijo: con Calma van sin él
  var EMOJI_INICIO = /^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{21BB}]\uFE0F?\s*)+/u;
  C.listo(function () {
    try {
      var UI = window.AramoUI;
      if (UI && typeof UI.aviso === 'function' && !UI.aviso.__cai) {
        var avisoOriginal = UI.aviso;
        UI.aviso = function (m, opt) {
          var a = [].slice.call(arguments);
          if (opt && opt.id === 'moToast' && typeof m === 'string') a[0] = m.replace(EMOJI_INICIO, '');
          return avisoOriginal.apply(this, a);
        };
        UI.aviso.__cai = true;
      }
    } catch (e) {}
    var sh = d.getElementById('moSheet');
    if (!sh) return;
    var arreglar = function () {
      var a = sh.querySelector('.aj6:not([data-cai])');
      if (a) { if (a.querySelector(':scope > .ui-lista')) ajPrincipal(a); else ajForm(a); return; }
      hojaVieja(sh);
    };
    new MutationObserver(arreglar).observe(sh, { childList: true });
    arreglar();
  });
})();

/* ═════════════════════════════════════════════════════════════════════════════
   4 · LA CUENTA DE PERSONAL, A LA VISTA (bloque nuevo)
   El dueño pidió que el inicio de sesión se vea en el Inicio, junto a la tienda, y que al entrar se note quién entró.
   No se duplica nada de la lógica: la hoja es la de siempre (ACT.personal → pintarPersonal) y los botones siguen
   siendo data-mo="personal-entrar|personal-crear|personal-salir". Aquí solo:
     · el botón de cuenta del Inicio y la fila de Ajustes (window.CalmaCuenta.boton() / .fila(), usados al armar cada uno);
     · la hoja se acomoda en tres estados (sin sesión · sesión de personal · entró sin permiso) en cuanto se dibuja;
     · los errores de entrar quedan escritos en la hoja (se envuelve AramoNube.entrarCorreo / registrarCorreo: misma llamada);
     · el aviso «No se guardó en la nube: iniciá sesión de personal» trae un botón «Iniciar sesión».
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C) return;
  var esc = C.esc;
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }
  function nube() { return window.AramoNube || null; }
  function el(tag, cls, html) { var e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sheet() { return d.getElementById('moSheet'); }

  // Quién es el que está dentro: 'fuera' (sin sesión) · 'personal' (autorizado) · 'sinpermiso' (entró, pero la nube no lo autoriza)
  function estado() {
    var a = {};
    try { var n = nube(); a = (n && n.authEstado && n.authEstado()) || {}; } catch (e) {}
    var email = String(a.email || (a.user && a.user.email) || '');
    var nombre = email ? email.split('@')[0] : '';
    nombre = nombre ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : '';
    return { tipo: a.personal ? 'personal' : (a.verificado ? 'sinpermiso' : 'fuera'), email: email, nombre: nombre,
      inicial: (nombre.charAt(0) || '?').toUpperCase(), id: String((a.user && a.user.id) || '') };
  }
  function lineaEstado(s) { return s.tipo === 'personal' ? s.email : s.tipo === 'sinpermiso' ? 'Entró, falta el permiso' : 'Sin sesión'; }

  /* ── El botón del Inicio ── */
  function boton() {
    var s = estado();
    if (s.tipo === 'fuera') {
      return '<button type="button" class="cai-cuenta cai-cuenta--fuera" data-pu="personal" data-cai-cuenta="fuera" aria-label="Cuenta de personal: sin sesión. Tocá para entrar" title="Entrar con la cuenta de personal">' +
        '<i class="cai-cuenta-ico" aria-hidden="true">' + ic('persona', 20) + '</i><span class="cai-cuenta-tx">Entrar</span></button>';
    }
    var ok = s.tipo === 'personal';
    return '<button type="button" class="cai-cuenta cai-cuenta--' + (ok ? 'ok' : 'aviso') + '" data-pu="personal" data-cai-cuenta="' + s.tipo + '" aria-label="Cuenta de personal: ' + esc(s.nombre) +
      (ok ? '. Sesión activa' : '. Entró, pero todavía no tiene permiso de personal') + '" title="' + esc(s.email) + '">' +
      '<span class="cai-cuenta-av" aria-hidden="true">' + esc(s.inicial) + '<i class="cai-cuenta-punto"></i></span><span class="cai-cuenta-tx">' + esc(s.nombre) + '</span></button>';
  }
  /* ── La fila de Ajustes (primera de «Este equipo») ── */
  function fila() {
    var s = estado();
    var b = el('button', 'ui-lista-fila cai-cuenta-fila', '<span class="cai-fico ca-ico ca-ico--suave ca-t-morado">' + ic('persona', 22) + '</span>' +
      '<span>Cuenta de personal<small data-cai-cuenta-sub>' + esc(lineaEstado(s)) + '</small></span>' + ic('siguiente', 20));
    b.type = 'button'; b.setAttribute('data-mo', 'personal'); b.setAttribute('data-cai-cuenta-fila', s.tipo);
    return b;
  }
  // El Inicio y Ajustes cambian solos al entrar o salir (sin repintar todo): se cambian en su lugar
  function refrescar() {
    d.querySelectorAll('[data-cai-cuenta]').forEach(function (b) {
      var nuevo = el('div', '', boton()).firstElementChild;
      if (nuevo && nuevo.getAttribute('data-cai-cuenta') !== b.getAttribute('data-cai-cuenta')) b.replaceWith(nuevo);
    });
    var s = estado();
    d.querySelectorAll('[data-cai-cuenta-fila]').forEach(function (f) {
      f.setAttribute('data-cai-cuenta-fila', s.tipo);
      var t = f.querySelector('[data-cai-cuenta-sub]'); if (t) t.textContent = lineaEstado(s);
    });
  }
  window.CalmaCuenta = { boton: boton, fila: fila, estado: estado, refrescar: refrescar };

  /* ── Abrir la hoja de siempre desde cualquier lado (sin copiar su lógica: se toca su propio botón) ── */
  function abrirCuenta() {
    var sh = sheet(); if (!sh) return;
    var b = d.createElement('button'); b.type = 'button'; b.setAttribute('data-mo', 'personal'); b.hidden = true;
    sh.appendChild(b); b.click(); if (b.parentNode) b.remove();
  }

  /* ── Errores y avance escritos en la hoja ── */
  var pendiente = '';                                    // un mensaje que espera a que la hoja se vuelva a dibujar (p. ej. «cuenta creada»)
  function traducir(e) {
    var m = String((e && e.message) || e || '');
    if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos. Revisá y probá de nuevo.';
    if (/email not confirmed/i.test(m)) return 'Todavía falta confirmar el correo. Abrí el mensaje que te llegó.';
    if (/already registered|already been registered/i.test(m)) return 'Ese correo ya tiene cuenta. Tocá «Iniciar sesión».';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Hubo muchos intentos. Esperá un ratito y probá otra vez.';
    if (/failed to fetch|networkerror|load failed|network|no respondi|todav.a no est. disponible|sin librer/i.test(m)) return 'No se pudo hablar con la nube. Revisá el internet y probá de nuevo.';
    return m || 'No se pudo. Probá de nuevo.';
  }
  function ponerError(m) {
    var sh = sheet(), e = sh && sh.querySelector('.cc-error');
    if (!e) return;
    e.textContent = m; e.hidden = !m;
    if (m) { try { e.scrollIntoView({ block: 'nearest' }); } catch (x) {} }
  }
  var ETQ = { 'personal-entrar': ['Entrando…', 'Iniciar sesión'], 'personal-crear': ['Creando…', 'Crear cuenta'], 'personal-salir': ['Saliendo…', 'Cerrar sesión'] };
  function ocupar(hook, si) {
    var sh = sheet(); if (!sh) return;
    sh.querySelectorAll('.cc [data-mo="personal-entrar"],.cc [data-mo="personal-crear"],.cc [data-mo="personal-salir"],.cc [data-mo="copiar"]').forEach(function (b) {
      b.disabled = !!si; b.setAttribute('aria-busy', si ? 'true' : 'false');
      if (b.getAttribute('data-mo') === hook) { var t = b.querySelector('span'); if (t && ETQ[hook]) t.textContent = ETQ[hook][si ? 0 : 1]; }
    });
  }
  function envolverNube() {
    var n = nube(); if (!n || n.__cc) return; n.__cc = true;
    [['entrarCorreo', 'personal-entrar'], ['registrarCorreo', 'personal-crear'], ['salir', 'personal-salir']].forEach(function (p) {
      var f = n[p[0]]; if (typeof f !== 'function') return;
      n[p[0]] = function () {
        var args = arguments; ocupar(p[1], true); ponerError(''); pendiente = '';
        return Promise.resolve().then(function () { return f.apply(n, args); }).then(function (r) {
          ocupar(p[1], false);
          if (p[0] === 'registrarCorreo') pendiente = r && r.confirmacion ? 'Cuenta creada. Confirmá el correo que te mandamos y después iniciá sesión.' : 'Cuenta creada. Falta que alguien la autorice como personal.';
          return r;
        }, function (e) {
          ocupar(p[1], false);
          var m = traducir(e); ponerError(m);
          throw new Error(m);
        });
      };
    });
  }

  /* ── La hoja «Cuenta de personal» en tres estados ── */
  function campo(rotulo, input, extra) {
    var l = el('label', 'cc-campo'), t = el('span', 'cc-campo-et'); t.textContent = rotulo;
    var caja = el('div', 'cc-campo-caja'); caja.appendChild(input); if (extra) caja.appendChild(extra);
    l.appendChild(t); l.appendChild(caja); return l;
  }
  function errorVacio() { var p = el('p', 'cc-error'); p.setAttribute('role', 'alert'); p.hidden = true; return p; }
  function armarHoja(sh) {
    var s = estado(), email = sh.querySelector('#stEmail'), pass = sh.querySelector('#stPass');
    var guarda = [].slice.call(sh.children).filter(function (n) { return n.classList.contains('mo-grip') || n.classList.contains('mo-x'); });
    var cc = el('div', 'cc'), pie = el('div', 'ca-fijo cc-pie'), msg = pendiente; pendiente = '';
    cc.setAttribute('data-estado', s.tipo);
    var tono = s.tipo === 'sinpermiso' ? 'ambar' : s.tipo === 'personal' ? 'verde' : 'morado';
    var sub = s.tipo === 'fuera' ? 'Entrá con tu cuenta para que lo que cambiés se guarde en la nube.'
      : s.tipo === 'personal' ? 'Lo que cambiés en este aparato se guarda en la nube.' : '';
    cc.innerHTML = '<div class="cc-cab ca-t-' + tono + '"><span class="cc-cab-ico ca-ico ca-ico--suave">' + ic(s.tipo === 'sinpermiso' ? 'candado' : 'persona', 24) + '</span>' +
      '<div><h2 class="cc-tit">Cuenta de personal</h2>' + (sub ? '<p class="cc-sub">' + sub + '</p>' : '') + '</div></div>';

    if (s.tipo === 'fuera') {
      var form = el('div', 'cc-form');
      if (!email) { email = el('input'); email.id = 'stEmail'; email.type = 'email'; email.autocomplete = 'email'; email.placeholder = 'taller@correo.com'; }
      if (!pass) { pass = el('input'); pass.id = 'stPass'; pass.type = 'password'; pass.autocomplete = 'current-password'; pass.placeholder = 'Mínimo 8 caracteres'; }
      email.classList.add('cc-in'); pass.classList.add('cc-in'); pass.type = 'password';
      var ver = el('button', 'cc-ver', ic('ojo', 22)); ver.type = 'button'; ver.setAttribute('aria-label', 'Mostrar la contraseña'); ver.setAttribute('aria-pressed', 'false');
      ver.addEventListener('click', function () { var v = pass.type === 'password'; pass.type = v ? 'text' : 'password'; ver.setAttribute('aria-pressed', String(v)); ver.setAttribute('aria-label', v ? 'Esconder la contraseña' : 'Mostrar la contraseña'); });
      form.appendChild(campo('Correo', email)); form.appendChild(campo('Contraseña', pass, ver));
      cc.appendChild(form);
      var ey = function () { ponerError(''); };
      email.addEventListener('input', ey); pass.addEventListener('input', ey);
      pass.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = sh.querySelector('.cc [data-mo="personal-entrar"]'); if (b) b.click(); } });
      cc.appendChild(errorVacio());
      if (msg) cc.appendChild(el('p', 'cc-aviso', ic('ok', 20) + '<span>' + esc(msg) + '</span>'));
      pie.innerHTML = '<button type="button" class="cc-btn" data-mo="personal-entrar"><span>Iniciar sesión</span></button>' +
        '<div class="cc-q"><span>¿Primera vez?</span><button type="button" class="cc-btn-q" data-mo="personal-crear"><span>Crear cuenta</span></button></div>';
    } else if (s.tipo === 'personal') {
      cc.insertAdjacentHTML('beforeend', '<div class="cc-perfil"><span class="cc-av" aria-hidden="true">' + esc(s.inicial) + '<i class="cc-punto"></i></span>' +
        '<div class="cc-perfil-tx"><b>' + esc(s.nombre) + '</b><span>' + esc(s.email) + '</span><em><i class="cc-punto-s"></i>Sesión de personal activa</em></div></div>');
      cc.appendChild(errorVacio());
      pie.innerHTML = '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button>';
    } else {
      cc.insertAdjacentHTML('beforeend', '<div class="cc-alerta" role="status"><span aria-hidden="true">' + ic('alerta', 22) + '</span>' +
        '<p>Entraste como <b>' + esc(s.email) + '</b>, pero esta cuenta todavía no tiene permiso de personal.</p></div>' +
        '<p class="cc-sub cc-sub--cod">Pasale este código a quien administra ARAMO para que la autorice:</p>' +
        '<div class="cc-codigo"><code>' + esc(s.id) + '</code></div>' +
        '<details class="cc-tec"><summary>Para quien configura</summary><p>Agregá este código a <code>public.aramo_staff</code> en Supabase y después tocá «Revisar de nuevo».</p></details>');
      if (msg) cc.appendChild(el('p', 'cc-aviso', ic('alerta', 20) + '<span>' + esc(msg) + '</span>'));
      cc.appendChild(errorVacio());
      pie.innerHTML = '<button type="button" class="cc-btn" data-mo="copiar" data-v="' + esc(s.id) + '">' + ic('copiar', 20) + '<span>Copiar el código</span></button>' +
        '<div class="cc-dos"><button type="button" class="cc-btn cc-btn--2" data-cc="revisar">' + ic('actualizar', 20) + '<span>Revisar de nuevo</span></button>' +
        '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button></div>';
    }
    sh.replaceChildren.apply(sh, guarda.concat([cc, pie]));
  }
  // «Revisar de nuevo»: vuelve a preguntarle a la nube si ya la autorizaron
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cc="revisar"]'); if (!b || b.disabled) return;
    e.preventDefault(); b.disabled = true; var t = b.querySelector('span'); if (t) t.textContent = 'Revisando…';
    var n = nube(), p = n && n.actualizarCuenta ? Promise.resolve(n.actualizarCuenta()) : Promise.resolve();
    p.catch(function () {}).then(function () {
      refrescar();
      if (estado().tipo === 'sinpermiso') pendiente = 'Todavía no la autorizaron. Probá de nuevo cuando lo hagan.';
      abrirCuenta();
    });
  }, true);
  // «Copiar el código»: el aviso de arriba se va; el botón queda diciéndolo
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.cc [data-mo="copiar"]'); if (!b) return;
    var t = b.querySelector('span'); if (!t) return;
    t.textContent = 'Código copiado'; clearTimeout(b.__t); b.__t = setTimeout(function () { t.textContent = 'Copiar el código'; }, 2200);
  }, true);

  C.listo(function () {
    envolverNube();
    var sh = sheet(); if (!sh) return;
    var hacer = function () { if (sh.querySelector('[data-mo="personal-entrar"],[data-mo="personal-salir"]') && !sh.querySelector(':scope > .cc')) armarHoja(sh); };
    new MutationObserver(hacer).observe(sh, { childList: true });
    hacer();
    var n = nube();
    if (n && n.on) n.on(function (tipo) { if (tipo === 'auth') refrescar(); });
    // el aviso de Ajustes sin sesión trae su botón
    try {
      var UI = window.AramoUI;
      if (UI && typeof UI.aviso === 'function' && !UI.aviso.__cc) {
        var previo = UI.aviso;
        UI.aviso = function (m, opt) {
          var a = [].slice.call(arguments);
          if (opt && opt.id === 'moToast' && typeof m === 'string' && /inici. sesi.n de personal/i.test(m)) {
            a[0] = 'No se guardó en la nube. Falta iniciar sesión de personal.';
            a[1] = Object.assign({}, opt, { deshacer: abrirCuenta, textoDeshacer: 'Iniciar sesión', ms: 9000 });
          }
          return previo.apply(this, a);
        };
        UI.aviso.__cc = true;
      }
    } catch (e) {}
  });
})();
