// calma-cobrar.js — «Calma» · ARAMO POS celular (pos/cobrar.html).
// Solo se carga con el interruptor prendido, en: pos/cobrar.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (todo lo demás es CSS en calma-cobrar.css):
//   · Pone en <html> la tienda del aparato (data-suc) para pintar el punto verde de Moravia o naranja de Los Ángeles.
//   · Cambia los emojis de la interfaz (avisos, menú de la nube, clave, «¿cómo se vende?», envío) por íconos de trazo.
//   · Agrega la entrada «Pantalla» (letra grande y diseño) al menú «Más».
//   · En «Cobrado» deja el total solo y grande (el texto de cómo pagó baja a otro renglón).
// No toca ninguna lógica: solo mira lo que la app ya pintó y lo afina. Todo es idempotente (si ya está afinado, no hace nada).
Calma.listo(function () {
  'use strict';
  var d = document, h = d.documentElement;

  // ── emojis de interfaz → íconos ──
  var EMO_G = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2300}-\u{23FF}\u{FE0F}\u{200D}\u{2302}]/gu;
  var EMO_T = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2300}-\u{23FF}\u{FE0F}\u{200D}\u{2302}]/u;
  function textos(raiz, prueba) {
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), n, lista = [];
    while ((n = w.nextNode())) if (prueba(n.nodeValue)) lista.push(n);
    return lista;
  }
  function limpiar(raiz) {
    if (!raiz) return;
    textos(raiz, function (v) { return EMO_T.test(v); }).forEach(function (t) {
      t.nodeValue = t.nodeValue.replace(EMO_G, '').replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
    });
  }
  function tiene(el) { return !!(el && el.querySelector && el.querySelector(':scope > .ic')); }

  // menú de la nube (pos-web.js): cada renglón con su ícono
  var ICO_PW = { actualizar: 'actualizar', usar: 'caja', subir: 'nube', copia: 'descargar', importar: 'bajar', nombre: 'editar', olvidar: 'candado', salir: 'inicio' };
  function menuNube() {
    var m = d.getElementById('pwMenu'); if (!m) return;
    var t = m.querySelector('.pw-m-t');
    if (t) textos(t, function (v) { return /\bLASR\s/.test(v); }).forEach(function (n) { n.nodeValue = n.nodeValue.replace(/\bLASR\s+/g, ''); });
    if (t && !tiene(t)) { limpiar(t); t.insertAdjacentHTML('afterbegin', Calma.icono('recibo', { t: 24 })); }
    var s = m.querySelector('.pw-m-s'); if (s) limpiar(s);
    m.querySelectorAll('button[data-pw]').forEach(function (b) {
      if (tiene(b)) return;
      limpiar(b);
      var ic = ICO_PW[b.getAttribute('data-pw')];
      if (ic) b.insertAdjacentHTML('afterbegin', Calma.icono(ic, { t: 22 }));
    });
  }

  // capas de entrada (clave, local, sin internet): sin emojis ni siglas
  function capa() {
    var c = d.getElementById('pwCapa'); if (!c || c.hidden) return;
    textos(c, function (v) { return EMO_T.test(v) || /\bLASR\s/.test(v); }).forEach(function (t) {
      t.nodeValue = t.nodeValue.replace(EMO_G, '').replace(/\bLASR\s+/g, '').replace(/^\s+/, '');
    });
  }

  // «Elegir local»: sin siglas («Tienda LASR» → «Tienda Los Ángeles»)
  function locales() {
    d.querySelectorAll('#pwCapa .pw-sucs .pw-btn').forEach(function (a) {
      var m = a.querySelector('small'); if (!m) return;
      var zona = (a.getAttribute('href') || '').indexOf('angeles') >= 0 ? 'Los Ángeles' : 'Moravia';
      if (m.textContent !== 'Tienda ' + zona) m.textContent = 'Tienda ' + zona;
    });
  }

  // avisos que flotan; un error de red se dice en español sencillo
  function avisos() {
    var a = d.getElementById('cbAviso');
    if (a) textos(a, function (v) { return /Failed to fetch|NetworkError|Load failed/i.test(v); }).forEach(function (t) {
      t.nodeValue = t.nodeValue.replace(/Failed to fetch|NetworkError[^.]*|Load failed/i, 'no hay internet. Probá otra vez');
    });
    limpiar(a); limpiar(d.getElementById('pwToast'));
  }

  // la cuenta se llama igual en la pastilla de arriba y en la cabecera: la cabecera dice qué se edita, no repite el nombre
  function cabecera() {
    var on = d.querySelector('#cbCuentas .cb-cta.on b'), n = d.querySelector('#cb .cb-cab-n');
    if (!n) return;
    var b = n.querySelector('b'), igual = !!(on && b && b.textContent.trim() === on.textContent.trim());
    if (n.classList.contains('ca-co-dup') !== igual) n.classList.toggle('ca-co-dup', igual);
  }

  // «¿Cómo se vende?» y «¿De qué departamento?»: íconos en vez de emojis
  var ICO_OP = { unidad: 'manzana', kg: 'balanza', caja: 'paquete', verduleria: 'canasta', bodega: 'bolsa' };
  function opciones() {
    d.querySelectorAll('#cbHoja .cb-boton[data-v]').forEach(function (b) {
      var i = b.querySelector(':scope > i'); if (!i) return;
      var ic = ICO_OP[b.getAttribute('data-v')];
      if (ic) i.outerHTML = Calma.icono(ic, { t: 34 });
      else i.remove();
    });
  }

  // el envío es una línea de la cuenta, no un producto: ícono de moto en vez del emoji
  function envio() {
    d.querySelectorAll('#cb .cb-plato > i').forEach(function (i) {
      if (i.textContent.replace(/\uFE0F/g, '') === '\u{1F6F5}') i.innerHTML = Calma.icono('moto', { t: 26 });
    });
  }

  // menú «Más»: se agrega la entrada «Pantalla»
  function mas() {
    var m = d.querySelector('#cbHoja .cb-menu');
    if (!m || m.classList.contains('cb-m1') || m.querySelector('[data-calma="pantalla"]')) return;
    m.insertAdjacentHTML('beforeend', '<button type="button" data-calma="pantalla">' + Calma.icono('letra', { t: 22 }) +
      '<span><b>Pantalla</b><small>Letra grande y diseño de la app</small></span></button>');
  }

  // «Cobrado»: el total solo y grande; cómo pagó, en el renglón de abajo
  function cobrado() {
    var p = d.querySelector('#cb .cb-listo-t');
    if (!p || p.classList.contains('ca-co-partido')) return;
    var b = p.firstElementChild, t = b && b.nextSibling;
    if (!b || b.tagName !== 'B' || !t || t.nodeType !== 3) return;
    t.nodeValue = t.nodeValue.replace(/^\s*·\s*/, '');
    p.classList.add('ca-co-partido');
  }

  // la tienda del aparato: verde Moravia · naranja Los Ángeles
  function tienda() {
    var s = '';
    try { s = window.CobrarARAMO.S.suc || ''; } catch (e) {}
    if (!s) { var m = /[?&]suc=(\w+)/.exec(location.search); s = m ? m[1] : ''; }
    if (s && h.getAttribute('data-suc') !== s) h.setAttribute('data-suc', s);
  }

  function afinar() { tienda(); avisos(); menuNube(); capa(); locales(); opciones(); envio(); mas(); cobrado(); cabecera(); }

  var programado = false;
  function pronto() {
    if (programado) return;
    programado = true;
    requestAnimationFrame(function () { programado = false; try { afinar(); } catch (e) {} });
  }
  new MutationObserver(pronto).observe(d.body, { childList: true, subtree: true });
  afinar();
  try { Calma.colorBarra(); } catch (e) {}
});
