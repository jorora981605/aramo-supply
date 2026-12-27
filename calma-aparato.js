/* ═════════════════════════════════════════════════════════════════════════════
   ARAMO · «Calma» · calma-aparato.js   (24 dic 2026)
   Lo de ESTE aparato, una sola vez y para siempre. Tres cosas que pidió el dueño:
     1 · «Deben de llegar aunque la app esté cerrada»: el teléfono del personal queda anotado para los avisos de SU tienda (Web Push). El texto
         del aviso lo arma service-worker.js; quién recibe qué lo decide la nube (archivo 6). Moravia y Los Ángeles nunca se mezclan.
     2 · «Con solo que se coloque la contraseña ya es suficiente» (27 dic 2026): un aparato nuevo queda conectado con el nombre y la contraseña de
         la pantalla 1 (archivo 7 de la nube: aramo_aparato_entrar). Con eso recibe pedidos, avisos y el POS sin escribir nada más. El número que
         tocaba otro aparato queda solo de respaldo: si la nube todavía no tiene el archivo 7 o hubo demasiadas contraseñas malas seguidas.
     3 · El POS abierto directo desde su ícono viene aquí a decir quién entra (?volver=…, pos/pos-entrada.js) y vuelve solo.
   Todo se queda callado si la nube no tiene el archivo 6 (aramo_aparatos_listo): la app sigue exactamente como estaba.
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
  function personal() { var n = N(); try { return !!(n && (n.authEstadoReal || n.authEstado)().personal); } catch (e) { return false; } }
  // ¿de verdad no es del personal? La sesión puede estar todavía acomodándose (o sin señal): se pregunta unas veces antes de decir que no
  function esPersonal(veces) {
    if (personal()) return Promise.resolve(true);
    if (veces <= 0) return Promise.resolve(false);
    return new Promise(function (r) { setTimeout(r, 500); }).then(function () { return esPersonal(veces - 1); });
  }
  var NOM = { moravia: 'Moravia', angeles: 'Los Ángeles', todas: 'las dos tiendas' };
  var K = { apar: 'aramo_aparato', listo: 'aramo_aparatos_listo', siete: 'aramo_entra_con_clave', av: 'aramo_avisos_tienda', veces: 'aramo_avisos_preguntas' };
  function nube(fn, args) { var n = N(); return n && n.pedirANube ? n.pedirANube(fn, args) : Promise.reject(new Error('sin nube')); }
  function repintar() { try { var P = window.AramoPuerta; if (P && P.pintarPuerta && !enPantalla1()) P.pintarPuerta(); } catch (e) {} }   // el Inicio, donde sale el renglón (tira)

  /* ── ¿la nube ya tiene el archivo 6? Un «sí» se recuerda; un «no» se vuelve a preguntar al rato ── */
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
  // Deja este aparato anotado en su tienda (o lo saca). Corre sola al entrar, al volver a la app y al tocar la campana.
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
  // El permiso del teléfono solo se puede pedir con un toque: se aprovecha el de «Entrar» (como mucho dos veces; después queda el renglón del Inicio)
  function preguntarAlEntrar() {
    if (soporte() !== 'ok' || permiso() !== 'default' || !LISTO || !sonidoOn()) return;
    var n = +jl(K.veces) || 0; if (n >= 2) return;
    js(K.veces, n + 1); pedirPermiso().then(function () { avisos(); });
  }
  function prenderTocando() {
    var s = soporte();
    if (s === 'ios') return hojaIos();
    if (s !== 'ok') return;
    if (!sonidoOn()) { var b = d.querySelector('#puIn [data-pu="avisos-toggle"]'); if (b) b.click(); }
    (permiso() === 'default' ? pedirPermiso() : Promise.resolve(permiso())).then(function (p) {
      if (p === 'denied') { ponerAV('negado'); return hojaNegado(); }
      return avisos();
    }).then(function () { if (d.querySelector('.cae-hoja') && window.CalmaEntrada) window.CalmaEntrada.hojaPersona(); });
  }
  function hojaIos() {
    C.hoja('Avisos con la app cerrada', '<div class="cap"><p class="cap-tx">En el iPhone hace falta tener ARAMO en la pantalla de inicio. Se hace una sola vez:</p>' +
      '<ol class="cap-pasos"><li>Tocá <b>Compartir</b> en Safari (el cuadrito con la flecha).</li><li>Tocá <b>Agregar a pantalla de inicio</b>.</li><li>Abrí ARAMO desde ese ícono, entrá y aceptá los avisos.</li></ol></div>', { clase: 'cap-hoja' });
  }
  function hojaNegado() {
    C.hoja('Los avisos están bloqueados', '<div class="cap"><p class="cap-tx">Este aparato tiene bloqueados los avisos de ARAMO. Se prenden en los ajustes del teléfono: <b>Notificaciones → ARAMO</b> (o tocando el candado al lado de la dirección) → <b>Permitir</b>.</p></div>', { clase: 'cap-hoja' });
  }

  /* ═══ 2 · EL TELÉFONO NUEVO PIDE PERMISO ═══ */
  var PED = null, sondeo = 0, hojaMia = null;                                  // {id, secreto, numero, vence, k, nombre, estado}
  var LLAVE = null, ENTRADA = null, TOPE = false;                              // LLAVE {k, nombre, h}: la contraseña que se acaba de escribir (su huella), solo en memoria
  var HAY7 = jl(K.siete) === true ? true : null;
  function tieneSesion() { try { return !!localStorage.getItem('aramo-nube-auth'); } catch (e) { return false; } }
  function usuario() { var n = N(); try { return (n.authEstadoReal || n.authEstado)().user || null; } catch (e) { return null; } }
  function siete(v) { HAY7 = v; js(K.siete, v ? true : null); return v; }
  function noEsta(e) { return /could not find|schema cache|does not exist/i.test(String(e && e.message || e)); }
  // ¿la nube ya deja entrar con la contraseña? (sin datos contesta «tienda»; si no existe, da error)
  function hay7() {
    if (HAY7 != null) return Promise.resolve(HAY7);
    return nube('aramo_aparato_entrar', { p_sucursal: '', p_nombre: '', p_huella: '', p_secreto: '', p_equipo: '' }).then(function (r) { return siete(!!(r && r.motivo)); }, function (e) { return noEsta(e) ? siete(false) : null; });
  }
  // Manda la contraseña a la nube. true = entró · false = no es · 'tope' = muchas malas · null = no se pudo saber (sin internet o sin archivo 7)
  var VUELO = null, vueloDe = null;                                            // la misma contraseña no se manda dos veces a la vez
  function entrarConLlave() {
    var L = LLAVE, sec = secreto(); if (!L || HAY7 === false) return Promise.resolve(null);
    if (VUELO && vueloDe === L) return VUELO;
    var fin = function (r) { if (vueloDe === L) { VUELO = null; vueloDe = null; } return r; }; vueloDe = L;
    return VUELO = nube('aramo_aparato_entrar', { p_sucursal: L.k, p_nombre: L.nombre, p_huella: L.h, p_secreto: sec, p_equipo: equipo() }).then(function (r) {
      siete(true);
      if (r && r.ok && r.correo) { LLAVE = null; TOPE = false; PED = { estado: 'entrando', nombre: L.nombre, k: L.k, secreto: sec }; ENTRADA = conectar(r.correo, true); return true; }
      var m = r && r.motivo; if (m === 'clave') { LLAVE = null; return false; }
      if (m === 'tope') { TOPE = true; return 'tope'; }
      return null;
    }, function (e) { if (noEsta(e)) siete(false); return null; }).then(fin);
  }
  // La pantalla 1 (calma-inicio.js) pregunta aquí antes de revisar la contraseña en el aparato. null = que la revise ella, como siempre.
  function conClave(k, nombre, h) {
    LLAVE = { k: k, nombre: nombre, h: h };
    var n = N(); if (!n || personal() || tieneSesion() || HAY7 === false || navigator.onLine === false) return Promise.resolve(null);
    return Promise.race([Promise.resolve(n.conectar()).then(null, function () {}).then(function () { return personal() || usuario() ? null : entrarConLlave(); }), new Promise(function (r) { setTimeout(function () { r(null); }, 12000); })]);
  }
  // ¿Este aparato ya es de la tienda? Si no, y se acaba de escribir la contraseña, lo conecta con ella.
  function asegurar() {
    var n = N(); if (!n) return Promise.resolve(false);
    return Promise.resolve(ENTRADA).then(function () {
      if (personal()) return true;
      return Promise.resolve(n.conectar()).then(null, function () {}).then(function () { return esPersonal(usuario() ? 6 : 1); });   // con una cuenta puesta se espera a que conteste
    }).then(function (si) {
      if (si) return si; if (!LLAVE) return ENTRADA ? ENTRADA.then(personal) : false;
      return quitado().then(entrarConLlave).then(function (r) { return r === true ? ENTRADA.then(personal) : false; });
    });
  }
  function pedirClave() { var q = quien(); if (window.CalmaEntrada) window.CalmaEntrada.irAPaso((V && V.suc) || (q && q.k) || undefined); }
  // La contraseña cambiada en otro aparato llega a este (y al revés, desde Ajustes)
  var clavesAt = 0;
  function traerClaves() {
    if (!personal() || HAY7 === false || Date.now() - clavesAt < 60e3) return; clavesAt = Date.now();
    nube('aramo_claves_leer').then(function (o) { if (o && window.CalmaEntrada && window.CalmaEntrada.ponerClaves) window.CalmaEntrada.ponerClaves(o); }, function () {});
  }
  // true = cambió para todos · false = la de ahora no es · 'red' = sin internet · null = la nube no la lleva (queda en este aparato, como antes)
  function cambiarClave(k, actual, nueva) {
    if (!personal()) return Promise.resolve(null);
    return hay7().then(function (si) {
      if (si === false) return null; if (si == null) return 'red';
      var q = quien();
      return nube('aramo_clave_cambiar', { p_sucursal: k, p_actual: actual, p_nueva: nueva, p_quien: q ? q.nombre : '' }).then(function (r) { return r && r.ok ? true : r && r.motivo === 'clave' ? false : 'red'; }, function () { return 'red'; });
    });
  }
  function equipo() { var u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Computadora'; }
  function secreto() { var a = new Uint8Array(32); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  function pedir(abrir) {
    var q = quien(); if (!q || personal()) return Promise.resolve();
    var g = jl(K.apar);
    if (g && g.id && g.vence > Date.now() + 20e3 && g.k === q.k && g.nombre === q.nombre) { PED = g; PED.estado = 'espera'; seguir(); if (abrir) hojaPermiso(); repintar(); return Promise.resolve(); }
    PED = { estado: 'pidiendo', k: q.k, nombre: q.nombre }; if (abrir) hojaPermiso();
    var sec = secreto();
    return nube('aramo_aparato_pedir', { p_sucursal: q.k, p_nombre: q.nombre, p_secreto: sec, p_equipo: equipo() }).then(function (r) {
      if (r && r.ok) { PED = { id: r.id, secreto: sec, numero: r.numero, vence: r.vence_ms, k: q.k, nombre: q.nombre, estado: 'espera' }; js(K.apar, PED); seguir(); }
      else PED.estado = r && r.motivo === 'tope' ? 'tope' : 'error';
    }, function () { PED.estado = 'error'; }).then(function () { pintarPermiso(); repintar(); });
  }
  function seguir() { clearTimeout(sondeo); sondeo = setTimeout(preguntar, 3000); }
  var entrando = false;
  function preguntar() {
    clearTimeout(sondeo);
    if (!PED || !PED.id || PED.estado !== 'espera') return;
    if (d.visibilityState !== 'visible') { sondeo = setTimeout(preguntar, 4000); return; }
    nube('aramo_aparato_estado', { p_id: PED.id, p_secreto: PED.secreto }).then(function (r) {
      var e = r && r.estado;
      if (e === 'si' && r.correo) return conectar(r.correo);
      if (e === 'espera') return seguir();
      PED.estado = e === 'no' ? 'no' : 'vencido'; js(K.apar, null); pintarPermiso(); repintar();
    }, function () { seguir(); });
  }
  // Ya le dieron el permiso: entra con la cuenta propia de este aparato (el secreto nunca salió de aquí) y baja todo
  function conectar(correo, sola) {                                            // sola: entró con la contraseña; no hay ventana ni nada que tocar
    if (entrando) return Promise.resolve(); entrando = true;
    PED.estado = 'entrando'; pintarPermiso();
    var n = N();
    return Promise.resolve(n.entrarCorreo(correo, PED.secreto)).then(function () { return esPersonal(8); }).then(function (si) {
      if (!si) throw new Error('la cuenta entró sin permiso');
      js(K.apar, null); PED = { estado: 'listo', nombre: PED.nombre, k: PED.k };
      try { n.sincronizar(true); } catch (e) {}
      pintarPermiso(); repintar();
      return llaves().then(function () {
        if (sola) { PED = null; repintar(); return; }
        if (V) return irAlPOS(V.suc);
        setTimeout(function () { if (PED && PED.estado === 'listo') { PED = null; cerrarMia(); repintar(); preguntarAlEntrar(); avisos(); } }, 1700);
      });
    }).then(null, function (e) {
      try { console.warn('[aparato] entrar', e && e.message || e); } catch (x) {}
      PED.estado = 'error'; js(K.apar, null); pintarPermiso(); repintar();
    }).then(function () { entrando = false; });
  }
  // La llave del POS: la de la tienda en la que se está (con «Las dos», las dos)
  function llaves() {
    var n = N(), q = quien(); if (!n || !n.llavePOS || !q || !personal()) return Promise.resolve();
    return Promise.all((q.k === 'todas' ? ['moravia', 'angeles'] : [q.k]).map(function (k) { return n.llavePOS(k); })).then(null, function () {});
  }
  function cuerpoPermiso() {
    var e = PED ? PED.estado : 'error', nom = esc((PED && PED.nombre) || ''), t = NOM[PED && PED.k] || '';
    if (e === 'listo') return '<div class="cap-ok">' + ic('ok', 44) + '<b>Listo, ' + nom + '</b><span>Este teléfono ya quedó conectado. No te vuelve a pedir nada.</span></div>';
    if (e === 'pidiendo' || e === 'entrando') return '<div class="cap-espera"><i class="cap-gira" aria-hidden="true"></i><b>' + (e === 'entrando' ? 'Conectando…' : 'Un momento…') + '</b></div>';
    if (e === 'espera') return '<p class="cap-tx">En otro aparato que ya use ARAMO en ' + esc(t) + ' sale «<b>' + nom + ' quiere entrar</b>». Que toquen este número:</p>' +
      '<div class="cap-num" role="status" aria-label="Número ' + PED.numero + '">' + PED.numero + '</div>' +
      '<p class="cap-esp"><i class="cap-gira" aria-hidden="true"></i>Esperando… se conecta solo</p>' +
      '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cap="despues">Usar ARAMO mientras tanto</button>' + otros();
    var m = e === 'no' ? 'No le dieron permiso a este teléfono.' : e === 'vencido' ? 'Se acabó el tiempo sin que nadie contestara.' : e === 'tope' ? 'Hay muchos permisos esperando. Probá en un rato.' : 'No se pudo pedir el permiso. Revisá el internet.';
    return '<p class="cap-mal" role="alert">' + ic('alerta', 20) + '<span>' + m + '</span></p><button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-cap="otra-vez">Pedirlo otra vez</button>' + otros();
  }
  function otros() {
    return '<div class="cap-otros">' + (V ? '<button type="button" data-cap="clave">Escribir la contraseña del POS</button>' : '') + '<button type="button" data-cap="cuenta">No hay otro aparato: usar mi cuenta</button></div>';
  }
  function hojaPermiso() {
    if (!PED || enPantalla1()) return;
    hojaMia = C.hoja('Este teléfono es nuevo', '<div class="cap cap--permiso">' + cuerpoPermiso() + '</div>', { clase: 'cap-hoja', alCerrar: function () { hojaMia = null; } });
  }
  function pintarPermiso() { var x = hojaMia && hojaMia.querySelector('.cap--permiso'); if (x) x.innerHTML = cuerpoPermiso(); }
  function cerrarMia() { if (hojaMia) C.cerrar(); }

  /* ═══ 3 · QUIEN YA ESTÁ ADENTRO DA EL PERMISO ═══ */
  var esperan = [], hojaDar = null, contestando = false, vistos = {};
  function revisar(forzar) {
    if (LLAVE && !personal() && !entrando && quien() && !enPantalla1() && !V && d.visibilityState === 'visible') { entro(false); return Promise.resolve(); }   // no había internet al entrar: se conecta solo apenas vuelve
    if (!quien() || enPantalla1() || !personal() || (d.visibilityState !== 'visible' && !forzar)) return Promise.resolve();
    return hayNube().then(function (si) {
      if (!si) return;
      return nube('aramo_aparatos_pedidos', { p_sucursal: quien() ? quien().k : 'moravia' }).then(function (L) {
        esperan = Array.isArray(L) ? L : [];
        repintar();
        var x = esperan.filter(function (p) { return forzar || !vistos[p.id]; })[0];
        if (hojaDar) { if (!esperan.some(function (p) { return p.id === hojaDar.__id; }) && !contestando) C.cerrar(); return; }
        var esc1 = d.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(d.activeElement.tagName);
        if (x && !esc1 && !d.querySelector('.ca-hoja,.mo-sheet.open,#moSheet.open,.ui-hoja')) abrirDar(x);   // nunca encima de algo que se está haciendo: queda el renglón del Inicio
        else if (forzar && !x) C.hoja('Teléfono nuevo', '<div class="cap"><p class="cap-tx">Nadie está pidiendo permiso en este momento.</p></div>', { clase: 'cap-hoja' });
      });
    }).then(null, function () {});
  }
  function abrirDar(p) {
    vistos[p.id] = 1;
    hojaDar = C.hoja(p.nombre + ' quiere entrar', '<div class="cap"><p class="cap-tx">Es un <b>' + esc(p.equipo || 'teléfono') + '</b> nuevo en <b>' + esc(NOM[p.sucursal] || '') + '</b>. ¿Qué número sale en ese teléfono?</p>' +
      '<div class="cap-nums">' + p.opciones.map(function (n) { return '<button type="button" data-cap="num" data-n="' + (+n) + '">' + (+n) + '</button>'; }).join('') + '</div>' +
      '<p class="cap-chico">Con esto va a ver los pedidos y a usar el POS. Si no sabés quién es, tocá «No dejar entrar».</p>' +
      '<p class="cap-mal" role="alert" hidden></p>' +
      '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-cap="negar">No dejar entrar</button></div>', { clase: 'cap-hoja', alCerrar: function () { hojaDar = null; } });
    hojaDar.__id = p.id; hojaDar.__nombre = p.nombre;
  }
  function contestar(n) {
    if (!hojaDar || contestando) return; contestando = true;
    var h = hojaDar, id = h.__id, nom = h.__nombre, q = quien();
    h.querySelectorAll('button[data-cap]').forEach(function (b) { b.disabled = true; });
    nube('aramo_aparato_contestar', { p_id: id, p_numero: n, p_quien: q ? q.nombre : '' }).then(function (r) {
      esperan = esperan.filter(function (p) { return p.id !== id; });
      var ok = r && r.ok && n != null, m = ok ? nom + ' ya puede usar ARAMO' : n == null ? 'No se le dio permiso a ' + nom : r && r.motivo === 'numero' ? 'Ese no era el número: no se le dio permiso. Que lo pida otra vez.' : r && r.motivo === 'ya' ? 'Alguien ya contestó' : 'Ese permiso ya se venció';
      C.cerrar(); repintar();
      if (window.AramoUI) window.AramoUI.aviso(m, { id: 'moToast', arriba: true, icono: false });
    }, function () {
      h.querySelectorAll('button[data-cap]').forEach(function (b) { b.disabled = false; });
      var e = h.querySelector('.cap-mal'); if (e) { e.hidden = false; e.innerHTML = ic('alerta', 20) + '<span>No se pudo. Revisá el internet y tocá otra vez.</span>'; }
    }).then(function () { contestando = false; });
  }
  // Los teléfonos con permiso (hoja de la persona → «Teléfonos con permiso»)
  function hojaLista() {
    var h = C.hoja('Teléfonos con permiso', '<div class="cap"><p class="cap-tx">Un momento…</p></div>', { clase: 'cap-hoja' }), c = h.querySelector('.cap');
    nube('aramo_aparatos_lista').then(function (L) {
      L = Array.isArray(L) ? L : [];
      c.innerHTML = L.length ? '<ul class="cap-lista">' + L.map(function (x) {
        var f = new Date(x.desde_ms).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
        return '<li><span><b>' + esc(x.nombre) + (x.este ? ' (este)' : '') + '</b><small>' + esc([x.equipo, NOM[x.sucursal], f].filter(Boolean).join(' · ')) + '</small></span>' + (x.este ? '' : '<button type="button" class="ui-btn ui-btn--secundario" data-cap="quitar" data-id="' + esc(x.id) + '" data-nom="' + esc(x.nombre) + '">Quitar</button>') + '</li>';
      }).join('') + '</ul><p class="cap-chico">Si se pierde un teléfono o alguien ya no trabaja aquí, tocá «Quitar»' + (HAY7 ? ' y cambiá la contraseña de entrada en Ajustes' : '') + '.</p>' : '<p class="cap-tx">Todavía no se le ha dado permiso a ningún teléfono nuevo.</p>';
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
        return asegurar().then(function (si) {
          if (!V) return;
          if (si) return llaves().then(function () { irAlPOS(V.suc, 1); });
          return hay7().then(function (s) { if (!V) return; if (s === false || TOPE) return pedir(true); esperarInicio(pedirClave); });
        });
      }
      // la pantalla 1 con la tienda ya escogida: solo falta quién y su contraseña
      var n = 0; (function paso() {
        var b = V && V.suc && d.querySelector('#loc.open .loc-in [data-loc="' + V.suc + '"]');
        if (b) { b.click(); return; }
        if (V && V.suc && !enPantalla1() && n === 10 && window.CalmaEntrada) { window.CalmaEntrada.irAPaso(V.suc); return; }
        if (V && V.suc && ++n < 60) setTimeout(paso, 100);
      })();
      return;
    }
    if (quien() && !enPantalla1()) entro(false);
  }
  // A este teléfono le quitaron el permiso (se perdió, ya no trabaja aquí): se le borra también la entrada al POS. Solo si la nube dice que NO; sin señal no se toca nada.
  function quitado() {
    var n = N(), u = null; try { u = (n.authEstadoReal || n.authEstado)().user; } catch (e) {}
    if (!u || !/@aparatos\.invalid$/.test(u.email || '')) return Promise.resolve(false);
    return nube('aramo_es_personal').then(function (r) {
      if (r !== false) return false;
      ['moravia', 'angeles'].forEach(function (k) { js('pos_clave_' + k, null); js('aramo_llave_ok_' + k, null); });
      return Promise.resolve(n.salir()).then(function () { return true; });
    }).then(null, function () { return false; });
  }
  // Cada vez que alguien queda adentro (recién entró, o la app se volvió a abrir con la sesión puesta)
  function entro(recien) {
    if (!N()) return;
    asegurar().then(function (si) {
      if (!quien()) return;
      if (si) { LLAVE = null; PED = null; js(K.apar, null); repintar(); llaves(); avisos(); traerClaves(); revisar(); return; }
      hayNube().then(function (si) {
        if (!si || personal() || !quien()) return;
        return quitado().then(hay7).then(function (s) {
          if (personal() || !quien()) return;
          if (s === false || TOPE) return pedir(recien && !d.querySelector('.ca-hoja,#moSheet.open'));
          if (!(PED && PED.estado === 'falta')) { PED = { estado: 'falta' }; repintar(); }   // un renglón en el Inicio; con internet se conecta solo
        });
      });
    });
  }
  window.addEventListener('aramo-entro', function (e) {
    var k = e.detail && e.detail.k;
    if (V && k !== 'todas') {
      var a = V; if (a.suc && a.suc !== k) a.h = ''; d.documentElement.classList.add('cap-yendo');
      if (tieneSesion() && !a.permiso && !ENTRADA) { setTimeout(function () { V = a; irAlPOS(k); }, 0); return; }
      // aparato nuevo: primero queda conectado, para que el POS abra de una vez
      asegurar().then(function (si) { return si ? llaves().then(function () { return true; }) : hay7().then(function (s) { return s === false || TOPE; }); }).then(null, function () { return false; })
        .then(function (directo) { V = a; irAlPOS(k, !directo); });
      return;
    }
    V = null; preguntarAlEntrar();
    setTimeout(function () { entro(true); }, 0);
  });

  /* ═══ 5 · LO QUE SE VE EN EL INICIO Y EN LA HOJA DE LA PERSONA ═══ */
  function boton(id, txt, chico, tono) {
    return '<button type="button" class="cai-urgente cap-tira' + (tono ? ' cap-tira--' + tono : '') + '" data-cap="' + id + '"><i class="cai-urg-p" aria-hidden="true"></i><span><b>' + txt + '</b><small>' + chico + '</small></span>' + ic('siguiente', 18) + '</button>';
  }
  function tira() {                                                            // un renglón, solo cuando hace falta hacer algo
    if (!quien() || !LISTO) return '';
    if (esperan.length) return boton('dar', esc(esperan[0].nombre) + ' quiere entrar', 'Teléfono nuevo · tocá para dejarlo entrar');
    if (!personal() && PED && PED.estado === 'falta') return boton('conectar', 'Falta conectar este aparato', 'Tocá y escribí la contraseña para ver los pedidos y usar el POS');
    if (!personal() && PED && PED.estado === 'entrando' && !PED.id) return '';
    if (!personal()) return PED && PED.estado !== 'listo' ? boton('ver-permiso', 'Este teléfono es nuevo', PED.estado === 'espera' ? 'Falta que le den permiso · número ' + PED.numero : 'Pedí permiso para recibir pedidos y usar el POS') : '';
    if (AV.estado === 'pedir') return boton('prender', 'Prendé los avisos', 'Para que te lleguen los pedidos con la app cerrada', 'az');
    if (AV.estado === 'ios' && !jl('aramo_avisos_ios_visto')) return boton('prender', 'Avisos con la app cerrada', 'En el iPhone hay que poner ARAMO en el inicio', 'az');
    return '';
  }
  function filas() {
    if (!LISTO || !personal()) return '';
    var e = AV.estado, tx = e === 'on' ? 'Prendidos: te llegan aunque ARAMO esté cerrado' : e === 'negado' ? 'Bloqueados en los ajustes de este aparato' : e === 'off' ? 'Apagados con la campana' : e === 'no' ? 'Este aparato no puede recibirlos con la app cerrada' : 'Tocá para prenderlos';
    function fila(id, n, t, i, tono) { return '<button type="button" class="cae-nube" data-cap="' + id + '"><span class="cai-fico ca-ico ca-ico--suave ca-t-' + tono + '">' + ic(i, 22) + '</span><span><b>' + n + '</b><small>' + t + '</small></span>' + ic('siguiente', 20) + '</button>'; }
    return '<h3 class="cae-h-sec">Este aparato</h3>' + fila(e === 'on' ? 'probar' : 'prender', 'Avisos de pedidos', e === 'on' ? tx + '. Tocá para probarlos' : tx, e === 'on' ? 'aviso' : 'avisoOff', e === 'on' ? 'verde' : 'ambar') + fila('lista', 'Teléfonos con permiso', 'Ver y quitar', 'telefono', 'azul');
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
    if (a === 'num') contestar(+b.getAttribute('data-n'));
    else if (a === 'negar') contestar(null);
    else if (a === 'dar') { if (esperan[0]) abrirDar(esperan[0]); }
    else if (a === 'conectar') pedirClave();
    else if (a === 'ver-permiso') { if (PED && PED.estado === 'espera') hojaPermiso(); else pedir(true); }
    else if (a === 'otra-vez') { js(K.apar, null); cerrarMia(); pedir(true); }
    else if (a === 'despues') { V = null; C.cerrar(); }
    else if (a === 'clave') { if (V) irAlPOS(V.suc, 1); }
    else if (a === 'cuenta') { C.cerrar(); setTimeout(function () { if (window.CalmaCuenta) window.CalmaCuenta.abrir(); }, 360); }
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
    alAbrir();
    var n = N();
    if (n && n.on) n.on(function (t) { if (t === 'auth') setTimeout(traerClaves, 1200); if (t === 'auth' && personal() && quien() && !enPantalla1() && !entrando) { if (PED) { PED = null; js(K.apar, null); repintar(); } clearTimeout(alAbrir.t); alAbrir.t = setTimeout(function () { llaves(); avisos(); revisar(); }, 800); } });
    setInterval(function () { revisar(); }, 20000);
    d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible' && quien() && !enPantalla1()) { if (PED && PED.estado === 'espera') preguntar(); setTimeout(function () { avisos(); revisar(); }, 1500); } });
    try { navigator.serviceWorker.addEventListener('message', function (ev) { if (ev.data && ev.data.tipo === 'aparato') revisar(); }); } catch (e) {}
  });

  window.CalmaAparato = {
    tira: tira, filas: filas, revisar: revisar, avisos: avisos, conClave: conClave, cambiarClave: cambiarClave,
    salio: function () { apagar(); AV.estado = ''; PED = null; LLAVE = null; esperan = []; clearTimeout(sondeo); },   // «Salir»: nadie está adentro, este aparato ya no recibe
    estado: function () { return { listo: LISTO, avisos: AV.estado, pedido: PED, esperan: esperan, volver: V }; }   // solo para las pruebas
  };
})();
