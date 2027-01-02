# ARAMO · reglas fijas del dueño

Estas reglas las pidió el dueño varias veces. Valen para cualquier asistente (Claude, Codex u otro) y para cualquier versión que se publique, hasta que el dueño dé otra orden.

## 1. El Control es SOLO de Los Ángeles (LASR)

- Moravia no tiene Control. Un aparato sin tienda escogida cuenta como Moravia.
- La puerta «Control» del Inicio y la tecla 4 salen solamente si la tienda del aparato es Los Ángeles (`puerta.js`, `localK()!=='angeles'`).
- `control.html` abre siempre con Los Ángeles (`TIENDA='angeles'`). No hay selector de Moravia.
- Solo el POS de Los Ángeles manda su resumen del día al Control. Eso incluye `pos/pos-dia.js` (`tiendasControl()` = `['angeles']`) y `posPublicarResumen` en `pos/pos-web.js`.
- En Moravia ningún texto menciona el Control.
- Prueba: `probar-control-moravia.js` revisa Moravia, Los Ángeles y un aparato sin tienda.

## 2. Reiniciar el pedido a proveedores

- Se reinicia solo dentro de Inventario, una tienda por vez, con confirmación y dejando copia. En el diseño de siempre, desde el encabezado de esa tienda.
- Orden del dueño del 17 dic 2026 para el diseño nuevo (Calma): «en pedido salga el botón de reiniciar». Ahí el botón «Reiniciar» va en la pestaña «Pedido» de Inventario (sigue siendo una tienda por vez, con confirmación y copia).
- Orden del dueño del 19 dic 2026 (Calma): «el botón de reiniciar debe ir arriba a la par de ambos e inventario aramo pero siempre que nada se interponga en el espacio del otro». Dentro de la pestaña «Pedido», «Reiniciar» va en la barra de arriba, entre «Inventario» y la tienda, sin montarse con nada. En las demás pestañas no sale.
- Nunca va en el Inicio un «Reiniciar el pedido de las dos tiendas» (ni la acción `reiniciar-pedido`).
- El Mostrador tampoco esconde reinicios en «Más».

## 3. Inventario

- Se llama **Inventario**, no «Surtido».
- **«Productos y precios»** sirve para buscar productos, ver y cambiar su precio, agregar productos nuevos y editar nombres. En el diseño de siempre es una pestaña aparte y no va en Configuración.
- Orden del dueño del 17 dic 2026 para el diseño nuevo (Calma): «productos y precios van en configuración… como una tarjeta no abusiva de espacio». Ahí «Productos y precios» se abre desde una tarjeta chica dentro de Configuración (cambia lo que decía esta regla antes).
- El PDF de cada tienda solo se abre para verlo. El pedido se envía desde **Ambos**.

## 4. Publicar

- Siempre se parte de `origin/main` actualizado. No se publican copias viejas de archivos que otra sesión ya cambió: se juntan los cambios, no se pisan.
- En cada publicación se sube el número de versión del service worker (`CACHE_NAME`).
- Nunca se publican `.rediseno/`, `DISENO-FABLE/`, `.sql`, `.md` ni `abrir-local.*`; `compilar.mjs` ya los deja fuera.

## 5. La plata del viaje es solo de «Ambos»

- Lo que se llevó, lo que se pagó en efectivo y con cuánto volvió (el cuadre de la plata del Cierre de compras) es de las dos tiendas juntas.
- Sale solamente en «Ambos»: la ventana del Cierre de compras, los cierres guardados y el PDF de «Ambos».
- No sale ni en Moravia ni en Los Ángeles: ni en el Control (`control-compras.js`, «Para revisar»), ni en los PDF «Solo Moravia» / «Solo LASR».

## 6. El pedido a proveedores NUNCA se vacía solo

- Ningún aparato, cambio de día, sincronización ni proceso automático puede vaciar, archivar ni reiniciar el pedido.
- Se vacía únicamente cuando una persona toca «Reiniciar» en Inventario (una tienda por vez), confirma, y queda copia (regla 2).
- Al cambiar de día solo se avisa que el pedido anterior sigue guardado (`xpDailyRollover` en `express.js`).
- Orden del dueño del 24 dic 2026: «si no hay pedido ese día esa parte de la app queda limpia porque eso es un pedido guardado, y si no se hizo el cierre aparece una alerta… que indique es urgente de hacerlo». La pantalla de Pedido muestra SOLO el pedido de hoy (lo hecho ayer después de las 7 p. m. cuenta como de hoy, hasta su cierre). Eso es solo la vista: el pedido anterior NO se borra, se abre desde «Pedidos guardados», y pasa a la copia recién cuando una persona anota algo nuevo a ese mismo proveedor y tienda (`pedidoVer` y `pedidoEstrenar` en `APP.html`).
- Orden del dueño del 1 ene 2027 (cambia una parte de la del 24 dic): «el urgente cierre no debe salir en inventario… los únicos que les van a salir son a los perfiles autorizados» y «solo quiero que sea diario para no hacer enredos con el pedido». El aviso del cierre que falta sale SOLO en el cuadrito «Cierre de compras» del Inicio y solo a perfiles autorizados; en Inventario no sale ninguna alerta. La pantalla de Pedido muestra únicamente el pedido del día (enviados y por enviar de ese día); a las 7 p. m. lo anterior pasa a «Pedidos guardados», sin borrarse.
- Excepción de UNA sola vez, orden del dueño del 28 dic 2026: «quiero que reinicies y borres todo tipo de pedidos, todo tipo de información guardada… como si fuese nueva a excepción de los usuarios… tampoco elimines los productos pero sí los precios… tampoco quites los proveedores de sus respectivos productos». Lo hace el dueño pegando el archivo `8-DEJAR-ARAMO-COMO-NUEVO.sql` (deja copia); cada aparato y cada caja se limpian una vez (`aramo-nuevo.js`, `comoNueva` en `pos/pos-dia.js`). No es un proceso automático ni se repite.
- Por qué: el 2 dic 2026 a las 8:31 pm un aparato que no se abría desde el 30 nov creyó que era «día nuevo» y borró el pedido de las 7 pm en todos los teléfonos.

## 7. Perfiles (orden del dueño del 1 ene 2027)

- Roger es el **líder**: ve todo y es el único que decide el perfil de cada persona (Ajustes → Personas y permisos).
- **Autorizado**: usa todo ARAMO, menos decidir perfiles.
- **Empleado**: vende en los dos POS, atiende pedidos, La Feria y el cierre de caja. En Inventario ve ÚNICAMENTE «Mandar fotos» y en la barra solo Inicio y Proveedores; no puede hacer el pedido ni ver el Control, Compras del local, precios ni Ajustes.
- La única regla está en `aramo-perfiles.js` (`AramoPerfil.puede(...)`): ninguna pantalla inventa otra.
- «Este teléfono es nuevo» no vuelve: con el nombre y la contraseña el aparato queda conectado solo (archivo 9 de la nube).

## 8. La Feria del cliente (orden del dueño del 1 ene 2027)

- El botón «Menú» lo ve solo el personal de ARAMO. El cliente ve La Feria y su barra: Inicio, Mis pedidos, Mi perfil.
- En el inicio de La Feria sale una sola tarjeta de pedido.
- Las condiciones se aceptan una única vez, al crear la cuenta; nunca al hacer el pedido.
- Todos los productos van en orden alfabético.
