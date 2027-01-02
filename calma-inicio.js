// calma-inicio.js — «Calma» · Inicio, selector de tienda y Ajustes (APP.html).
// Solo se carga con el interruptor prendido, en: APP.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (todo desde aquí: no se toca ningún archivo que ya existía):
//   1 · El Inicio: reemplaza el dibujo de la portada (AramoPortadas.pintar) por el de Calma: arriba el nombre con la campana de
//       los avisos y los ajustes, debajo la tienda y quien entró (mismo tamaño), el saludo y las puertas como cuadros con su dato
//       (los pedidos nuevos son una ficha en las dos tarjetas de ARAMO POS: se atienden dentro del POS).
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
      var entra = !location.hash && !/[?&](pos|portada|solo)=/.test(location.search) && sessionStorage.getItem('aramo_local_sesion');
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

  /* La campana de los avisos (arriba, junto a los ajustes). Es el renglón «Activá los avisos» de antes hecho botón:
     prendida = el navegador dio permiso Y el sonido está prendido; tachada = apagados. La lógica es la de siempre (puerta.js):
     sin permiso → se pide el permiso del navegador (avisos-on); con permiso (o sin notificaciones en el aparato) → se prende o apaga el sonido (avisos-toggle). */
  function sonidoOn() { try { var r = JSON.parse(lee('aramo_receptor') || '{}'); return r.sonido !== false; } catch (e) { return true; } }
  function campana() {
    var n = window.AramoNube, sop = false, perm = 'default';
    try { sop = !!(n && n.avisos && n.avisos.soportado()); perm = sop ? n.avisos.permiso() : 'denied'; } catch (e) {}
    var on = (sop ? perm === 'granted' : true) && sonidoOn();
    var accion = sop && perm !== 'granted' ? 'avisos-on' : 'avisos-toggle';
    var nom = on ? 'Avisos de pedidos: prendidos. Tocá para apagarlos'
      : sop && perm === 'denied' ? 'Avisos de pedidos: apagados, el navegador los tiene bloqueados. Tocá para ver'
      : 'Avisos de pedidos: apagados. Tocá para prenderlos';
    return '<button type="button" class="ca-redondo cai-campana' + (on ? '' : ' off') + '" data-pu="' + accion + '" data-cai="campana" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + nom + '" title="' + (on ? 'Avisos prendidos' : 'Avisos apagados') + '">' + ic(on ? 'aviso' : 'avisoOff', 22) + '</button>';
  }

  function armar(D) {
    var t = D.t || {}, s = D.s || {}, caja = D.caja || {};
    var zona = String((D.p6 && D.p6.sub) || '').replace(/^Caja de /, '') || 'tu tienda';
    var nuevos = +t.nuevos || 0, activos = +t.activos || 0;
    var porEnviar = num(s.alerta), prods = +s.prods || 0;
    var cajaTxt = caja.total || '₡0';

    /* Los pedidos de clientes se atienden dentro de cada ARAMO POS (su «Pedidos»): aquí solo una ficha chica en esas dos tarjetas */
    var antes = +t.antes || 0, nuevosHoy = t.nuevosHoy == null ? nuevos : +t.nuevosHoy || 0;   // los de un día anterior van aparte, en la tarjeta roja
    var ficha = nuevosHoy > 0 ? '<span class="cai-ficha"><span>' + nuevosHoy + '<i> ' + (nuevosHoy === 1 ? 'pedido' : 'pedidos') + '</i> ' + (nuevosHoy === 1 ? 'nuevo' : 'nuevos') + '</span></span>' : '';
    var avisoNuevos = nuevosHoy > 0 ? ' · ' + plural(nuevosHoy, 'pedido nuevo', 'pedidos nuevos') : '';

    /* (dueño, 1 ene 2027) Las tarjetas rojas grandes se fueron: arriba, debajo del saludo, TRES cuadritos iguales y siempre en el mismo
       lugar —Pedidos, Cierre de compras y Cierre de caja—, cada uno con su número. Sin nada pendiente quedan tranquilos, sin número.
       Rojo = de otro día o urgente; los pedidos nuevos de hoy, en el tono de siempre. En la pantalla 1 no sale nada de esto. */
    var puede = function (q) { return !window.AramoPerfil || window.AramoPerfil.puede(q); };
    var empleado = !!(window.AramoPerfil && window.AramoPerfil.esEmpleado());
    var cuadro = function (o) {
      return '<button type="button" class="cai-cd' + (o.num ? ' hay ' + o.tono : '') + '" data-pu="' + o.k + '" data-cai="' + o.cai + '"' + (o.extra || '') + ' aria-label="' + esc(o.aria) + '">' +
        '<span class="cai-cd-i">' + ic(o.i, 22) + '</span><b>' + o.n + '</b>' + (o.num ? '<em aria-hidden="true">' + (o.num > 99 ? '99+' : o.num) + '</em>' : '') + '</button>';
    };
    /* los de un día anterior sin hacer + los nuevos de hoy: un pedido nunca se cuenta dos veces (nuevosHoy ya quita los de otro día) */
    var pedidos = antes + nuevosHoy;
    var pedAria = antes > 0 ? plural(antes, 'pedido', 'pedidos') + ' ' + (t.antesTit || 'de otros días') + ' sin hacer' + (nuevosHoy > 0 ? ' y ' + plural(nuevosHoy, 'nuevo de hoy', 'nuevos de hoy') : '')
      : nuevosHoy > 0 ? plural(nuevosHoy, 'pedido nuevo esperando', 'pedidos nuevos esperando') : '';
    var cs = s.cierres || [], cv = D.cajaVieja || null;
    var cuadros = cuadro({ k: 'mostrador', cai: 'pedidos', i: 'bolsa', n: 'Pedidos', num: pedidos, tono: antes > 0 ? 'rojo' : 'nuevo',
        aria: pedAria ? 'Pedidos: ' + pedAria + '. Tocá para atenderlos' : 'Pedidos: nada pendiente. Tocá para verlos' }) +
      (puede('cierre-compras') ? cuadro({ k: 'cierre-urgente', cai: 'cierre', i: 'recibo', n: 'Cierre de compras', num: cs.length, tono: 'rojo', extra: ' data-fecha="' + esc(cs.length ? cs[cs.length - 1].fecha : '') + '"',
        aria: cs.length ? 'Cierre de compras: ' + (cs.length === 1 ? 'falta el del pedido del ' + cs[0].txt : 'faltan ' + cs.length + ' cierres') + '. Tocá para hacerlo' : 'Cierre de compras: al día. Tocá para abrirlo' }) : '') +
      cuadro({ k: 'caja-vieja', cai: 'caja', i: 'efectivo', n: 'Cierre de caja', num: cv ? 1 : 0, tono: 'rojo',
        aria: cv ? 'Cierre de caja: la caja de ' + zona + ' quedó abierta desde el ' + cv.txt + '. Tocá para cerrarla' : 'Cierre de caja. Tocá para abrir la caja de ' + zona });
    var urgente = '<div class="cai-cuadros' + (puede('cierre-compras') ? '' : ' dos') + '" role="group" aria-label="Pendientes">' + cuadros + '</div>';

    /* Las puertas */
    var dInv = empleado ? '<span class="cai-dato"><strong>Mandar fotos</strong></span>'
      : '<span class="cai-dato"><strong>' + (prods ? plural(prods, 'producto', 'productos') : 'Pedido vacío') + '</strong>' +
      (porEnviar > 0 ? pastilla('az', 'reloj', porEnviar + ' por enviar') : (prods ? pastilla('ok', 'ok', 'Enviado') : '')) + '</span>';
    var dFer = '<span class="cai-dato"><strong>' + (activos ? activos + ' en curso' : 'Sin pedidos') + '</strong>' + (+caja.n > 0 ? '<em>Caja web hoy ' + esc(cajaTxt) + '</em>' : '') + '</span>';
    var dPosC = '<span class="cai-dato"><em>Caja de ' + esc(zona) + '</em>' + ficha + '</span>';
    var dPosM = '<span class="cai-dato"><em>Cobrar rápido</em>' + ficha + '</span>';
    var dCtl = '<span class="cai-dato"><em>Cierres y gastos</em></span>';
    var puertas =
      puerta({ k: 'surtido', n: 'Inventario', tono: 'naranja', i: 'camion', tecla: '1', aria: '1 · Abrir Inventario', dato: dInv, fotos: ['tomate', 'zanahoria'] }) +
      puerta({ k: 'canasta', n: 'La Feria', tono: 'indigo', i: 'canasta', tecla: '2', aria: '2 · Abrir La Feria', dato: dFer, fotos: ['aguacate', 'banano'] }) +
      /* Punto 105 (28 dic 2026): en las dos tiendas (puerta.js la destapa según el permiso). Desde el 1 ene 2027 va debajo de Inventario y La Feria */
      puerta({ k: 'compras-local', n: 'Compras del local', tono: 'verde', i: 'carrito', aria: 'Compras del local: ' + (window.CalmaCompras ? window.CalmaCompras.dato().txt : 'anotar una compra'), dato: '<span class="cai-dato"><em>' + esc(window.CalmaCompras ? window.CalmaCompras.dato().txt : 'Anotar una compra') + '</em></span>', clase: 'cai-puerta--ancha cai-puerta--compras', oculta: true }) +
      '<div class="po6-pos2 dos cai-pos2" data-pos2><p class="cai-sobre-pos">ARAMO POS</p>' +
      puerta({ k: 'pos-compu', n: 'Computadora', tono: 'grafito', i: 'pantalla', tecla: '3', aria: 'Abrir ARAMO POS computadora' + avisoNuevos, dato: dPosC, clase: 'po6-door--pos' }) +
      puerta({ k: 'pos-celular', n: 'Celular', tono: 'grafito', i: 'telefono', aria: 'Abrir ARAMO POS celular' + avisoNuevos, dato: dPosM, clase: 'po6-door--pos' }) +
      '</div>' +
      puerta({ k: 'control', n: 'Control', tono: 'azul', i: 'grafico', tecla: '4', aria: '4 · Abrir Control', dato: dCtl, clase: 'cai-puerta--ancha po6-door--control', oculta: true });

    var nums = '<section class="cai-nums" aria-label="Hoy en números"><p class="ca-sobre">Hoy en números</p><ul>' +
      '<li><span>Caja web hoy</span><b>' + esc(cajaTxt) + '</b></li>' +
      '<li><span>Pedidos en curso</span><b>' + activos + '</b></li>' +
      (empleado ? '' : '<li><span>Productos por pedir</span><b>' + prods + '</b></li>') + '</ul></section>';

    /* Arriba: renglón 1 = el nombre y, a la par, la campana de los avisos y los ajustes (dos botones redondos);
       renglón 2 = la tienda y quien entró (dos pastillas del MISMO tamaño). En compu todo va en un solo renglón. */
    return '<header class="po6-cab cai-cab">' +
      '<div class="cai-logo" aria-label="ARAMO">ARAMO' + ic('hoja', 16) + '</div>' +
      '<div class="cai-par">' + campana() +
      '<button type="button" class="ca-redondo cai-ajustes" data-pu="ajustes-app" aria-label="Ajustes" title="Ajustes">' + ic('ajustes', 22) + '</button></div>' +
      '<div class="cai-r2">' + (D.tienda6 || '') + (window.CalmaEntrada ? window.CalmaEntrada.pastilla() : '') + '</div>' +
      '</header>' +
      '<div class="cai-cuerpo">' +
      '<div class="cai-hoy">' +
      '<div class="cai-saludo"><h1>' + esc(D.saludo) + '</h1><p><span>' + esc(D.fecha) + '</span>' +
      '<button type="button" class="cai-nube' + (D.nubeOn ? ' on' : '') + '" data-pu="compartir" data-nube title="Compartir La Feria"' + (D.nubeOn ? ' hidden' : '') + '><i></i>' + (D.nubeOn ? esc(D.nube) : 'Sin conexión') + '</button></p></div>' +
      urgente + (window.CalmaAparato ? window.CalmaAparato.tira() : '') + nums + '</div>' +
      '<div class="cai-puertas">' + puertas + '</div>' +
      '</div>';
  }

  function pintar(root, D) {
    var html = armar(D);
    if (root.dataset.v !== String(VERSION) || !root.firstElementChild || root.__cai !== html) {
      // si el foco estaba en la campana (o en otro botón del Inicio), vuelve ahí: el repintado lo sacaría
      var af = d.activeElement, quien = af && root.contains(af) ? (af.getAttribute('data-cai') || af.getAttribute('data-pu')) : null;
      root.dataset.v = String(VERSION); root.className = 'pu-in po cai';
      root.innerHTML = html; root.__cai = html;
      if (quien) { var nf = root.querySelector('[data-cai="' + quien + '"],[data-pu="' + quien + '"]'); if (nf) { try { nf.focus({ preventScroll: true }); } catch (e) {} } }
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
  var abiertos = { tienda: false, equipo: false, mas: false };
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
    // con Calma la contraseña no se «activa»: siempre se pide, una por tienda
    var vc = f.clave && f.clave.querySelector('.cai-val'); if (vc) vc.textContent = 'Una por tienda, de 4 números';
    conIcono(sw, 'grafito');
    var pan = el('button', 'ui-lista-fila', '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic('letra', 22) + '</span><span>Pantalla<small>Letra grande y diseño de la app</small></span>' + ic('siguiente', 20));
    pan.type = 'button'; pan.setAttribute('data-calma', 'pantalla');
    var zona = f.tienda && f.tienda.querySelector('em') ? f.tienda.querySelector('em').textContent : '';
    var sub = el('p', 'cai-aj-sub'); sub.textContent = zona ? 'Este equipo trabaja en ' + zona + '.' : '';
    // (dueño, 24 dic 2026) la lista era larga: lo de todos los días queda a la vista y lo demás, en tres renglones que se abren
    function abre(k, ico, titulo, debajo, filas, falta) {
      var clase = k === 'mas' ? 'cai-mas' : 'cai-abre';
      var b = el('button', 'ui-lista-fila ' + clase, '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic(ico, 22) + '</span><span>' + esc(titulo) + '<small' + (falta ? ' class="cai-falta"' : '') + '>' + esc(debajo) + '</small></span>' + ic('bajar', 20));
      b.type = 'button'; b.setAttribute('aria-expanded', String(abiertos[k])); b.setAttribute('aria-controls', 'cai-' + k);
      var l = lista(filas); l.id = 'cai-' + k; l.classList.add('cai-mas-lista'); l.hidden = !abiertos[k];
      b.addEventListener('click', function () {
        abiertos[k] = !abiertos[k]; l.hidden = !abiertos[k]; b.setAttribute('aria-expanded', String(abiertos[k]));
        if (abiertos[k]) setTimeout(function () { try { l.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 30);
      });
      return [lista([b]), l];
    }
    function dice(k, re) { return !!(f[k] && re.test(f[k].textContent)); }
    var faltan = [dice('contacto', /Sin número/) && 'WhatsApp', dice('horario', /Sin horario/) && 'horario', dice('pagos', /Sin SINPE/) && 'SINPE'].filter(Boolean);
    var sinAvisos = dice('avisos', /Bloqueados|Apagados/);
    var nodos = [tit, sub, grupo('Pedidos de clientes'), lista([f.vitrina, f.clientes, f.recetario, f.caja]), grupo('Lo demás')]
      .concat(abre('tienda', 'tienda', nomTienda, faltan.length ? 'Falta: ' + faltan.join(', ') : 'WhatsApp, horario, pagos y envío', [f.contacto, f.horario, f.pagos, f.envio, f.compartir], faltan.length))
      .concat(abre('equipo', 'pantalla', 'Este equipo', sinAvisos ? 'Los avisos de pedidos están apagados' : 'Cuenta, avisos, tema y contraseña', [window.CalmaCuenta ? window.CalmaCuenta.fila() : null, f.tienda, f.tema, f.avisos, pan, f.clave, window.CalmaEntrada ? window.CalmaEntrada.filaPersonas() : null], sinAvisos))
      .concat(abre('mas', 'mas', 'Más ajustes', 'Hojas, legales, avanzado y reiniciar', [f.programa, sw, f.actualizar, f.legales, f.avanzado, f.prueba, f['reiniciar-ped']]))
      .concat([ver]);   // lo que salió de «Más» de Pedidos (22 dic 2026)
    a.replaceChildren.apply(a, nodos.filter(Boolean));
    a.setAttribute('data-cai', 'lista');
  }

  // Una sección de formulario: los campos se agrupan en tarjetas; «Guardar» queda al pie, siempre igual
  var CORTES = { ajFeriados: 'Días especiales', ajLink: 'Pago con tarjeta' };
  var PRIMERA = { ajAbre: 'Horario', ajSinpe: 'SINPE Móvil', ajEnvio: 'Cobro y zona', ajAct: 'Esta tienda', ajPriv: 'Textos para el cliente', ajNombre: 'Nombre y compartir', acSw: 'Entrada a la app' };
  function ajForm(a) {
    var c = a.querySelector('.aj6-campos'); a.setAttribute('data-cai', 'form');
    sinEmoji(a);
    // «Contraseña de entrada»: con Calma es una por tienda, de 4 números (la arma window.CalmaEntrada, más abajo)
    if (c && c.querySelector('#acActual') && window.CalmaEntrada) { window.CalmaEntrada.ajustes(c); return; }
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
      var crecer = function () { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };   // dentro de un renglón cerrado no mide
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
    ajSimple(c, cards, guardar);
  }

  // (dueño, 24 dic 2026) primero lo que casi siempre se toca; lo demás, en renglones cerrados. Los campos no cambian de id:
  // «Guardar» sigue guardando todo lo que está en la hoja, abierto o cerrado.
  function renglon(titulo, resumen, nodos, abierto, falta) {
    var dt = el('details', 'cai-card cai-pleg', '<summary><b>' + esc(titulo) + '</b><span' + (falta ? ' class="cai-falta"' : '') + '>' + esc(resumen) + '</span></summary><div class="cai-pleg-in"></div>');
    var dentro = dt.lastChild; nodos.forEach(function (n) { dentro.appendChild(n); });
    if (abierto) dt.open = true;
    dt.addEventListener('toggle', function () { if (dt.open) dt.querySelectorAll('textarea').forEach(function (t) { t.dispatchEvent(new Event('input')); }); });
    return dt;
  }
  function sinTitulo(card) { return [].slice.call(card.children).filter(function (n) { return !n.classList.contains('cai-tit'); }); }
  function plegarTarjeta(card, titulo, resumen, abierto, falta) {
    var dt = renglon(titulo, resumen, sinTitulo(card), abierto, falta); card.replaceWith(dt); return dt;
  }
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'], DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function diaTxt(iso) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso); if (!m) return iso;
    var x = new Date(+m[1], +m[2] - 1, +m[3]); return DIAS[x.getDay()] + ' ' + x.getDate() + ' ' + MESES[x.getMonth()] + ' ' + m[1];
  }
  function ajSimple(c, cards, guardar) {
    var card = function (id) { return cards.filter(function (s) { return s.querySelector('#' + id); })[0]; };
    var v = function (id) { var i = c.querySelector('#' + id); return i ? String(i.value || '').trim() : ''; };
    var miles = function (n) { return '₡' + (Math.round(+n || 0)).toLocaleString('es-CR'); };
    if (c.querySelector('#ajTarifa')) {                                 // Envío: la tarifa de Uber y las coordenadas casi nunca se tocan
      var tar = card('ajTarifa'), rep = card('ajRepMin'), ubi = card('ajLat');
      var apr = [].slice.call(c.querySelectorAll('.aj6-txt')).filter(function (p) { return /Uber(s)? real/.test(p.textContent); })[0];
      if (apr && tar) tar.appendChild(apr);
      if (rep && tar) c.insertBefore(rep, tar);
      if (tar) plegarTarjeta(tar, 'Tarifa de Uber', miles(v('ajTarifa')) + ' + ' + miles(v('ajKm')) + ' por km', false);
      if (ubi) {
        var h = ubi.querySelector('.cai-tit'), aprox = /aproximadas/i.test(ubi.textContent);
        plegarTarjeta(ubi, h ? h.textContent : 'Ubicación', aprox ? 'aproximada' : 'exacta', false, aprox);
      }
    }
    var fer = c.querySelector('#ajFeriados'), esp = c.querySelector('#ajEspecial');
    var dias = card('ajFeriados');
    if (fer && esp && dias) {                             // Horario: los días especiales se escogen en un calendario
      var lf = fer.closest('label'), le = esp.closest('label'), leido = el('p', 'aj6-txt cai-fechas');
      var lineas = function () { return esp.value.split('\n').filter(function (x) { return x.trim(); }); };
      var fechas = function () { return fer.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); };
      var resumen = function () {
        var nf = fechas().length, ne = lineas().length;
        return nf || ne ? [nf ? nf + (nf === 1 ? ' feriado' : ' feriados') : '', ne ? ne + (ne === 1 ? ' horario distinto' : ' horarios distintos') : ''].filter(Boolean).join(' · ') : 'ninguno';
      };
      var plegado = null;
      var decir = function () {                        // lo escrito, dicho como se habla
        var F = fechas(), E = lineas().map(function (x) { var p = x.split('|'); return diaTxt(p[0].trim()) + ' ' + String(p[1] || '').trim(); });
        leido.textContent = [F.length ? 'Cerrado: ' + F.map(diaTxt).join(' · ') : 'Sin feriados.', E.length ? 'Horario distinto: ' + E.join(' · ') : ''].filter(Boolean).join('. ');
        if (plegado) plegado.querySelector('summary span').textContent = resumen();
      };
      var masF = el('label', 'ui-campo cai-nuevo', '<span class="ui-campo-et">Agregar un feriado</span><input class="ui-campo-in" id="caiFeriado" type="date">');
      masF.querySelector('input').addEventListener('change', function (e) {
        var d1 = e.target.value; if (!d1) return; var F = fechas(); if (F.indexOf(d1) < 0) F.push(d1); fer.value = F.sort().join(', '); e.target.value = ''; decir();
      });
      var masE = el('div', 'cai-especial', '<span class="ui-campo-et">Agregar un horario de un día</span><input class="ui-campo-in" id="caiEspDia" type="date" aria-label="Día">' +
        '<div class="aj6-dos"><label class="ui-campo"><span class="ui-campo-et">Abre</span><input class="ui-campo-in" id="caiEspAbre" type="time"></label><label class="ui-campo"><span class="ui-campo-et">Cierra</span><input class="ui-campo-in" id="caiEspCierra" type="time"></label></div>' +
        '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cai="esp-add">Agregar ese día</button><span class="ui-campo-ayuda">Sin horas, ese día queda cerrado.</span>');
      masE.querySelector('[data-cai="esp-add"]').addEventListener('click', function () {
        var d1 = masE.querySelector('#caiEspDia').value, ab = masE.querySelector('#caiEspAbre').value, ci = masE.querySelector('#caiEspCierra').value;
        if (!d1) { masE.querySelector('#caiEspDia').focus(); return; }
        var L = lineas().filter(function (x) { return x.split('|')[0].trim() !== d1; });
        L.push(d1 + ' | ' + (ab && ci ? ab + '-' + ci : 'cerrado')); esp.value = L.sort().join('\n');
        masE.querySelectorAll('input').forEach(function (i) { i.value = ''; }); esp.dispatchEvent(new Event('input'));
      });
      var mano = el('details', 'cai-mano', '<summary>Ver o corregir a mano</summary>'); mano.appendChild(lf); mano.appendChild(le);
      mano.addEventListener('toggle', function () { if (mano.open) esp.dispatchEvent(new Event('input')); });
      fer.addEventListener('input', decir); esp.addEventListener('input', decir); decir();
      [leido, masF, masE, mano].forEach(function (n) { dias.appendChild(n); });
      plegado = plegarTarjeta(dias, 'Días especiales', resumen(), false);
    }
    if (c.querySelector('#ajLink') && card('ajLink')) plegarTarjeta(card('ajLink'), 'Pago con tarjeta', v('ajLink') ? 'con link' : 'no se usa', !!v('ajLink'));
    if (c.querySelector('#ajPriv')) {                                   // Legales: un renglón por texto
      var sec = card('ajPriv'), filas = ['ajPriv', 'ajCond', 'ajFaq'].map(function (id) {
        var t = c.querySelector('#' + id); if (!t) return null;
        var lab = t.closest('label'), et = lab.querySelector('.ui-campo-et'), tit = et.textContent, n = t.value.split('\n').filter(function (x) { return x.trim(); }).length;
        et.classList.add('cai-oculto');
        return renglon(tit, !t.value.trim() ? 'sin escribir' : id === 'ajFaq' ? n + (n === 1 ? ' pregunta' : ' preguntas') : 'escrito', [lab], false, !t.value.trim());
      }).filter(Boolean);
      if (sec) { filas.forEach(function (x) { c.insertBefore(x, sec); }); sec.remove(); }
    }
    if (c.querySelector('#ajNombre') && c.querySelector('#ajPushKey')) { // Avanzado: el nombre a la vista
      var base1 = card('ajNombre'), dos = c.querySelector('#ajShareTitle') && c.querySelector('#ajShareTitle').closest('.aj6-dos'),
        img = c.querySelector('#ajShareImage').closest('label'), push = c.querySelector('#ajPushKey').closest('label');
      var h1 = base1.querySelector('.cai-tit'); if (h1) h1.textContent = 'Nombre';
      var comp = renglon('Al compartir el enlace', 'título, frase e imagen', [dos, img].filter(Boolean), false);
      var av = renglon('Avisos con la app cerrada', v('ajPushKey') ? 'clave puesta' : 'sin clave', [push], false);
      c.insertBefore(comp, guardar); c.insertBefore(av, guardar);
    }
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
    var enPed = d.body.classList.contains('solo-pedidos');   // dentro de Pedidos no hay Ajustes: se vuelve a Pedidos
    var b = el('button', 'aj6-volver cai-vuelta', ic('atras', 20) + (aClientes ? 'Clientes' : enPed ? 'Pedidos' : 'Ajustes'));
    b.type = 'button'; b.setAttribute('data-mo', aClientes ? 'clientes' : enPed ? 'cerrar' : 'ajustes-app');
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
   El dueño pidió que el inicio de sesión se vea en el Inicio, junto a la tienda, que al entrar se note quién entró y que
   autorizar a alguien del personal se haga DENTRO de la app, con un código (sin copiar UUID ni pegar SQL por persona).
   No se duplica la lógica de entrar: la hoja es la de siempre (ACT.personal → pintarPersonal) y los botones siguen
   siendo data-mo="personal-entrar|personal-crear|personal-salir". Aquí solo:
     · el botón de cuenta del Inicio y la fila de Ajustes (window.CalmaCuenta.boton() / .fila(), usados al armar cada uno);
     · la hoja se acomoda en tres estados (sin sesión · sesión de personal · entró sin permiso) en cuanto se dibuja; sin sesión son DOS pantallas
       que no se confunden: «Iniciar sesión» y «Crear cuenta» (v166). Es el respaldo: el teléfono se conecta solo con la contraseña de entrada;
     · los errores de entrar quedan escritos en la hoja (se envuelve AramoNube.entrarCorreo / registrarCorreo: misma llamada);
     · «Usar código» e «Invitar a alguien del personal» (funciones de la nube de supabase-personal-invitaciones.sql; si el
       SQL todavía no está pegado, la hoja queda con el código de la cuenta y «Copiar», como antes);
     · el aviso «No se guardó en la nube: iniciá sesión de personal» trae un botón «Iniciar sesión».
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C) return;
  var NUBE = 'https://gtzkrdefkcbrjzwoehth.supabase.co';
  var LLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
  var esc = C.esc;
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }
  function nube() { return window.AramoNube || null; }
  function el(tag, cls, html) { var e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sheet() { return d.getElementById('moSheet'); }

  // Quién es el que está dentro: 'fuera' (sin sesión) · 'personal' (autorizado) · 'sinpermiso' (entró, pero la nube no lo autoriza)
  function crudo() { try { var n = nube(), f = n && (n.authEstadoReal || n.authEstado); return (f && f.call(n)) || {}; } catch (e) { return {}; } }   // authEstadoReal: la cuenta de la nube (authEstado ya devuelve el nombre de la persona que entró)
  function estado() {
    var a = crudo();
    var email = String(a.email || (a.user && a.user.email) || '');
    if (/@aparatos\.invalid$/.test(email)) email = 'este aparato tiene permiso';          // un teléfono que entró con un toque no tiene correo de verdad
    var nombre = email ? email.split('@')[0] : '';
    nombre = nombre ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : '';
    var corto = nombre.split(/[._\-+0-9]/)[0];                              // «Maria.lopez» → «Maria»: lo que cabe en el botón
    return { tipo: a.personal ? 'personal' : (a.verificado ? 'sinpermiso' : 'fuera'), email: email, nombre: nombre, corto: corto.length <= 12 ? corto : '',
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
      '<span class="cai-cuenta-av" aria-hidden="true">' + esc(s.inicial) + '<i class="cai-cuenta-punto"></i></span>' + (s.corto ? '<span class="cai-cuenta-tx">' + esc(s.corto) + '</span>' : '') + '</button>';
  }
  /* ── La fila de Ajustes (primera de «Este equipo») ── */
  function fila() {
    var s = estado();
    var b = el('button', 'ui-lista-fila cai-cuenta-fila', '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic('persona', 22) + '</span>' +
      '<span>Cuenta con correo<small data-cai-cuenta-sub>' + esc(s.tipo === 'fuera' ? 'De respaldo' : lineaEstado(s)) + '</small></span>' + ic('siguiente', 20));
    b.type = 'button'; b.setAttribute('data-mo', 'personal'); b.setAttribute('data-cai-cuenta-fila', s.tipo);
    return b;
  }
  // El Inicio y Ajustes cambian solos al entrar o salir (sin repintar todo): se cambian en su lugar
  function refrescar() {
    var s0 = estado();
    d.querySelectorAll('[data-cai-cuenta]').forEach(function (b) {
      if (b.getAttribute('data-cai-cuenta') === s0.tipo && b.getAttribute('title') === (s0.tipo === 'fuera' ? 'Entrar con la cuenta de personal' : s0.email)) return;
      var nuevo = el('div', '', boton()).firstElementChild; if (nuevo) b.replaceWith(nuevo);
    });
    d.querySelectorAll('[data-cai-cuenta-fila]').forEach(function (f) {
      f.setAttribute('data-cai-cuenta-fila', s0.tipo);
      var t = f.querySelector('[data-cai-cuenta-sub]'); if (t) t.textContent = s0.tipo === 'fuera' ? 'De respaldo' : lineaEstado(s0);
    });
    if (s0.tipo !== 'fuera') sabeListo();                                   // se va sabiendo si la nube ya tiene los códigos
  }
  window.CalmaCuenta = { boton: boton, fila: fila, estado: estado, refrescar: refrescar, abrir: function () { abrirCuenta(); }, rpc: function (n, a) { return rpcCon(n, a || {}); } };

  /* ── Abrir la hoja de siempre desde cualquier lado (sin copiar su lógica: se toca su propio botón) ── */
  function abrirCuenta() {
    var sh = sheet(); if (!sh) return;
    var b = d.createElement('button'); b.type = 'button'; b.setAttribute('data-mo', 'personal'); b.hidden = true;
    sh.appendChild(b); b.click(); if (b.parentNode) b.remove();
  }

  /* ── La nube de los códigos (funciones del SQL de invitaciones) ── */
  function rpc(nombre) {
    var a = crudo(), tok = a.session && a.session.access_token;
    return fetch(NUBE + '/rest/v1/rpc/' + nombre, { method: 'POST', headers: { apikey: LLAVE, Authorization: 'Bearer ' + (tok || LLAVE), 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.json().then(function (j) { return { st: r.status, j: j }; }, function () { return { st: r.status, j: null }; }); });
  }
  function rpcCon(nombre, args) {
    var a = crudo(), tok = a.session && a.session.access_token;
    return fetch(NUBE + '/rest/v1/rpc/' + nombre, { method: 'POST', headers: { apikey: LLAVE, Authorization: 'Bearer ' + (tok || LLAVE), 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
      .then(function (r) { return r.json().then(function (j) { return { st: r.status, j: j }; }, function () { return { st: r.status, j: null }; }); });
  }
  var listo = null, listoP = null;                       // ¿ya pegaron el SQL? true · false (la función no existe) · null (no se sabe)
  var listoT = 0;
  function sabeListo() {
    if (listo === false && Date.now() - listoT > 60000) listo = null;      // si todavía no estaba pegado el SQL, se vuelve a preguntar al minuto
    if (listo !== null) return Promise.resolve(listo);
    if (listoP) return listoP;
    listoP = rpc('aramo_personal_listo').then(function (r) {
      if (r.st === 200 && r.j === true) listo = true;
      else if (r.st === 404 || (r.j && /PGRST202|Could not find the function/i.test(JSON.stringify(r.j)))) listo = false;
      listoT = Date.now();
      return listo;
    }, function () { return null; }).then(function (v) { listoP = null; return v; });
    return listoP;
  }

  /* ── Errores y avance escritos en la hoja ── */
  var pendiente = '';                                    // un mensaje que espera a que la hoja se vuelva a dibujar (p. ej. «cuenta creada»)
  var ultimoError = '';                                  // el último error que quedó escrito en la hoja (el aviso de arriba no lo repite)
  var SIN_NUBE = 'No se pudo hablar con la nube. Revisá el internet y probá de nuevo.';
  function traducir(e) {
    var m = String((e && e.message) || e || '');
    if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos. Revisá y probá de nuevo.';
    if (/email not confirmed/i.test(m)) return 'Todavía falta confirmar el correo. Abrí el mensaje que te llegó y tocá el enlace.';
    if (/already registered|already been registered/i.test(m)) return 'Ese correo ya tiene cuenta. Tocá «Iniciar sesión».';
    if (/password.*(weak|pwned|leaked|known|easy)|weak.*password/i.test(m)) return 'Esa contraseña es muy fácil de adivinar. Probá con otra.';
    if (/email.*(invalid|not valid)|invalid.*email|unable to validate email/i.test(m)) return 'La nube no acepta ese correo. Revisá que esté bien escrito.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Hubo muchos intentos. Esperá un ratito y probá otra vez.';
    if (/failed to fetch|networkerror|load failed|network|no respondi|todav.a no est. disponible|sin librer/i.test(m)) return SIN_NUBE;
    return m || 'No se pudo. Probá de nuevo.';
  }
  var MOTIVO = { codigo: 'Ese código no sirve. Revisalo y probá de nuevo.', vencido: 'Ese código ya venció. Pedí uno nuevo.', usado: 'Ese código ya se usó. Pedí uno nuevo.',
    tope: 'Probaste muchas veces. Esperá una hora y volvé a intentar.', sesion: 'Primero iniciá sesión.', permiso: 'Esta cuenta no puede invitar.' };
  function ponerError(m) {
    var sh = sheet(), e = sh && sh.querySelector('.cc-error');
    if (!e) return;
    e.textContent = m; e.hidden = !m;
    if (m) { try { e.scrollIntoView({ block: 'nearest' }); } catch (x) {} }
  }
  var ETQ = { 'personal-entrar': ['Entrando…', 'Iniciar sesión'], 'personal-crear': ['Creando…', 'Crear mi cuenta'], 'personal-salir': ['Saliendo…', 'Cerrar sesión'] };
  function ocupar(hook, si) {
    var sh = sheet(); if (!sh) return;
    sh.querySelectorAll('.cc-pie [data-mo="personal-entrar"],.cc-pie [data-mo="personal-crear"],.cc-pie [data-mo="personal-salir"]').forEach(function (b) {   // los botones van al pie (antes no se apagaban mientras entraba)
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
        var nom = sheet() && sheet().querySelector('#ccNombre');                       // el nombre de «Crear cuenta» viaja con la cuenta
        if (p[0] === 'registrarCorreo' && nom && nom.value.trim()) args = [args[0], args[1], Object.assign({}, args[2], { nombre: nom.value.trim() })];
        return Promise.resolve().then(function () { return f.apply(n, args); }).then(function (r) {
          ocupar(p[1], false);
          if (p[0] === 'registrarCorreo') { VISTA = 'entrar'; pendiente = r && r.confirmacion ? 'Te mandamos un correo a ' + String(args[0] || '').trim() + ': abrilo, tocá el enlace y después iniciá sesión aquí.' : 'Cuenta creada.'; }
          return r;
        }, function (e) {
          ocupar(p[1], false);
          var m = traducir(e); ponerError(m); ultimoError = m;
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
  /* ── Lo escrito: el iPhone llena los campos solo (a veces sin avisar) y mete espacios o letras que no se ven. Se lee SIEMPRE lo que está a la
     vista, se limpia y recién ahí se revisa (antes salía «Escribí un correo válido» con un correo bueno) ── */
  var INVISIBLE = /[\s\u00a0\u00ad\u034f\u061c\u180e\u200b-\u200f\u2028-\u202f\u205f-\u206f\ufeff]/g;
  function limpioCorreo(v) { return String(v || '').replace(INVISIBLE, '').replace(/[.,;]+$/, '').toLowerCase(); }
  var CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function campoMal(inp, m) {
    var l = inp && inp.closest('.cc-campo'); if (!l) return;
    var p = l.nextElementSibling; if (!(p && p.classList.contains('cc-campo-mal'))) { p = el('p', 'cc-campo-mal'); p.setAttribute('role', 'alert'); l.after(p); }
    p.innerHTML = m ? ic('alerta', 16) + '<span>' + esc(m) + '</span>' : ''; p.hidden = !m;
    l.classList.toggle('mal', !!m); inp.setAttribute('aria-invalid', m ? 'true' : 'false');
  }
  function revisarCampos(crear) {
    var sh = sheet(), q = function (id) { return sh.querySelector('#' + id); };
    var nom = q('ccNombre'), mail = q('stEmail'), pass = q('stPass'), rep = q('ccRepite'), primero = null;
    if (!mail || !pass) return false;
    var limpio = limpioCorreo(mail.value); if (limpio !== mail.value) mail.value = limpio;
    function mal(x, m) { campoMal(x, m); if (m && !primero) primero = x; }
    if (crear && nom) mal(nom, nom.value.trim() ? '' : 'Escribí tu nombre.');
    mal(mail, !limpio ? 'Escribí tu correo.' : CORREO.test(limpio) ? '' : 'Ese correo está incompleto. Es algo como nombre@gmail.com');
    mal(pass, !pass.value ? 'Escribí tu contraseña.' : pass.value.length < 8 ? (crear ? 'Faltan letras o números: son 8 como mínimo.' : 'Las contraseñas de la cuenta tienen 8 o más.') : '');
    if (crear && rep) mal(rep, !rep.value ? 'Escribila otra vez.' : rep.value !== pass.value ? 'No es igual a la de arriba.' : '');
    if (primero) { try { primero.focus({ preventScroll: true }); var l = primero.closest('.cc-campo'), m = l && l.nextElementSibling; (m && m.classList.contains('cc-campo-mal') ? m : primero).scrollIntoView({ block: 'center' }); } catch (e) {} }   // el mensaje queda a la vista, no detrás del botón
    return !primero;
  }
  /* «Iniciar sesión» y «Crear mi cuenta» se hacen AQUÍ, leyendo lo que se ve. Antes los mandaba puerta.js con lo que él anotaba de SUS campos:
     como con alguien adentro él cree que ya hay sesión, no dibuja campos, anotaba nada y salía «Escribí un correo válido» con cualquier correo. */
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.cc-pie [data-mo="personal-entrar"],.cc-pie [data-mo="personal-crear"]'), sh = sheet(); if (!b || !sh || !sh.contains(b)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.disabled) return;
    var crear = b.getAttribute('data-mo') === 'personal-crear', n = nube(); ponerError('');
    if (!revisarCampos(crear)) return;
    if (!n) { ponerError(SIN_NUBE); return; }
    var mail = sh.querySelector('#stEmail').value, clave = sh.querySelector('#stPass').value;
    (crear ? n.registrarCorreo(mail, clave, { role: 'staff' }) : n.entrarCorreo(mail, clave)).then(function (a) {
      refrescar();
      if (!crear && window.AramoUI) window.AramoUI.aviso(a && a.personal ? 'Listo: sesión iniciada' : 'Entraste, pero falta el permiso de personal.', { id: 'moToast', arriba: true, icono: false });
      if (sh.querySelector(':scope > .cc')) abrirCuenta();                      // se vuelve a dibujar con lo que quedó
    }, function () {});                                                         // el error ya quedó escrito en la hoja (envolverNube)
  }, true);
  d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-mo="personal"]')) VISTA = 'entrar'; }, true);
  function medida(v) {
    if (!v) return [0, 'Mínimo 8 letras o números'];
    if (v.length < 8) return [1, 'Faltan ' + (8 - v.length)];
    var tipos = [/[a-záéíóúñ]/, /[A-ZÁÉÍÓÚÑ]/, /\d/, /[^\wáéíóúñÁÉÍÓÚÑ]/].filter(function (r) { return r.test(v); }).length;
    return v.length >= 12 || tipos >= 3 ? [3, 'Muy buena'] : [2, 'Sirve. Con más letras es más segura'];
  }
  function ojo(pass) {
    var ver = el('button', 'cc-ver', ic('ojo', 22)); ver.type = 'button'; ver.setAttribute('aria-label', 'Mostrar la contraseña'); ver.setAttribute('aria-pressed', 'false');
    ver.addEventListener('click', function () { var v = pass.type === 'password'; pass.type = v ? 'text' : 'password'; ver.setAttribute('aria-pressed', String(v)); ver.setAttribute('aria-label', v ? 'Esconder la contraseña' : 'Mostrar la contraseña'); });
    return ver;
  }
  function entradaDe(inp, id, tipo, auto, ejemplo) {
    if (!inp) { inp = el('input'); inp.id = id; inp.placeholder = ejemplo || ''; }
    inp.classList.add('cc-in'); inp.type = tipo; inp.autocomplete = auto;
    if (tipo !== 'text') { inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); inp.spellcheck = false; }
    if (ejemplo) inp.placeholder = ejemplo;
    if (!inp.__cc) { inp.__cc = true; inp.addEventListener('input', function () { ponerError(''); campoMal(inp, ''); }); inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; e.preventDefault(); var b = sheet().querySelector('.cc-pie [data-mo="personal-entrar"],.cc-pie [data-mo="personal-crear"]'); if (b) b.click(); }); }
    return inp;
  }
  var VISTA = 'entrar';                                     // sin sesión: 'entrar' | 'crear'
  function armarHoja(sh) {
    var s = estado(), email = sh.querySelector('#stEmail'), pass = sh.querySelector('#stPass'), nombre = sh.querySelector('#ccNombre'), repite = sh.querySelector('#ccRepite');
    var guarda = [].slice.call(sh.children).filter(function (n) { return n.classList.contains('mo-grip') || n.classList.contains('mo-x'); });
    var cc = el('div', 'cc'), pie = el('div', 'ca-fijo cc-pie'), msg = pendiente; pendiente = '';
    var crear = s.tipo === 'fuera' && VISTA === 'crear';
    cc.setAttribute('data-estado', s.tipo); if (s.tipo === 'fuera') cc.setAttribute('data-vista', crear ? 'crear' : 'entrar');
    var tono = s.tipo === 'sinpermiso' ? 'ambar' : s.tipo === 'personal' ? 'verde' : crear ? 'azul' : 'verde';
    var titulo = s.tipo !== 'fuera' ? 'Cuenta con correo' : crear ? 'Crear cuenta' : 'Hola de nuevo';
    var sub = s.tipo === 'fuera' ? (crear ? 'Se hace una sola vez, con tu correo.' : 'Entrá con tu correo y tu contraseña.')
      : s.tipo === 'personal' ? 'Lo que cambiés en este aparato se guarda en la nube.' : '';
    cc.innerHTML = '<div class="cc-cab ca-t-' + tono + '"><span class="cc-cab-ico ca-ico ca-ico--suave">' + ic(s.tipo === 'sinpermiso' ? 'candado' : crear ? 'mas' : 'persona', 24) + '</span>' +
      '<h2 class="cc-tit">' + titulo + '</h2></div>' + (sub ? '<p class="cc-sub cc-sub--cab">' + sub + '</p>' : '');

    if (s.tipo === 'fuera') {
      var form = el('div', 'cc-form');
      email = entradaDe(email, 'stEmail', 'email', 'email', 'nombre@gmail.com'); email.inputMode = 'email';
      pass = entradaDe(pass, 'stPass', 'password', crear ? 'new-password' : 'current-password', crear ? 'Mínimo 8' : 'Tu contraseña');
      if (crear) { nombre = entradaDe(nombre, 'ccNombre', 'text', 'name', 'Como te dicen'); nombre.setAttribute('autocapitalize', 'words'); nombre.maxLength = 30; form.appendChild(campo('Tu nombre', nombre)); }
      form.appendChild(campo('Correo', email)); form.appendChild(campo('Contraseña', pass, ojo(pass)));
      if (crear) {
        var med = el('div', 'cc-medida', '<span class="cc-medida-b" aria-hidden="true"><i></i><i></i><i></i></span><small></small>');
        var medir = function () { var m = medida(pass.value); med.setAttribute('data-n', String(m[0])); med.querySelector('small').textContent = m[1]; };
        form.appendChild(med); medir(); pass.addEventListener('input', medir);
        repite = entradaDe(repite, 'ccRepite', 'password', 'new-password', 'La misma');
        form.appendChild(campo('Repetí la contraseña', repite, ojo(repite)));
      } else {
        var olv = el('button', 'cc-btn-q cc-olvide', '<span>Olvidé mi contraseña</span>'); olv.type = 'button'; olv.setAttribute('data-cc', 'olvide'); form.appendChild(olv);
      }
      cc.appendChild(form);
      cc.appendChild(errorVacio());
      if (msg) cc.appendChild(el('p', 'cc-aviso cc-aviso--ok', ic('ok', 20) + '<span>' + esc(msg) + '</span>'));
      if (crear) cc.appendChild(el('p', 'cc-nota', 'Después confirmás el correo que te llegue y alguien del personal te da permiso.'));
      else if (!window.CalmaAparato || !window.CalmaAparato.conexion || window.CalmaAparato.conexion() !== 'sin-nube') cc.appendChild(el('p', 'cc-nota', 'Es un respaldo: al entrar con tu nombre y tu contraseña, el teléfono se conecta solo.'));
      pie.innerHTML = '<button type="button" class="cc-btn" data-mo="' + (crear ? 'personal-crear' : 'personal-entrar') + '"><span>' + (crear ? 'Crear mi cuenta' : 'Iniciar sesión') + '</span></button>' +
        '<div class="cc-q"><span>' + (crear ? '¿Ya tenés cuenta?' : '¿No tenés cuenta?') + '</span><button type="button" class="cc-btn-q" data-cc="' + (crear ? 'ir-entrar' : 'ir-crear') + '"><span>' + (crear ? 'Iniciar sesión' : 'Crear cuenta') + '</span></button></div>';
    } else if (s.tipo === 'personal') {
      cc.insertAdjacentHTML('beforeend', '<div class="cc-perfil"><span class="cc-av" aria-hidden="true">' + esc(s.inicial) + '<i class="cc-punto"></i></span>' +
        '<div class="cc-perfil-tx"><b>' + esc(s.nombre) + '</b><span>' + esc(s.email) + '</span><em><i class="cc-punto-s"></i>Sesión de personal activa</em></div></div>');
      if (msg) cc.insertBefore(el('p', 'cc-aviso cc-aviso--ok', ic('ok', 20) + '<span>' + esc(msg) + '</span>'), cc.querySelector('.cc-perfil'));
      cc.appendChild(errorVacio());
      pie.innerHTML = '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button>';
      if (listo === true) pieInvitar(pie); else if (listo === null) sabeListo().then(function (v) { if (v === true && cc.parentNode === sh && cc.getAttribute('data-estado') === 'personal') pieInvitar(pie); });
    } else {
      cc.insertAdjacentHTML('beforeend', '<div class="cc-alerta" role="status"><span aria-hidden="true">' + ic('alerta', 22) + '</span>' +
        '<p>Entraste como <b>' + esc(s.email) + '</b>, pero esta cuenta todavía no tiene permiso de personal.</p></div>');
      if (listo === null) {                                  // todavía no se sabe si la nube tiene los códigos: se pregunta y se vuelve a dibujar
        cc.appendChild(el('p', 'cc-sub', 'Un momento…'));
        pie.innerHTML = '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button>';
        sabeListo().then(function () { if (cc.parentNode === sh && sh.querySelector(':scope > .cc') === cc) armarHoja(sh); });
      } else if (listo === true) {
        var cod = el('input', 'cc-in cc-in--codigo'); cod.id = 'ccCodigo'; cod.type = 'text'; cod.inputMode = 'numeric'; cod.autocomplete = 'one-time-code'; cod.maxLength = 9; cod.placeholder = '0000-0000';
        cod.setAttribute('aria-describedby', 'ccCodigoAyuda');
        cod.addEventListener('input', function () { var v = cod.value.replace(/\D/g, '').slice(0, 8); cod.value = v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v; ponerError(''); });
        cod.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = sh.querySelector('.cc-pie [data-cc="canjear"]'); if (b) b.click(); } });
        var f2 = el('div', 'cc-form'); f2.appendChild(campo('Código de invitación', cod));
        f2.appendChild(el('p', 'cc-ayuda', 'Pedile el código a alguien del personal. Lo saca de esta misma hoja, con «Invitar a alguien del personal».'));
        f2.lastChild.id = 'ccCodigoAyuda'; cc.appendChild(f2); cc.appendChild(errorVacio());
        if (msg) cc.appendChild(el('p', 'cc-aviso', ic('alerta', 20) + '<span>' + esc(msg) + '</span>'));
        pie.innerHTML = '<button type="button" class="cc-btn" data-cc="canjear"><span>Usar código</span></button>' +
          '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button>';
      } else {                                               // la nube todavía no tiene los códigos: el código de la cuenta, para autorizarla a mano
        cc.insertAdjacentHTML('beforeend', '<p class="cc-sub cc-sub--cod">Pasale este código a quien administra ARAMO para que la autorice:</p>' +
          '<div class="cc-codigo"><code>' + esc(s.id) + '</code></div>' +
          '<details class="cc-tec"><summary>Para quien configura</summary><p>Agregá este código a <code>public.aramo_staff</code> en Supabase y después tocá «Revisar de nuevo».</p></details>');
        if (msg) cc.appendChild(el('p', 'cc-aviso', ic('alerta', 20) + '<span>' + esc(msg) + '</span>'));
        cc.appendChild(errorVacio());
        pie.innerHTML = '<button type="button" class="cc-btn" data-mo="copiar" data-v="' + esc(s.id) + '">' + ic('copiar', 20) + '<span>Copiar el código</span></button>' +
          '<div class="cc-dos"><button type="button" class="cc-btn cc-btn--2" data-cc="revisar">' + ic('actualizar', 20) + '<span>Revisar de nuevo</span></button>' +
          '<button type="button" class="cc-btn cc-btn--2" data-mo="personal-salir">' + ic('salir', 20) + '<span>Cerrar sesión</span></button></div>';
      }
    }
    sh.replaceChildren.apply(sh, guarda.concat([cc, pie]));
  }
  function pieInvitar(pie) {
    if (pie.querySelector('[data-cc="invitar"]')) return;
    var b = el('button', 'cc-btn cc-btn--2', ic('mas', 20) + '<span>Invitar a alguien del personal</span>'); b.type = 'button'; b.setAttribute('data-cc', 'invitar');
    pie.insertBefore(b, pie.firstChild);
  }

  function ponerVista() { var sh = sheet(); if (!sh) return; armarHoja(sh); try { sh.scrollTop = 0; var f = sh.querySelector('.cc-form input'); if (f && !f.value) f.focus({ preventScroll: true }); } catch (e) {} }

  /* ── Acciones de la hoja (cada una busca su botón por data-cc; las de entrar y salir siguen siendo las de siempre) ── */
  function ocupado(b, si, txt) {
    var t = b.querySelector('span'); b.disabled = !!si; b.setAttribute('aria-busy', si ? 'true' : 'false');
    if (t) { if (si) { b.__txt = t.textContent; t.textContent = txt; } else if (b.__txt) { t.textContent = b.__txt; b.__txt = ''; } }
  }
  var ACCION = {
    'ir-crear': function () { VISTA = 'crear'; ponerVista(); },
    'ir-entrar': function () { VISTA = 'entrar'; ponerVista(); },
    // «Revisar de nuevo» (sin los códigos): vuelve a preguntarle a la nube si ya la autorizaron
    revisar: function (b) {
      ocupado(b, true, 'Revisando…');
      var n = nube(), p = n && n.actualizarCuenta ? Promise.resolve(n.actualizarCuenta()) : Promise.resolve();
      p.catch(function () {}).then(function () {
        refrescar();
        if (estado().tipo === 'sinpermiso') pendiente = 'Todavía no la autorizaron. Probá de nuevo cuando lo hagan.';
        abrirCuenta();
      });
    },
    // «Usar código»: la nube mete esta cuenta en el personal; luego se vuelve a preguntar quién es y se baja todo lo del personal
    canjear: function (b) {
      var inp = d.getElementById('ccCodigo'), v = inp ? inp.value.replace(/\D/g, '') : '';
      if (v.length !== 8) { ponerError('Escribí los 8 números del código.'); if (inp) inp.focus(); return; }
      ponerError(''); ocupado(b, true, 'Revisando…');
      rpcCon('aramo_personal_canjear', { p_codigo: v }).then(function (r) {
        if (r.st === 200 && r.j && r.j.ok) {
          var n = nube();
          return Promise.resolve(n && n.actualizarCuenta ? n.actualizarCuenta() : null).catch(function () {}).then(function () {
            try { if (n && n.sincronizar) n.sincronizar(true); } catch (e) {}
            refrescar();
            if (estado().tipo === 'personal') { pendiente = 'Listo: ya sos parte del personal.'; abrirCuenta(); }
            else { ocupado(b, false); ponerError('El código sirvió, pero la nube todavía no lo refleja. Tocá «Cerrar sesión», volvé a entrar y probá de nuevo.'); }
          });
        }
        ocupado(b, false);
        var m = r.j && r.j.motivo;
        ponerError(m && MOTIVO[m] ? MOTIVO[m] : (r.st >= 500 || !r.j ? SIN_NUBE : 'No se pudo usar el código. Probá de nuevo.'));
      }, function () { ocupado(b, false); ponerError(SIN_NUBE); });
    },
    // «Invitar a alguien del personal»: la nube crea un código de 8 números que sirve una vez y vence a las 48 horas
    invitar: function (b) {
      ponerError(''); ocupado(b, true, 'Creando el código…');
      rpc('aramo_personal_invitar').then(function (r) {
        ocupado(b, false);
        var j = r.j;
        if (r.st === 200 && j && j.ok && j.codigo) {
          var cc = b.closest('.mo-sheet') && b.closest('.mo-sheet').querySelector('.cc'); if (!cc) return;
          var viejo = cc.querySelector('.cc-invita'); if (viejo) viejo.remove();
          var vence = '';
          try { vence = new Date(j.vence_ms || Date.parse(j.vence)).toLocaleString('es-CR', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); } catch (e) {}
          var card = el('div', 'cc-invita', '<p class="cc-invita-et">Código de invitación</p><p class="cc-invita-cod">' + esc(j.codigo) + '</p>' +
            '<p class="cc-invita-pie">Sirve una sola vez' + (vence ? ' y vence el ' + esc(vence) : '') + (/\.$/.test(vence) ? '' : '.') + '</p>' +
            '<p class="cc-ayuda">Pasale este código a la persona. Ella crea su cuenta, entra y lo escribe en «Usar código».</p>' +
            '<button type="button" class="cc-btn cc-btn--2" data-mo="copiar" data-v="' + esc(j.codigo) + '">' + ic('copiar', 20) + '<span>Copiar el código</span></button>');
          var perfil = cc.querySelector('.cc-perfil'); if (perfil) perfil.after(card); else cc.appendChild(card);
          var t = b.querySelector('span'); if (t) t.textContent = 'Crear otro código';
          try { card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
          return;
        }
        ponerError(j && j.motivo === 'tope' ? 'Ya creaste varios códigos. Probá de nuevo en un rato.' : j && j.motivo === 'permiso' ? MOTIVO.permiso : SIN_NUBE);
      }, function () { ocupado(b, false); ponerError(SIN_NUBE); });
    },
    // «Olvidé mi contraseña»: la app ya sabe mandar el enlace (AramoNube.recuperarCorreo)
    olvide: function (b) {
      var inp = d.getElementById('stEmail'), mail = inp ? limpioCorreo(inp.value) : '', n = nube();
      if (inp) inp.value = mail;
      if (!CORREO.test(mail)) { campoMal(inp, mail ? 'Ese correo está incompleto. Es algo como nombre@gmail.com' : 'Escribí aquí tu correo y tocá de nuevo.'); if (inp) inp.focus(); return; }
      ponerError(''); ocupado(b, true, 'Mandando…');
      Promise.resolve().then(function () { return n.recuperarCorreo(mail); }).then(function () {
        ocupado(b, false);
        var cc = b.closest('.cc'); if (!cc) return;
        var v = cc.querySelector('.cc-aviso--rec'); if (v) v.remove();
        var a = el('p', 'cc-aviso cc-aviso--ok cc-aviso--rec', ic('ok', 20) + '<span>Si el correo existe, te llegará un enlace. Abrilo en este mismo aparato.</span>');
        var err = cc.querySelector('.cc-error'); cc.insertBefore(a, err ? err.nextSibling : null);
      }, function (e) { ocupado(b, false); ponerError(traducir(e)); });
    }
  };
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cc]'); if (!b || b.disabled) return;
    var f = ACCION[b.getAttribute('data-cc')]; if (!f) return;
    e.preventDefault(); f(b);
  }, true);
  // «Copiar»: el aviso de arriba se va; el botón queda diciéndolo
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.cc [data-mo="copiar"],.cc-pie [data-mo="copiar"]'); if (!b) return;
    var t = b.querySelector('span'); if (!t) return;
    if (!b.__orig) b.__orig = t.textContent;
    t.textContent = 'Código copiado'; clearTimeout(b.__t); b.__t = setTimeout(function () { t.textContent = b.__orig; }, 2200);
  }, true);

  C.listo(function () {
    envolverNube();
    var sh = sheet(); if (!sh) return;
    var hacer = function () { if (sh.querySelector('[data-mo="personal-entrar"],[data-mo="personal-salir"]') && !sh.querySelector(':scope > .cc')) armarHoja(sh); };
    new MutationObserver(hacer).observe(sh, { childList: true });
    hacer();
    var n = nube();
    if (n && n.on) n.on(function (tipo) { if (tipo === 'auth') refrescar(); });
    // los avisos de la cuenta, en palabras de todos los días; el de Ajustes sin sesión trae su botón
    try {
      var UI = window.AramoUI;
      if (UI && typeof UI.aviso === 'function' && !UI.aviso.__cc) {
        var previo = UI.aviso;
        UI.aviso = function (m, opt) {
          var a = [].slice.call(arguments);
          if (opt && opt.id === 'moToast' && typeof m === 'string') {
            if (ultimoError && m === ultimoError) { ultimoError = ''; if (d.querySelector('#moSheet .cc .cc-error:not([hidden])')) return { cerrar: function () {} }; }
            if (/inici. sesi.n de personal/i.test(m) && /no se guard/i.test(m)) {
              var sinNube = !window.CalmaAparato || window.CalmaAparato.conexion() === 'sin-nube';
              a[0] = 'No se guardó en la nube: este teléfono todavía no está conectado.';
              a[1] = Object.assign({}, opt, { deshacer: sinNube ? abrirCuenta : function () { if (window.CalmaEntrada) window.CalmaEntrada.hojaPersona(); }, textoDeshacer: sinNube ? 'Iniciar sesión' : 'Ver', ms: 9000 });
            } else if (/UUID a aramo_staff/i.test(m)) {
              a[0] = /verificado/i.test(m) ? 'Entraste, pero falta el permiso de personal.' : 'Cuenta creada.';
            }
          }
          return previo.apply(this, a);
        };
        UI.aviso.__cc = true;
      }
    } catch (e) {}
  });
})();

/* ═════════════════════════════════════════════════════════════════════════════
   5 · LA ENTRADA: tienda → quién entra → contraseña de 4 números  (window.CalmaEntrada)
   Qué pidió el dueño: la pantalla 1 dice la última hora de entrada de cada tienda; al tocar una tienda sale el paso «¿Quién entra?»
   con la contraseña; el Inicio muestra quien entró (no el correo) y la campana de los avisos; «quién atiende» usa ese nombre.
   Cómo se arma, sin tocar puerta.js:
     · La lista de tiendas de la pantalla 1 es la de siempre (#loc); aquí solo se le pone la «Última entrada». Al tocar una tienda se
       frena el toque (en captura) y sale el paso nuevo ENCIMA. Con persona y contraseña buenas se le devuelve el toque a la tienda
       (así entrarLocal / usarLocal / abrirPuerta son los de siempre). Para eso, con Calma «Pedir contraseña al abrir» queda siempre
       en falso: la contraseña la pide este paso, no la de puerta.js (una sola idea de contraseña).
     · La contraseña es SIEMPRE de 4 números y de fábrica 1234 (orden del dueño, 22 dic 2026). Solo cuenta otra si se cambió con ESTE
       diseño (Ajustes → Contraseña de entrada): huella SHA-256 de 'aramo:'+números en tienda().acceso.claves[tienda] con la marca
       acceso.cuatro[tienda], y copia en aramo_claves_entrada. Las del diseño anterior (4 a 8 números, sin marca) NO cuentan: la cuenta
       de personal del dueño traía una y el paso pedía 8 números y rechazaba 1234.
     · Las personas y las horas de entrada viven solo en este aparato (localStorage) y NUNCA en la ficha pública de la tienda.
     · «Quién atiende»: puerta.js lo saca de AramoNube.authEstado() (personal + correo). Con una persona dentro, authEstado devuelve
       su nombre en `email` (la cuenta real queda en authEstadoReal): así puerta.js, la bitácora y «Anotado por…» dicen su nombre.
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C) return;
  var esc = C.esc;
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }
  function el(tag, cls, html) { var e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  C.iconos().retroceso = '<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/>';
  // iconos.js (que corre después de este archivo) rehace la lista de íconos: los nuestros se vuelven a poner al dibujar
  function misIconos() { var P = C.iconos(); if (!P.arriba) P.arriba = '<path d="m18 15-6-6-6 6"/>'; if (!P.abajo) P.abajo = '<path d="m6 9 6 6 6-6"/>'; if (!P.retroceso) P.retroceso = '<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/>'; }
  var K = { personas: 'aramo_personas', entradas: 'aramo_entradas', sesion: 'aramo_quien_sesion', intentos: 'aramo_entrada_intentos', claves: 'aramo_claves_entrada' };
  var FABRICA = '1234', NOMBRES = { moravia: 'Moravia', angeles: 'Los Ángeles', todas: 'Las dos' };
  function jl(k, ses) { try { return JSON.parse((ses ? sessionStorage : localStorage).getItem(k) || 'null'); } catch (e) { return null; } }
  function js(k, v, ses) { try { (ses ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) {} }
  function nube() { return window.AramoNube || null; }
  function tiendaReal() { try { var n = nube(), f = n && (n.tiendaReal || n.tienda); return (f && f.call(n)) || {}; } catch (e) { return {}; } }
  function nombreTienda(k) {
    var s = ((tiendaReal().sucursales) || []).filter(function (x) { return x.k === k; })[0];
    return (s && s.zona) || NOMBRES[k] || k;
  }
  function tiendaDelAparato() { try { return sessionStorage.getItem('aramo_local_sesion') || 'moravia'; } catch (e) { return 'moravia'; } }   // «todas» también es una opción de la pantalla 1

  /* ── Horas ── */
  function norm(t) { return String(t == null ? '' : t).replace(/[  ]/g, ' '); }
  function hora(ms) { return norm(new Date(ms).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' })); }
  function cuando(ms) {                              // «hoy 16 dic, 3:42 p. m.» · «ayer 15 dic, 6:10 p. m.» · «20 nov, 8:05 a. m.» (con año si es de otro año)
    var f = new Date(ms), h = new Date();
    var dif = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(f.getFullYear(), f.getMonth(), f.getDate())) / 864e5);
    var o = { day: 'numeric', month: 'short' }; if (f.getFullYear() !== h.getFullYear()) o.year = 'numeric';
    var fecha = norm(f.toLocaleDateString('es-CR', o)).replace(/\./g, '');
    return (dif <= 0 ? 'hoy ' : dif === 1 ? 'ayer ' : '') + fecha + ', ' + hora(ms);
  }

  /* ── Las personas de este aparato (por tienda) y las horas de entrada ── */
  function limpiar(t) {
    t = String(t == null ? '' : t).replace(/[\u0000-\u001f@<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
    return t.replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function sinTildes(a) { return String(a).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function igual(a, b) { return sinTildes(a) === sinTildes(b); }
  function personas(k) { var p = (jl(K.personas) || {})[k]; return Array.isArray(p) ? p.filter(function (x) { return typeof x === 'string' && x; }) : []; }
  function ponerPersonas(k, lista) { var t = jl(K.personas) || {}; t[k] = lista.slice(0, 12); js(K.personas, t); }
  function quitarPersona(k, nombre) { ponerPersonas(k, personas(k).filter(function (x) { return !igual(x, nombre); })); }
  function entradas() { return jl(K.entradas) || {}; }
  function quienSesion() { var q = jl(K.sesion, true); return q && q.nombre ? q : null; }
  function registrar(k, nombre) {
    var N = window.CalmaNubeP && window.CalmaNubeP.activa() ? window.CalmaNubeP : null;
    var L = personas(k).filter(function (x) { return !igual(x, nombre); });
    if (!(N && N.lista(k).some(function (x) { return igual(x, nombre); }))) { L.unshift(nombre); ponerPersonas(k, L); }   // quien entró último, primero (los de la nube ya están en la lista de todos)
    if (window.CalmaNubeP) window.CalmaNubeP.anotar(k, nombre);                  // la entrada también se anota en la nube, en segundo plano: entrar nunca la espera
    if (window.CalmaNubeP && window.CalmaNubeP.sumar) window.CalmaNubeP.sumar(k, [nombre]);   // y el nombre queda en la lista de esa tienda para todos los teléfonos (22 dic 2026)
    var e = entradas(); e[k] = { at: Date.now(), quien: nombre }; js(K.entradas, e);
    js(K.sesion, { k: k, nombre: nombre, at: e[k].at }, true);
    try { window.dispatchEvent(new CustomEvent('aramo-entro', { detail: { k: k, nombre: nombre } })); } catch (x) {}   // calma-aparato.js: avisos con la app cerrada, permiso del teléfono y volver al POS
  }

  /* ── La contraseña: 4 números, 1234 mientras no se cambie en Ajustes (las del diseño anterior no cuentan) ── */
  function huella(t) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('aramo:' + t)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function espejo() { var e = jl(K.claves) || {}; e.claves = e.claves || {}; e.n = e.n || {}; return e; }
  var LARGO = 4;
  // la contraseña que alguien puso con este diseño (marcada como «de 4»), o nada: entonces vale 1234
  function hashGuardado(k) {
    var a = tiendaReal().acceso || {}, h = a.claves && a.claves[k], e = espejo();
    if (e.nube && e.nube[k]) return e.nube[k];                                 // la que llegó de la nube (archivo 7) es la de todos los aparatos
    if (h && a.cuatro && a.cuatro[k] === h) return h;
    return e.claves[k] && e.n[k] === LARGO ? e.claves[k] : null;
  }
  function claveOk(k, txt) { var g = hashGuardado(k); return Promise.all([huella(txt), g ? Promise.resolve(g) : huella(FABRICA)]).then(function (r) { return r[0] === r[1]; }); }
  function ponerClaves(o) { var e = espejo(); e.nube = {}; ['moravia', 'angeles', 'todas'].forEach(function (k) { if (/^[0-9a-f]{64}$/.test(o && o[k] || '')) e.nube[k] = o[k]; }); js(K.claves, e); }
  // Cambiarla: con la nube, para todos los aparatos; sin el archivo 7, solo en este (como antes). true · false = la de ahora no es · 'red'
  function cambiarClave(k, actual, nueva) {
    var A = window.CalmaAparato;
    return Promise.all([huella(actual), huella(nueva)]).then(function (H) { return A && A.cambiarClave ? A.cambiarClave(k, H[0], H[1]).then(function (r) { if (r === true) { var e = espejo(); e.nube = e.nube || {}; e.nube[k] = H[1]; js(K.claves, e); } return r; }) : null; }).then(function (r) {
      if (r !== null) return r;
      return claveOk(k, actual).then(function (ok) { return ok ? guardarClave(k, nueva).then(function () { return true; }) : false; });
    });
  }
  function guardarClave(k, txt) {
    return huella(txt).then(function (h) {
      var n = nube(), a = tiendaReal().acceso || {}, claves = Object.assign({}, a.claves || {}), cuatro = Object.assign({}, a.cuatro || {});
      claves[k] = h; cuatro[k] = h;
      if (n && n.guardarTienda) n.guardarTienda({ acceso: Object.assign({}, a, { claves: claves, cuatro: cuatro }) });
      var e = espejo(); e.claves[k] = h; e.n[k] = LARGO; js(K.claves, e);
    });
  }
  /* Intentos seguidos: a la 5.ª mala hay que esperar 30 s; cada una más duplica la espera (tope 5 min). Queda en el aparato (recargar no lo borra). */
  function estadoIntentos() { var s = jl(K.intentos) || {}; if (s.ult && Date.now() - s.ult > 15 * 60e3) s = {}; return { n: s.n || 0, hasta: s.hasta || 0, ult: s.ult || 0 }; }
  function esperaMs() { return Math.max(0, estadoIntentos().hasta - Date.now()); }
  function falloClave() { var s = estadoIntentos(); s.n++; s.ult = Date.now(); if (s.n >= 5) s.hasta = Date.now() + Math.min(300e3, 30e3 * Math.pow(2, s.n - 5)); js(K.intentos, s); return s; }
  function limpiarIntentos() { try { localStorage.removeItem(K.intentos); } catch (e) {} }

  /* ── Con una persona dentro, «quién atiende» es su nombre; la nube sigue viendo la cuenta de verdad ── */
  function instalarNube(n) {
    if (!n || n.__cae) return; n.__cae = true;
    var real = n.authEstado, tienda = n.tienda;
    n.authEstadoReal = real; n.tiendaReal = tienda;
    callarAvisosDeNube(n);
    if (typeof real === 'function') n.authEstado = function () {
      var a = real.apply(n, arguments), q = quienSesion();
      return q ? Object.assign({}, a, { personal: true, email: String(q.nombre).replace(/@/g, '') }) : a;
    };
    // con Calma la contraseña SIEMPRE se pide (en el paso nuevo): el «Pedir contraseña al abrir» de siempre queda en falso para que puerta.js no la pida otra vez
    if (typeof tienda === 'function') n.tienda = function () {
      var t = tienda.apply(n, arguments);
      return t && t.acceso && t.acceso.activo ? Object.assign({}, t, { acceso: Object.assign({}, t.acceso, { activo: false }) }) : t;
    };
  }
  (function () {
    var val = window.AramoNube;
    if (val) { instalarNube(val); return; }
    try { Object.defineProperty(window, 'AramoNube', { configurable: true, enumerable: true, get: function () { return val; }, set: function (v) { val = v; instalarNube(v); } }); } catch (e) {}
  })();

  /* ═══ 0 · EN LA PANTALLA 1 NO LLEGA NINGÚN AVISO ═══
     Mientras #loc está abierto (la lista de tiendas o el paso «¿Quién entra?») nadie ha entrado: no sale NINGÚN aviso de pedidos.
     Por dónde salen en puerta.js, y cómo se cortan desde aquí (sin editarlo):
       · la burbuja negra («Pedido nuevo A-… · Cliente», «ARAMO · Moravia»…) → toast() → AramoUI.aviso(): se envuelve (más abajo, en Calma.listo) y,
         por si ya había una a la vista, el CSS esconde .ui-avisos mientras #loc está abierto;
       · el sonido → campana() → new AudioContext(): se envuelve el constructor (campana() ya lo tiene en un try/catch);
       · la vibración → buzz() → navigator.vibrate(): se envuelve;
       · la notificación del sistema → AramoNube.avisos.mostrar() (y la de «POS» de Windows, aramoPOS.avisar, que va dentro): se envuelve en instalarNube;
       · la insignia del ícono → AramoNube.avisos.insignia(): se envuelve igual.
     Los pedidos que lleguen mientras tanto quedan en la ficha de cada tarjeta del POS; ya adentro, los avisos siguen como hoy (según la campana). */
  function enPantalla1() { var L = d.getElementById('loc'); return !!(L && L.classList.contains('open')); }
  var vibrarReal = null;
  try {
    if (typeof navigator.vibrate === 'function') {
      var vOrig = navigator.vibrate.bind(navigator); vibrarReal = vOrig;
      navigator.vibrate = function () { return enPantalla1() ? false : vOrig.apply(navigator, arguments); };
    }
  } catch (e) {}
  ['AudioContext', 'webkitAudioContext'].forEach(function (nom) {
    var O = window[nom]; if (typeof O !== 'function') return;
    var W = function () { if (enPantalla1()) throw new Error('Sin sonido en la pantalla 1'); return Reflect.construct(O, arguments, new.target || W); };
    W.prototype = O.prototype;
    try { window[nom] = W; } catch (e) {}
  });
  function callarAvisosDeNube(n) {
    var A = n && n.avisos; if (!A || A.__cae) return; A.__cae = true;
    var mostrar = A.mostrar, insignia = A.insignia;
    if (typeof mostrar === 'function') A.mostrar = function () { return enPantalla1() ? Promise.resolve(false) : mostrar.apply(A, arguments); };
    if (typeof insignia === 'function') A.insignia = function () { if (!enPantalla1()) return insignia.apply(A, arguments); };
  }
  // el aviso de «entraste a ARAMO · Moravia» (de puerta.js, al entrar) se quita: arriba ya está quien entró y la tienda
  var EMO_AVISO = /^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{21BB}]\uFE0F?\s*)+/u;
  function avisoDeEntrada(m) {
    var t = String(m).replace(EMO_AVISO, '').trim();
    if (t === 'Ambos · Moravia y Los Ángeles') return true;
    return ((tiendaReal().sucursales) || []).some(function (s) { return t === s.n + ' · ' + s.zona; });
  }
  C.listo(function () {
    try {
      var UI = window.AramoUI;
      if (UI && typeof UI.aviso === 'function' && !UI.aviso.__cae) {
        var previo = UI.aviso;
        UI.aviso = function (m) {
          if (enPantalla1() || (typeof m === 'string' && avisoDeEntrada(m))) return { cerrar: function () {} };
          return previo.apply(this, arguments);
        };
        UI.aviso.__cae = true;
      }
    } catch (e) {}
  });

  /* ═══ A · LA PANTALLA 1 (#loc) ═══ */
  var loc = function () { return d.getElementById('loc'); };
  var pasando = false;                                 // true mientras se le devuelve el toque a la tienda (que pase sin frenarse)
  var E = { k: null, sel: null, nuevo: false, texto: '', clave: '', editar: false, quitando: null };
  var reloj = 0;

  function decorar() {
    var L = loc(); if (!L) return;
    L.classList.remove('cae-en-paso');
    var viejo = L.querySelector(':scope > .cae-paso'); if (viejo) viejo.remove();
    if (window.CalmaNubeP && L.classList.contains('open')) window.CalmaNubeP.refrescar();   // las listas y las últimas entradas de todos, en segundo plano
    var en = entradas();
    L.querySelectorAll('.loc6-op').forEach(function (b) {
      var k = b.getAttribute('data-loc'), sm = b.querySelector('.loc-t small'); if (!sm) return;
      var u = sm.querySelector('.loc6-ult'); if (u) u.remove();                       // «Último» ya no sale
      var vieja = sm.querySelector('.cai-ult'); if (vieja) vieja.remove();
      // «Última entrada» SIEMPRE a la vista: con fecha y hora (y quién entró, si se sabe); sin registro, lo dice. Ya no hace falta «ARAMO» / «LASR».
      var r = en[k] && en[k].at ? en[k] : null;
      var rn = window.CalmaNubeP && window.CalmaNubeP.activa() ? window.CalmaNubeP.ultima(k) : null;   // la más reciente de esa tienda entre TODOS los aparatos
      if (rn && (!r || rn.at >= r.at)) r = rn;
      // «Última entrada» en UN solo renglón, completo: se escoge la forma más completa que quepa (ajustarLineas, más abajo)
      var l = d.createElement('span'); l.className = 'cae-ult'; l.setAttribute('data-quien', r && r.quien ? r.quien : ''); l.setAttribute('data-at', r ? String(r.at) : '');
      l.innerHTML = '<span class="cae-ult-vis" aria-hidden="true"></span><span class="cae-sr"></span>';
      if (k === 'todas') { l.classList.add('cai-ult'); sm.appendChild(l); } else { sm.textContent = ''; sm.appendChild(l); }   // «Las dos»: debajo de «Solo para Inventario»
    });
    var pie = L.querySelector('.loc6-pie');
    if (pie && !pie.__cae) { pie.__cae = true; var i = pie.querySelector('svg'); pie.textContent = ''; if (i) pie.appendChild(i); pie.appendChild(d.createTextNode('Cada tienda tiene su contraseña de 4 números')); }
    // sin persona (después de «Salir») no hay a dónde volver: se quita «Cancelar»
    if (!quienSesion()) { var c = L.querySelector('.loc6-cancelar'); if (c) c.remove(); }
    ajustarLineas();
  }
  /* «Última entrada» siempre en UN renglón, con el día y la hora enteros. Se MIDE el ancho del texto contra el del renglón y se escoge la forma más
     completa que quepa: «Última entrada: hoy 17 dic, 3:42 p. m. · Joseph» → sin el nombre → «Última: …» → solo «hoy 17 dic, 3:42 p. m.»
     (y, si hiciera falta, la letra baja de 14 a 13 px antes de quitar palabras). El nombre y las palabras que se quitan siguen en el nombre accesible. */
  function formas(l) {
    var at = l.getAttribute('data-at'), q = l.getAttribute('data-quien');
    if (!at) return { completo: 'Última entrada: todavía ninguna en este aparato', lista: ['Última entrada: todavía ninguna en este aparato', 'Sin entradas todavía'] };
    var dia = cuando(+at), nom = q ? ' · ' + q : '';
    var L = [];
    // el nombre de quien entró (de cualquier aparato) vale más que la palabra «entrada»: primero se acorta la etiqueta, y el nombre se quita al final
    if (nom) L.push('Última entrada: ' + dia + nom, 'Última: ' + dia + nom, dia + nom);
    L.push('Última entrada: ' + dia, 'Última: ' + dia, dia);
    return { completo: 'Última entrada: ' + dia + nom, lista: L };
  }
  function ajustarLineas() {
    var Lc = loc(); if (!Lc) return;
    Lc.querySelectorAll('.cae-ult').forEach(function (l) {
      var vis = l.querySelector('.cae-ult-vis'), sr = l.querySelector('.cae-sr'); if (!vis || !l.clientWidth) return;
      var f = formas(l), ok = false;
      sr.textContent = f.completo; vis.title = f.completo;
      var intento = function (txt, px) { vis.textContent = txt; l.style.fontSize = px ? px + 'px' : ''; return l.scrollWidth <= l.clientWidth + 0.5; };
      var tamanos = [0, 13];
      // primero las formas con las palabras de adelante (a 14 y a 13 px); el día y la hora no se quitan nunca
      for (var i = 0; i < f.lista.length - 1 && !ok; i++) for (var t = 0; t < tamanos.length && !ok; t++) ok = intento(f.lista[i], tamanos[t]);
      if (!ok) { var ult = f.lista[f.lista.length - 1]; ok = intento(ult, 0) || intento(ult, 13); }
      l.setAttribute('data-forma', vis.textContent);
    });
  }
  (function () {
    var pendiente = 0, otra = function () { cancelAnimationFrame(pendiente); pendiente = requestAnimationFrame(ajustarLineas); };
    addEventListener('resize', otra); addEventListener('orientationchange', function () { setTimeout(otra, 150); });
    try { if (d.fonts) { d.fonts.ready.then(otra); d.fonts.addEventListener('loadingdone', otra); } } catch (e) {}
    try { if (window.ResizeObserver) { var ro = new ResizeObserver(otra), vigila = function () { var L = loc(); if (L) { ro.observe(L); L.querySelectorAll('.loc-op').forEach(function (b) { ro.observe(b); }); } }; vigila(); d.addEventListener('DOMContentLoaded', vigila); window.__caeVigilar = vigila; } } catch (e) {}
  })();
  function repintar() {
    var L = loc(); if (!L) return;
    if (!L.classList.contains('cae-en-paso')) { var li = L.querySelector(':scope > .loc-in'); if (li) decorar(); }
    else { var f = d.activeElement; if (!(f && f.id === 'caeNombre')) render(); }
  }
  function observarLoc() {
    var L = loc(); if (!L) return false;
    new MutationObserver(function () { var li = L.querySelector(':scope > .loc-in'); if (li && !li.__cae) { li.__cae = true; decorar(); if (window.__caeVigilar) window.__caeVigilar(); } }).observe(L, { childList: true });
    var li = L.querySelector(':scope > .loc-in'); if (li) { li.__cae = true; decorar(); }
    return true;
  }
  if (!observarLoc()) d.addEventListener('DOMContentLoaded', observarLoc);
  addEventListener('aramo-dia-nuevo', repintar);   // pasó la medianoche con la pantalla 1 abierta: «hoy» ya es «ayer» (puerta.js)

  /* ── El paso «¿Quién entra?» ── */
  function nubeP() { return window.CalmaNubeP && window.CalmaNubeP.activa() ? window.CalmaNubeP : null; }
  // {nube: nombres definidos en Ajustes (iguales en todos los aparatos), extras: nombres que solo están en este aparato, todos: unos y otros}
  function listaPaso(k) {
    var loc = personas(k), N = nubeP();
    if (!N) return { nube: [], extras: loc, todos: loc, conNube: false };
    var nb = N.lista(k), ex = loc.filter(function (x) { return !nb.some(function (y) { return igual(x, y); }); });
    return { nube: nb, extras: ex, todos: nb.concat(ex), conNube: true };
  }
  function modoNuevo() { return E.nuevo || listaPaso(E.k).todos.length === 0; }
  function personaElegida() { if (modoNuevo()) return limpiar(E.texto); return E.sel || ''; }
  function inicial(n) { return (String(n).replace(/^(don|doña)\s+/i, '').charAt(0) || '?').toUpperCase(); }

  function render() {
    var L = loc(); if (!L) return;
    misIconos();
    var k = E.k, lp = listaPaso(k), lista = E.editar ? lp.extras : lp.todos, nuevo = modoNuevo();
    var dots = ''; for (var i = 0; i < LARGO; i++) dots += '<span class="' + (i < E.clave.length ? 'f' : '') + '">' + (i < E.clave.length ? '•' : '') + '</span>';
    var pad = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (x) {
      return x === '' ? '<span class="cae-vacio" aria-hidden="true"></span>' : '<button type="button" data-cae-k="' + x + '"' + (x === '⌫' ? ' aria-label="Borrar el último número"' : '') + '>' + (x === '⌫' ? ic('retroceso', 26) : x) + '</button>';
    }).join('');
    var quien = lista.map(function (n) {
      if (E.editar) return '<button type="button" class="cae-per cae-per--quitar" data-cae-quitar="' + esc(n) + '" aria-label="Quitar a ' + esc(n) + ' de la lista"><i>' + esc(inicial(n)) + '</i><span>' + esc(n) + '</span>' + ic('cerrar', 20) + '</button>';
      var on = !nuevo && E.sel && igual(E.sel, n);
      return '<button type="button" class="cae-per' + (on ? ' on' : '') + '" data-cae-per="' + esc(n) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i>' + esc(inicial(n)) + '</i><span>' + esc(n) + '</span>' + (on ? ic('ok', 20) : '') + '</button>';
    }).join('');
    if (lp.todos.length && !E.editar) quien += '<button type="button" class="cae-per cae-per--otra' + (nuevo ? ' on' : '') + '" data-cae="otra" aria-pressed="' + (nuevo ? 'true' : 'false') + '"><i>+</i><span>Otra persona</span></button>';
    var conf = E.quitando ? '<div class="cae-confirma" role="alertdialog" aria-label="Quitar de la lista"><p>¿Quitar a <b>' + esc(E.quitando) + '</b> de la lista?</p><div><button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cae="no-quitar">No</button><button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cae="si-quitar">Sí, quitar</button></div></div>' : '';
    var pt = k === 'todas' ? '<i class="cae-punto cae-punto--dos" aria-hidden="true"><b></b><b></b></i>' : '<i class="cae-punto cae-punto--' + k + '" aria-hidden="true"></i>';
    var sec = lp.extras.length ? '<button type="button" class="cae-editar" data-cae="editar">' + (E.editar ? 'Listo' : 'Quitar un nombre') + '</button>' : '';
    var nota = '';   // sin avisos ni textos extra en la pantalla 1: sin la nube de personas el paso usa la lista del aparato, callado
    L.classList.add('cae-en-paso');
    var p = L.querySelector(':scope > .cae-paso');
    if (!p) { p = el('div', 'cae-paso'); p.setAttribute('role', 'region'); p.setAttribute('aria-labelledby', 'caeTit'); L.appendChild(p); }
    p.className = 'cae-paso cae-k-' + k;
    p.innerHTML =
      '<div class="loc6-logo" aria-hidden="true">ARAMO' + ic('hoja', 18) + '</div>' +
      '<div class="cae-arriba"><button type="button" class="cae-atras" data-cae="atras">' + ic('atras', 20) + '<span>' + (E.cambio ? 'Volver' : 'Cambiar tienda') + '</span></button></div>' +
      '<h1 id="caeTit" class="cae-tit">' + pt + esc(nombreTienda(k)) + '</h1>' +
      '<div class="cae-sec-fila"><h2 class="cae-sec">' + (lp.todos.length ? '¿Quién entra?' : 'Tu nombre') + '</h2>' + sec + '</div>' +
      (E.editar ? '<p class="cae-ayuda">Tocá el nombre que querés quitar.</p>' : '') +
      (quien ? '<div class="cae-quien' + (lista.length > 1 ? ' cae-quien--3' : '') + '" role="group" aria-label="Quién entra">' + quien + '</div>' : '') + conf + nota +
      (nuevo && !E.editar ? '<label class="cae-campo"><span class="cae-campo-et">' + (lp.todos.length ? 'Nombre de la otra persona' : 'Escribí tu nombre') + '</span><input id="caeNombre" class="ui-campo-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="' + esc(E.texto) + '"></label>' : '') +
      '<h2 class="cae-sec cae-sec--clave">' + (tienePropia(personaElegida()) ? 'Tu contraseña propia' : 'Contraseña de 4 números') + '</h2>' +
      '<div class="loc-clave cae-clave cae-caja"><div class="loc-dig" id="caeDig" role="img" aria-label="Números escritos: ' + E.clave.length + '">' + dots + '</div>' +
      '<p class="cae-error" id="caeError" role="alert" hidden></p>' +
      '<div class="loc-pad" id="caePad">' + pad + '</div></div>' +
      '<div class="cae-pie"><button type="button" class="cae-entrar" id="caeEntrar" data-cae="entrar" disabled>Entrar</button><p class="cae-hint" id="caeHint"></p></div>';
    estado();
  }
  // lo que cambia al teclear: los puntos, «Entrar» y la ayuda (sin volver a dibujar todo)
  function estado() {
    var p = loc() && loc().querySelector(':scope > .cae-paso'); if (!p || !E.k) return;
    var pers = personaElegida(), espera = esperaMs();
    p.querySelectorAll('#caeDig span').forEach(function (s, i) { var f = i < E.clave.length; s.className = f ? 'f' : ''; s.textContent = f ? '•' : ''; });
    var dg = p.querySelector('#caeDig'); if (dg) dg.setAttribute('aria-label', 'Números escritos: ' + E.clave.length);
    var b = p.querySelector('#caeEntrar'), h = p.querySelector('#caeHint');
    var lleno = E.clave.length >= 4, listo = !!pers && lleno && !espera && !E.quitando && !E.editar;
    if (b) b.disabled = !listo;
    p.querySelectorAll('#caePad button').forEach(function (x) { x.disabled = !!espera; });
    var msg = espera ? 'Esperá ' + Math.ceil(espera / 1000) + ' segundos para probar otra vez.' : !pers ? (modoNuevo() ? 'Escribí tu nombre.' : 'Tocá quién entra.') : !lleno ? 'Escribí los 4 números.' : '';
    if (h) h.textContent = msg;
    if (espera && !reloj) reloj = setInterval(function () { if (!esperaMs()) { clearInterval(reloj); reloj = 0; ponerError(''); } estado(); }, 500);
    if (!espera && reloj) { clearInterval(reloj); reloj = 0; }
  }
  function ponerError(m) {
    var p = loc() && loc().querySelector(':scope > .cae-paso'); if (!p) return;
    var e = p.querySelector('#caeError'), dg = p.querySelector('.cae-clave');
    if (e) { e.innerHTML = m ? ic('alerta', 16) + '<span>' + esc(m) + '</span>' : ''; e.hidden = !m; }
    if (dg) dg.classList.toggle('mal', !!m);
  }

  function abrirPaso(k, cambio) {
    var L = loc(); if (!L || !L.classList.contains('open')) return;
    E = { k: k, sel: null, nuevo: false, texto: '', clave: '', editar: false, quitando: null, cambio: cambio || null };
    // cambiando de tienda desde adentro: quien está usando ARAMO ya sale puesto (solo falta la contraseña de la otra tienda)
    var q = cambio && quienSesion();
    if (q) { var ya = listaPaso(k).todos.filter(function (x) { return igual(x, q.nombre); })[0]; if (ya) E.sel = ya; else { E.nuevo = true; E.texto = q.nombre; } }
    render();
    var p = L.querySelector(':scope > .cae-paso'); try { L.scrollTop = 0; } catch (e) {}
    if (!E.cambio || !personaElegida()) setTimeout(function () { var f = p && (p.querySelector('#caeNombre') || p.querySelector('.cae-per')); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }, 40);
  }
  function cerrarPaso(foco) {
    var L = loc(); if (!L) return;
    L.classList.remove('cae-en-paso'); var p = L.querySelector(':scope > .cae-paso'); if (p) p.remove();
    if (reloj) { clearInterval(reloj); reloj = 0; }
    var k = E.k; E.k = null;
    if (E.cambio) { E.cambio = null; L.classList.remove('open'); d.body.classList.remove('pu-lock'); return; }   // se sigue donde estaba
    if (foco && k) { var b = L.querySelector('[data-loc="' + k + '"]'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }
  }
  function tienePropia(n) { var A = window.CalmaAparato; return !!(n && A && A.tienePropia && A.tienePropia(n)); }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var enviando = false;
  function entrar() {
    if (enviando || !E.k) return;
    var k = E.k, pers = personaElegida();
    if (!pers || E.clave.length < 4 || esperaMs()) return;
    enviando = true;
    var txt = E.clave, bt = loc() && loc().querySelector('#caeEntrar'), A = window.CalmaAparato;
    var lento = setTimeout(function () { if (bt) { bt.disabled = true; bt.textContent = 'Un momento…'; } }, 350);
    // en un aparato nuevo la contraseña la revisa la nube y de una vez lo deja conectado (calma-aparato.js); en los demás, aquí mismo.
    // Quien tiene contraseña propia entra SOLO con esa: la de la tienda no le sirve (se revisa en la nube; sin internet, con la ya probada aquí)
    // entrar no espera a la nube (dueño: rápido, y que sin internet se pueda): si la contraseña es la de este aparato, a la media entra y la
    // conexión sigue por detrás. Si la nube contesta que esa contraseña ya la cambiaron, vuelve a la pantalla 1 a pedir la nueva.
    var es = A && A.propia ? A.propia(pers) : Promise.resolve(false);
    var yaEntro = false, pronto = new Promise(function (si) {
      Promise.all([espera(500), Promise.race([es, espera(900).then(function () { return tienePropia(pers); })])]).then(function (r) { if (!r[1]) claveOk(k, txt).then(function (ok) { if (ok) si('ya'); }, function () {}); });
    });
    var deNube = huella(txt).then(function (h) { return A && A.conClave ? A.conClave(k, pers, h) : null; });
    deNube.then(function (r) { if (yaEntro && r === false) vieja(k, pers); }, function () {});
    Promise.race([pronto, deNube.then(function (r) { return r == null ? claveOk(k, txt) : r; })]).then(function (ok) {
      if (ok === 'ya') { ok = true; yaEntro = true; }
      enviando = false; clearTimeout(lento); if (bt) bt.textContent = 'Entrar';
      if (!E.k) return;
      if (ok === 'sin') { E.clave = ''; estado(); ponerError('Sin internet no puedo revisar tu contraseña propia en este aparato. Probá cuando vuelva.'); return; }
      if (ok === 'tope') { E.clave = ''; ponerError('Muchas contraseñas malas seguidas. Probá en 15 minutos, o entrá desde un aparato que ya use ARAMO.'); estado(); return; }
      if (!ok) {
        falloClave(); E.clave = '';
        var esp = esperaMs(), suya = tienePropia(pers);
        if (suya) render();                                                      // el letrero pasa a «Tu contraseña propia»
        ponerError(esp ? 'Muchos intentos seguidos. Esperá ' + Math.ceil(esp / 1000) + ' segundos.' : suya ? pers + ' tiene contraseña propia. Esa no es.' : 'Esa contraseña no es. Probá otra vez.');
        estado(); try { if (vibrarReal) vibrarReal([60, 40, 60]); } catch (e) {}
        return;
      }
      limpiarIntentos();
      registrar(k, pers);
      if (E.cambio) { var hecho = E.cambio; cerrarPaso(false); hecho(k); return; }
      var L = loc(), b = L && L.querySelector('.loc-in [data-loc="' + k + '"]');
      cerrarPaso(false);
      if (b) { pasando = true; try { b.click(); } finally { pasando = false; } }
    }, function () { enviando = false; clearTimeout(lento); if (bt) bt.textContent = 'Entrar'; estado(); ponerError('No se pudo revisar la contraseña. Probá otra vez.'); });
  }
  function vieja(k, pers) { otraVez(k, pers, tienePropia(pers) ? pers + ' tiene contraseña propia. Escribila.' : 'Esa contraseña ya la cambiaron. Poné la nueva.'); }
  // la nube dijo que esa contraseña no es: sale y se le pide otra vez
  function otraVez(k, pers, msg) {
    var q = quienSesion(); if (!q || q.k !== k || q.nombre !== pers) return;
    salir(); Promise.resolve().then(function () { abrirPaso(k); var ya = listaPaso(k).todos.filter(function (x) { return igual(x, pers); })[0]; if (ya) { E.sel = ya; render(); } ponerError(msg); });
  }
  function tecla(x) {
    if (esperaMs() || !E.k || enviando) return;
    if (x === '⌫') E.clave = E.clave.slice(0, -1);
    else if (E.clave.length < LARGO) E.clave += x;
    ponerError(''); estado();
    if (E.cambio && E.clave.length === LARGO && personaElegida()) setTimeout(entrar, 120);   // cambiando de tienda: con el cuarto número pasa solo
  }

  /* ── Cambiar de tienda en Inventario (el botón de arriba a la derecha): SIEMPRE con la contraseña de la tienda a la que se pasa ──
     Orden del dueño (22 dic 2026): «si me voy a cambiar me tiene que pedir nuevamente la contraseña… cada uno es independiente… que el proceso
     sea automático, pero con contraseña». Se frena el toque de la hoja «¿Qué tienda querés ver?», sale el mismo paso de la entrada con la persona
     ya puesta y, al escribir el cuarto número, el aparato queda en esa tienda sin salir de Inventario. «Atrás» deja todo como estaba. */
  var A_TIENDA = { moravia: 'moravia', lasr: 'angeles', both: 'todas' };
  function cambiarTienda(k, hecho) {
    var L = loc(); if (!L) return;
    L.textContent = ''; L.classList.add('open'); d.body.classList.add('pu-lock');
    abrirPaso(k, hecho);
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#scopePicker [data-order-scope]'); if (!b) return;
    var alc = b.getAttribute('data-order-scope'), ahora = d.body.dataset.orderScope, P = window.AramoPuerta;
    if (alc === ahora || !A_TIENDA[alc] || !(P && P.usarLocal)) return;                // la misma tienda: solo se cierra la hoja
    e.preventDefault(); e.stopImmediatePropagation();
    if (window.closeScopePicker) window.closeScopePicker();
    cambiarTienda(A_TIENDA[alc], function (k) { P.usarLocal(k); });
  }, true);

  // frenar el toque a una tienda y mostrar el paso nuevo; y los botones del paso
  d.addEventListener('click', function (e) {
    var op = e.target.closest && e.target.closest('#loc [data-loc]');
    if (op && !pasando && !op.closest('.cae-paso')) { e.preventDefault(); e.stopImmediatePropagation(); abrirPaso(op.getAttribute('data-loc')); return; }
    var t = e.target.closest && e.target.closest('#loc .cae-paso [data-cae],#loc .cae-paso [data-cae-k],#loc .cae-paso [data-cae-per],#loc .cae-paso [data-cae-quitar]');
    if (!t) return;
    e.preventDefault();
    var a = t.getAttribute('data-cae');
    if (t.hasAttribute('data-cae-k')) { tecla(t.getAttribute('data-cae-k')); return; }
    if (t.hasAttribute('data-cae-per')) { E.sel = t.getAttribute('data-cae-per'); E.nuevo = false; render(); return; }
    if (t.hasAttribute('data-cae-quitar')) { E.quitando = t.getAttribute('data-cae-quitar'); render(); return; }
    if (a === 'atras') { cerrarPaso(true); return; }
    if (a === 'otra') { E.nuevo = true; E.sel = null; render(); var f = loc().querySelector('#caeNombre'); if (f) f.focus(); return; }
    if (a === 'editar') { E.editar = !E.editar; E.quitando = null; render(); return; }
    if (a === 'no-quitar') { E.quitando = null; render(); return; }
    if (a === 'si-quitar') { var q = E.quitando; E.quitando = null; quitarPersona(E.k, q); if (E.sel && igual(E.sel, q)) E.sel = null; if (!listaPaso(E.k).extras.length) E.editar = false; render(); return; }
    if (a === 'entrar') { entrar(); return; }
  }, true);
  d.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'caeNombre') { E.texto = e.target.value; estado(); }
  });
  // teclado de la compu: números, borrar, Enter, Esc (la pantalla 1 de siempre usa 1/2/3 para escoger tienda: mientras el paso está abierto no)
  d.addEventListener('keydown', function (e) {
    var L = loc(); if (!L || !L.classList.contains('cae-en-paso') || e.ctrlKey || e.metaKey || e.altKey) return;
    var enCampo = e.target && e.target.matches && e.target.matches('input,textarea');
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (E.quitando) { E.quitando = null; render(); } else cerrarPaso(true); return; }
    if (e.key === 'Enter') { if (e.target && e.target.closest && e.target.closest('button') && e.target.id !== 'caeEntrar') return; e.preventDefault(); e.stopImmediatePropagation(); entrar(); return; }
    if (enCampo) { e.stopImmediatePropagation(); return; }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); tecla(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); tecla('⌫'); }
    else if (e.key.length === 1) e.stopImmediatePropagation();
  }, true);
  // después de «Salir» no hay a dónde volver: Esc no cierra la pantalla 1
  d.addEventListener('keydown', function (e) {
    var L = loc(); if (e.key === 'Escape' && L && L.classList.contains('open') && !L.classList.contains('cae-en-paso') && !quienSesion()) e.stopImmediatePropagation();
  }, true);

  /* ═══ B · EL INICIO: campana, pastilla de la persona y su hoja ═══ */
  function conexion() { var A = window.CalmaAparato; if (A && A.conexion) return A.conexion(); var c = window.CalmaCuenta; return c && c.estado().tipo === 'personal' ? 'conectado' : 'falta'; }
  function puntoCuenta() { return conexion() === 'conectado' ? 'ok' : 'aviso'; }
  function pastilla() {
    var q = quienSesion();
    if (!q) return '<button type="button" class="cai-persona cai-persona--nadie" data-cae="persona" aria-label="Todavía no dijiste quién entra. Tocá para escoger"><span class="cai-persona-av" aria-hidden="true">' + ic('persona', 20) + '</span><span class="cai-persona-tx">¿Quién sos?</span></button>';
    return '<button type="button" class="cai-persona" data-cae="persona" aria-haspopup="dialog" aria-label="Entró ' + esc(q.nombre) + '. Tocá para ver más"><span class="cai-persona-av" aria-hidden="true">' + esc(inicial(q.nombre)) +
      '<i class="cai-persona-punto cai-persona-punto--' + puntoCuenta() + '"></i></span><span class="cai-persona-tx">' + esc(q.nombre) + '</span></button>';
  }
  /* «Conexión con la nube» era una fila para entrar con correo: ahora es solo el estado, porque el teléfono se conecta solo (v166) */
  var CON = { conectado: ['Conectado', 'Aquí llegan los pedidos'], conectando: ['Conectando…', 'Se hace solo'],
    'sin-internet': ['Sin internet', 'Se conecta solo cuando vuelva'], 'sin-nube': ['Todavía no está conectado', 'Por ahora no le llegan los pedidos de La Feria'],
    clave: ['Falta la contraseña', 'Tocá para escribirla y conectarlo'], tope: ['En pausa un rato', 'Hubo muchas contraseñas malas: se reintenta solo'], falta: ['Todavía no está conectado', 'Se reintenta solo'] };
  function filaConexion() {
    var c = conexion(), t = CON[c] || CON.falta, tag = c === 'clave' ? 'button' : 'div';
    return '<' + tag + (c === 'clave' ? ' type="button" data-cae="conectar"' : ' role="status"') + ' class="cae-con cae-con--' + c + '" data-cae-con><i aria-hidden="true"></i><span><b>' + t[0] + '</b><small>' + t[1] + '</small></span>' + (c === 'clave' ? ic('siguiente', 20) : '') + '</' + tag + '>';
  }
  window.addEventListener('aramo-conexion', function () { d.querySelectorAll('[data-cae-con]').forEach(function (x) { x.outerHTML = filaConexion(); }); });
  // la cuenta con correo queda de respaldo, chiquita y al final
  function filaCorreo() {
    var P = window.AramoPerfil; if (P && P.esEmpleado()) return '';
    var s = window.CalmaCuenta && window.CalmaCuenta.estado ? window.CalmaCuenta.estado() : { tipo: 'fuera', email: '' };
    var deCorreo = s.tipo !== 'fuera' && /@/.test(s.email);
    return '<button type="button" class="cae-correo" data-cae="cuenta">' + (deCorreo ? 'Cuenta con correo: ' + esc(s.email) : 'Cuenta con correo (respaldo)') + '</button>';
  }
  function hojaPersona() {
    var q = quienSesion(); if (!q) { irAPaso(); return null; }
    var A = window.CalmaAparato;
    var h = C.hoja('Quién entró',
      '<div class="cae-h"><div class="cae-h-quien"><span class="cae-h-av" aria-hidden="true">' + esc(inicial(q.nombre)) + '</span><div><b>' + esc(q.nombre) + '</b>' +
      '<small>' + esc(nombreTienda(q.k || tiendaDelAparato())) + '</small><small>Entró ' + esc(cuando(q.at)) + '</small></div></div>' +
      filaConexion() +
      '<div class="cae-h-bot"><button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cae="cambiar">' + ic('persona', 20) + 'Cambiar de persona</button>' +
      '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cae="salir">' + ic('salir', 20) + 'Salir</button></div>' +
      (A ? A.filas() : '') + filaCorreo() + '</div>', { clase: 'cae-hoja' });
    if (A && A.revisar && conexion() !== 'conectado') A.revisar();               // de una vez se intenta: el renglón cambia solo
    return h;
  }
  // volver a la pantalla 1: tocando la pastilla de la tienda (así es la acción de siempre, «local»)
  function irAPaso(k) {
    var pill = d.querySelector('#puIn [data-pu="local"]'); if (!pill) return;
    pill.click();
    if (k !== false) Promise.resolve().then(function () { abrirPaso(k || tiendaDelAparato()); });
  }
  function salir() {
    if (window.CalmaAparato) window.CalmaAparato.salio();
    try { sessionStorage.removeItem(K.sesion); sessionStorage.removeItem('aramo_local_sesion'); } catch (e) {}
    irAPaso(false);
  }
  d.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#puerta [data-cae],.cae-hoja [data-cae]'); if (!t) return;
    var a = t.getAttribute('data-cae');
    if (a === 'persona') { e.preventDefault(); if (quienSesion()) hojaPersona(); else irAPaso(); }
    else if (a === 'cambiar') { e.preventDefault(); C.cerrar(); setTimeout(function () { irAPaso(); }, 30); }
    else if (a === 'salir') { e.preventDefault(); C.cerrar(); setTimeout(salir, 30); }
    else if (a === 'cuenta') { e.preventDefault(); C.cerrar(); setTimeout(function () { if (window.CalmaCuenta) window.CalmaCuenta.abrir(); }, 360); }
    else if (a === 'conectar') { e.preventDefault(); C.cerrar(); setTimeout(function () { if (window.CalmaAparato) window.CalmaAparato.conectar(); }, 360); }
  });
  // Un empleado no entra a Ajustes (orden del dueño, 1 ene 2027). El engranaje va escondido (calma-aparato.css); esto es por si acaso
  d.addEventListener('click', function (e) {
    var P = window.AramoPerfil; if (!P || P.puede('ajustes') || !e.target.closest) return;
    if (e.target.closest('[data-pu="ajustes-app"]')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ═══ C · AJUSTES · Contraseña de entrada (una por tienda) ═══ */
  function ajustes(c) {
    if (window.__caePersonas) { window.__caePersonas = false; editorPersonas(c); return; }
    var sel = tiendaDelAparato();
    c.textContent = '';
    var card = el('section', 'cai-card cae-aj');
    function campoAj(id, et) { return '<label class="ui-campo"><span class="ui-campo-et">' + et + '</span><input class="ui-campo-in" id="' + id + '" type="password" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*"></label>'; }
    function pinta() {
      card.innerHTML = '<p class="aj6-txt">Cada tienda tiene la suya, de 4 números. Se pide al entrar, junto con el nombre de quien entra. Si nunca la cambiaste, es 1234. Con ella se entra desde cualquier teléfono o computadora: conviene poner una que no sea 1234.</p>' +
        '<div class="ui-opciones cae-aj-tiendas" role="group" aria-label="Tienda">' + ['moravia', 'angeles', 'todas'].map(function (k) {
          return '<button type="button" class="ui-opcion' + (k === sel ? ' on' : '') + '" data-cae-aj="t" data-k="' + k + '" aria-pressed="' + (k === sel) + '"><span>' + esc(nombreTienda(k)) + '</span>' + (k === sel ? ic('ok', 20) : '') + '</button>';
        }).join('') + '</div>' +
        '<h3 class="ui-grupo-tit cai-tit">Cambiar la de ' + esc(nombreTienda(sel)) + '</h3>' +
        campoAj('caeAcActual', 'La de ahora') + campoAj('caeAcNueva', 'La nueva (4 números)') + campoAj('caeAcRepite', 'Escribila otra vez') +
        '<p class="cae-aj-msg" id="caeAjMsg" role="status" hidden></p>' +
        '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cae-aj="guardar">Cambiar contraseña</button>';
    }
    function msg(t, mal) { var m = card.querySelector('#caeAjMsg'); if (!m) return; m.textContent = t; m.hidden = !t; m.className = 'cae-aj-msg' + (mal ? ' mal' : ' bien'); m.setAttribute('role', mal ? 'alert' : 'status'); }
    card.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cae-aj]'); if (!b) return;
      var a = b.getAttribute('data-cae-aj');
      if (a === 't') { sel = b.getAttribute('data-k'); pinta(); return; }
      var act = card.querySelector('#caeAcActual').value, n1 = card.querySelector('#caeAcNueva').value, n2 = card.querySelector('#caeAcRepite').value;
      if (!/^\d{4}$/.test(n1)) { msg('La nueva tiene que ser de 4 números.', true); return; }
      if (n1 !== n2) { msg('Las dos contraseñas nuevas no son iguales.', true); return; }
      b.disabled = true;
      cambiarClave(sel, act, n1).then(function (ok) {
        if (ok !== true) { b.disabled = false; msg(ok === 'red' ? 'No se pudo guardar. Revisá el internet y probá otra vez.' : 'La contraseña de ahora no es. Probá otra vez.', true); return; }
        pinta(); msg('Listo: la contraseña de ' + nombreTienda(sel) + ' ya cambió.', false);
      }, function () { b.disabled = false; msg('No se pudo guardar. Probá otra vez.', true); });
    });
    pinta(); c.appendChild(card);
  }

  /* ═══ C2 · AJUSTES · Personas que entran (una lista por tienda; en la nube si ya está pegado el SQL)
     Al líder se le llama «Personas y permisos»: ahí mismo decide quién es autorizado y quién empleado, y se pone su contraseña propia ═══ */
  function soyLider() { var P = window.AramoPerfil; return !!(P && P.esLider()); }
  function filaPersonas() {
    var b = el('button', 'ui-lista-fila', '<span class="cai-fico ca-ico ca-ico--suave ca-t-grafito">' + ic('clientes', 22) + '</span><span>' + (soyLider() ? 'Personas y permisos<small>Quién entra y qué ve cada quien</small>' : 'Personas que entran<small>Los nombres que salen al entrar</small>') + '</span>' + ic('siguiente', 20));
    b.type = 'button'; b.setAttribute('data-cae-aj', 'personas'); return b;
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cae-aj="personas"]'); if (!b) return;
    var f = d.querySelector('#moSheet [data-sec="clave"]'); if (!f) return;
    e.preventDefault(); e.stopPropagation(); window.__caePersonas = true; f.click();   // se abre una hoja de Ajustes de las de siempre y se llena con este editor
  }, true);
  function abrirPersonas() {                                                   // desde la tarjetita del Inicio
    var g = d.querySelector('#puIn [data-pu="ajustes-app"]'); if (!g) return;
    g.click(); var n = 0; (function paso() { var b = d.querySelector('#moSheet [data-cae-aj="personas"]'); if (b) { b.click(); return; } if (++n < 40) setTimeout(paso, 80); })();
  }
  var MOTIVO_P = { permiso: 'Este teléfono todavía no está conectado.', clave: 'No se pudo confirmar que sos vos. Salí, volvé a entrar con tu contraseña y probá de nuevo.', lider: 'Solo el líder puede cambiar esto.',
    ultimo: 'No se puede: la tienda quedaría sin líder.', tope: 'Muchas contraseñas malas seguidas. Probá en 15 minutos.', nueva: 'Esa contraseña no sirve. Tienen que ser 4 números.' };
  function editorPersonas(c) {
    misIconos();
    var lider = soyLider(), A = window.CalmaAparato;
    var a = c.parentNode, tit = a && a.querySelector('.aj6-tit'); if (tit) tit.textContent = lider ? 'Personas y permisos' : 'Personas que entran';
    var sel = tiendaDelAparato(), card = el('section', 'cai-card cae-aj cae-pe'), msgT = '', msgMal = false, ocupado = false;
    var mia = el('section', 'cai-card cae-aj cae-mia');
    c.textContent = '';
    function N() { return window.CalmaNubeP && window.CalmaNubeP.activa() ? window.CalmaNubeP : null; }
    function actual(k) { return N() ? N().lista(k) : personas(k); }
    function nota() {
      return '<p class="aj6-txt">' + (N() ? 'Estos nombres salen en todos los teléfonos de la tienda. Se cambian aquí, una sola vez.' : 'Estos nombres son solo de este aparato.') + '</p>';
    }
    function pinta() {
      var L = actual(sel);
      card.innerHTML = nota() +
        '<div class="ui-opciones cae-aj-tiendas" role="group" aria-label="Tienda">' + ['moravia', 'angeles', 'todas'].map(function (k) {
          return '<button type="button" class="ui-opcion' + (k === sel ? ' on' : '') + '" data-cae-pe="t" data-k="' + k + '" aria-pressed="' + (k === sel) + '"><span>' + esc(nombreTienda(k)) + '</span></button>';
        }).join('') + '</div>' +
        '<h3 class="ui-grupo-tit cai-tit">Quién entra a ' + esc(nombreTienda(sel)) + '</h3>' +
        (lider ? '<dl class="cae-pe-que"><div><dt>Autorizado</dt><dd>Usa todo ARAMO, menos decidir permisos.</dd></div><div><dt>Empleado</dt><dd>Vende, atiende pedidos y La Feria, manda fotos y hace el cierre de caja. Nada más.</dd></div></dl>' : '') +
        (L.length ? '<ul class="cae-pe-lista' + (lider ? ' cae-pe-lista--p' : '') + '">' + L.map(function (n, i) {
          return '<li><span class="cae-pe-n">' + esc(n) + '</span>' +
            '<button type="button" class="cae-pe-b" data-cae-pe="sube" data-i="' + i + '" aria-label="Subir a ' + esc(n) + '"' + (i === 0 ? ' disabled' : '') + '>' + ic('arriba', 20) + '</button>' +
            '<button type="button" class="cae-pe-b" data-cae-pe="baja" data-i="' + i + '" aria-label="Bajar a ' + esc(n) + '"' + (i === L.length - 1 ? ' disabled' : '') + '>' + ic('abajo', 20) + '</button>' +
            '<button type="button" class="cae-pe-b cae-pe-x" data-cae-pe="quita" data-i="' + i + '" aria-label="Quitar a ' + esc(n) + '">' + ic('cerrar', 20) + '</button>' + (lider ? permisos(n) : '') + '</li>';
        }).join('') + '</ul>' : '<p class="aj6-txt">Todavía no hay nombres. Agregá el primero.</p>') +
        '<div class="cae-pe-nuevo"><label class="ui-campo"><span class="ui-campo-et">Agregar a alguien</span><input class="ui-campo-in" id="caePeNombre" type="text" maxlength="30" autocomplete="off" autocapitalize="words" enterkeyhint="done"></label>' +
        '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cae-pe="agrega"' + (ocupado ? ' disabled' : '') + '>Agregar</button></div>' +
        '<p class="cae-aj-msg' + (msgMal ? ' mal' : ' bien') + '" id="caePeMsg" role="' + (msgMal ? 'alert' : 'status') + '"' + (msgT ? '' : ' hidden') + '>' + esc(msgT) + '</p>';
    }
    function permisos(n) {
      var P = window.AramoPerfil, es = P.de(n, sel);
      if (es === 'lider') return '<p class="cae-pe-lider">' + ic('candado', 16) + 'Líder: ve todo y decide los permisos</p>';
      return '<div class="cae-pe-per" role="group" aria-label="Permiso de ' + esc(n) + '">' + [['autorizado', 'Autorizado'], ['empleado', 'Empleado']].map(function (x) {
        return '<button type="button" data-cae-pe="perfil" data-p="' + x[0] + '" data-n="' + esc(n) + '" class="' + (es === x[0] ? 'on' : '') + '" aria-pressed="' + (es === x[0]) + '"' + (ocupado ? ' disabled' : '') + '>' + (es === x[0] ? ic('ok', 18) : '') + x[1] + '</button>';
      }).join('') + '</div>';
    }
    function local(n, p) {
      var P = window.AramoPerfil, m = {}; m[P.clave(n, sel)] = p; P.guardar(m);
      pinta(); decir('Guardado solo en este teléfono (falta pegar el archivo 9).', false);
    }
    function cambiar(n, p) {
      var P = window.AramoPerfil, que = n + ' quedó como ' + (p === 'empleado' ? 'empleado' : 'autorizado') + ' en ' + nombreTienda(sel) + '.';
      if (P.de(n, sel) === p) return;
      if (!A || !A.perfiles || (!A.perfiles().nube && A.conexion() !== 'conectado' && A.conexion() !== 'conectando' && A.conexion() !== 'sin-internet')) { local(n, p); return; }
      ocupado = true; pinta(); decir('Guardando…', false);
      A.cambiarPerfil(sel, n, p).then(function (r) {
        ocupado = false;
        if (r && r.ok) { pinta(); decir('Listo: ' + que, false); return; }
        if (r && r.motivo === 'sin-nube') { local(n, p); return; }
        pinta(); decir((r && MOTIVO_P[r.motivo]) || (r && r.motivo === 'sin-conexion' ? MOTIVO_P.permiso : 'No se pudo guardar. Revisá el internet y probá otra vez.'), true);
      });
    }
    /* La contraseña propia del líder: como la de la tienda la saben varios, sin esto cualquiera podría entrar con su nombre */
    function pintaMia(t, mal) {
      var q = quienSesion(); if (!lider || !q) return;
      var tiene = !!(A && A.tienePropia && A.tienePropia(q.nombre)), puede = !!(A && A.perfiles && A.perfiles().nube && A.perfiles().conectado);
      function campo(id, et) { return '<label class="ui-campo"><span class="ui-campo-et">' + et + '</span><input class="ui-campo-in" id="' + id + '" type="password" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*"></label>'; }
      mia.innerHTML = '<h3 class="ui-grupo-tit cai-tit">Mi contraseña (' + esc(q.nombre) + ')</h3>' +
        '<p class="aj6-txt">' + (tiene ? 'Tenés una solo tuya: al entrar como ' + esc(q.nombre) + ' se pide esa, en cualquier teléfono.' : 'Ahora entrás con la de la tienda, que otras personas también saben. Ponete una solo tuya para que nadie más entre como ' + esc(q.nombre) + '.') + '</p>' +
        (puede ? campo('caeMiaAct', tiene ? 'La tuya de ahora' : 'La de la tienda') + campo('caeMiaN1', 'La nueva (4 números)') + campo('caeMiaN2', 'Escribila otra vez') +
          '<p class="cae-aj-msg' + (mal ? ' mal' : ' bien') + '" id="caeMiaMsg" role="' + (mal ? 'alert' : 'status') + '"' + (t ? '' : ' hidden') + '>' + esc(t || '') + '</p>' +
          '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cae-mia="guardar">Guardar mi contraseña</button>' +
          (tiene ? '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cae-mia="quitar">Quitarla y usar la de la tienda</button>' : '')
          : '<p class="aj6-txt">' + (A && A.perfiles && A.perfiles().nube ? 'Se puede cambiar cuando este teléfono esté conectado.' : 'Se puede poner cuando esté pegado el archivo 9.') + '</p>');
    }
    mia.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cae-mia]'); if (!b || b.disabled) return;
      var quitar = b.getAttribute('data-cae-mia') === 'quitar';
      var v = function (id) { var x = mia.querySelector('#' + id); return x ? x.value : ''; };
      var act = v('caeMiaAct'), n1 = v('caeMiaN1'), n2 = v('caeMiaN2');
      function decirMia(t) { var m = mia.querySelector('#caeMiaMsg'); if (m) { m.textContent = t; m.hidden = false; m.className = 'cae-aj-msg mal'; m.setAttribute('role', 'alert'); } }
      if (!/^\d{4}$/.test(act)) { decirMia('Escribí tu contraseña de ahora (4 números).'); return; }
      if (!quitar) {
        if (!/^\d{4}$/.test(n1)) { decirMia('La nueva tiene que ser de 4 números.'); return; }
        if (n1 === FABRICA) { decirMia('1234 la sabe todo el mundo: poné otra.'); return; }
        if (n1 !== n2) { decirMia('Las dos contraseñas nuevas no son iguales.'); return; }
      }
      b.disabled = true;
      A.ponerPropia(act, quitar ? '' : n1).then(function (r) {
        if (r && r.ok) { pintaMia(quitar ? 'Listo: volvés a entrar con la de la tienda.' : 'Listo: desde ahora entrás con tu contraseña.'); return; }
        b.disabled = false; decirMia(r && r.motivo === 'clave' ? 'La de ahora no es. Probá otra vez.' : (r && MOTIVO_P[r.motivo]) || 'No se pudo guardar. Revisá el internet y probá otra vez.');
      }, function () { b.disabled = false; decirMia('No se pudo guardar. Probá otra vez.'); });
    });
    function decir(t, mal) { msgT = t; msgMal = !!mal; var m = card.querySelector('#caePeMsg'); if (m) { m.textContent = t; m.hidden = !t; m.className = 'cae-aj-msg' + (mal ? ' mal' : ' bien'); m.setAttribute('role', mal ? 'alert' : 'status'); } }
    // guardar la lista nueva: en la nube (se ve en todos) o, sin nube, en este aparato
    function poner(L, okTxt) {
      if (!N()) { ponerPersonas(sel, L); pinta(); decir(okTxt, false); return; }
      ocupado = true; var viejo = actual(sel); decir('Guardando…', false);
      N().guardarLista(sel, L).then(function (r) {
        ocupado = false; pinta();
        if (r && r.ok) decir(okTxt, false);
        else { pinta(); decir(r && r.motivo === 'tope' ? 'Caben 20 nombres por tienda.' : r && r.motivo === 'permiso' ? 'Esta cuenta no puede cambiar los nombres.' : 'No se pudo guardar en la nube. Probá de nuevo en un momento.', true); }
      });
    }
    function agregar() {
      var inp = card.querySelector('#caePeNombre'), n = limpiar(inp ? inp.value : ''), L = actual(sel);
      if (!n) { decir('Escribí el nombre.', true); if (inp) inp.focus(); return; }
      if (L.some(function (x) { return igual(x, n); })) { decir(n + ' ya está en la lista.', true); return; }
      if (L.length >= 20) { decir('Caben 20 nombres por tienda.', true); return; }
      poner(L.concat([n]), 'Listo: ' + n + ' ya sale al entrar.');
    }
    card.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cae-pe]'); if (!b || b.disabled || ocupado) return;
      var a = b.getAttribute('data-cae-pe'), i = +b.getAttribute('data-i'), L = actual(sel);
      if (a === 't') { sel = b.getAttribute('data-k'); msgT = ''; pinta(); return; }
      if (a === 'perfil') { cambiar(b.getAttribute('data-n'), b.getAttribute('data-p')); return; }
      if (a === 'agrega') { agregar(); return; }
      if (a === 'quita') { var q = L[i]; poner(L.filter(function (_, j) { return j !== i; }), q + ' ya no sale al entrar.'); return; }
      if (a === 'sube' && i > 0) { var A = L.slice(); var t = A[i - 1]; A[i - 1] = A[i]; A[i] = t; poner(A, 'Orden cambiado.'); return; }
      if (a === 'baja' && i < L.length - 1) { var B = L.slice(); var u = B[i + 1]; B[i + 1] = B[i]; B[i] = u; poner(B, 'Orden cambiado.'); return; }
    });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'caePeNombre') { e.preventDefault(); agregar(); } });
    pinta(); c.appendChild(card);
    if (lider) { pintaMia(); c.appendChild(mia); }
    // al abrir se trae lo último de la nube (segundo plano) y se vuelve a dibujar
    if (window.CalmaNubeP) window.CalmaNubeP.refrescar(true).then(function () { if (card.isConnected && !ocupado) pinta(); });
    if (lider && A && A.traerPerfiles) Promise.all([A.traerPerfiles(true), A.propia ? A.propia(quienSesion().nombre) : null]).then(function () { if (card.isConnected && !ocupado) { pinta(); if (!mia.querySelector('input:focus') && !Array.prototype.some.call(mia.querySelectorAll('input'), function (x) { return x.value; })) pintaMia(); } });
  }

  window.CalmaEntrada = {
    guardarClave: guardarClave, ponerClaves: ponerClaves, huella: huella, otraVez: otraVez, abrirPersonas: abrirPersonas,
    huellaDe: function (k) { var g = hashGuardado(k); return g ? Promise.resolve(g) : huella(FABRICA); },
    repintar: repintar, filaPersonas: filaPersonas, pastilla: pastilla, quien: quienSesion, cuando: cuando, hojaPersona: hojaPersona, irAPaso: irAPaso, salir: salir, ajustes: ajustes,
    personas: personas, entradas: entradas, nombre: function () { var q = quienSesion(); return q ? q.nombre : ''; }
  };
})();

/* ═════════════════════════════════════════════════════════════════════════════
   6 · PERSONAS Y ENTRADAS EN LA NUBE  (window.CalmaNubeP)
   Una lista de personas por tienda que se define UNA vez (Ajustes → Personas que entran) y sale en todos los aparatos, y la entrada anotada para
   todos («Última entrada» de la más reciente entre TODOS los aparatos de esa tienda). Va en dos tablas privadas de la nube, por funciones
   (5-PERSONAS-Y-ENTRADAS.sql) que se llaman con la llave pública, igual que Inventario y el POS: no hace falta ninguna cuenta de personal.
   Reglas: cada tienda aparte (la función siempre trabaja con una sola); entrar NUNCA espera a la nube (todo es en segundo plano y con
   tiempo límite); sin el SQL pegado o sin conexión todo sigue como antes (lista y horas del aparato) y no sale ningún aviso. Lo último que
   contestó la nube se guarda en el aparato (aramo_nube_personas) para que los nombres salgan también si la nube tarda.
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C) return;
  var CK = 'aramo_nube_personas', TIEMPO = 5000, URL = 'https://gtzkrdefkcbrjzwoehth.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
  var S = { listo: null, tl: 0, personas: null, ultimas: null, t: 0, cargando: null, listoP: null };
  try { var g = JSON.parse(localStorage.getItem(CK) || 'null'); if (g && g.personas) { S.personas = g.personas; S.ultimas = g.ultimas || {}; S.t = g.t || 0; S.listo = true; } } catch (e) {}
  function guardar() { try { localStorage.setItem(CK, JSON.stringify({ personas: S.personas, ultimas: S.ultimas, t: S.t })); } catch (e) {} }
  function llamar(fn, args) {
    var f = window.fetch ? window.fetch.bind(window) : null; if (!f) return Promise.reject(new Error('sin fetch'));
    var p = f(URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
      .then(function (r) { return r.json().then(function (j) { return { st: r.status, j: j }; }, function () { return { st: r.status, j: null }; }); });
    return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('tarda')); }, TIEMPO); })]);
  }
  function avisarCambio() { try { if (window.CalmaEntrada && window.CalmaEntrada.repintar) window.CalmaEntrada.repintar(); } catch (e) {} }
  // ¿está pegado el SQL? (true · false si la función no existe · null si no se sabe). Si todavía no estaba, se vuelve a preguntar al minuto.
  function sabeListo() {
    if (S.listo === true) return Promise.resolve(true);
    if (S.listo === false && Date.now() - S.tl < 60000) return Promise.resolve(false);
    if (S.listoP) return S.listoP;
    S.listoP = llamar('aramo_personas_listo').then(function (r) {
      if (r.st === 200 && r.j === true) S.listo = true;
      else if (r.st === 404 || (r.j && /PGRST202|Could not find the function/i.test(JSON.stringify(r.j)))) { S.listo = false; S.tl = Date.now(); }
      return S.listo;
    }, function () { return S.listo; }).then(function (v) { S.listoP = null; return v; });
    return S.listoP;
  }
  // traer las listas y las últimas entradas (segundo plano; nunca bloquea nada)
  function refrescar(forzar) {
    if (S.cargando) return S.cargando;
    if (!forzar && S.listo === true && Date.now() - S.t < 15000) return Promise.resolve(!!S.personas);
    S.cargando = sabeListo().then(function (ok) {
      if (ok !== true) return false;
      return Promise.all([llamar('aramo_personas_leer'), llamar('aramo_entradas_ultimas')]).then(function (r) {
        var a = r[0], b = r[1], antes = JSON.stringify([S.personas, S.ultimas]);
        if (a.st === 200 && a.j && a.j.ok) { S.personas = a.j.personas || {}; }
        if (b.st === 200 && b.j && b.j.ok) { S.ultimas = b.j.ultimas || {}; }
        S.t = Date.now(); guardar();
        if (JSON.stringify([S.personas, S.ultimas]) !== antes) avisarCambio();
        return !!S.personas;
      });
    }).catch(function () { return false; }).then(function (v) { S.cargando = null; return v; });
    return S.cargando;
  }
  // anotar la entrada (como marcar tarjeta): la hora la pone la nube; si falla, la entrada igual queda en el aparato
  function anotar(k, nombre) {
    return sabeListo().then(function (ok) {
      if (ok !== true) return false;
      return llamar('aramo_entrada_anotar', { p_sucursal: k, p_nombre: nombre }).then(function (r) {
        if (r.st === 200 && r.j && r.j.ok) { S.ultimas = S.ultimas || {}; S.ultimas[k] = { at_ms: r.j.at_ms, nombre: nombre }; S.t = Date.now(); guardar(); return true; }
        return false;
      });
    }).catch(function () { return false; });
  }
  // cambiar la lista de una tienda (Ajustes); devuelve {ok, nombres} o {ok:false, motivo}
  function guardarLista(k, nombres) {
    return llamar('aramo_personas_guardar', { p_sucursal: k, p_nombres: nombres }).then(function (r) {
      if (r.st === 200 && r.j && r.j.ok) { S.personas = S.personas || {}; S.personas[k] = r.j.nombres; S.t = Date.now(); guardar(); avisarCambio(); return r.j; }
      return { ok: false, motivo: (r.j && r.j.motivo) || 'nube' };
    }, function () { return { ok: false, motivo: 'tarda' }; });
  }
  // Sumar nombres a la lista de una tienda SIN pisar lo que otro aparato acaba de guardar: primero se trae la lista al día y después se guarda la unión.
  // Así los nombres se llenan solos: el que alguien usa para entrar en un teléfono sale ya puesto en todos los demás de esa tienda (orden del dueño:
  // «ya deberían estar preseleccionados los nombres»). Tope de la nube: 20 por tienda. Quitar uno se hace en Ajustes → Personas que entran.
  function mismo(a, b) { var f = function (x) { return String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }; return f(a) === f(b); }
  function sumar(k, nombres) {
    if (['moravia', 'angeles', 'todas'].indexOf(k) < 0) return Promise.resolve(false);
    return sabeListo().then(function (ok) {
      if (ok !== true) return false;
      return refrescar(true).then(function () {
        if (!S.personas) return false;
        var ya = lista(k), faltan = [];
        (nombres || []).forEach(function (n) { n = String(n || '').trim(); if (n && !ya.concat(faltan).some(function (y) { return mismo(y, n); })) faltan.push(n); });
        if (!faltan.length) return true;
        var nueva = ya.concat(faltan).slice(0, 20);
        if (nueva.length === ya.length) return false;                       // la lista de la nube ya está llena
        return guardarLista(k, nueva).then(function (r) { return !!(r && r.ok); });
      });
    }).catch(function () { return false; });
  }
  // Una sola vez por aparato y por tienda: los nombres que este aparato ya tenía guardados suben a la lista de todos.
  function sembrar() {
    if (S.listo !== true || !S.personas) return;
    var hecho = {}, loc = {};
    try { hecho = JSON.parse(localStorage.getItem('aramo_personas_subidas') || '{}') || {}; } catch (e) {}
    try { loc = JSON.parse(localStorage.getItem('aramo_personas') || '{}') || {}; } catch (e) {}
    ['moravia', 'angeles', 'todas'].reduce(function (antes, k) {
      var l = Array.isArray(loc[k]) ? loc[k].filter(function (x) { return typeof x === 'string' && x; }) : [];
      if (hecho[k] || !l.length) return antes;
      return antes.then(function () { return sumar(k, l); }).then(function (ok) { if (ok) { hecho[k] = 1; try { localStorage.setItem('aramo_personas_subidas', JSON.stringify(hecho)); } catch (e) {} } });
    }, Promise.resolve()).catch(function () {});
  }
  // ¿se usan los nombres de la nube? (SQL pegado y la lista a mano)
  function activa() { return S.listo === true && !!S.personas; }
  function lista(k) { var l = S.personas && S.personas[k]; return Array.isArray(l) ? l.slice() : []; }
  function ultima(k) { var u = S.ultimas && S.ultimas[k]; return u && u.at_ms ? { at: +u.at_ms, quien: u.nombre || '' } : null; }
  window.CalmaNubeP = { activa: activa, lista: lista, ultima: ultima, refrescar: refrescar, anotar: anotar, guardarLista: guardarLista, sumar: sumar, listo: function () { return S.listo; } };

  C.listo(function () {
    refrescar(true).then(sembrar);
  });
})();
