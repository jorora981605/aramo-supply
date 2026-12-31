// REGLA PARA QUIEN PUBLIQUE: en cada publicación, subir el número de CACHE_NAME Y cambiar la frase de CAMBIO.
// El dueño lleva el control de cada cambio con este número y esta frase en la pantalla 1.
const CACHE_NAME='aramo-shell-v165-caja-facturas-fotos-y-pedidos';
// Qué trae esta versión, en una frase corta en español (sale debajo del número en la pantalla 1).
const CAMBIO = 'Efectivo en la caja siempre a la vista, fotos de mercadería y facturas, y pedidos más ordenados';
const CDN_CACHE = 'aramo-cdn-v1';
// Las páginas: al instalar se guardan junto con TODOS los archivos que cargan,
// tal cual los piden (con su ?v=…). Así cada pantalla abre sin esperar a internet.
const PAGINAS = ['./APP.html', './canasta.html', './control.html', './pos/index.html', './pos/cobrar.html', './index.html'];
const EXTRAS = ['./manifest.json', './canasta.webmanifest', './icon.png', './pos-vista.jpg', './canasta-fotos.js', './catalogo-productos.js', './supplier-base.js', './privacidad.html', './condiciones.html',
  // Letras de la app, guardadas aquí mismo (ya no se bajan de Google): funcionan sin internet
  './fuentes/jakarta-latin.woff2', './fuentes/jakarta-latin-ext.woff2', './fuentes/fraunces-latin.woff2', './fuentes/fraunces-latin-ext.woff2'];
// Librerías de afuera (nube, QR, letras): se guardan y se renuevan por detrás.
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|cdn\.sheetjs\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

const fresco = url => new Request(url, { cache: 'reload' });
// src="…" y href="…" de una página que sean de este mismo sitio (sin plantillas ni anclas).
function archivosDe(html, base) {
  const L = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const v = m[1];
    if (/[${}'+]|^(#|data:|mailto:|tel:|javascript:)/.test(v)) continue;
    try {
      const u = new URL(v, base);
      if (u.origin === self.location.origin && !u.pathname.endsWith('/')) L.add(u.href.split('#')[0]);
    } catch {}
  }
  return [...L];
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const todos = new Set(EXTRAS.map(u => new URL(u, self.location).href));
    for (const p of PAGINAS) {
      const url = new URL(p, self.location).href;
      const r = await fetch(fresco(url));
      if (!r.ok) throw new Error('No se pudo guardar ' + p);
      await cache.put(url, r.clone());
      archivosDe(await r.text(), url).forEach(u => todos.add(u));
    }
    PAGINAS.forEach(p => todos.delete(new URL(p, self.location).href));
    await Promise.all([...todos].map(async u => {
      const r = await fetch(fresco(u));
      if (r.ok) await cache.put(u, r);
    }));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith('aramo-shell-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

// Calentar: fotos del Taller y archivos del POS que se cargan después, guardados por
// detrás para que al entrar ya estén. Solo baja lo que falta.
// Una sola ronda a la vez (si la app se abre varias veces seguidas no se repite el trabajo).
let calentando = null;
// Si llega una versión nueva se deja de bajar en el acto: mientras esto trabaja, el navegador NO deja entrar a la nueva y el aparato se
// quedaba con la vieja todo lo que durara la bajada (con mala señal, minutos). Lo que falte lo baja la versión nueva.
function calentar() {
  if (calentando) return calentando;
  const corte = new AbortController(), ojo = setInterval(() => { if (self.registration.installing || self.registration.waiting) corte.abort(); }, 700);
  return (calentando = calentarYa(corte.signal).catch(() => {}).finally(() => { clearInterval(ojo); calentando = null; }));
}
async function calentarYa(corte) {
  const cache = await caches.open(CACHE_NAME);
  const quiero = new Set();
  const texto = async u => { try { const r = await (await cache.match(u) || fetch(u, { signal: corte })); return r.ok ? await r.clone().text() : ''; } catch { return ''; } };
  const fotos = await texto(new URL('./canasta-fotos.js', self.location).href);
  for (const m of fotos.matchAll(/fotos\/[\w-]+\.webp/g)) quiero.add(new URL('./' + m[0], self.location).href);
  const pos = new URL('./pos/index.html', self.location).href;
  for (const u of archivosDe(await texto(pos), pos)) {
    if (!/\/assets\/index-[\w-]+\.js(\?.*)?$/.test(u)) continue;
    for (const m of (await texto(u)).matchAll(/"\.\/([\w-]+\.(?:js|css))"/g)) quiero.add(new URL(m[1], u).href);
  }
  quiero.add(new URL('./pos/sql/sql-wasm-browser.wasm', self.location).href);
  const faltan = [];
  for (const u of quiero) if (!(await cache.match(u))) faltan.push(u);
  // De a 4 en paralelo: termina rápido sin acaparar la conexión.
  const bajar = async () => { for (let u; !corte.aborted && (u = faltan.shift());) { try { const r = await fetch(u, { signal: corte }); if (r.ok) await cache.put(u, r); } catch {} } };
  await Promise.all([bajar(), bajar(), bajar(), bajar()]);
}
self.addEventListener('message', event => {
  if (event.data && event.data.tipo === 'calentar') event.waitUntil(calentar());
  // La pantalla 1 de APP.html pregunta con qué versión corre este aparato (solo contesta; no guarda ni sirve nada distinto).
  if (event.data && event.data.tipo === 'version' && event.ports && event.ports[0]) event.ports[0].postMessage({ tipo: 'version', cache: CACHE_NAME, cambio: CAMBIO });
});

// Avisos cuando el Taller está cerrado. El servidor de notificaciones puede
// mandar {title, body, url, tag}; si todavía no hay push configurado, la app
// sigue usando las notificaciones locales de aramo-nube.js.
self.addEventListener('push', event => {
  let d={};try{d=event.data?.json()||{};}catch{try{d={body:event.data?.text()||''};}catch{}}
  event.waitUntil((async()=>{
    const t=avisoDeTienda(d);
    if(!t)return self.registration.showNotification(d.title||'ARAMO',{
      body:d.body||'Hay una actualización en tu pedido.',tag:d.tag||'aramo-pedido',renotify:true,icon:'./icon.png',badge:'./icon.png',data:{url:d.url||'./canasta.html'}
    });
    // Con ARAMO abierto y a la vista, la app misma avisa (o se queda callada si está en la pantalla 1, regla del dueño): aquí no se repite.
    const a=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>c.visibilityState==='visible'&&esAramo(c));
    a.forEach(c=>c.postMessage({tipo:t.t==='aparato'?'aparato':'novedad'}));
    const callado=t.t!=='prueba'&&(t.t==='aparato'?a.some(c=>!esPos(c)):a.length>0);
    if(callado&&!APPLE)return;
    const op={body:t.body,tag:t.tag,renotify:!callado,silent:callado,icon:'./icon.png',badge:'./icon.png',requireInteraction:!callado&&t.fijo,data:{url:t.url,s:t.s,id:t.id}};
    if(!callado){op.vibrate=[160,80,160,80,240];if(t.t==='nuevo'||t.t==='pasado')return enFila(()=>juntarNuevos(t,op));}
    await self.registration.showNotification(t.title,op);
    // Safari exige mostrar algo por cada aviso: se muestra sin sonido y se quita
    if(callado)(await self.registration.getNotifications({tag:t.tag})).forEach(n=>n.close());
  })());
});
// ── Varios pedidos seguidos: UN aviso por tienda y UN sonido (dueño, 28 dic 2026: «no me gusta que suenen todos los pedidos al mismo tiempo») ──
// El primero suena; los que llegan en los 20 segundos siguientes entran callados al mismo aviso («3 pedidos nuevos · Moravia»).
// Lo que ya se avisó viaja en los datos del aviso (nuevos, at): el teléfono puede apagar este archivo entre un pedido y otro.
// Los avisos de la app abierta (puerta.js, avisoPedidos) llevan los mismos datos. Moravia y Los Ángeles van siempre aparte.
const CALLA_MS=20000,JUNTA_MS=10*60000;
let fila=Promise.resolve();
const enFila=f=>(fila=fila.then(f,f));
async function juntarNuevos(t,op){
  let ya=[];try{ya=(await self.registration.getNotifications()).filter(n=>n.data&&n.data.s===t.s&&Array.isArray(n.data.nuevos)&&Date.now()-(+n.data.at||0)<JUNTA_MS);}catch{}
  const L=[];[...ya.flatMap(n=>n.data.nuevos),{id:t.id,c:t.c}].forEach(x=>{if(x&&!L.some(y=>y.id===x.id))L.push(x);});
  const sono=Math.max(0,...ya.map(n=>+n.data.at||0)),quieto=Date.now()-sono<CALLA_MS;
  Object.assign(op.data,{nuevos:L,at:quieto?sono:Date.now()});
  if(quieto){op.renotify=false;op.silent=true;delete op.vibrate;}
  let titulo=t.title;
  if(L.length>1){
    titulo='🛎️ '+L.length+' pedidos nuevos'+t.tienda;op.body=L.slice(0,3).map(x=>x.c).join(' · ')+(L.length>3?' y '+(L.length-3)+' más':'');
    op.tag='aramo-pedidos-'+t.s;op.data.url=t.app+'#mostrador';op.data.id='';
  }
  await self.registration.showNotification(titulo,op);
  ya.forEach(n=>{if(n.tag!==op.tag)try{n.close();}catch{}});
}
// ── Los avisos a la TIENDA con la app cerrada (24 dic 2026) ──
// Los manda la nube (aramo_avisos_tienda_mandar, archivo 6): el mensaje viene en el título, como datos, y aquí se arma el texto.
// Mismas etiquetas (tag) que los avisos de la app abierta (puerta.js): si llegan los dos, se ve uno solo.
const APPLE=/iPhone|iPad|iPod/.test(self.navigator.userAgent)||(/Macintosh/.test(self.navigator.userAgent)&&/Version\//.test(self.navigator.userAgent));
const rutaDe=c=>{try{return new URL(c.url).pathname;}catch{return '';}};
const esPos=c=>/\/pos\/(index|cobrar)\.html$/.test(rutaDe(c));
const esAramo=c=>/\/APP\.html$/.test(rutaDe(c))||esPos(c);
function codigoPedido(r){   // el mismo número de 3 cifras que codigo() en aramo-nube.js
  const s=String(r||'').trim(),m=/^(\d{3})(?!\d)/.exec(s);if(m)return m[1];
  if(!/^A-[A-Z0-9]{4,5}$/i.test(s))return s;
  let h=7;for(const c of s.slice(2).toUpperCase())h=(h*31+c.charCodeAt(0))%900;
  return String(100+h);
}
function avisoDeTienda(d){
  if(!/#ver=(tienda|prueba)(%3A|:)/i.test(d.url||''))return null;
  let m={};try{m=JSON.parse(String(d.title||'').replace(/^[^{]*/,''))||{};}catch{}
  const app=new URL('./APP.html',self.location.href).href,CR={timeZone:'America/Costa_Rica'},t=String(m.t||'');
  const s=/angeles/i.test(m.s||d.url)?'angeles':/moravia/i.test(m.s||d.url)?'moravia':'',tienda={moravia:' · Moravia',angeles:' · Los Ángeles'}[s]||'';
  const n=codigoPedido(m.n),c=String(m.c||'').trim()||'El cliente',ver=m.id?app+'#ver='+encodeURIComponent(m.id):app+'#mostrador';
  const dia=x=>new Date(x).toLocaleDateString('en-CA',CR),base={t,s,id:m.id||'',url:ver,fijo:false,c,tienda,app};
  let cuando='';
  try{if(m.h){const f=new Date(m.h);if(!isNaN(f))cuando=(dia(f)===dia(Date.now())?'hoy ':f.toLocaleDateString('es-CR',{...CR,weekday:'long'})+' ')+f.toLocaleTimeString('es-CR',{...CR,hour:'numeric',minute:'2-digit'}).replace(/[\u00a0\u202f]/g,' ');}}catch{}
  const det=[c,m.p?m.p+(m.p===1?' producto':' productos'):'',(m.m==='envio'?'envío ':'recoge ')+cuando].map(x=>x.trim()).filter(Boolean).join(' · ');
  if(t==='nuevo')return{...base,title:'🛎️ Pedido nuevo '+n+tienda,body:det,tag:'nuevo-'+m.id,fijo:true};
  if(t==='pasado')return{...base,title:'🔀 Te pasaron el pedido '+n+tienda,body:det,tag:'nuevo-'+m.id,fijo:true};
  if(t==='cambio')return{...base,title:'✏️ '+c+' cambió su pedido '+n+tienda,body:'Tocá para ver qué cambió.',tag:'ev-'+m.id+'-cambiado',fijo:true};
  if(t==='confirmo')return{...base,title:'✅ '+c+' confirmó el total · '+n+tienda,body:'Ya podés seguir con el pedido.',tag:'ev-'+m.id+'-cot-ok'};
  if(t==='rechazo')return{...base,title:'✖️ '+c+' no aceptó el total · '+n+tienda,body:'Tocá para ver el pedido.',tag:'ev-'+m.id+'-cot-no'};
  if(t==='cancelo')return{...base,title:'✖️ '+c+' canceló el pedido '+n+tienda,body:'Tocá para verlo.',tag:'ev-'+m.id+'-cancelado-cliente'};
  if(t==='pago')return{...base,title:'📲 '+c+' dice que ya pagó · '+n+tienda,body:'Revisá el pago y seguí con el pedido.',tag:'ev-'+m.id+'-sinpe-reportado'};
  if(t==='norecibio')return{...base,title:'⚠️ '+c+' dice que NO recibió el pedido '+n+tienda,body:'Tocá para verlo.',tag:'ev-'+m.id+'-recibido-no',fijo:true};
  if(t==='recordar'){
    const k=+m.k||1,min=Math.max(1,Math.round((Date.now()-(+m.d||Date.now()))/6e4)),hoy=dia(+m.d||Date.now())===dia(Date.now());
    const hace=!hoy?'desde el '+new Date(+m.d).toLocaleDateString('es-CR',{...CR,weekday:'long',day:'numeric',month:'long'}).replace(',',''):min<60?'hace '+min+(min===1?' minuto':' minutos'):'hace más de '+Math.floor(min/60)+(min<120?' hora':' horas');
    return{...base,title:'🚨 '+(k===1?'Pedido '+n+' sin atender':k+' pedidos sin atender')+tienda,body:(k===1?c+' espera ':'El primero espera ')+hace+'.',tag:'antes-'+s,fijo:true,url:k===1?ver:app+'#mostrador'};
  }
  if(t==='aparato')return{...base,title:c+' quiere entrar en un teléfono nuevo'+tienda,body:'Tocá para dar o negar el permiso.',tag:'aparato',fijo:true,url:app+'#permiso',id:''};
  if(t==='entro')return{...base,title:'👤 '+c+' entró en '+(m.e==='Computadora'?'una computadora nueva':'un teléfono nuevo')+tienda,body:'¿No sabés quién es? Tocá su nombre en el Inicio → Teléfonos con permiso → Quitar.',tag:'entro',url:app,id:''};
  if(t==='prueba')return{...base,title:'🔔 Los avisos funcionan en este teléfono',body:'Así te van a llegar los pedidos, aunque ARAMO esté cerrado.',tag:'aramo-prueba',url:app};
  return{...base,title:'Hay novedades en los pedidos'+tienda,body:'Tocá para verlas.',tag:'tienda-'+s,url:app+'#mostrador'};
}
// Primero lo guardado (abre al instante); si falta, internet y se guarda.
// Lo nuevo llega con cada versión de este archivo: se instala por detrás y APP.html
// se recarga sola. "↻ Reiniciar" en la portada borra todo lo guardado y baja todo de nuevo.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    if (CDN.test(request.url)) event.respondWith(deLaCdn(event, request));
    return;
  }

  event.respondWith((async () => {
    const pagina = request.mode === 'navigate';

    // Las páginas buscan primero la versión publicada, así una versión vieja no oculta una
    // actualización. Pero no se bajan enteras cada vez: se pregunta si cambiaron (si no, el
    // servidor contesta casi sin datos) y, si internet tarda más de 1,5 s, abre lo guardado al
    // instante y la página nueva queda lista para la próxima vez.
    if (pagina) {
      const red = fetch(new Request(request, { cache: 'no-cache' })).then(response => {
        if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
        return response;
      });
      const guardado = await caches.match(request, { ignoreSearch: true });
      if (!guardado) {
        try { const r = await red; if (r.ok) return r; } catch {}
        return (await caches.match('./APP.html')) || Response.error();
      }
      try {
        const r = await Promise.race([red, new Promise(ok => setTimeout(() => ok(null), 1500))]);
        if (r && r.ok) return r;
      } catch {}
      event.waitUntil(red.catch(() => {}));
      return guardado;
    }

    const guardado = await caches.match(request);
    if (guardado) return guardado;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
      }
      return response;
    } catch {
      const parecido = await caches.match(request, { ignoreSearch: true });
      if (parecido) return parecido;
      return Response.error();
    }
  })());
});

// Librerías de afuera: lo guardado al instante y se renueva por detrás.
// Se piden con CORS para poder revisar que vinieron bien antes de guardarlas.
async function deLaCdn(event, request) {
  const cache = await caches.open(CDN_CACHE);
  const guardado = await cache.match(request.url);
  const red = fetch(request.url, { mode: 'cors', credentials: 'omit' })
    .then(async r => { if (r.ok) await cache.put(request.url, r.clone()); return r; })
    .catch(() => fetch(request));
  if (guardado) { event.waitUntil(red.catch(() => {})); return guardado; }
  return red;
}

// Tocar una notificación de ARAMO abre la app justo en ese pedido.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const dat=event.notification.data||{};
  // Aviso para la tienda: si el POS de ESA tienda ya está abierto se abre ahí; si no, en ARAMO; si no hay nada abierto, ARAMO se abre
  // (pide quién entra, como siempre) y sigue derecho a ese pedido.
  if(dat.s!=null||/\/APP\.html#(ver=|mostrador|permiso)/.test(dat.url||'')){
    event.waitUntil((async()=>{
      const id=(/#ver=(.+)$/.exec(dat.url||'')||[])[1]||'',permiso=/#permiso$/.test(dat.url||'');
      const L=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>c.frameType!=='nested'&&esAramo(c)).sort((a,b)=>(b.focused?2:b.visibilityState==='visible'?1:0)-(a.focused?2:a.visibilityState==='visible'?1:0));
      const c=(!permiso&&L.find(x=>esPos(x)&&new URL(x.url).searchParams.get('suc')===dat.s&&dat.s))||L.find(x=>!esPos(x));
      if(c){c.postMessage(permiso?{tipo:'aparato'}:{tipo:'abrir',id:decodeURIComponent(id)});try{return await c.focus();}catch{}}
      return self.clients.openWindow(dat.url||'./APP.html');
    })());
    return;
  }
  const url = (event.notification.data && event.notification.data.url) || './APP.html';
  const ver = url.match(/#ver=(.+)$/);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const base = url.split('#')[0];
      for (const c of list) {
        if (c.url.split('#')[0] === base && 'focus' in c) {
          if (ver) c.postMessage({ tipo: 'abrir', id: ver[1] });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
