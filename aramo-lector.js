/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Leer una factura y compararla con el pedido (window.AramoLector)     v165, 30 dic 2026

   Ayuda a revisar: NADA de lo que sale de aquí es definitivo hasta que una persona toque «Está bien así». No cierra pedidos, no marca
   entregas y no cambia montos: devuelve lo revisado y quien llama decide qué guarda.

   Leer la letra de una foto:
   · Si el aparato trae lector propio (TextDetector del navegador; hoy casi ninguno), se usa ese: gratis y sin mandar la foto a nadie.
   · Si no, la persona copia el texto desde la foto (iPhone: «Copiar texto»; Android: Google Lens) y lo pega. El resto es igual.
   · Leer solo una factura escrita a mano necesita un servicio que ARAMO no tiene contratado. AramoLector.usarMotor(fn) es el enchufe
     para ponerlo después: fn(Blob) → Promise<texto>. Mientras no se ponga, ninguna foto sale hacia otro proveedor.

   AramoLector.puede()              → Promise<boolean>     ¿este aparato lee solo?
   AramoLector.leer(Blob)           → Promise<{ok, texto, motivo}>
   AramoLector.mejorar(Blob)        → Promise<Blob>        gris, más contraste y sombras parejas
   AramoLector.renglones(texto)     → {lineas:[{crudo,t,q,u,precio,monto,duda:['cantidad'|'unidad'|'precio'|'monto'|'producto']}], total, fecha}
   AramoLector.comparar(pedidos, leidos) → {filas:[{estado, pedido, leido, difQ, difPrecio, notas:[…]}], faltan, demas, revisar, iguales}
        pedidos: [{t,q,u,precio?,id?}] · estado: 'igual' | 'cambio' | 'revisar' | 'falta' | 'demas'
   AramoLector.tabla(comparacion)   → HTML de la comparación (sin botones), para volver a verla en un registro guardado
   AramoLector.ventana({titulo, sub, fotos:[ids de AramoFotos], texto, lineas, total, pedido:{ref,tienda,prov,fecha,items}|null, si})
        → Promise<null | {texto, lineas, total, comparacion, pedido}>     null = la cerró sin confirmar
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoLector)return;
const ic=(n,t)=>typeof window.icono==='function'?window.icono(n,{t:t||20}):'';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const miles=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const col=n=>'₡'+miles(n);
const cant=n=>String(Math.round((+n||0)*1000)/1000).replace('.',',');
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9ñ ]+/g,' ').replace(/\s+/g,' ').trim();

/* ---------- números de una factura de aquí ---------- */
// «6.500», «6 500», «6,500», «₡6500», «6500.00» = 6500 · «2,5» y «2.5» = 2,5
function numero(s){
  let x=String(s||'').replace(/[₡¢$]/g,'').trim();
  if(/^\d{1,3}([.,\s]\d{3})+([.,]\d{1,2})?$/.test(x)){const d=/[.,](\d{1,2})$/.exec(x);if(d)x=x.slice(0,-d[0].length);return +x.replace(/\D/g,'')+(d?+('0.'+d[1]):0);}
  x=x.replace(',','.');const n=parseFloat(x);return isFinite(n)?n:0;
}
const NUM='(?:\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,3})?|½|¼|¾)';
const UNI=[['kg','kg|kgs|kilo|kilos|kls|k'],['caja','caja|cajas|cja|cjas|cj'],['saco','saco|sacos'],['bolsa','bolsa|bolsas|bls'],['docena','docena|docenas|doc'],['rollo','rollo|rollos'],['mazo','mazo|mazos|manojo|manojos'],
  ['racimos','racimo|racimos'],['paquete','paquete|paquetes|paq'],['bandeja','bandeja|bandejas'],['cartón','carton|cartones'],['gramos','gramos|gramo|grs|gr|g'],['unidad','unidades|unidad|unids|unid|uds|ud|unds|und|un|u|piezas|pieza|pzas|pza']];
const U_RX=new RegExp('^('+UNI.map(x=>x[1]).join('|')+')\\.?$','i');
const unidad=s=>{const x=norm(s);const u=UNI.find(([,r])=>new RegExp('^(?:'+r+')$').test(x));return u?u[0]:'';};
const FRAC={'½':.5,'¼':.25,'¾':.75};

/* ---------- del texto a renglones ---------- */
const NO_ES=/^(factura|fecha|cliente|nombre|telefono|tel|cedula|ced|direccion|gracias|recibi|firma|n[o°º]|numero|contado|credito|cantidad|descripcion|detalle|precio|producto|articulo|unitario|subtotal|iva|sinpe|vuelto|cambio|efectivo|cajero|hora|pagina|vendedor|proveedor|orden)\b/;
function renglones(texto){
  const out={lineas:[],total:0,fecha:''};
  String(texto||'').replace(/\r/g,'').split(/\n|;/).forEach(cr=>{
    const crudo=cr.replace(/\s+/g,' ').trim();if(!crudo)return;
    const n=norm(crudo);if(!n)return;
    const f=/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})\b/.exec(crudo);
    if(f&&+f[1]<=31&&+f[2]>=1&&+f[2]<=12){if(!out.fecha)out.fecha=(f[3].length===2?'20'+f[3]:f[3])+'-'+f[2].padStart(2,'0')+'-'+f[1].padStart(2,'0');if(!/[a-z]{3,}/.test(n.replace(/\bfecha\b/g,'')))return;}
    if(/^(?:gran )?total\b|^suma\b|^son\b|^a pagar\b|\btotal a pagar\b/.test(n)){const m=crudo.replace(/\b(\d{1,3})((?: \d{3})+)(?!\d)/g,(z,a,b)=>a+b.replace(/ /g,'')).match(new RegExp(NUM,'g'));if(m)out.total=Math.max(out.total,Math.round(numero(m[m.length-1])));return;}
    if(NO_ES.test(n))return;
    const l=renglon(crudo);if(l)out.lineas.push(l);
  });
  return out;
}
function renglon(crudo){
  // piezas: números, unidades y palabras, en el orden en que vienen
  const p=[],rx=new RegExp('('+NUM+')|([a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]+\\.?)|([x×*@=/])','g');let m;
  const s=crudo.replace(/[₡¢$]/g,' ').replace(/(\d)(?=(?:kg|kgs|k|cajas?|u|und?|unid)\b)/gi,'$1 ');
  while((m=rx.exec(s))){if(m[1]!=null)p.push({n:FRAC[m[1]]||numero(m[1]),raw:m[1]});else if(m[2]!=null)p.push({w:m[2].replace(/\.$/,'')});else p.push({s:m[3]});}
  let q=0,u='',iq=-1,duda=[];
  for(let i=0;i<p.length;i++)if(p[i].n!=null&&p[i+1]&&p[i+1].w&&U_RX.test(p[i+1].w)&&!(p[i+1].w.length===1&&p[i+2]&&p[i+2].w&&/^[uU]$/.test(p[i+1].w)&&p[i+2].w.length<3)){q=p[i].n;u=unidad(p[i+1].w);iq=i;p[i].uso=p[i+1].uso=1;break;}
  if(iq<0){   // sin unidad: el número de adelante, o el que va con «x», es la cantidad
    const a=p.findIndex(x=>x.n!=null&&x.n>0&&x.n<1000),primero=p.findIndex(x=>x.n!=null||x.w),x=p.findIndex((y,i)=>y.n!=null&&((p[i+1]&&/[x×*@]/.test(p[i+1].s||(/^x$/i.test(p[i+1].w||'')?'x':'')))));
    const e=x>=0&&p[x].n<1000?x:a>=0&&(a===primero||p.filter(y=>y.n!=null).length>=2)?a:-1;
    if(e>=0){q=p[e].n;p[e].uso=1;duda.push('unidad');}
  }
  // «6 500» puede ser un solo número o dos (precio 250 y monto 500): si las cuentas dan con los dos separados, son dos
  let plata=p.map((x,i)=>x.n!=null&&!x.uso?{n:Math.round(x.n),raw:x.raw,i}:null).filter(Boolean);
  if(plata.length>=2&&!(q&&Math.abs(q*plata[plata.length-2].n-plata[plata.length-1].n)<=Math.max(5,plata[plata.length-1].n*.01))){
    const j=[];plata.forEach(x=>{const a=j[j.length-1];if(a&&x.i===a.i+1&&/^\d{3}$/.test(x.raw)&&/^\d{1,3}$/.test(a.raw)&&(a.n<20||/^0/.test(x.raw))){a.n=a.n*1000+x.n;a.raw='unido';a.i=x.i;}else j.push({...x});});plata=j;
  }
  plata=plata.filter(x=>x.n>=20).map(x=>x.n);
  let t=p.filter(x=>x.w&&!x.uso&&!/^(de|del|la|el|los|las|a|x|c|cu|colones|por|y|con)$/i.test(x.w)).map(x=>x.w).join(' ').trim();
  if(!t)return null;
  if(!q&&!plata.length)return t.length>2?{crudo,t,q:0,u:'',precio:0,monto:0,duda:['cantidad','unidad']}:null;
  let precio=0,monto=0;
  if(plata.length>=2){
    const a=plata[plata.length-2],b=plata[plata.length-1];precio=a;monto=b;
    if(q&&Math.abs(q*a-b)>Math.max(5,b*.01)){if(Math.abs(q*b-a)<=Math.max(5,a*.01)){precio=b;monto=a;}else duda.push('monto');}
  }else if(plata.length===1){
    // un solo número de plata: casi siempre es el monto del renglón, pero no es seguro
    monto=plata[0];if(q===1)precio=monto;else{precio=q?Math.round(monto/q):0;duda.push('precio');}
  }else duda.push('precio');
  if(!u&&window.ARAMO_CAT&&ARAMO_CAT.buscar){const c=ARAMO_CAT.buscar(t);if(c&&c.u)u=c.u==='unid'?'unidad':c.u;}
  if(u==='gramos'&&q){q=q/1000;u='kg';}
  if(!q)duda.push('cantidad');
  if(window.ARAMO_CAT&&ARAMO_CAT.buscar&&!ARAMO_CAT.buscar(t)){const c=parecido(t);if(c)t=c;duda.push('producto');}
  return{crudo,t:t.charAt(0).toUpperCase()+t.slice(1),q,u,precio,monto,duda:[...new Set(duda)]};
}

/* ---------- parecido entre nombres (letra mal leída: «tomaate», «zanahona») ---------- */
const raiz=s=>norm(s).split(' ').filter(w=>w&&!/^(de|del|la|el|los|las)$/.test(w)).map(w=>w.length>4?w.replace(/(es|s)$/,''):w).join(' ');
function igualdad(a,b){
  const x=raiz(a),y=raiz(b);if(!x||!y)return 0;if(x===y)return 1;
  if(window.ARAMO_CAT&&ARAMO_CAT.buscar){const i=ARAMO_CAT.buscar(a),j=ARAMO_CAT.buscar(b);if(i&&j)return i.id===j.id?1:Math.min(.55,dado(x,y));}   // dos productos del catálogo distintos no son el mismo aunque se parezcan
  const wx=x.split(' '),wy=y.split(' ');if(wx.every(w=>wy.includes(w))||wy.every(w=>wx.includes(w)))return .8;
  return dado(x,y);
}
function dado(x,y){const g=s=>{const o=[],z=s.replace(/ /g,'');for(let i=0;i<z.length-1;i++)o.push(z.slice(i,i+2));return o;};const a=g(x),b=g(y);if(!a.length||!b.length)return 0;const r=[...b];let n=0;a.forEach(k=>{const i=r.indexOf(k);if(i>=0){n++;r.splice(i,1);}});return 2*n/(a.length+b.length);}
function parecido(t){let m=.72,q='';try{((ARAMO_CAT&&ARAMO_CAT.LISTA)||[]).forEach(p=>{const d=dado(raiz(t),raiz(p.n));if(d>m){m=d;q=p.n;}});}catch(e){}return q;}

/* ---------- comparar con el pedido ---------- */
const mismaU=(a,b)=>{const x=unidad(a)||norm(a),y=unidad(b)||norm(b);return x===y;};
function comparar(pedidos,leidos){
  const P=(pedidos||[]).filter(x=>x&&x.t),L=(leidos||[]).filter(x=>x&&x.t).map((x,i)=>({x,i,uso:false})),filas=[];
  // primero las parejas más seguras; así un nombre dudoso no le quita la suya a otro
  const pares=[];P.forEach((p,i)=>L.forEach(l=>{const s=p.id&&l.x.id&&p.id===l.x.id?1:igualdad(p.t,l.x.t);if(s>=.58)pares.push({i,l,s});}));
  pares.sort((a,b)=>b.s-a.s);const de=new Map();
  pares.forEach(z=>{if(de.has(z.i)||z.l.uso)return;de.set(z.i,z);z.l.uso=true;});
  P.forEach((p,i)=>{
    const z=de.get(i);if(!z){filas.push({estado:'falta',pedido:p,leido:null,difQ:-(+p.q||0),difPrecio:0,notas:['No viene en la factura']});return;}
    const l=z.l.x,notas=[],duda=(l.duda||[]).length>0||z.s<.8;let cambio=false,difQ=0,difPrecio=0;
    const u=!p.u||!l.u||mismaU(p.u,l.u);
    if(!u){notas.push('Se pidió en '+p.u+' y viene en '+l.u);cambio=true;}
    else if(+l.q&&+p.q){difQ=Math.round((l.q-p.q)*1000)/1000;if(difQ){notas.push(difQ>0?'Vienen '+cant(difQ)+' de más':'Vienen '+cant(-difQ)+' de menos');cambio=true;}}
    if(+p.precio&&+l.precio&&u){difPrecio=Math.round(l.precio-p.precio);if(Math.abs(difPrecio)>=1){notas.push(difPrecio>0?col(difPrecio)+' más caro cada uno':col(-difPrecio)+' más barato cada uno');cambio=true;}else difPrecio=0;}
    if(z.s<.8)notas.push('La factura dice «'+l.t+'»');
    if((l.duda||[]).length)notas.push('Revisá '+l.duda.map(d=>({cantidad:'la cantidad',unidad:'la unidad',precio:'el precio',monto:'el monto',producto:'el nombre'}[d])).join(', '));
    filas.push({estado:duda?'revisar':cambio?'cambio':'igual',pedido:p,leido:l,difQ,difPrecio,notas});
  });
  L.filter(l=>!l.uso).forEach(l=>filas.push({estado:(l.x.duda||[]).length?'revisar':'demas',pedido:null,leido:l.x,difQ:+l.x.q||0,difPrecio:0,notas:['No estaba en el pedido']}));
  const c=k=>filas.filter(k).length;
  return{filas,faltan:c(f=>!f.leido),demas:c(f=>!f.pedido),revisar:c(f=>f.estado==='revisar'),iguales:c(f=>f.estado==='igual')};
}
const EST={igual:['listo','Igual'],cambio:['alerta','Cambió'],revisar:['ojo','Revisar'],falta:['cerrar','Falta'],demas:['mas','De más']};
function tabla(C){
  if(!C||!C.filas||!C.filas.length)return'';
  const lado=(x,v)=>x?`<b>${x.q?cant(x.q)+' '+esc(x.u||''):'—'}</b>${x.precio?`<small>${col(x.precio)} c/u</small>`:''}`:`<b class="ale-nada">${v}</b>`;
  const cambios=C.filas.filter(f=>f.estado==='cambio').length;
  const res=[C.iguales&&C.iguales+(C.iguales===1?' igual':' iguales'),cambios&&cambios+(cambios===1?' cambió':' cambiaron'),C.faltan&&C.faltan+(C.faltan===1?' falta':' faltan'),C.demas&&C.demas+' de más',C.revisar&&C.revisar+' por revisar'].filter(Boolean).join(' · ');
  const orden={revisar:0,falta:1,cambio:2,demas:3,igual:4};
  return `<div class="ale-comp"><p class="ale-res">${esc(res)}</p><ul>${[...C.filas].sort((a,b)=>orden[a.estado]-orden[b.estado]).map(f=>`<li class="e-${f.estado}"><div class="ale-n"><b>${esc((f.pedido||f.leido).t)}</b><em>${ic(EST[f.estado][0],16)}${EST[f.estado][1]}</em></div>
    <div class="ale-dos"><span><i>Pedido</i>${lado(f.pedido,'No se pidió')}</span><span><i>Factura</i>${lado(f.leido,'No viene')}</span></div>${f.notas.length?`<p>${f.notas.map(esc).join(' · ')}</p>`:''}</li>`).join('')}</ul></div>`;
}

/* ---------- la foto: mejorarla y leerla ---------- */
// Gris y cada pedacito comparado con su alrededor: quita la sombra de la mano y deja la letra oscura sobre claro
function mejorar(b){
  return new Promise((ok,no)=>{
    const u=URL.createObjectURL(b),im=new Image();
    im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('No se pudo leer la foto'));};
    im.onload=()=>{try{
      const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),W=Math.max(1,Math.round(im.naturalWidth*k)),H=Math.max(1,Math.round(im.naturalHeight*k)),c=document.createElement('canvas');c.width=W;c.height=H;
      const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,H);URL.revokeObjectURL(u);
      const d=x.getImageData(0,0,W,H),a=d.data,g=new Uint8ClampedArray(W*H),S=new Float64Array((W+1)*(H+1));
      for(let i=0;i<W*H;i++)g[i]=a[i*4]*.3+a[i*4+1]*.59+a[i*4+2]*.11;
      for(let y=0;y<H;y++){let f=0;for(let z=0;z<W;z++){f+=g[y*W+z];S[(y+1)*(W+1)+z+1]=S[y*(W+1)+z+1]+f;}}
      const R=Math.max(12,Math.round(Math.min(W,H)/28));
      for(let y=0;y<H;y++)for(let z=0;z<W;z++){
        const x0=Math.max(0,z-R),x1=Math.min(W,z+R+1),y0=Math.max(0,y-R),y1=Math.min(H,y+R+1),me=(S[y1*(W+1)+x1]-S[y0*(W+1)+x1]-S[y1*(W+1)+x0]+S[y0*(W+1)+x0])/((x1-x0)*(y1-y0));
        const v=Math.max(0,Math.min(255,235+(g[y*W+z]-me)*2.6)),i=(y*W+z)*4;a[i]=a[i+1]=a[i+2]=v;
      }
      x.putImageData(d,0,0);c.toBlob(o=>o?ok(o):no(new Error('sin foto')),'image/jpeg',.85);
    }catch(e){no(e);}};
    im.src=u;
  });
}
let motor=null;
function usarMotor(fn){motor=typeof fn==='function'?fn:null;}
let _puede=null;
async function puede(){
  if(motor)return true;
  if(_puede!=null)return _puede;
  try{if(!('TextDetector' in window))return _puede=false;const c=document.createElement('canvas');c.width=c.height=32;await new window.TextDetector().detect(c);return _puede=true;}catch(e){return _puede=false;}
}
async function leer(b){
  if(!await puede())return{ok:false,texto:'',motivo:'sin-lector'};
  try{
    const m=await mejorar(b).catch(()=>b);
    if(motor){const t=String(await motor(m)||'').trim();return t?{ok:true,texto:t,motivo:''}:{ok:false,texto:'',motivo:'nada'};}
    const im=await createImageBitmap(m),L=(await new window.TextDetector().detect(im)).map(x=>({t:x.rawValue,x:x.boundingBox.x,y:x.boundingBox.y+x.boundingBox.height/2,h:x.boundingBox.height})).filter(x=>x.t);
    // los pedazos que van a la misma altura son un solo renglón
    L.sort((p,q)=>p.y-q.y);const R=[];L.forEach(z=>{const r=R[R.length-1];if(r&&Math.abs(r.y-z.y)<Math.max(r.h,z.h)*.55)r.p.push(z);else R.push({y:z.y,h:z.h,p:[z]});});
    const texto=R.map(r=>r.p.sort((p,q)=>p.x-q.x).map(z=>z.t).join(' ')).join('\n').trim();
    return texto?{ok:true,texto,motivo:''}:{ok:false,texto:'',motivo:'nada'};
  }catch(e){console.warn('[lector]',e);return{ok:false,texto:'',motivo:'fallo'};}
}

/* ---------- la ventana para revisar ---------- */
const NOM={moravia:'Moravia',angeles:'Los Ángeles'};
const DUDA={cantidad:'cantidad',unidad:'unidad',precio:'precio',monto:'monto',producto:'nombre'};
function ventana(o){
  o=o||{};
  return new Promise(fin=>{
    if(!window.AramoUI)return fin(null);
    let res=null,lineas=(o.lineas||[]).map(x=>({...x,duda:[...(x.duda||[])]})),total=+o.total||0,ped=o.pedido||null,mejor=false,cerrada=false;
    const H=AramoUI.hoja({titulo:o.titulo||'Revisar la factura',sub:o.sub||(ped?[ped.prov,NOM[ped.tienda]||''].filter(Boolean).join(' · '):''),clase:'ale-hoja',foco:'titulo',alCerrar:()=>{cerrada=true;fin(res);}}),B=H.cuerpo;
    B.innerHTML=((o.fotos||[]).length?'<section class="ale-s"><div class="ale-fotos"></div><button type="button" class="ale-b" data-ale="mejorar" aria-pressed="false">'+ic('sol',18)+'<span>Aclarar la foto</span></button></section>':'')+
      '<section class="ale-s"><h3>Lo que dice la factura</h3><p class="ale-ay" data-ay></p><button type="button" class="ale-b" data-ale="leer" hidden>'+ic('ojo',18)+'<span>Leer la foto</span></button>'+
      '<textarea class="ui-campo-in ale-tx" rows="5" aria-label="Texto de la factura" placeholder="Ej.: 20 lechugas 250 5000"></textarea><button type="button" class="ale-b" data-ale="sacar">'+ic('lista',18)+'<span>Sacar los productos</span></button></section>'+
      '<section class="ale-s" data-sec="lin" hidden><h3>Revisá cada producto</h3><div class="ale-lin"></div></section><button type="button" class="ale-b" data-ale="otro">'+ic('mas',18)+'<span>Agregar un producto a mano</span></button>'+
      '<section class="ale-s" data-sec="comp" hidden><h3>Contra el pedido</h3><p class="ale-ay" data-ped></p><div data-comp></div></section><p class="ale-err" role="alert"></p>';
    const $=s=>B.querySelector(s),tx=$('.ale-tx'),ay=$('[data-ay]');tx.value=o.texto||'';
    const decir=t=>{ay.textContent=t;};
    const COMO='Este aparato no lee fotos solo. Dejá el dedo sobre la letra de la foto, copiá el texto (en Android, con Google Lens) y pegalo aquí. También se puede escribir.';
    puede().then(si=>{if(cerrada)return;const b=$('[data-ale="leer"]');if(si&&(o.fotos||[]).length){b.hidden=false;decir('Se lee la letra y después la revisás.');}else decir(COMO);});
    const verFotos=async()=>{
      const c=$('.ale-fotos');if(!c)return;c.innerHTML='';
      for(const id of o.fotos){
        const f=document.createElement('img');f.alt='Foto de la factura';f.loading='lazy';c.appendChild(f);
        const b=window.AramoFotos?await AramoFotos.leer(id):null;if(cerrada)return;
        if(!b){f.replaceWith(Object.assign(document.createElement('p'),{className:'ale-ay',textContent:'Esa foto todavía no llega a este aparato.'}));continue;}
        const v=mejor?await mejorar(b).catch(()=>b):b;if(cerrada)return;f.src=URL.createObjectURL(v);
      }
    };
    verFotos();
    const pintarComp=()=>{const s=B.querySelector('[data-sec="comp"]');s.hidden=!ped;if(!ped)return;$('[data-ped]').textContent=['Pedido '+(ped.ref||''),ped.fecha?'del '+ped.fecha.split('-').reverse().join('/'):''].join(' ').trim();$('[data-comp]').innerHTML=lineas.length?tabla(comparar(ped.items,lineas)):'<p class="ale-ay">Falta poner lo que dice la factura.</p>';};
    const campo=(i,k,et,v,modo)=>`<label><span>${et}</span><input class="ui-campo-in" data-i="${i}" data-k="${k}" type="text" ${modo?'inputmode="'+modo+'"':''} autocomplete="off" value="${esc(v)}"></label>`;
    const pintar=()=>{
      $('[data-sec="lin"]').hidden=!lineas.length;
      $('.ale-lin').innerHTML=lineas.map((l,i)=>`<div class="ale-l${l.duda.length?' duda':''}">${campo(i,'t','Producto',l.t)}<div class="ale-l4">${campo(i,'q','Cantidad',l.q?cant(l.q):'','decimal')}${campo(i,'u','Unidad',l.u)}${campo(i,'precio','Precio c/u',l.precio?miles(l.precio):'','numeric')}${campo(i,'monto','Monto',l.monto?miles(l.monto):'','numeric')}</div>
        ${l.duda.length?`<p class="ale-du">${ic('alerta',16)}<span>Revisá: ${l.duda.map(d=>DUDA[d]).join(', ')}${l.crudo?' · la factura dice «'+esc(l.crudo)+'»':''}</span><button type="button" data-ale="bien" data-i="${i}">Está bien</button></p>`:''}<button type="button" class="ale-q" data-ale="quitar" data-i="${i}">Quitar</button></div>`).join('')+
        `<label class="ale-tot"><span>Total de la factura</span><input class="ui-campo-in" data-k="total" type="text" inputmode="numeric" autocomplete="off" value="${total?miles(total):''}"></label><p class="ale-ay" data-suma></p>`;
      sumar();pintarComp();
    };
    const suma=()=>lineas.reduce((t,l)=>t+(+l.monto||0),0);
    const sumar=()=>{const p=$('[data-suma]');if(p){const s=suma();p.textContent=!s?'':total&&Math.abs(total-s)>1?'Los productos suman '+col(s)+' y el total dice '+col(total)+'.':'Los productos suman '+col(s)+'.';}};
    const sacar=()=>{const r=renglones(tx.value);if(!r.lineas.length){falla('No se reconoció ningún producto. Poné uno por renglón: cantidad, producto y precio.');return;}falla('');lineas=r.lineas;if(r.total)total=r.total;pintar();};
    const falla=t=>{$('.ale-err').textContent=t;};
    B.addEventListener('input',e=>{
      const i=e.target.dataset&&e.target.dataset.i,k=e.target.dataset&&e.target.dataset.k;if(!k)return;const v=e.target.value;
      if(k==='total'){total=Math.round(numero(v));sumar();return;}
      const l=lineas[+i];if(!l)return;
      if(k==='t'||k==='u')l[k]=v.trim();else l[k]=k==='q'?numero(v):Math.round(numero(v));
      if(k==='q'||k==='precio'){if(l.q&&l.precio){l.monto=Math.round(l.q*l.precio);const m=B.querySelector('[data-i="'+i+'"][data-k="monto"]');if(m)m.value=miles(l.monto);}}
      l.duda=l.duda.filter(d=>d!==({t:'producto',q:'cantidad',u:'unidad',precio:'precio',monto:'monto'}[k]));sumar();
    });
    // al salir de una casilla se refresca la comparación y el aviso de ese renglón, sin volver a dibujar los renglones (se perdería el toque siguiente)
    B.addEventListener('change',e=>{
      const k=e.target.dataset&&e.target.dataset.k;if(!k)return;
      const l=lineas[+e.target.dataset.i],r=e.target.closest('.ale-l');
      if(l&&r){const d=r.querySelector('.ale-du');if(!l.duda.length){r.classList.remove('duda');if(d)d.remove();}else if(d)d.querySelector('span').textContent='Revisá: '+l.duda.map(x=>DUDA[x]).join(', ')+(l.crudo?' · la factura dice «'+l.crudo+'»':'');}
      pintarComp();
    });
    B.addEventListener('click',async e=>{
      const im=e.target.closest('.ale-fotos img');if(im){im.classList.toggle('grande');return;}
      const b=e.target.closest('[data-ale]');if(!b)return;const a=b.dataset.ale,i=+b.dataset.i;
      if(a==='mejorar'){mejor=!mejor;b.setAttribute('aria-pressed',String(mejor));b.querySelector('span').textContent=mejor?'Ver la foto como es':'Aclarar la foto';verFotos();}
      else if(a==='sacar')sacar();
      else if(a==='otro'){lineas.push({crudo:'',t:'',q:0,u:'',precio:0,monto:0,duda:[]});pintar();const z=B.querySelectorAll('.ale-l [data-k="t"]');if(z.length)z[z.length-1].focus();}
      else if(a==='quitar'){lineas.splice(i,1);pintar();}
      else if(a==='bien'){lineas[i].duda=[];pintar();}
      else if(a==='leer'){
        b.disabled=true;decir('Leyendo la foto…');let t='';
        for(const id of o.fotos){const f=window.AramoFotos?await AramoFotos.leer(id):null;if(f){const r=await leer(f);if(r.ok)t+=(t?'\n':'')+r.texto;}}
        if(cerrada)return;b.disabled=false;
        if(t){tx.value=t;decir('Esto se logró leer. Revisalo antes de confirmar.');sacar();}else decir('No se logró leer la letra. '+COMO);
      }
    });
    pintar();
    const no=document.createElement('button'),si=document.createElement('button');no.type=si.type='button';no.className='ui-btn ui-btn--secundario ui-btn--l';no.textContent='Cancelar';si.className='ui-btn ui-btn--primario ui-btn--l ui-crece';si.textContent=o.si||'Está bien así';
    no.addEventListener('click',()=>H.cerrar());
    si.addEventListener('click',()=>{
      const L=lineas.filter(l=>l.t||l.q||l.monto);
      if(!L.length&&!tx.value.trim())return falla('Todavía no hay nada que guardar.');
      if(L.some(l=>!l.t))return falla('Falta el nombre de un producto.');
      const d=L.filter(l=>l.duda.length).length;if(d)return falla(d===1?'Queda un producto por revisar: corregilo o tocá «Está bien».':'Quedan '+d+' productos por revisar: corregilos o tocá «Está bien».');
      res={texto:tx.value.trim(),lineas:L,total:total||suma(),comparacion:ped?comparar(ped.items,L):null,pedido:ped?{ref:ped.ref,tienda:ped.tienda,prov:ped.prov,fecha:ped.fecha}:null};H.cerrar();
    });
    H.pie.appendChild(no);H.pie.appendChild(si);
  });
}
window.AramoLector={puede,leer,mejorar,renglones,comparar,tabla,ventana,usarMotor,numero,unidad};
})();
