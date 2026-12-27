/* pos-factura.js — La factura del cliente en un PDF pequeño (dueño, 27 dic 2026: «la factura que se envía por WhatsApp desde el POS… que sea una
   pequeñita PDF con toda la información pero ordenado y bonito»). La usan los dos POS y factura.html (el enlace que abre el cliente).
     · dibujar(d) arma UNA sola vez la hoja (textos, líneas y cuadros); con eso salen el PDF y la vista previa, así que siempre son iguales.
     · No baja nada de internet: el PDF se arma aquí mismo, al instante y sin señal.
     · abrir({v,cfg,suc,tel}) es la ventana «Factura»: en el teléfono manda el archivo PDF; a un número que no está en los contactos (y en la
       computadora, donde WhatsApp no deja adjuntar solo) se abre el chat de ese número con el enlace de la misma factura.
     · El enlace corto lo guarda la nube (archivo 7: aramo_factura_guardar); si todavía no está, la factura viaja dentro del mismo enlace. */
(function(){
'use strict';
const PAGINA='https://jorora981605.github.io/aramo-supply/factura.html',TIENDA={moravia:'Moravia',angeles:'Los Ángeles'};
const MES=['ene','feb','mar','abr','may','jun','jul','ago','set','oct','nov','dic'],DIA=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mil=n=>String(Math.round(Math.abs(+n||0))).replace(/\B(?=(\d{3})+(?!\d))/g,' '),col=n=>(Math.round(+n||0)<0?'-':'')+'₡'+mil(n);
const num=(n,d)=>String(+(+n||0).toFixed(d==null?3:d)).replace('.',',');
const corto=n=>/-\d+$/.test(n||'')?String(n).split('-').pop():String(n||'');

// ── 1) Los datos de la factura, en limpio (lo mismo sirve para el PDF, la vista y el enlace) ──
const FIJAS={kg:'kg',g:'g',lb:'lb',l:'l',ml:'ml'};
const unidad=(u,q)=>{u=String(u||'unidad').toLowerCase();if(FIJAS[u])return FIJAS[u];return Math.abs(+q)===1?u:/[aeiou]$/.test(u)?u+'s':u+'es';};
function datos(v,o){
  o=o||{};const c=o.cfg||{},dev=new Set(String(v.notas||'').split('\n').map(l=>(l.match(/^\[DEV\] (.*) x[\d.]+$/)||[])[1]).filter(Boolean));
  const d={n:v.numero||'',f:String(v.fecha||'').slice(0,16),t:o.suc||'',tel:o.telTienda||'',c:v.cliente_nombre||'',ct:o.tel||'',v:v.vendedor||v.cajero||'',an:v.estado==='anulada'?1:0,tot:+v.total||0};
  if(c.empresa_cedula&&c.empresa_cedula!=='3101000000')d.ced=c.empresa_cedula;
  if(c.empresa_direccion&&c.empresa_direccion!=='San José, Costa Rica')d.dir=c.empresa_direccion;
  d.i=(v.items||[]).map(i=>{
    const x=[String(i.nombre||''),`${num(i.cantidad)} ${unidad(i.unidad,i.cantidad)} × ${col(i.precio_unitario)}`,Math.round(+i.subtotal||0)],n=[];
    if(+i.desc_manual_pct>0)n.push(num(i.desc_manual_pct,1)+' % de descuento');if(i.promocion_descripcion)n.push(String(i.promocion_descripcion));
    const de=+i.devuelto||dev.has(i.nombre)?1:0;if(n.length||de)x.push(n.join(' · '));if(de)x.push(1);return x;});
  const dt=+v.descuento_total||0;
  if(dt>0){d.sub=+v.subtotal||0;d.de=[(+v.desc_global_pct>0&&Math.abs(dt-(+v.desc_global_monto||0))<1)?`Descuento (${num(v.desc_global_pct,1)} %)`:'Descuento',dt];}
  if(+v.impuesto>0)d.iva=+v.impuesto;
  if(v.fe&&v.fe.receptor_cedula)d.fe=[v.fe.receptor_nombre||'',String(v.fe.receptor_cedula),v.fe.estado==='enviada'?1:0];
  const p=[],m=v.metodo_pago,e=+v.pago_efectivo||0,s=+v.pago_sinpe||0,t=+v.pago_tarjeta||0,a=v.sinpe_destino?' a '+String(v.sinpe_destino).split(' · ')[0]:'';
  if(m==='fiado'){p.push(['Queda al fiado','']);if(+v.debeFiado>0)p.push(['Debe en total',+v.debeFiado]);}
  else if(m==='mixto'){const vu=+v.cambio||0;if(e)p.push(['Pagó en efectivo',e]);if(s)p.push(['Pagó por SINPE'+a,s]);if(t)p.push(['Pagó con tarjeta',t]);if(vu>0)p.push(['Su vuelto',vu]);}
  else if(m==='efectivo'||!m){p.push(['Pagó en efectivo',+v.monto_recibido||e||d.tot]);if(+v.cambio>0)p.push(['Su vuelto',+v.cambio]);}
  else p.push([m==='sinpe'?'Pagó por SINPE'+a:m==='tarjeta'||m==='link'?'Pagó con tarjeta':m==='desecho'?'Desecho':'Pagó',m==='desecho'?'':d.tot]);
  d.p=p;return d;
}

// ── 2) La hoja: medidas de las letras del PDF (Helvetica) para que nada se monte ──
const W1='278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const W2='278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const OTRAS={'·':278,'×':584,'¡':333,'¿':611,'°':400,'½':834,'¼':834,'¾':834,'í':278,'ª':370,'º':365,'´':333,'¨':333,'«':556,'»':556},TB={A:722,R:722,M:944,O:778};
const limpio=s=>String(s==null?'':s).replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/[\u00a0\u2009\u202f]/g,' ').replace(/[^\x20-\x7e\u00a1-\u00ff\u20a1]/g,'').replace(/ {2,}/g,' ').trim();
function ancho(s,f,t){let w=0;for(let c of s){if(f==='t'){w+=TB[c]||700;continue;}if(c==='₡')c='C';const T=f==='b'?W2:W1;let k=c.charCodeAt(0);if(k>126){if(OTRAS[c]){w+=OTRAS[c];continue;}k=c.normalize('NFD').charCodeAt(0);}w+=T[k-32]||556;}return w*t/1000;}
function partir(s,f,t,max,lineas){
  const L=[];let a='';
  for(let p of limpio(s).split(' ')){while(ancho(p,f,t)>max){let k=p.length;while(k>1&&ancho(p.slice(0,k),f,t)>max)k--;if(a){L.push(a);a='';}L.push(p.slice(0,k));p=p.slice(k);}
    const b=a?a+' '+p:p;if(ancho(b,f,t)>max){L.push(a);a=p;}else a=b;}
  if(a)L.push(a);
  if(lineas&&L.length>lineas){L.length=lineas;let u=L[lineas-1];while(u&&ancho(u+'...',f,t)>max)u=u.slice(0,-1);L[lineas-1]=u.trim()+'...';}
  return L.length?L:[''];
}
const V9='#0f4528',V7='#156334',V1='#e9f4eb',NAR='#f2955b',TIN='#18211b',GRI='#5d675f',LIN='#dfe5df',ROJ='#b3261e',W=252,M=18;
const cedula=c=>c.length===9?`${c[0]}-${c.slice(1,5)}-${c.slice(5)}`:c.length===10?`${c[0]}-${c.slice(1,4)}-${c.slice(4)}`:c;
function dibujar(d){
  const op=[],F=W-M;let y=0;
  const T=(x,yy,s,o)=>{o=o||{};s=limpio(s);const f=o.f||'n',t=o.t||9.5,w=ancho(s,f,t)+(o.tr||0)*(s.length-1);op.push({k:'t',x:o.a==='d'?x-w:o.a==='c'?x-w/2:x,y:yy,s,f,t,c:o.c||TIN,w,tr:o.tr||0});return w;};
  const R=(x,yy,w,h,r,c)=>op.push({k:'r',x,y:yy,w,h,r,c}),L=(yy,c,g,p)=>op.push({k:'l',x1:M,x2:F,y:yy,c:c||LIN,g:g||.7,p:p||0}),H=(p,c)=>op.push({k:'p',p,c});
  // la cinta de arriba, con el nombre y las hojitas
  R(0,0,W,76,0,V9);
  const wm=ancho('ARAMO','t',27)+1.6*4,x0=W/2-wm/2;T(x0,41,'ARAMO',{f:'t',t:27,c:'#ffffff',tr:1.6});
  const hx=x0+wm-3,hy=21;
  H([['m',hx,hy],['c',hx-9,hy-1,hx-11,hy-8,hx-11,hy-11],['c',hx-4,hy-11,hx+1,hy-7,hx,hy],['z']],'#5fbf6f');
  H([['m',hx+1.4,hy],['c',hx+1.6,hy-6,hx+7,hy-8.4,hx+12.6,hy-7.6],['c',hx+12,hy-1.6,hx+6,hy+1.4,hx+1.4,hy],['z']],'#a5dd52');
  T(W/2,57,'Frutas y verduras',{a:'c',t:10,c:NAR,f:'b'});
  y=76;
  if(d.an){R(0,y,W,22,0,ROJ);T(W/2,y+15,'FACTURA ANULADA',{a:'c',f:'b',t:11,c:'#ffffff',tr:.6});y+=22;}
  // número y fecha
  y+=26;T(M,y,'Factura '+corto(d.n),{f:'b',t:16,c:V9});
  const f=/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(d.f||'');
  if(f){const h=+f[4];T(F,y-5,`${+f[3]} ${MES[+f[2]-1]} ${f[1]}`,{a:'d',f:'b',t:10});T(F,y+7,`${DIA[new Date(+f[1],+f[2]-1,+f[3]).getDay()]}, ${h%12||12}:${f[5]} ${h<12?'a. m.':'p. m.'}`,{a:'d',t:9,c:GRI});}
  y+=18;
  // de quién, quién atendió y dónde
  const I=[];if(d.c)I.push(['Cliente',d.c,1]);if(d.fe){if(!d.c||d.c!==d.fe[0])I.push(['A nombre de',d.fe[0]]);I.push(['Cédula',cedula(d.fe[1])]);}if(d.ct)I.push(['Teléfono',d.ct]);if(d.v)I.push(['Le atendió',d.v]);if(d.t)I.push(['Tienda','ARAMO '+d.t]);
  if(I.length){
    const filas=I.map(i=>[i[0],partir(i[1],i[2]?'b':'n',10,W-2*M-24-62,2),i[2]]),alto=filas.reduce((s,i)=>s+i[1].length*13+2,0)+15;
    R(M,y,W-2*M,alto,8,V1);let yy=y+17.5;
    filas.forEach(i=>{T(M+12,yy,i[0],{t:9,c:GRI});i[1].forEach((s,k)=>T(M+74,yy+k*13,s,{t:10,f:i[2]?'b':'n'}));yy+=i[1].length*13+2;});
    y+=alto+8;
  }
  // los productos: nombre y total arriba; cuánto llevó y a cómo, abajo
  const n=d.i.length;y+=14;T(M,y,n===1?'1 producto':n+' productos',{f:'b',t:9,c:V7});T(F,y,'Total',{a:'d',f:'b',t:9,c:V7});y+=6;L(y,V7,1.1);
  d.i.forEach((i,k)=>{
    const de=!!i[4],mw=T(F,y+16,col(i[2]),{a:'d',f:'b',t:10.5,c:de?GRI:TIN}),N=partir(i[0],'b',10.5,W-2*M-mw-12,3);y+=16;
    if(de)op.push({k:'l',x1:F-mw-1,x2:F+1,y:y-3.6,c:ROJ,g:1.1,p:0});
    N.forEach((s,j)=>{if(j)y+=12.5;T(M,y,s,{f:'b',t:10.5,c:de?GRI:TIN});});
    y+=12;T(M,y,i[1],{t:9.2,c:GRI});
    if(de){y+=11.5;T(M,y,'Devuelto: no se cobra',{f:'b',t:9,c:ROJ});}
    if(i[3])partir(i[3],'n',9,W-2*M,2).forEach(s=>{y+=11.5;T(M,y,s,{t:9,c:V7});});
    y+=8;if(k<n-1)L(y,LIN,.7);
  });
  L(y,V7,1.1);y+=4;
  const fila=(a,b,o)=>{o=o||{};y+=14.5;T(M,y,a,{t:10,c:o.c||GRI,f:o.f});if(b!=='')T(F,y,typeof b==='number'?col(b):b,{a:'d',t:10,f:'b',c:o.c||TIN});};
  if(d.de){fila('Subtotal',d.sub);fila(d.de[0],-d.de[1],{c:V7});}
  if(d.iva)fila('Incluye IVA de',d.iva);
  y+=d.de||d.iva?10:7;
  R(M,y,W-2*M,38,10,V7);T(M+13,y+24.5,'TOTAL',{f:'b',t:12,c:'#ffffff'});T(F-13,y+26,col(d.tot),{a:'d',f:'b',t:18.5,c:'#ffffff'});y+=42;
  (d.p||[]).forEach(p=>fila(p[0],p[1],p[1]===''?{f:'b',c:TIN}:null));
  // la despedida
  y+=16;L(y,'#b9c6bb',.8,1);y+=21;T(W/2,y,'¡Gracias por su compra!',{a:'c',f:'b',t:12.5,c:V9});
  const pie=[d.tel?'WhatsApp '+d.tel:'',d.ced?'Cédula '+d.ced:''].filter(Boolean).join(' · ');
  if(pie){y+=14;T(W/2,y,pie,{a:'c',t:9.2,c:GRI});}
  if(d.dir)partir(d.dir,'n',9,W-2*M,2).forEach(s=>{y+=12;T(W/2,y,s,{a:'c',t:9,c:GRI});});
  if(d.n&&corto(d.n)!==d.n){y+=13;T(W/2,y,d.n,{a:'c',t:7.6,c:'#8b948d'});}
  if(d.fe&&!d.an){y+=15;T(W/2,y,d.fe[2]?'Factura electrónica hecha en Hacienda':'Factura electrónica solicitada',{a:'c',f:'b',t:9,c:V7});}
  y+=16;return{op,w:W,h:Math.ceil(y)};
}
// el colón: una C con sus dos rayitas (las letras del PDF no lo traen)
function colones(o,raya){let x=o.x;const s=o.s;for(let i=0;i<s.length;i++){const a=ancho(s[i],o.f,o.t);if(s[i]==='₡')raya(x+a*.4,x+a*.6,o.t);x+=a+o.tr;}}

// ── 3) El PDF, escrito a mano (letras de siempre, unos 5 KB) ──
const n2=x=>String(+x.toFixed(2)),rgb=c=>[1,3,5].map(i=>n2(parseInt(c.substr(i,2),16)/255)).join(' ');
const txt=s=>'('+s.replace(/₡/g,'C').replace(/[\\()]/g,'\\$&').replace(/[^\x20-\x7e]/g,c=>'\\'+c.charCodeAt(0).toString(8).padStart(3,'0'))+')';
function pdf(d){
  const h=dibujar(d),H=h.h,y=v=>n2(H-v),S=[],LETRA={n:'F1',b:'F2',t:'F3'};
  h.op.forEach(o=>{
    if(o.k==='t'){
      S.push(`BT /${LETRA[o.f]} ${n2(o.t)} Tf ${o.tr?n2(o.tr)+' Tc ':'0 Tc '}${rgb(o.c)} rg ${n2(o.x)} ${y(o.y)} Td ${txt(o.s)} Tj ET`);
      colones(o,(a,b,t)=>{const g=n2(t*.062);[a,b].forEach(x=>S.push(`${rgb(o.c)} RG ${g} w ${n2(x-t*.055)} ${y(o.y+t*.09)} m ${n2(x+t*.075)} ${y(o.y-t*.81)} l S`));});
    }else if(o.k==='r'){
      if(!o.r){S.push(`${rgb(o.c)} rg ${n2(o.x)} ${y(o.y+o.h)} ${n2(o.w)} ${n2(o.h)} re f`);return;}
      const r=o.r,k=r*.4477,a=o.x,b=o.x+o.w,t=o.y,u=o.y+o.h,p=(x,v)=>n2(x)+' '+y(v);
      S.push(`${rgb(o.c)} rg ${p(a+r,t)} m ${p(b-r,t)} l ${p(b-k,t)} ${p(b,t+k)} ${p(b,t+r)} c ${p(b,u-r)} l ${p(b,u-k)} ${p(b-k,u)} ${p(b-r,u)} c ${p(a+r,u)} l ${p(a+k,u)} ${p(a,u-k)} ${p(a,u-r)} c ${p(a,t+r)} l ${p(a,t+k)} ${p(a+k,t)} ${p(a+r,t)} c f`);
    }else if(o.k==='l')S.push(`${rgb(o.c)} RG ${n2(o.g)} w ${o.p?'[2.5 2.5] 0 d':'[] 0 d'} ${n2(o.x1)} ${y(o.y)} m ${n2(o.x2)} ${y(o.y)} l S [] 0 d`);
    else S.push(`${rgb(o.c)} rg `+o.p.map(c=>c[0]==='z'?'h f':c.slice(1).map((v,i)=>i%2?y(v):n2(v)).join(' ')+' '+c[0]).join(' '));
  });
  const hoja=S.join('\n'),tit=txt(limpio('Factura ARAMO '+corto(d.n))),f=(d.f||'').replace(/\D/g,'').padEnd(14,'0');
  const obj=['<</Type/Catalog/Pages 2 0 R/Lang(es-CR)/ViewerPreferences<</DisplayDocTitle true>>>>','<</Type/Pages/Kids[3 0 R]/Count 1>>',
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R/F3 7 0 R>>>>>>`,`<</Length ${hoja.length}>>\nstream\n${hoja}\nendstream`]
    .concat(['Helvetica','Helvetica-Bold','Times-Bold'].map(l=>`<</Type/Font/Subtype/Type1/BaseFont/${l}/Encoding/WinAnsiEncoding>>`),`<</Title${tit}/Author(ARAMO)/CreationDate(D:${f}-06'00')>>`);
  let t='%PDF-1.4\n';const pos=obj.map((o,i)=>{const p=t.length;t+=`${i+1} 0 obj\n${o}\nendobj\n`;return p;}),x=t.length;
  t+=`xref\n0 ${obj.length+1}\n0000000000 65535 f \n`+pos.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${obj.length+1}/Root 1 0 R/Info 8 0 R>>\nstartxref\n${x}\n%%EOF`;
  const nom='Factura ARAMO '+corto(d.n)+(limpio(d.c)?' - '+limpio(d.c).replace(/[^\wÀ-ÿ ]/g,'').slice(0,30).trim():'')+'.pdf';
  return new File([t],nom,{type:'application/pdf'});
}
// La misma hoja para verla en la pantalla
function vista(d){
  const h=dibujar(d),LETRA={n:'500 ',b:'700 ',t:'700 '};
  const c=h.op.map(o=>{
    if(o.k==='t'){let r='';colones(o,(a,b,t)=>{[a,b].forEach(x=>{r+=`<path d="M${n2(x-t*.055)} ${n2(o.y+t*.09)}L${n2(x+t*.075)} ${n2(o.y-t*.81)}" stroke="${o.c}" stroke-width="${n2(t*.062)}"/>`;});});
      return `<text x="${n2(o.x)}" y="${n2(o.y)}" fill="${o.c}" textLength="${n2(Math.max(o.w,.1))}" lengthAdjust="spacingAndGlyphs" style="font:${LETRA[o.f]}${n2(o.t)}px ${o.f==='t'?"'Times New Roman',Times,serif":'Helvetica,Arial,sans-serif'}">${esc(o.s.replace(/₡/g,'C'))}</text>${r}`;}
    if(o.k==='r')return `<rect x="${n2(o.x)}" y="${n2(o.y)}" width="${n2(o.w)}" height="${n2(o.h)}" rx="${o.r}" fill="${o.c}"/>`;
    if(o.k==='l')return `<path d="M${n2(o.x1)} ${n2(o.y)}H${n2(o.x2)}" stroke="${o.c}" stroke-width="${o.g}"${o.p?' stroke-dasharray="2.5 2.5"':''}/>`;
    return `<path d="${o.p.map(p=>p[0].toUpperCase()+p.slice(1).map(n2).join(' ')).join('')}" fill="${o.c}"/>`;
  }).join('');
  return `<svg class="pf-papel" viewBox="0 0 ${h.w} ${h.h}" role="img" aria-label="${esc(`Factura ${corto(d.n)} de ARAMO${d.c?' para '+d.c:''}: ${d.i.length} ${d.i.length===1?'producto':'productos'}, total ${mil(d.tot)} colones`)}"><rect width="${h.w}" height="${h.h}" fill="#fff"/>${c}</svg>`;
}

// ── 4) El enlace para el cliente ──
const b64=u=>{let s='';u.forEach(x=>{s+=String.fromCharCode(x);});return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const de64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pasar=(u,T,m)=>new Response(new Blob([u]).stream().pipeThrough(new T(m))).arrayBuffer().then(b=>new Uint8Array(b));
async function empacar(d){const u=new TextEncoder().encode(JSON.stringify(d));try{return 'z'+b64(await pasar(u,CompressionStream,'deflate-raw'));}catch(e){return 'j'+b64(u);}}
async function desempacar(s){let u=de64(s.slice(1));if(s[0]==='z')u=await pasar(u,DecompressionStream,'deflate-raw');return JSON.parse(new TextDecoder().decode(u));}
async function enlace(d){
  const N=window.AramoNube;
  try{if(N&&N.pedirANube){const r=await Promise.race([N.pedirANube('aramo_factura_guardar',{p_datos:d}),new Promise(ok=>setTimeout(ok,5000))]);if(typeof r==='string'&&/^[\w-]{10,40}$/.test(r))return PAGINA+'?f='+r;}}catch(e){}
  return PAGINA+'#'+await empacar(d);
}
const mensaje=(d,url)=>`¡Hola${d.c&&!/^Cliente \d+$/.test(d.c)?' '+limpio(d.c).split(' ')[0]:''}! ${d.an?'Le enviamos la factura anulada':'Muchas gracias por su compra. Aquí está su factura'} de ARAMO${d.t?' · '+d.t:''} por ${col(d.tot)}:\n${url}`;

// ── 5) La ventana «Factura» de los dos POS ──
const enTelefono=()=>/Android|iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function puedeArchivo(){try{return enTelefono()&&!!navigator.canShare&&navigator.canShare({files:[new File(['x'],'f.pdf',{type:'application/pdf'})]});}catch(e){return false;}}
function guardar(a){const u=URL.createObjectURL(a),l=document.createElement('a');l.href=u;l.download=a.name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
const ico=(n,t)=>{try{return window.Calma.icono(n,{t:t||20});}catch(e){return '';}};
let cerrarla=null;
function abrir(o){
  if(cerrarla)cerrarla();
  const N=window.AramoNube,v=o.v||{},arch=puedeArchivo(),ver=t=>{try{return N.verNum(t)||'';}catch(e){return String(t||'');}};
  let telT='';try{telT=ver((o.cfg||{}).empresa_telefono||(N&&N.waDe?N.waDe(o.suc):''));}catch(e){}
  const d=datos(v,{cfg:o.cfg,suc:TIENDA[o.suc]||'',telTienda:telT,tel:o.tel?ver(o.tel):''}),vuelve=document.activeElement;
  let url='',pide=null,num=!arch;const c=document.createElement('div');c.className='pf-capa';
  const pedirUrl=()=>pide||(pide=enlace(d).then(u=>{url=u;return u;}));
  function pinta(){
    c.innerHTML=`<div class="pf-c" role="dialog" aria-modal="true" aria-labelledby="pfT"><header class="pf-cab"><h2 id="pfT">Factura ${esc(corto(d.n))}</h2><button type="button" class="pf-x" data-pf="cerrar" aria-label="Cerrar">${ico('cerrar',22)||'×'}</button></header>
      <div class="pf-ver" tabindex="0" aria-label="Así la ve el cliente">${vista(d)}</div>
      <div class="pf-pie">${arch?`<button type="button" class="pf-b pf-b--wa" data-pf="archivo">${ico('enviar')}<span>Enviar el PDF por WhatsApp</span></button>`:''}
        ${num?`<label class="pf-num"><span>${arch?'¿No está en sus contactos? Escribí su número':'WhatsApp del cliente'}</span><div><b aria-hidden="true">+506</b><input type="tel" inputmode="tel" maxlength="22" autocomplete="off" placeholder="8888-8888" value="${esc(d.ct)}"></div></label><p class="pf-m" role="alert"></p>
        <button type="button" class="pf-b ${arch?'pf-b--2':'pf-b--wa'}" data-pf="wa">${arch?'':ico('enviar')}<span>${arch?'Abrir el chat de ese número':'Enviar por WhatsApp'}</span></button>`
        :`<button type="button" class="pf-b pf-b--2" data-pf="numero"><span>Mandar a un número${d.ct?' · '+esc(d.ct):''}</span></button>`}
        ${arch?'':'<button type="button" class="pf-b pf-b--2" data-pf="guardar"><span>Guardar el PDF</span></button>'}</div></div>`;
    const i=c.querySelector('input');if(i){const p=c.querySelector('.pf-num b'),mira=()=>{const s=i.value.trim();p.hidden=/^(\+|00)/.test(s)||s.replace(/\D/g,'').length>8;c.querySelector('.pf-m').textContent='';};i.addEventListener('input',mira);mira();}
  }
  function cerrar(){c.remove();document.removeEventListener('keydown',teclas,true);cerrarla=null;try{vuelve&&vuelve.focus&&vuelve.focus();}catch(e){}if(o.alCerrar)o.alCerrar();}
  function teclas(e){
    e.stopPropagation();   // las teclas del POS (F9, F12, el lector) no hacen nada debajo de esta ventana
    if(e.key==='Escape'){e.preventDefault();return cerrar();}
    if(e.key==='Enter'&&e.target.matches&&e.target.matches('.pf-capa input')){e.preventDefault();return mandar();}
    if(/^F\d/.test(e.key))e.preventDefault();
    if(e.key==='Tab'){const L=[...c.querySelectorAll('button,input,.pf-ver')],k=L.indexOf(document.activeElement);if(k<0||(e.shiftKey?k===0:k===L.length-1)){e.preventDefault();L[e.shiftKey?L.length-1:0].focus();}}
  }
  function mandar(){
    const i=c.querySelector('input'),n=N&&N.numWA?N.numWA(i.value):String(i.value).replace(/\D/g,'');
    if(!n){c.querySelector('.pf-m').textContent=i.value.trim()?'Ese número no está completo: son 8 números. Si es de otro país, empezalo con +.':'Escribí el número de WhatsApp del cliente.';i.focus();return;}
    d.ct=ver(i.value);if(o.alNumero)o.alNumero(i.value);
    const ir=u=>window.open('https://wa.me/'+n+'?text='+encodeURIComponent(mensaje(d,u)),'_blank','noopener');
    if(url){ir(url);cerrar();return;}
    const b=c.querySelector('[data-pf="wa"]');b.disabled=true;b.querySelector('span').textContent='Un momento…';pedirUrl().then(u=>{ir(u);cerrar();});
  }
  c.addEventListener('click',e=>{
    if(e.target===c)return cerrar();
    const b=e.target.closest('[data-pf]');if(!b)return;const a=b.dataset.pf;
    if(a==='cerrar')cerrar();
    else if(a==='archivo'){const x=pdf(d);navigator.share({files:[x]}).then(cerrar,er=>{if(er&&er.name==='AbortError')return;guardar(x);});}
    else if(a==='numero'){num=true;pedirUrl();pinta();const i=c.querySelector('input');i.focus();i.select();}
    else if(a==='wa')mandar();
    else if(a==='guardar'){guardar(pdf(d));b.querySelector('span').textContent='PDF guardado';}
  });
  document.addEventListener('keydown',teclas,true);cerrarla=cerrar;pinta();document.body.appendChild(c);if(num)pedirUrl();
  const f=c.querySelector(!arch&&!d.ct?'input':'.pf-b--wa');if(f)f.focus({preventScroll:true});
  return c;
}
window.PosFactura={datos,dibujar,pdf,vista,abrir,enlace,empacar,desempacar,guardar,mensaje,corto,cerrar:()=>cerrarla&&cerrarla()};
})();
