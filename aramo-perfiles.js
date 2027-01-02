/* ════════════════════════════════════════════════════════════════════════
   aramo-perfiles.js · quién es quién (orden del dueño, 1 ene 2027)

   «Los únicos que les van a salir son a los perfiles autorizados, no al perfil de empleados, que seré yo quien decida quién es…
   mi perfil de Roger será el de más acceso, el líder.»

     lider       todo, y es quien decide el perfil de cada persona.
     autorizado  todo lo del negocio, menos decidir perfiles.
     empleado    vender en los dos POS, atender pedidos, La Feria y «Mandar fotos». Nada más.

   Va por tienda y por nombre («angeles|jose»): Moravia y Los Ángeles no se mezclan. Aquí solo se LEE y se pregunta; quien guarda en la nube es
   calma-aparato.js (archivo 9). Mientras la nube no conteste, los de siempre siguen como estaban (autorizado): nadie pierde nada por un fallo de
   internet. Con la nube puesta, una persona nueva entra como empleado hasta que el líder diga otra cosa. Sin nadie adentro (un cliente, un aparato
   sin entrar) mio() da '' y puede() contesta que sí: esas pantallas ya tienen su propia puerta.
   Lo usan todas las páginas: se carga junto a aramo-nuevo.js, antes que lo demás.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoPerfil)return;
const CLAVE='aramo_perfiles',TIPOS=['lider','autorizado','empleado'],LIDER='roger';
const EMPLEADO={vender:1,pedidos:1,feria:1,'mandar-fotos':1,'cierre-caja':1,avisos:1};
// lo que un empleado NO ve: pedido-proveedores · cierre-compras · revisar-fotos · compras-local · control · precios · ajustes · personas
const leer=()=>{try{const o=JSON.parse(localStorage.getItem(CLAVE)||'null');return o&&typeof o==='object'&&o.m&&typeof o.m==='object'?o:{m:{}};}catch(e){return{m:{}};}};
const limpio=n=>String(n==null?'':n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const clave=(nombre,k)=>(k||'moravia')+'|'+limpio(nombre);
function quien(){try{const q=JSON.parse(sessionStorage.getItem('aramo_quien_sesion')||'null');return q&&q.nombre?q:null;}catch(e){return null;}}
function de(nombre,k){
  if(!limpio(nombre))return '';
  const o=leer(),t=o.m[clave(nombre,k)];
  if(TIPOS.includes(t))return t;
  if(limpio(nombre)===LIDER)return 'lider';
  return o.nube?'empleado':'autorizado';
}
const mio=()=>{const q=quien();return q?de(q.nombre,q.k):'';};
function puede(que){const t=mio();if(!t||t==='lider')return true;if(t==='autorizado')return que!=='personas';return !!EMPLEADO[que];}
const oyen=new Set();let antes='';
const avisar=()=>{const a=mio()+'|'+(localStorage.getItem(CLAVE)||'');if(a===antes)return;antes=a;marcar();oyen.forEach(f=>{try{f(mio());}catch(e){console.warn('[perfil]',e);}});};
// para el CSS: <html data-perfil="empleado">
function marcar(){try{document.documentElement.dataset.perfil=mio()||'';}catch(e){}}
/* m: {'angeles|jose':'empleado',…}. deNube=true: es la lista completa que manda la nube (reemplaza la del aparato). */
function guardar(m,deNube){
  const o=deNube?{m:{},nube:true}:leer();
  Object.keys(m||{}).forEach(c=>{if(TIPOS.includes(m[c]))o.m[c]=m[c];});
  o.at=Date.now();try{localStorage.setItem(CLAVE,JSON.stringify(o));}catch(e){}
  avisar();
}
window.AramoPerfil={TIPOS,clave,quien,de,mio,puede,guardar,
  conNube:()=>!!leer().nube,esLider:()=>mio()==='lider',esEmpleado:()=>mio()==='empleado',
  alCambiar(f){oyen.add(f);return()=>oyen.delete(f);}};
marcar();antes=mio()+'|'+(function(){try{return localStorage.getItem(CLAVE)||'';}catch(e){return '';}})();
addEventListener('aramo-entro',avisar);addEventListener('storage',e=>{if(e.key===CLAVE)avisar();});addEventListener('pageshow',avisar);
})();
