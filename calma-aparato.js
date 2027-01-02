/* ═════════════════════════════════════════════════════════════════════════════
   ARAMO · «Calma» · calma-aparato.js   (24 dic 2026 · v166, 1 ene 2027)
   Lo de ESTE aparato. Nada de esto pide trámites: pasa solo y por detrás.
     1 · CONECTARSE (v166, «que todo funcione desde mi app… mucho más simple y sencillo… sin tanto burocratismo»): con el nombre y la contraseña
         de la pantalla 1 el aparato queda conectado (nube: aramo_aparato_entrar, archivo 9). Si no había internet, se conecta solo cuando
         vuelva; un aparato que ya había entrado antes se conecta solo al abrir, sin escribir nada. Ya no hay ventana de «teléfono nuevo»,
         ni número, ni «otro teléfono tiene que dar permiso».
     2 · «Deben de llegar aunque la app esté cerrada»: el teléfono queda anotado para los avisos de SU tienda (Web Push). El texto del aviso lo
         arma service-worker.js; quién recibe qué lo decide la nube (archivo 6). Moravia y Los Ángeles nunca se mezclan. El permiso del
         teléfono se pide UNA vez, justo después de entrar.
     3 · El POS abierto directo desde su ícono viene aquí a decir quién entra (?volver=…, pos/pos-entrada.js) y vuelve solo.
     4 · Los perfiles (líder, autorizado, empleado) bajan de la nube a aramo-perfiles.js; cambiarlos los revisa la nube (solo el líder).
   Sin el archivo 9 en la nube la app sigue igual que antes, sin ninguna ventana: la hoja «Quién entró» solo dice que todavía no está conectado.
   En la pantalla 1 no sale NADA de esto (regla del dueño), y dentro del POS (?solo=pedidos) no corre.
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, C = window.Calma;
  if (!C || /[?&](solo|mini|pos|portada)=/.test(location.search)) return;
  var esc = C.esc;
  function ic(n, t) { return C.icono(n, { t: t || 20 }); }
  function N() { return window.AramoNube || null; }
  function jl(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function js(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function quien() { try { var q = JSON.parse(sessionStorage.getItem('aramo_quien_sesion') || 'null'); return q && q.nombre ? q : null; } catch (e) { return null; } }
  function enPantalla1() { var L = d.getElementById('loc'); return !!(L && L.classList.contains('open')); }
  function estadoNube() { var n = N(); try { return (n.authEstadoReal || n.authEstado)() || {}; } catch (e) { return {}; } }
  function personal() { return !!estadoNube().personal; }
  function usuario() { return estadoNube().user || null; }
  // ¿de verdad no es del personal? La sesión puede estar todavía acomodándose (o sin señal): se pregunta unas veces antes de decir que no
  function esPersonal(veces) {
    if (personal()) return Promise.resolve(true);
    if (veces <= 0) return Promise.resolve(false);
    return new Promise(function (r) { setTimeout(r, 500); }).then(function () { return esPersonal(veces - 1); });
  }
  var NOM = { moravia: 'Moravia', angeles: 'Los Ángeles', todas: 'las dos tiendas' };
  var K = { listo: 'aramo_aparatos_listo', siete: 'aramo_entra_con_clave', av: 'aramo_avisos_tienda', ofrecido: 'aramo_avisos_ofrecido',
    llave: 'aramo_entrada_llave', salio: 'aramo_entrada_salio', mala: 'aramo_entrada_mala', cuenta: 'aramo_aparato_cuenta',
    propias: 'aramo_claves_propias', propiaOk: 'aramo_claves_propias_ok', perf: 'aramo_perfiles_nube', visto: 'aramo_perfiles_visto' };
  var APARATO = /@aparatos\.invalid$/;
  function nube(fn, args) { var n = N(); return n && n.pedirANube ? n.pedirANube(fn, args) : Promise.reject(new Error('sin nube')); }
  function conTope(p, ms) { return new Promise(function (si, no) { var t = setTimeout(function () { no(new Error('la nube no respondió')); }, ms); Promise.resolve(p).then(function (v) { clearTimeout(t); si(v); }, function (e) { clearTimeout(t); no(e); }); }); }
  function noEsta(e) { return /could not find|schema cache|does not exist/i.test(String(e && e.message || e)); }
  function norm(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function repintar() { try { var P = window.AramoPuerta; if (P && P.pintarPuerta && !enPantalla1()) P.pintarPuerta(); } catch (e) {} }   // el Inicio, donde sale el renglón (tira)
  function entrada() { return window.CalmaEntrada || null; }

  /* ── ¿la nube ya tiene el archivo 6 (avisos)? Un «sí» se recuerda; un «no» se vuelve a preguntar al rato ── */
  var LISTO = jl(K.listo) === true ? true : null, preguntando = null, noHasta = 0;
  function hayNube() {
    if (LISTO) return Promise.resolve(true);
    if (Date.now() < noHasta) return Promise.resolve(false);
    return preguntando || (preguntando = nube('aramo_aparatos_listo').then(function (r) { return r === true; }, function () { return false; }).then(function (v) {
      preguntando = null; LISTO = v || null; if (v) js(K.listo, true); else noHasta = Date.now() + 5 * 60e3; return v;
    }));
  }

  /* ═══ 1 · AVISOS CON LA APP CERRADA ═══ */
  var AV = { estado: '', ocupado: false };                                     // '' sin saber · on · off · pedir · negado · ios · no
  function sonidoOn() { var r = jl('aramo_receptor'); return !r || r.sonido !== false; }
  function soporte() {
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok';
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var inst = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return ios && !inst ? 'ios' : 'no';
  }
  function permiso() { try { return Notification.permission; } catch (e) { return 'denied'; } }
  function pedirPermiso() {
    return new Promise(function (res) {
      var r; try { r = Notification.requestPermission(res); } catch (e) { return res('denied'); }
      if (r && r.then) r.then(res, function () { res('denied'); });
    });
  }
  function bytes(s) { var r = s.replace(/-/g, '+').replace(/_/g, '/'), b = atob(r + '='.repeat((4 - r.length % 4) % 4)); return Uint8Array.from(b, function (c) { return c.charCodeAt(0); }); }
  function misma(buf, b) { var a = new Uint8Array(buf); if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function suscribir(llave) {
    var k = bytes(llave);
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error('sin service worker')); }, 10000); })]).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        if (s && s.options && s.options.applicationServerKey && !misma(s.options.applicationServerKey, k)) return s.unsubscribe().then(function () { return null; });
        return s;
      }).then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); });
    });
  }
  function ponerAV(e) { if (AV.estado !== e) { AV.estado = e; repintar(); } }
  // Deja este aparato anotado en su tienda (o lo saca). Corre sola al entrar, al conectarse, al volver a la app y al tocar la campana.
  function avisos() {
    var q = quien(); if (!q || AV.ocupado || !personal()) return Promise.resolve();
    AV.ocupado = true;
    return hayNube().then(function (si) {
      if (!si) return;
      var s = soporte();
      if (s !== 'ok') return ponerAV(s);
      if (!sonidoOn()) return apagar().then(function () { ponerAV('off'); });
      var p = permiso();
      if (p === 'denied') return ponerAV('negado');
      if (p !== 'granted') return ponerAV('pedir');
      return nube('aramo_avisos_listo').then(function (llave) {
        if (typeof llave !== 'string' || llave.length < 80) return ponerAV('');
        return suscribir(llave).then(function (sub) {
          var j = sub.toJSON ? sub.toJSON() : sub;
          return nube('aramo_avisos_tienda_prender', { p_sucursales: q.k === 'todas' ? ['moravia', 'angeles'] : [q.k], p_sub: j, p_url: location.origin + location.pathname }).then(function (r) {
            if (r && r.ok) { js(K.av, { ep: j.endpoint, k: q.k, t: Date.now() }); ponerAV('on'); }
          });
        });
      });
    }).then(null, function (e) { try { console.warn('[aparato] avisos', e && e.message || e); } catch (x) {} }).then(function () { AV.ocupado = false; });
  }
  function apagar() {
    var v = jl(K.av); if (!v || !v.ep) return Promise.resolve();
    js(K.av, null);
    return nube('aramo_avisos_tienda_apagar', { p_endpoint: v.ep }).then(null, function () { js(K.av, v); });
  }
  // El permiso del teléfono solo se puede pedir con un toque: una sola vez, un cuadro corto, justo después de entrar (nunca en la pantalla 1).
  // Si ya lo dio, no se pregunta nada: avisos() lo anota solo. En el iPhone sin el ícono queda el renglón del Inicio con los pasos.
  function ofrecerAvisos(n) {
    if (jl(K.ofrecido) || !personal() || !quien() || enPantalla1() || soporte() !== 'ok' || permiso() !== 'default' || !sonidoOn()) return;
    hayNube().then(function (si) {
      if (!si || jl(K.ofrecido) || !quien() || enPantalla1() || permiso() !== 'default') return;
      if (d.querySelector('.ca-hoja,.mo-sheet.open,#moSheet.open,.ui-hoja')) { if ((n || 0) < 20) setTimeout(function () { ofrecerAvisos((n || 0) + 1); }, 1500); return; }
      js(K.ofrecido, true);
      C.hoja('¿Te avisamos los pedidos?', '<div class="cap"><p class="cap-tx">' + (equipo() === 'Computadora' ? 'Esta computadora' : 'Este teléfono') + ' va a sonar cuando entre un pedido, aunque ARAMO esté cerrado.</p>' +
        '<button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cap="avisar-si">' + ic('aviso', 20) + 'Sí, avisarme</button>' +
        '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cap="avisar-no">Ahora no</button></div>', { clase: 'cap-hoja' });
    });
  }
  function prenderTocando() {
    var s = soporte();
    if (s === 'ios') return hojaIos();
    if (s !== 'ok') return;
    if (!sonidoOn()) { var b = d.querySelector('#puIn [data-pu="avisos-toggle"]'); if (b) b.click(); }
    (permiso() === 'default' ? pedirPermiso() : Promise.resolve(permiso())).then(function (p) {
      if (p === 'denied') { ponerAV('negado'); return hojaNegado(); }
      return avisos();
    }).then(function () { if (d.querySelector('.cae-hoja') && entrada()) entrada().hojaPersona(); });
  }
  function hojaIos() {
    C.hoja('Avisos con la app cerrada', '<div class="cap"><p class="cap-tx">En el iPhone hace falta tener ARAMO en la pantalla de inicio. Se hace una sola vez:</p>' +
      '<ol class="cap-pasos"><li>Tocá <b>Compartir</b> en Safari (el cuadrito con la flecha).</li><li>Tocá <b>Agregar a pantalla de inicio</b>.</li><li>Abrí ARAMO desde ese ícono, entrá y aceptá los avisos.</li></ol></div>', { clase: 'cap-hoja' });
  }
  function hojaNegado() {
    C.hoja('Los avisos están bloqueados', '<div class="cap"><p class="cap-tx">Este aparato tiene bloqueados los avisos de ARAMO. Se prenden en los ajustes del teléfono: <b>Notificaciones → ARAMO</b> (o tocando el candado al lado de la dirección) → <b>Permitir</b>.</p></div>', { clase: 'cap-hoja' });
  }

  /* ═══ 2 · EL APARATO SE CONECTA SOLO ═══
     La llave es {k tienda, nombre, h huella de la contraseña}: la que se acaba de escribir, la guardada de la última entrada o, en un aparato
     que entró antes de la v166, la que ya había comprobado (la de su tienda, o 1234). La contraseña misma nunca se guarda. */
  var LLAVE = null, ESCRITA = null, VUELO = null, FRENO = 0, NECESITA = false, sinSieteAt = 0, antesCon = '';
  var HAY7 = jl(K.siete) === true ? true : null;                                // ¿la nube ya deja conectar con la contraseña? (archivo 9)
  function siete(v) { HAY7 = v; js(K.siete, v ? true : null); if (v === false) sinSieteAt = Date.now(); return v; }
  function hay7() {                                                             // sin datos contesta «tienda»; si no existe, da error
    if (HAY7 != null) return Promise.resolve(HAY7);
    return nube('aramo_aparato_entrar', { p_sucursal: '', p_nombre: '', p_huella: '', p_secreto: '', p_equipo: '' }).then(function (r) { return siete(!!(r && r.motivo)); }, function (e) { return noEsta(e) ? siete(false) : null; });
  }
  function equipo() { var u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Computadora'; }
  function secreto() { var a = new Uint8Array(32); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  function conexion() {
    if (personal()) return 'conectado';
    if (VUELO) return 'conectando';
    if (navigator.onLine === false) return 'sin-internet';
    if (HAY7 === false) return 'sin-nube';
    if (NECESITA) return 'clave';
    if (FRENO > Date.now()) return 'tope';
    return 'falta';
  }
  function contar() {                                                           // la hoja «Quién entró» y el Inicio se ponen al día solos
    var c = conexion(); if (c === antesCon) return; antesCon = c;
    try { window.dispatchEvent(new CustomEvent('aramo-conexion', { detail: c })); } catch (e) {}
    repintar();
  }
  function propiasLocal() { var l = jl(K.propias); return Array.isArray(l) ? l : []; }
  function tienePropia(nombre) { return propiasLocal().indexOf(norm(nombre)) >= 0; }
  function propiaGuardada(nombre) { return (jl(K.propiaOk) || {})[norm(nombre)] || ''; }
  function guardarPropia(nombre, h) { var o = jl(K.propiaOk) || {}; if (h) o[norm(nombre)] = h; else delete o[norm(nombre)]; js(K.propiaOk, o); }
  function derivar() {
    var E = entrada(); if (!E || !E.huellaDe) return Promise.resolve(null);
    var q = quien(), k = q && q.k, nombre = q && q.nombre;
    if (!q) {                                                                   // en la pantalla 1: el último que entró en este aparato
      var en = E.entradas() || {}, ult = '';
      Object.keys(en).forEach(function (x) { if (en[x] && en[x].quien && (!ult || en[x].at > en[ult].at)) ult = x; });
      if (!ult) return Promise.resolve(null); k = ult; nombre = en[ult].quien;
    }
    if (tienePropia(nombre)) { var c = propiaGuardada(nombre); return Promise.resolve(c ? { k: k, nombre: nombre, h: c } : null); }
    return E.huellaDe(k).then(function (h) { return { k: k, nombre: nombre, h: h }; });
  }
  function llaveGuardada() {
    if (LLAVE) return Promise.resolve(LLAVE);
    var s = jl(K.salio);                                                        // «Salir», o le quitaron el permiso: hasta que alguien vuelva a entrar
    if (s) { if (s === 'quitado') NECESITA = true; return Promise.resolve(null); }
    var g = jl(K.llave);
    return (g && g.h ? Promise.resolve(g) : derivar()).then(function (x) {
      var m = jl(K.mala);
      if (x && m && m.k === x.k && m.h === x.h) { NECESITA = true; return null; }   // esa ya dijo la nube que no es: no se insiste
      return x;
    });
  }
  function laMala(L) {
    js(K.mala, { k: L.k, h: L.h }); var g = jl(K.llave); if (g && g.h === L.h) js(K.llave, null);
    if (LLAVE && LLAVE.h === L.h) LLAVE = null;
    NECESITA = true;
    // tiene contraseña propia y adentro está con otra: sale y se le pide la suya
    var q = quien(), E = entrada();
    if (q && E && E.otraVez && tienePropia(L.nombre) && norm(q.nombre) === norm(L.nombre) && !enPantalla1()) E.otraVez(q.k, q.nombre, q.nombre + ' tiene contraseña propia. Escribila.');
  }
  function yaConectado(L) {
    js(K.cuenta, null); js(K.mala, null); js(K.llave, L); NECESITA = false; FRENO = 0; LLAVE = null;
    try { N().sincronizar(true); } catch (e) {}
    llaves(); traerPerfiles(true);
    if (quien() && !enPantalla1()) setTimeout(function () { despues(false); }, 50);
    return true;
  }
  // A este teléfono le quitaron el permiso (se perdió, ya no trabaja aquí): se le borra también la entrada al POS. Solo si la nube dice que NO; sin señal no se toca nada.
  function soltar(L, fresca) {                                                  // 'libre' · 'ya' (sí era del personal) · 'no' (no se toca) · 'red'
    var n = N(), u = usuario(); if (!u) return Promise.resolve('libre');
    return nube('aramo_es_personal').then(function (r) {
      if (r === true) return Promise.resolve(n.actualizarCuenta && n.actualizarCuenta()).then(function () { return 'ya'; });
      if (r !== false) return 'red';
      var deAparato = APARATO.test(u.email || '');
      if (deAparato) ['moravia', 'angeles'].forEach(function (k) { js('pos_clave_' + k, null); js('aramo_llave_ok_' + k, null); });
      else if (!fresca) return 'no';                                            // una cuenta con correo puesta a mano no se quita por detrás
      return Promise.resolve(n.salir()).then(function () {
        if (deAparato && !fresca) { js(K.llave, null); js(K.salio, 'quitado'); LLAVE = null; NECESITA = true; return 'no'; }   // quitado: hasta que escriba la contraseña otra vez
        return 'libre';
      });
    }).then(null, function () { return 'red'; });
  }
  function conPendiente(L) {                                                    // quedó creada la cuenta y no se alcanzó a entrar (se cortó el internet)
    var c = jl(K.cuenta), n = N(); if (!c || !c.correo) return Promise.resolve(undefined);
    return Promise.resolve(n.entrarCorreo(c.correo, c.sec)).then(function () { return esPersonal(8); }).then(function (si) {
      if (si) return yaConectado(L);
      js(K.cuenta, null); return undefined;
    }, function (e) { if (/incorrect|invalid/i.test(String(e && e.message || e))) { js(K.cuenta, null); return undefined; } return null; });
  }
  function crear(L) {
    var n = N(), sec = secreto();
    return conTope(nube('aramo_aparato_entrar', { p_sucursal: L.k, p_nombre: L.nombre, p_huella: L.h, p_secreto: sec, p_equipo: equipo() }), 12000).then(function (r) {
      siete(true);
      if (r && r.ok && r.correo) {
        js(K.cuenta, { correo: r.correo, sec: sec });
        return Promise.resolve(n.entrarCorreo(r.correo, sec)).then(function () { return esPersonal(8); }).then(function (si) { return si ? yaConectado(L) : null; });
      }
      var m = r && r.motivo;
      if (m === 'clave') { if (r.propia && !tienePropia(L.nombre)) js(K.propias, propiasLocal().concat([norm(L.nombre)])); laMala(L); return false; }
      if (m === 'tope') { FRENO = Date.now() + 5 * 60e3; return 'tope'; }
      return null;
    }).then(null, function (e) { if (noEsta(e)) siete(false); else try { console.warn('[aparato] conectar', e && e.message || e); } catch (x) {} return null; });
  }
  // 'ya' (ya estaba) · true (se conectó) · false (esa contraseña no es) · 'tope' · null (no se pudo saber: se reintenta solo)
  function intento(L, fresca) {
    var n = N(); if (!n) return Promise.resolve(null);
    if (!L) return Promise.resolve(personal() ? 'ya' : null);
    var lista = estadoNube().disponible ? Promise.resolve() : Promise.resolve(n.conectar()).then(null, function () {});
    return lista.then(function () { return esPersonal(usuario() ? 6 : 0); }).then(function (si) {   // sin cuenta puesta no hay nada que esperar: la nube contesta antes de que se entre
      if (si) { LLAVE = null; return 'ya'; }
      if (navigator.onLine === false) return null;
      if (HAY7 === false && Date.now() - sinSieteAt < 5 * 60e3) return null;
      if (FRENO > Date.now()) return 'tope';
      return soltar(L, fresca).then(function (s) {
        if (s === 'ya') { LLAVE = null; return 'ya'; }
        if (s !== 'libre') return null;
        return conPendiente(L).then(function (r) { return r === undefined ? crear(L) : r; });
      });
    });
  }
  function conectarCon(L, fresca) {                                             // la misma llave no se manda dos veces a la vez
    if (VUELO) return L && VUELO.h === L.h ? VUELO.p : VUELO.p.then(function () { return conectarCon(L, fresca); });
    var v = { h: L ? L.h : '' };
    v.p = intento(L, fresca).then(null, function () { return null; }).then(function (r) { if (VUELO === v) VUELO = null; contar(); return r; });
    if (L) { VUELO = v; setTimeout(contar, 0); }
    return v.p;
  }
  // ¿Este aparato ya es de la tienda? Si no, lo conecta con la llave que haya. Devuelve true/false.
  function asegurar(fresca) {
    return llaveGuardada().then(function (L) { return conectarCon(L, fresca); }).then(function (r) { return r === true || r === 'ya' || personal(); });
  }

  /* ── La contraseña propia (opcional): quien la tiene entra con ella, no con la de la tienda ── */
  var propiasAt = 0;
  function traerPropias(ya) {
    if (!ya && Date.now() - propiasAt < 5 * 60e3) return Promise.resolve();
    propiasAt = Date.now();
    return nube('aramo_claves_propias').then(function (l) { if (Array.isArray(l)) js(K.propias, l); }, function (e) { if (noEsta(e)) js(K.propias, null); });
  }
  function propia(nombre) {
    var fin = function () { return tienePropia(nombre); };
    return navigator.onLine === false ? Promise.resolve(fin()) : conTope(traerPropias(true), 2500).then(fin, fin);
  }
  function revisarPropia(k, nombre, h) {                                        // true · false · 'tope' · 'sin' (sin internet y sin haberla probado aquí) · null (ya no tiene)
    var sinRed = function () { var c = propiaGuardada(nombre); return c ? c === h : 'sin'; };
    return conTope(nube('aramo_clave_revisar', { p_sucursal: k, p_nombre: nombre, p_huella: h }), 7000).then(function (r) {
      if (r && r.ok) { if (r.propia !== false) guardarPropia(nombre, h); return true; }
      if (r && r.motivo === 'tope') return 'tope';
      if (r && r.propia === false) { js(K.propias, propiasLocal().filter(function (x) { return x !== norm(nombre); })); guardarPropia(nombre, ''); return null; }
      return r && r.motivo === 'clave' ? false : sinRed();
    }, sinRed);
  }
  // La pantalla 1 (calma-inicio.js) pregunta aquí antes de revisar la contraseña en el aparato. null = que la revise ella, como siempre.
  function conClave(k, nombre, h) {
    var L = ESCRITA = { k: k, nombre: nombre, h: h };
    if (tienePropia(nombre)) return revisarPropia(k, nombre, h);
    if (!N() || navigator.onLine === false) return Promise.resolve(null);
    if (personal()) return propia(nombre).then(function (es) { return es ? revisarPropia(k, nombre, h) : null; });
    // aparato sin conectar: la nube revisa la contraseña (también la propia) y de una vez lo conecta
    return conTope(conectarCon(L, true), 12000).then(function (r) { return r === true ? true : r === false ? false : r === 'tope' ? 'tope' : null; }, function () { return null; });
  }

  function pedirClave() { var q = quien(); if (entrada()) entrada().irAPaso((V && V.suc) || (q && q.k) || undefined); }
  // La contraseña cambiada en otro aparato llega a este (y al revés, desde Ajustes)
  var clavesAt = 0;
  function traerClaves() {
    if (!personal() || HAY7 === false || Date.now() - clavesAt < 60e3) return; clavesAt = Date.now();
    nube('aramo_claves_leer').then(function (o) { if (o && entrada() && entrada().ponerClaves) entrada().ponerClaves(o); }, function () {});
  }
  // true = cambió para todos · false = la de ahora no es · 'red' = sin internet · null = la nube no la lleva (queda en este aparato, como antes)
  function cambiarClave(k, actual, nueva) {
    if (!personal()) return Promise.resolve(null);
    return hay7().then(function (si) {
      if (si === false) return null; if (si == null) return 'red';
      var q = quien();
      return nube('aramo_clave_cambiar', { p_sucursal: k, p_actual: actual, p_nueva: nueva, p_quien: q ? q.nombre : '' }).then(function (r) {
        if (r && r.ok) { var g = jl(K.llave); if (g && g.k === k && g.h === actual) { g.h = nueva; js(K.llave, g); } js(K.mala, null); return true; }
        return r && r.motivo === 'clave' ? false : 'red';
      }, function () { return 'red'; });
    });
  }
  // La llave del POS: la de la tienda en la que se está (con «Las dos», las dos)
  function llaves() {
    var n = N(), q = quien(); if (!n || !n.llavePOS || !q || !personal()) return Promise.resolve();
    return Promise.all((q.k === 'todas' ? ['moravia', 'angeles'] : [q.k]).map(function (k) { return n.llavePOS(k); })).then(null, function () {});
  }

  /* ═══ 3 · PERFILES (quién es líder, autorizado o empleado) ═══ */
  var PERF = jl(K.perf) === true ? true : null, perfAt = 0;                     // ¿la nube ya guarda los perfiles? (archivo 9)
  function traerPerfiles(ya) {
    if (!personal() || (!ya && Date.now() - perfAt < 60e3)) return Promise.resolve();
    perfAt = Date.now();
    return nube('aramo_perfiles_leer').then(function (o) {
      var antes = PERF; PERF = true; js(K.perf, true);
      var P = window.AramoPerfil;
      if (P && o && Object.keys(o).some(function (c) { return o[c] === 'lider'; })) {   // sin líder no se toca nada: nadie se queda afuera por una respuesta rara
        var g = jl('aramo_perfiles') || {}, igual = g.nube && JSON.stringify(ordenar(g.m)) === JSON.stringify(ordenar(o));
        if (!igual) { P.guardar(o, true); repintar(); return; }
      }
      if (antes !== true) repintar();
    }, function (e) { if (noEsta(e)) { PERF = false; js(K.perf, null); } });
  }
  function ordenar(m) { var r = {}; Object.keys(m || {}).sort().forEach(function (c) { r[c] = m[c]; }); return r; }
  function miHuella(q) {
    if (tienePropia(q.nombre)) return Promise.resolve(propiaGuardada(q.nombre));
    var E = entrada(); return E && E.huellaDe ? E.huellaDe(q.k) : Promise.resolve('');
  }
  function falla(e) { return { ok: false, motivo: noEsta(e) ? 'sin-nube' : 'red' }; }
  function cambiarPerfil(sucursal, nombre, perfil) {                            // lo revisa la nube: quién es y su contraseña
    var q = quien(); if (!q || !personal()) return Promise.resolve({ ok: false, motivo: 'sin-conexion' });
    return miHuella(q).then(function (h) {
      return nube('aramo_perfil_cambiar', { p_sucursal: sucursal, p_nombre: nombre, p_perfil: perfil, p_tienda: q.k, p_quien: q.nombre, p_huella: h });
    }).then(function (r) { return r && r.ok ? traerPerfiles(true).then(function () { return r; }) : r || { ok: false }; }, falla);
  }
  // Ponerse (o quitarse, con nueva '') la contraseña propia
  function ponerPropia(actual, nueva) {
    var q = quien(), E = entrada(); if (!q || !personal() || !E) return Promise.resolve({ ok: false, motivo: 'sin-conexion' });
    return Promise.all([E.huella(actual), nueva ? E.huella(nueva) : Promise.resolve('')]).then(function (H) {
      return nube('aramo_clave_propia', { p_tienda: q.k, p_quien: q.nombre, p_actual: H[0], p_nueva: H[1] }).then(function (r) {
        if (!r || !r.ok) return r || { ok: false };
        var l = propiasLocal().filter(function (x) { return x !== norm(q.nombre); }); if (H[1]) l.push(norm(q.nombre)); js(K.propias, l);
        guardarPropia(q.nombre, H[1]); js(K.mala, null);
        return (H[1] ? Promise.resolve(H[1]) : E.huellaDe(q.k)).then(function (h) { js(K.llave, { k: q.k, nombre: q.nombre, h: h }); return r; });
      }, falla);
    });
  }

  // Los teléfonos con permiso (hoja de la persona → «Teléfonos con permiso»)
  function hojaLista() {
    var h = C.hoja('Teléfonos con permiso', '<div class="cap"><p class="cap-tx">Un momento…</p></div>', { clase: 'cap-hoja' }), c = h.querySelector('.cap');
    nube('aramo_aparatos_lista').then(function (L) {
      L = Array.isArray(L) ? L : [];
      c.innerHTML = L.length ? '<ul class="cap-lista">' + L.map(function (x) {
        var f = new Date(x.desde_ms).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
        return '<li><span><b>' + esc(x.nombre) + (x.este ? ' (este)' : '') + '</b><small>' + esc([x.equipo, NOM[x.sucursal], f].filter(Boolean).join(' · ')) + '</small></span>' + (x.este ? '' : '<button type="button" class="ui-btn ui-btn--secundario" data-cap="quitar" data-id="' + esc(x.id) + '" data-nom="' + esc(x.nombre) + '">Quitar</button>') + '</li>';
      }).join('') + '</ul><p class="cap-chico">Si se pierde un teléfono o alguien ya no trabaja aquí, tocá «Quitar» y cambiá la contraseña de entrada en Ajustes.</p>' : '<p class="cap-tx">Todavía no hay teléfonos en la lista.</p>';
    }, function () { c.innerHTML = '<p class="cap-tx">No se pudo ver la lista. Revisá el internet.</p>'; });
  }

  /* ═══ 4 · DEL POS A LA PANTALLA 1 Y DE VUELTA (?volver=compu|celular&suc=…&h=…&permiso=1) ═══ */
  var V = null;
  (function () {
    var p = new URLSearchParams(location.search), v = p.get('volver'); if (v !== 'compu' && v !== 'celular') return;
    var s = p.get('suc'), h = p.get('h') || '';
    V = { cual: v, suc: s === 'moravia' || s === 'angeles' ? s : '', h: /^pedidos(~inicio)?(=[\w%.~-]+)?$/.test(h) ? h : '', permiso: p.get('permiso') === '1' };
    ['volver', 'suc', 'h', 'permiso'].forEach(function (k) { p.delete(k); });
    try { history.replaceState(history.state, '', location.pathname + (String(p) ? '?' + p : '') + location.hash); } catch (e) {}
  })();
  function esperarInicio(f, n) { if (d.querySelector('#puIn [data-pu="local"]')) return f(); if ((n = (n || 0) + 1) < 80) setTimeout(function () { esperarInicio(f, n); }, 100); }
  function irAlPOS(k, clave) {
    var u = (V.cual === 'celular' ? 'pos/cobrar.html' : 'pos/index.html') + '?suc=' + encodeURIComponent(k || V.suc || 'moravia') + (clave ? '&clave=1' : '') + (V.h ? '#' + V.h : '');
    V = null; d.documentElement.classList.add('cap-yendo'); location.replace(u);
  }
  function vale(k) { var q = quien(); return !!(q && k && (q.k === k || q.k === 'todas')); }
  function alAbrir() {
    if (V) {
      if (vale(V.suc)) {
        if (!V.permiso) return irAlPOS(V.suc);
        return asegurar(false).then(function (si) {
          if (!V) return;
          if (si) return llaves().then(function () { irAlPOS(V.suc, 1); });
          if (NECESITA) return esperarInicio(pedirClave);
          irAlPOS(V.suc, 1);                                                    // sin conexión todavía: el POS abre igual que siempre
        });
      }
      // la pantalla 1 con la tienda ya escogida: solo falta quién y su contraseña
      var n = 0; (function paso() {
        var b = V && V.suc && d.querySelector('#loc.open .loc-in [data-loc="' + V.suc + '"]');
        if (b) { b.click(); return; }
        if (V && V.suc && !enPantalla1() && n === 10 && entrada()) { entrada().irAPaso(V.suc); return; }
        if (V && V.suc && ++n < 60) setTimeout(paso, 100);
      })();
      return;
    }
    if (quien() && !enPantalla1()) entro(false);
    else setTimeout(revisar, 1500);                                             // en la pantalla 1 se conecta callado, sin que se vea nada
  }
  // Ya conectado y con alguien adentro: la llave del POS, los avisos, la contraseña y los perfiles
  function despues(recien) {
    llaves(); avisos(); traerClaves(); traerPropias(); traerPerfiles(recien);
    setTimeout(ofrecerAvisos, recien ? 900 : 2500);
  }
  // Cada vez que alguien queda adentro (recién entró, o la app se volvió a abrir con la sesión puesta)
  function entro(recien) {
    if (!N()) return;
    asegurar(recien).then(function (si) {
      if (!quien()) return;
      if (si) despues(recien); else { traerPropias(); repintar(); }
    });
  }
  window.addEventListener('aramo-entro', function (e) {
    var k = e.detail && e.detail.k, nombre = e.detail && e.detail.nombre;
    NECESITA = false; js(K.salio, null);
    if (ESCRITA && ESCRITA.k === k && norm(ESCRITA.nombre) === norm(nombre)) { LLAVE = ESCRITA; js(K.llave, ESCRITA); js(K.mala, null); }
    ESCRITA = null;
    if (V && k !== 'todas') {
      var a = V; if (a.suc && a.suc !== k) a.h = ''; d.documentElement.classList.add('cap-yendo');
      if (personal() && !a.permiso) { setTimeout(function () { V = a; irAlPOS(k); }, 0); return; }
      // aparato nuevo: primero queda conectado, para que el POS abra de una vez
      asegurar(true).then(function (si) { return si ? llaves().then(function () { return true; }) : HAY7 === false || FRENO > Date.now(); }).then(null, function () { return false; })
        .then(function (directo) { V = a; irAlPOS(k, !directo); });
      return;
    }
    V = null;
    setTimeout(function () { entro(true); }, 0);
  });
  function revisar() {
    if (d.visibilityState !== 'visible') return Promise.resolve();
    if (!personal()) return asegurar(false).then(function (si) { contar(); if (si && quien() && !enPantalla1()) despues(false); });
    contar(); traerClaves(); traerPropias();                                    // también en la pantalla 1: la contraseña cambiada en otro aparato ya se sabe al escribirla
    if (quien() && !enPantalla1()) traerPerfiles();
    return Promise.resolve();
  }

  /* ═══ 5 · LO QUE SE VE EN EL INICIO Y EN LA HOJA DE LA PERSONA ═══ */
  function boton(id, txt, chico, tono) {
    return '<button type="button" class="cai-urgente cap-tira' + (tono ? ' cap-tira--' + tono : '') + '" data-cap="' + id + '"><i class="cai-urg-p" aria-hidden="true"></i><span><b>' + txt + '</b><small>' + chico + '</small></span>' + ic('siguiente', 18) + '</button>';
  }
  function tira() {                                                            // solo cuando hace falta hacer algo (y la tarjetita del líder, una vez)
    if (!quien()) return '';
    var h = '', P = window.AramoPerfil;
    if (!personal() && NECESITA) h = boton('conectar', 'Falta conectar este teléfono', 'Tocá y escribí la contraseña para que te lleguen los pedidos');
    else if (LISTO && personal()) {
      if (AV.estado === 'pedir') h = boton('prender', 'Prendé los avisos', 'Para que te lleguen los pedidos con la app cerrada', 'az');
      else if (AV.estado === 'ios' && !jl('aramo_avisos_ios_visto')) h = boton('prender', 'Avisos con la app cerrada', 'En el iPhone hay que poner ARAMO en el inicio', 'az');
    }
    if (P && P.esLider() && personal() && PERF === true && !jl(K.visto)) h += '<div class="cap-nueva">' + boton('perfiles', 'Personas y permisos', 'Decidí qué ve cada quien', 'az') +
      '<button type="button" class="cap-x" data-cap="perfiles-no" aria-label="Cerrar este aviso">' + ic('cerrar', 20) + '</button></div>';
    return h;
  }
  function filas() {
    if (!LISTO || !personal()) return '';
    var e = AV.estado, tx = e === 'on' ? 'Prendidos: te llegan aunque ARAMO esté cerrado' : e === 'negado' ? 'Bloqueados en los ajustes de este aparato' : e === 'off' ? 'Apagados con la campana' : e === 'no' ? 'Este aparato no puede recibirlos con la app cerrada' : 'Tocá para prenderlos';
    function fila(id, n, t, i, tono) { return '<button type="button" class="cae-nube" data-cap="' + id + '"><span class="cai-fico ca-ico ca-ico--suave ca-t-' + tono + '">' + ic(i, 22) + '</span><span><b>' + n + '</b><small>' + t + '</small></span>' + ic('siguiente', 20) + '</button>'; }
    var P = window.AramoPerfil;
    return '<h3 class="cae-h-sec">Este aparato</h3>' + fila(e === 'on' ? 'probar' : 'prender', 'Avisos de pedidos', e === 'on' ? tx + '. Tocá para probarlos' : tx, e === 'on' ? 'aviso' : 'avisoOff', e === 'on' ? 'verde' : 'ambar') +
      (!P || P.puede('ajustes') ? fila('lista', 'Teléfonos con permiso', 'Ver y quitar', 'telefono', 'azul') : '');
  }
  function probar(b) {
    var v = jl(K.av), sm = b.querySelector('small'); if (!v || !v.ep) return avisos();
    b.disabled = true; if (sm) sm.textContent = 'Mandando uno de prueba…';
    nube('aramo_avisos_tienda_probar', { p_endpoint: v.ep }).then(function (r) { if (sm) sm.textContent = r === true ? 'Ya salió: te tiene que llegar en unos segundos' : 'No salió. Tocá otra vez en un rato'; if (r !== true) avisos(); }, function () { if (sm) sm.textContent = 'No salió. Revisá el internet'; }).then(function () { b.disabled = false; });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cap]'); if (!b || b.disabled) return;
    e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute('data-cap');
    if (a === 'conectar') pedirClave();
    else if (a === 'avisar-si') { pedirPermiso().then(function () { avisos(); }); C.cerrar(); }   // el permiso se pide dentro del mismo toque
    else if (a === 'avisar-no') C.cerrar();
    else if (a === 'perfiles') { js(K.visto, true); if (entrada() && entrada().abrirPersonas) entrada().abrirPersonas(); repintar(); }
    else if (a === 'perfiles-no') { js(K.visto, true); repintar(); }
    else if (a === 'prender') { if (AV.estado === 'ios') js('aramo_avisos_ios_visto', true); if (AV.estado === 'negado') hojaNegado(); else prenderTocando(); repintar(); }
    else if (a === 'probar') probar(b);
    else if (a === 'lista') hojaLista();
    else if (a === 'quitar') {
      var id = b.getAttribute('data-id'), nom = b.getAttribute('data-nom');
      if (b.getAttribute('data-seguro') !== '1') { b.setAttribute('data-seguro', '1'); b.textContent = 'Sí, quitar'; setTimeout(function () { if (b.isConnected && !b.disabled) { b.removeAttribute('data-seguro'); b.textContent = 'Quitar'; } }, 5000); return; }
      b.disabled = true; nube('aramo_aparato_quitar', { p_id: id }).then(function () { hojaLista(); if (window.AramoUI) window.AramoUI.aviso(nom + ' ya no tiene permiso en ese teléfono', { id: 'moToast', arriba: true, icono: false }); }, function () { b.disabled = false; b.textContent = 'Quitar'; });
    }
  });
  // la campana del Inicio y el interruptor de Ajustes también mandan sobre los avisos con la app cerrada
  d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-pu="avisos-toggle"],[data-pu="avisos-on"],[data-mo="avisos-toggle"],[data-mo="avisos-on"]')) setTimeout(avisos, 900); }, true);
  d.addEventListener('change', function (e) { if (e.target && e.target.id === 'rSon') setTimeout(avisos, 300); });

  C.listo(function () {
    js('aramo_aparato', null);                                                  // el permiso con número de antes ya no existe
    alAbrir();
    var n = N();
    if (n && n.on) n.on(function (t) {
      if (t !== 'auth') return;
      setTimeout(function () { contar(); traerClaves(); if (personal() && quien() && !enPantalla1()) { traerPerfiles(); clearTimeout(alAbrir.t); alAbrir.t = setTimeout(function () { llaves(); avisos(); }, 800); } }, 900);
    });
    setInterval(revisar, 20000);
    window.addEventListener('online', function () { setTimeout(revisar, 1500); });
    window.addEventListener('offline', function () { setTimeout(contar, 300); });
    d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible') setTimeout(function () { revisar(); if (quien() && !enPantalla1()) avisos(); }, 1500); });
    try { navigator.serviceWorker.addEventListener('message', function (ev) { if (ev.data && ev.data.tipo === 'aparato') revisar(); }); } catch (e) {}
    if (window.AramoPerfil) window.AramoPerfil.alCambiar(function () { repintar(); });
  });

  window.CalmaAparato = {
    tira: tira, filas: filas, revisar: revisar, avisos: avisos, conClave: conClave, cambiarClave: cambiarClave, propia: propia,
    conexion: conexion, conectar: pedirClave, cambiarPerfil: cambiarPerfil, ponerPropia: ponerPropia, tienePropia: tienePropia,
    perfiles: function () { return { nube: PERF === true, conectado: personal() }; }, traerPerfiles: traerPerfiles,
    salio: function () { apagar(); AV.estado = ''; LLAVE = null; ESCRITA = null; NECESITA = false; js(K.llave, null); js(K.salio, true); contar(); },   // «Salir»: nadie está adentro, este aparato ya no recibe
    estado: function () { return { listo: LISTO, avisos: AV.estado, conexion: conexion(), perfiles: PERF, volver: V }; }   // solo para las pruebas
  };
})();
