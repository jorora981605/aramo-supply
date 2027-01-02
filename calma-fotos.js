/* calma-fotos.js — fotos reales de los productos para el diseño «Calma» (solo se carga con el interruptor prendido).
   · Inventario (APP.html): en vez del dibujito (emoji) del producto sale su foto, en listas, ventana de cantidad,
     Productos y precios, cierre de compras… Se usan miniaturas de 144 px (fotos/mini/, ~5 KB), con loading="lazy"
     y decoding="async": no se baja ninguna foto que no se vea. Si el producto no tiene foto queda el dibujito de siempre.
   · La Feria (canasta.html): suma al mapa window.ARAMO_FOTOS las fotos nuevas y las variantes (banano mano usa la foto
     del banano…); La Feria las dibuja con su código de siempre.
   · El nombre del producto se resuelve con ARAMO_CAT.idDe(nombre). Las fotos nuevas NO están en el service worker:
     se guardan solas la primera vez que se ven. Este archivo se genera con un guion (9_generar_calma_fotos.py, en la carpeta de trabajo de fotos), no se edita a mano.
   · Las dos cajas (pos/) piden la miniatura con window.CalmaFotos.src(nombre).
   Datos: POR_ARCHIVO = archivo → productos que lo usan (ids de catalogo-aramo.js); FERIA = id → clave de La Feria. */
(function () {
  'use strict';
  var H = document.documentElement;
  if (!H.classList.contains('calma')) return;
  var POR_ARCHIVO={"achiote":["achiote_bolsa","achiote_caja"],"aderezo":["aderezo"],"agua_pipa":["agua_pipa_botella_grande","agua_pipa_pequena"],"aguacate":["aguacate","aguacate_kajhalu","aguacate_nacional"],"ajo":["ajo","ajo_3_cabeza","ajo_5_cabeza","ajo_caja","ajo_criollo","ajo_pelado_bolsa","ajo_pelado_caja_500g","ajo_pelado_caja_grande","ajo_trenza"],"ajo_negro":["ajo_negro_grande","ajo_negro_pequeno"],"albahaca":["albahaca"],"alfalfa":["alfalfa"],"almendra":["almendra"],"anona":["anona"],"apio":["apio"],"arandano":["arandano"],"arracache":["arracache"],"arroz":["arroz"],"arroz_leche":["arroz_leche"],"arveja":["arveja"],"ayote":["ayote","ayote_sazon"],"ayote_mantequilla":["ayote_mantequilla"],"ayote_tierno":["ayote_tierno"],"banano":["banano","banano_exportacion","banano_mano","banano_suelto"],"banano_datil":["banano_datil"],"berenjena":["berenjena"],"berro":["berro"],"bicarbonato":["bicarbonato"],"bizcocho":["bizcocho_amarillo","bizcocho_artesanal"],"bok_choy":["bok_choy"],"bola_coco":["bola_coco_blanca","bola_coco_rosada"],"bollo_pan":["bollo_pan"],"brocoli":["brocoli"],"cafe":["cafe_grande","cafe_pequeno_especialidad"],"caimito":["caimito"],"cajeta":["caja_cajeta","cajeta_toda"],"camote":["camote","camote_zanahoria"],"canela_molida":["canela_molida"],"canela_rollo":["canela_rollo"],"carambola":["carambola"],"carbon":["carbon"],"carolina_reaper":["carolina_reaper"],"cas":["cas","cas_congelado"],"cebada":["cebada"],"cebolla":["cebolla"],"cebolla_morada":["cebolla_morada"],"cebollino":["cebollino"],"cereza":["cereza"],"chan":["chan"],"chayote":["chayote"],"chayote_blanco":["chayote_blanco"],"chayote_negro":["chayote_negro","chayote_negro_blanco"],"chia":["chia"],"chile_cubanesa":["chile_cubanesa"],"chile_dulce":["chile_dulce"],"chile_encurtido":["chile_encurtido"],"chile_jalapeno":["chile_jalapeno","chile_jalapeno_bolsa"],"chile_molido":["chile_molido"],"chile_morron":["chile_morron"],"chile_panameno":["chile_panameno"],"chile_picante":["chile_picante"],"chile_rocoto":["chile_rocoto"],"chile_seco":["chile_seco_bandeja"],"chiverre_conserva":["chiverre_conserva"],"chiverre_pelota":["chiverre_pelota"],"ciruela":["ciruela"],"clavo_olor":["clavo_olor_50g"],"coco":["coco"],"coliflor":["coliflor"],"condimento":["condimento"],"confite":["confite"],"crema":["crema"],"crocante_mani":["crocante_mani"],"cuculmeca":["cuculmeca"],"culantro":["culantro"],"culantro_coyote":["culantro_coyote"],"curcuma":["curcuma"],"dulce_molido":["dulce_molido"],"elote":["elote","elote_blanco","elote_elote_amarillo","maiz_dulce","maiz_tierno"],"empanada":["empanada","empanada_belly"],"eneldo":["eneldo"],"ensalada":["ensalada"],"ensalada_fruta":["ensalada_fruta"],"esparrago":["esparrago"],"espinaca":["espinaca"],"flor_comestible":["flor_comestible"],"flor_jamaica":["flor_jamaica"],"fresa":["fresa","fresa_congelada","fresa_promo_400g"],"frijol_blanco":["frijol_blanco"],"frijol_cuba":["frijol_cuba"],"frijol_rojo":["frijol_rojo","frijol_rojo_2kg"],"frijol_tierno_bandeja":["frijol_tierno_bandeja"],"frijoles":["frijol_negro","frijol_negro_2kg"],"fruta_deshidratada":["fruta_deshidratada"],"galleta":["galleta"],"galleta_suspiro":["galleta_suspiro"],"garbanzo":["garbanzo"],"granada":["granada_real"],"granadilla":["granadilla"],"guaba":["guaba"],"guanabana":["guanabana","guanabana_congelada"],"guayaba":["guayaba"],"guayaba_rosada":["guayaba_rosada"],"guineo":["guineo"],"hierbabuena":["hierbabuena"],"higo":["higo_bolsita"],"hoja_tamal":["hoja_tamal"],"hongo_cremini":["hongo_cremini"],"hongos":["hongo_blanco","hongo_portobello"],"horchata":["horchata"],"huevos":["huevo_15","huevo_30","huevo_suelto"],"jalea_guayaba":["jalea_guayaba"],"jengibre":["jengibre"],"jocote":["jocote"],"jugo_mango":["jugo_naranja_mango"],"jugo_manzana":["jugo_manzana"],"jugo_naranja":["jugo_naranja"],"jugo_remolacha":["jugo_naranja_remolacha"],"jugo_sandia":["jugo_sandia"],"jugo_sorrel":["jugo_sorrel3"],"jugo_verde":["jugo_verde"],"jugo_zanahoria":["jugo_naranja_zanahoria","jugo_naranja_zanahoria_1_2l"],"kimchi":["jakimchi","jakimchi_grande"],"kiwi":["kiwi"],"kiwi_gold":["kiwi_gold"],"kombucha":["kombucha"],"lechuga":["lechuga","lechuga_repollo"],"lechuga_kale":["lechuga_kale"],"lechuga_romana":["lechuga_romana"],"lenteja":["lenteja"],"limon":["limon_mandarino"],"limon_dulce":["limon_dulce"],"limon_mecino":["limon","limon_mecino"],"limon_persa":["limon_persa"],"linaza":["linaza"],"maiz_cascado":["maiz_cascado","maiz_cascado_bolsa_2kg"],"malanga":["malanga"],"mamon":["mamon"],"mamon_chino":["mamon_chino"],"mandarina":["mandarina","mandarina_importada","mandarina_nacional"],"mango":["manga","manga_caja","manga_congelada","mango"],"mani":["mani","mani_cascara"],"mani_garapinado":["mani_garapinado_200g"],"mani_pelado":["mani_pelado_200g"],"manteca_cerdo":["manteca_cerdo"],"mantequilla":["mantequilla_grande"],"mantequilla_ghee":["mantequilla_ghee_peq"],"mantequilla_romero":["mantequilla_romero"],"manzana":["manzana","manzana_grande","manzana_nacional","manzana_pequena","manzana_promo"],"manzana_agua":["manzana_agua"],"manzana_golden":["manzana_golden"],"manzanilla":["manzanilla"],"maracuya":["maracuya","maracuya_congelada"],"maranon":["maranon","maranon_bolinon"],"mayonesa":["mayonesa"],"melocoton":["melocoton"],"melon":["melon"],"menta":["menta"],"mermelada":["mermelada_vidrio"],"microgreen":["microgreen"],"miel":["miel_180g","miel_1_080","miel_200g","miel_500g","miel_abeja"],"miel_panal":["miel_panal"],"mini_papa":["mini_papa"],"mini_vegetales":["mini_vegetale"],"mini_zanahoria":["mini_zanahoria"],"mora":["mora","mora_bandeja_200g","mora_congelada","mora_grande","mora_mesa"],"mostaza_china":["mostaza_china"],"name":["name"],"nampi":["nampi"],"nance":["nance"],"naranja":["naranja","naranja_importada","naranja_nacional"],"naranjilla":["naranjilla"],"nectarina":["nectarina"],"nispero":["nispero"],"oregano":["oregano"],"palito_queso":["palito_queso_tostado"],"palmito":["palmito"],"pan":["pan","pan_casero"],"papa":["papa"],"papaya":["papaya"],"pasa":["pasa"],"pejiballe":["pejiballe"],"pepino":["pepino"],"pera":["pera","pera_bolsa","pera_candy","pera_fiorela"],"perejil":["perejil","perejil_bolsa"],"picadura":["picadura"],"pimienta":["pimienta_100g"],"pina":["pina","pina_pequena"],"pina_colada":["pina_colada"],"pinol":["pinol_artesanal"],"pinolillo":["pinolillo"],"pipa":["pipa"],"pistacho":["pistacho"],"pitaya":["pitaya"],"platano":["platano","platano_maduro","platano_maduro_racimo"],"platano_verde":["platano_verde_racimo","platano_verde_suelto"],"pomelo":["pomelo"],"prestino":["prestino"],"puerro":["puerro"],"pulpa":["pulpa","pulpa_fresquezza","pulpa_gigante","pulpa_grande","pulpa_l_r"],"pupusa":["pupusa"],"queque_banano":["queque_banano_chispa_chocolate"],"queque_zanahoria":["queque_zanahoria_datile"],"queso":["queso_tierno"],"rabano":["rabano"],"raiz_chayote":["raiz_chayote"],"remolacha":["remolacha"],"repollo":["repollo_organico","repollo_verde_normal"],"repollo_morado":["repollo_morado"],"romero":["romero"],"rucula":["rucula"],"sabila":["sabila"],"salsa_picante":["salsa_picante_don_jesu"],"sancocho":["sancocho"],"sandia":["sandia","sandia_congelada","sandia_promo"],"semilla_girasol":["semilla_girasol"],"tabasco":["tabasco"],"tacaco":["tacaco"],"tamarindo":["tamarindo"],"tapa_dulce":["tapa_dulce"],"tiquizque":["tiquisque"],"tomate":["tomate"],"tomate_arbol":["tomate_arbol"],"tomate_cherry":["tomate_cherry","tomate_uva"],"tomate_pera":["tomate_pera","tomate_pera_bandeja"],"tomillo":["tomillo"],"tortillas":["tortilla","tortilla_maiz_amarilla","tortilla_maiz_blanca","tortilla_maiz_queso","tortilla_tostada","tortillla_polaco_maiz"],"turron":["turron"],"uchuva":["uchuva"],"uva":["uva","uva_globo"],"uva_verde":["uva_verde"],"vainica":["vainica","vainica_bolsa_500g","vainica_mini"],"vegetales":["vegetale"],"vegetales_mixtos":["vegetale_mixto_bandeja"],"vinagre":["vinagre"],"vinagre_manzana":["vinagre_manzana"],"yuca":["yuca","yuquita"],"zanahoria":["zanahoria"],"zapallo":["zapallo"],"zapote":["zapote"],"zucchini":["zucchini"]};
  var FERIA={"agua_pipa_pequena":"agua_pipa","aguacate":"aguacate","ajo":"ajo","albahaca":"albahaca","apio":"apio","arracache":"arracache","arroz":"arroz","ayote_sazon":"ayote","banano":"banano","berenjena":"berenjena","brocoli":"brocoli","camote":"camote","cas":"cas","cebolla":"cebolla","cebollino":"cebollino","chayote":"chayote","chile_dulce":"chile_dulce","chile_picante":"chile_picante","coliflor":"coliflor","culantro":"culantro","elote":"elote","espinaca":"espinaca","fresa":"fresa","frijol_negro":"frijoles","guanabana":"guanabana","hierbabuena":"hierbabuena","hongo_blanco":"hongos","huevo_30":"huevos","jengibre":"jengibre","kiwi":"kiwi","lechuga":"lechuga","limon_mandarino":"limon","mandarina":"mandarina","mango":"mango","mani":"mani","manzana":"manzana","maracuya":"maracuya","melon":"melon","mora":"mora","nampi":"nampi","naranja":"naranja","oregano":"oregano","papa":"papa","papaya":"papaya","pepino":"pepino","pera":"pera","perejil":"perejil","pina":"pina","pipa":"pipa","platano_maduro":"platano","platano_verde_suelto":"platano_verde","queso_tierno":"queso","rabano":"rabano","remolacha":"remolacha","repollo_verde_normal":"repollo","romero":"romero","sandia":"sandia","tiquisque":"tiquizque","tomate":"tomate","tortilla":"tortillas","uva":"uva","vainica":"vainica","yuca":"yuca","zanahoria":"zanahoria","zucchini":"zucchini","culantro_coyote":"culantro_coyote","miel_abeja":"miel"};
  var FOTO = {};
  Object.keys(POR_ARCHIVO).forEach(function (a) { POR_ARCHIVO[a].forEach(function (id) { FOTO[id] = a; }); });

  // ── La foto de un producto por su nombre (la usan Inventario y las dos cajas) ──
  function idDe(n) { try { return window.ARAMO_CAT ? window.ARAMO_CAT.idDe(n) : ''; } catch (e) { return ''; } }
  var SUELTOS = { 'manzana roja': 'manzana' };                  // nombres que solo existen en la caja
  function archivoDe(nombre) { var t = String(nombre || '').replace(/\s+/g, ' ').trim(); return t ? FOTO[idDe(t)] || SUELTOS[t.toLowerCase()] || null : null; }
  window.CalmaFotos = { archivoDe: archivoDe, src: function (n) { var a = archivoDe(n); return a ? 'fotos/mini/' + a + '.webp' : ''; } };

  // ── La Feria: ya trae su mapa de fotos; solo se le suman las que faltan ──
  if (window.ARAMO_FOTOS && typeof window.ARAMO_FOTOS === 'object') {
    var M = window.ARAMO_FOTOS;
    Object.keys(FOTO).forEach(function (id) {
      var k = FERIA[id] || 'c_' + id;
      if (!M[k]) M[k] = { f: 'fotos/' + FOTO[id] + '.webp', t: 'recorte' };
    });
    // Las fotos de un pasillo que no se ven (más abajo) no se bajan hasta que se acerquen.
    var lazy = function (r) {
      if (r.nodeType !== 1) return;
      var l = r.matches('img.ft') ? [r] : r.querySelectorAll('img.ft');
      for (var i = 0; i < l.length; i++) { l[i].loading = 'lazy'; l[i].decoding = 'async'; }
    };
    new MutationObserver(function (lista) {
      for (var i = 0; i < lista.length; i++) for (var j = 0; j < lista[i].addedNodes.length; j++) lazy(lista[i].addedNodes[j]);
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
    return;
  }

  // ── Inventario: cambia el dibujito por la foto ──
  // [dónde está el dibujito, dónde está el nombre del producto]
  function q(e, s) { return e && e.parentNode ? e.parentNode.querySelector(s) : null; }
  var REGLAS = [
    ['.pv-prod-e', function (e) { return q(e, '.pv-prod-n'); }],
    ['.xs-emoji', function (e) { return q(e, '.xs-title'); }],
    ['.prod-tile-emoji', function (e) { return q(e, '.prod-tile-name'); }],
    ['.sx-e', function (e) { return q(e, '.sx-n'); }],
    ['.sx-ed-e', function (e) { return q(e, 'h3'); }],
    ['.sx-preg-e', function (e) { return q(e, 'h3'); }],
    ['.price-result > span[style*="font-size:22px"]', function (e) { return q(e, '.price-result-name'); }],
    ['.product-pick .emoji', function (e) { return q(e, '.name'); }],
    ['.ci-it-n .ci-e', function (e) { return q(e, 'b'); }]
  ];
  var SEL = REGLAS.map(function (r) { return r[0]; }).join(',');

  function cambiar(e) {
    if (e.getAttribute('data-cf')) return;
    e.setAttribute('data-cf', '0');
    if (e.textContent.indexOf('➕') >= 0) return;               // los extras no tienen foto
    var nombre = null;
    for (var i = 0; i < REGLAS.length; i++) if (e.matches(REGLAS[i][0])) { nombre = REGLAS[i][1](e); break; }
    var a = nombre && archivoDe(nombre.textContent);
    if (!a) return;
    var im = document.createElement('img');
    im.className = 'cf-img'; im.alt = ''; im.width = 144; im.height = 144; im.draggable = false;
    im.loading = 'lazy'; im.decoding = 'async';
    im.src = 'fotos/mini/' + a + '.webp';
    e.setAttribute('data-cf', '1'); e.classList.add('cf'); e.appendChild(im);
  }
  function revisar(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches(SEL)) cambiar(raiz);
    var l = raiz.querySelectorAll(SEL);
    for (var i = 0; i < l.length; i++) cambiar(l[i]);
  }
  new MutationObserver(function (lista) {
    for (var i = 0; i < lista.length; i++) for (var j = 0; j < lista[i].addedNodes.length; j++) revisar(lista[i].addedNodes[j]);
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  revisar(document.body);
})();
