// Ruls-dgt — piloto Girona real 3 km. Datos © OpenStreetMap (ODbL), relieve SRTM/OpenTopoData.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const S=0.01, EXAG=0.45; // 1 unidad=100m; relieve exagerado x0.45 sobre cota mínima
const app=document.getElementById('app');
// v5.20 pantalla de espera/intro (Samuel: al cargar tarda ~15 s en
// estabilizarse y tocar en ese momento bloquea un poco). El overlay
// vive en index.html y se traga todo toque desde el primer pintado;
// aquí solo se empuja progreso REAL por fases de init() y se cede el
// hilo (doble rAF) para que la barra pinte entre bloque y bloque:
// sin ceder, init() es un bloque síncrono largo y la barra no se
// movería hasta el final. Se desbloquea solo con la ciudad
// construida Y frames estables (ver init().then al final).
const bootStage=async(pct,label)=>{
 if(window.__boot)window.__boot(pct,label);
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));};
if(window.__boot)window.__boot(10,'Motor 3D listo…');
const COARSE=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
// v5.19 calidad estabilizada (Samuel: «muy pixelado, antes calidad
// increíble; estabilízalo bien»). La causa del pixelado no era el
// mundo: v5.17/v5.18 arrancaban a DPR 1,25 SIN antialias y solo
// subían si el frame medio bajaba de 13,5 ms sostenido, cosa que en
// su móvil no pasaba: se quedaba en 1,25 dentado (y a 1,0 si el
// frame pasaba de 26 ms). El crash «¡Vaya!» era memoria de texturas
// acumulada, ya recortada por distancia en v5.17 (73 texturas vivas
// ~37 MB medidos), así que el antialias puede volver: MSAA a DPR
// 1,75 en pantalla de móvil ronda ~40 MB de framebuffer, asumible
// con las texturas ya capadas. Calidad FIJA desde el arranque, sin
// oscilar ni reasignar framebuffer subiendo/bajando: solo bajada de
// emergencia si el frame se sostiene >34 ms (ver escalón al final),
// suelo 1,25 y sin volver a subir en esa sesión.
const renderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
// v5.16 anti-bloqueo de pestaña (Samuel: «La pestaña se ha bloqueado»
// en los últimos deploy). Causa: DPR 2 + profundidad logarítmica +
// antialias en pantalla de móvil = ~4x píxeles con shader de fragmento
// caro (la logarítmica desactiva el early-z), más blur CSS sobre el
// WebGL, espejos y subidas de textura. La profundidad logarítmica se
// queda (la pintura la necesita); lo que baja es el nº de píxeles:
// techo 1,5 en táctil (nítido, -44 % fragmentos vs 2) y escalón
// adaptativo 1,5->1,25->1,0 si el frame medio pasa de 26 ms, con
// vuelta a subir si sobra margen. Sin perder ciudad ni señales.
const DPR_MAX=2; // v5.21: DPR 2 también en móvil, la «calidad increíble» original
// v5.21 imagen más estable (Samuel tras v5.20: «seguir estabilizando
// el mundo, mejor imagen más estable»). A DPR 1,75 la primera persona
// aún se veía dentada en su captura. Se vuelve al DPR 2 fijo de la
// «calidad increíble» pre-v5.16, con antialias: el crash de entonces
// era memoria de texturas acumulada, ya capada por distancia desde
// v5.17 (~37 MB), y el coste extra de píxeles (+31 % vs 1,75) se
// compensa recortando el radio de instancias a 360 m en conducción
// y espejos cada 3 frames. v5.23: SIN bajada de emergencia. En las
// capturas de Samuel de las 22:28 (primera persona) la imagen ya no
// era la de las anteriores nítidas: bordes dentados en capó/espejo y
// letra de pantalla/señales blanda. La causa encaja con la bajada
// v5.21: en primera persona el frame se sostiene >42 ms y el DPR caía
// 2->1,75->1,5 a los pocos segundos, justo el pixelado que él caza.
// El crash «¡Vaya!» era memoria de texturas, ya capada por distancia;
// bajar píxeles no lo arregla y sí arruina la calidad. DPR 2 FIJO
// toda la sesión, como en los deploy nítidos de antes; el coste se
// compensa recortando instancias a 340 m (señales a esa distancia ya
// son unos pocos píxeles) sin tocar la imagen principal.
let dprCur=Math.min(devicePixelRatio||1,DPR_MAX);
renderer.setPixelRatio(dprCur); renderer.setSize(innerWidth,innerHeight);
// Anisotropía 16: líneas y pintura en oblicuo nítidas a lo lejos,
// coste casi nulo frente al framebuffer.
const ANISO=Math.min(16,(renderer.capabilities&&renderer.capabilities.getMaxAnisotropy)?renderer.capabilities.getMaxAnisotropy():8);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();
 const b=document.getElementById('err');if(b){b.style.display='block';
 b.textContent='El navegador ha pausado el 3D por memoria/GPU. Recarga la pestaña: la ciudad y tu ajuste de vista se conservan.';}});
renderer.domElement.addEventListener('webglcontextrestored',()=>location.reload());
app.appendChild(renderer.domElement);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x9fd3e8);
scene.fog=new THREE.Fog(0x9fd3e8,25,65);
const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.1,70);
camera.position.set(-.4,1.4,3.4);
const controls=new OrbitControls(camera,renderer.domElement);
controls.maxPolarAngle=Math.PI*.49; controls.minDistance=.10; controls.maxDistance=80;
controls.enableDamping=true;controls.dampingFactor=.08;controls.rotateSpeed=.45;controls.zoomSpeed=.55;controls.panSpeed=.55;controls.screenSpacePanning=false;
scene.add(new THREE.AmbientLight(0xffffff,.85));
const sun=new THREE.DirectionalLight(0xffffff,1.8); sun.position.set(18,30,12); scene.add(sun);
const layers={}; for(const id of ['terreno','agua','verde','calles','aceras','senalizacion','vertical','edificios','semaforos']){layers[id]=new THREE.Group();scene.add(layers[id]);}
const layerList=document.getElementById('layerList');
for(const [id,label] of [['terreno','Terreno/relieve'],['agua','Ríos'],['verde','Verde'],['calles','Calles'],['aceras','Aceras peatones'],['senalizacion','Señalización horizontal'],['vertical','Señalización vertical'],['edificios','Edificios'],['semaforos','Semáforos']]){
 const row=document.createElement('label'); row.innerHTML=`<input type="checkbox" checked> ${label}`;
 row.querySelector('input').onchange=e=>layers[id].visible=e.target.checked; layerList.appendChild(row);}
// Espejos funcionales: 3 render targets pequeños (centro 320×160,
// laterales 192×128), uno actualizado por frame en primera persona.
// Reflejan tráfico/calles de atrás sin triplicar el coste en móvil.
const mirrorSys=[];
for(const [id,w,h,fov] of [['center',320,160,55],['left',192,128,68],['right',192,128,68]]){
 const rt=new THREE.WebGLRenderTarget(w,h);
 rt.texture.colorSpace=THREE.SRGBColorSpace;
 rt.texture.wrapS=THREE.RepeatWrapping; rt.texture.repeat.x=-1; // inversión de espejo
 const mat=new THREE.MeshBasicMaterial({map:rt.texture,side:THREE.DoubleSide});
 mirrorSys.push({id,rt,mat,cam:new THREE.PerspectiveCamera(fov,w/h,.001,6)});}
const mirrorMat=id=>mirrorSys.find(m=>m.id===id).mat;
const mirrorOverlay=new THREE.Scene(), mirrorOverlayCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
for(const [id,x,w,h] of [['left',-.68,.34,.15],['center',0,.58,.17],['right',.68,.34,.15]]){
 const border=new THREE.Mesh(new THREE.PlaneGeometry(w+.018,h+.018),
  new THREE.MeshBasicMaterial({color:0x101417,depthTest:false,transparent:true,opacity:.92}));
 border.position.set(x,.60,-.1); mirrorOverlay.add(border);
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
  new THREE.MeshBasicMaterial({map:mirrorSys.find(m=>m.id===id).rt.texture,depthTest:false}));
 quad.position.set(x,.60,0); mirrorOverlay.add(quad);}
// ===== Computadora Profe DGT (v4.6, fase inicial) =====
// Capa semántica sobre el mapa ya dibujado: localización vía/carril/
// límite, registro consultable de señales y sensores virtuales 360°
// (verdad del mapa, no visión por computador). La planta tipo Tesla y
// la voz con subtítulos leen de aquí; puntuar en serio vendrá después
// y nunca por dato inferido como si fuera inventario real.
// v5.25 fichas Drive DGT (repo DGT-GASDRIVE de Samuel): t01-t11,
// paneles A/E/M/N/P/R/S, tarjetas por señal/norma/auxilio, 842
// preguntas y 101 tips pasados a data/fichas.json. Carga aparte y
// sin bloquear la ciudad ni la intro: la pantalla Profe los usa en
// cuanto llegan; si fallan, queda la lección contextual de siempre.
let FICHAS=null;
fetch('data/fichas.json').then(r=>r.ok?r.json():null).then(d=>{FICHAS=d;
 window.__citiFichas=d?{fichas:d.fichas.length,paneles:d.paneles.length,
  senales:Object.keys(d.senales).length,tarjetas:d.tarjetas.length,
  preguntas:d.preguntas.length,tips:d.tips.length}:null;}).catch(()=>{});
const PROFE={on:true,voice:true,ready:false,loc:null,near:[],signal:null,
 msg:'Computadora activada. Sensores 360° en vivo.',key:'boot',lastSpeak:0,
 lastUpdate:0,paused:false,range:90,score:0,asked:0,question:null,spokenOnce:false};
let roadSegs=[],roadGrid=new Map(),signRegistry=[],signGrid=new Map();
let busStops=[],busStopGrid=new Map(),directedGraph=null,busRoutes=[];
// Zonas de vida (v5.14): capa curada sobre la red OSM final. Cada lugar
// se ajusta a un acceso sobre vía legal (no a su centroide), cada tramo
// pertenece a una zona y los lugares/portales entran como nodos del
// grafo dirigido con matriz origen-destino por escenario. Es la base
// para actores: nadie nace al azar en mitad de una calle.
let lifeData=null,lifeZones=[],lifePlaces=[],lifePortals=[],lifeGateways=[];
const LIFE_COLORS={school:0xffc928,health:0x2ee66b,station:0x2f7fe0,market:0xff7a1a,commerce:0xff4fa3,university:0x8b5cf6,sport:0x18c8b9,park:0x3fae4a,historic:0xd92323,residential:0xf4f4ee,civic:0x9fd8d2,transport:0x2f7fe0};
function lifeZoneAt(x,z){let best=null,bs=1e18;
 for(const zn of lifeZones){if(zn.territorial===false)continue; // salud/escuelas/parques = capa temática, no territorio
  const d=Math.hypot(x-zn.center[0],z-zn.center[1])/(zn.radius_m||600);
  if(d<bs){bs=d;best=zn;}}return best;}
function lifeNearestPlace(x,z,maxD=90){let best=null,bd=maxD;
 for(const pl of lifePlaces){if(!pl.access)continue;
  const d=Math.hypot(x-pl.access.x,z-pl.access.z);
  if(d<bd){bd=d;best=pl;}}return best?{place:best,dist:bd}:null;}
function prepareLife(data,zonas){
 lifeData=zonas||null;lifeZones=(zonas&&zonas.zones)||[];
 lifePlaces=((zonas&&zonas.places)||[]).map(x=>({...x}));
 lifePortals=((zonas&&zonas.portals)||[]).map(x=>({...x,type:x.kind||'transport',intensity:5}));
 // POI OSM futuros (convertir_osm.py ya los extrae): se fusionan sin
 // duplicar el lugar curado cercano; nombre y tipo OSM, acceso igual.
 const poiType=t=>({school:'school',kindergarten:'school',college:'school',university:'university',hospital:'health',clinic:'health',doctors:'health',pharmacy:'health',marketplace:'market',bus_station:'station',station:'station',sports_centre:'sport',stadium:'sport',park:'park',place_of_worship:'historic',townhall:'civic',library:'civic',theatre:'civic',cinema:'civic',museum:'historic'})[t]||(t?'commerce':null);
 let poiAdded=0;
 for(const poi of(data.pois||[])){
  const type=poiType(poi.k||poi.amenity||poi.shop||poi.leisure||poi.tourism||poi.healthcare);
  if(!type||!poi.name||poiAdded>=180)continue;
  if(lifePlaces.some(pl=>Math.hypot(pl.anchor[0]-poi.x,pl.anchor[1]-poi.z)<45))continue;
  const zn=lifeZoneAt(poi.x,poi.z);
  lifePlaces.push({id:'poi-'+poi.osm_id,name:poi.name,zone:zn?zn.id:'',type,
   anchor:[poi.x,poi.z],confidence:'OSM-POI',intensity:3});poiAdded++;}
 const segs=[];
 data.roads.forEach((r,ri)=>{if(r.c==='service')return;
  for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],
   L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<3)continue;
   segs.push({r,ri,i,a,b,L,ux:(b[0]-a[0])/L,uz:(b[1]-a[1])/L});}});
 // Conectividad dirigida: un acceso vale si se puede LLEGAR a él y
 // SALIR de él en sentido legal desde el centro de la red; si no, el
 // actor nacería en un callejón sin ruta (6 nodos aislados en v5.14a).
 const adjF=new Map(),adjR=new Map();
 const link=(m,a,b)=>{if(!m.has(a))m.set(a,[]);m.get(a).push(b);};
 for(const sg of segs){const ka=sg.a[0]+','+sg.a[1],kb=sg.b[0]+','+sg.b[1];
  if(sg.r.roundabout){const fwd=(sg.r.lf||0)>0;
   link(adjF,fwd?ka:kb,fwd?kb:ka);link(adjR,fwd?kb:ka,fwd?ka:kb);continue;}
  if(legalDir(sg.r,true)){link(adjF,ka,kb);link(adjR,kb,ka);}
  if(legalDir(sg.r,false)){link(adjF,kb,ka);link(adjR,ka,kb);}}
 let centerKey=null,cd0=1e18;
 for(const sg of segs)for(const pt of[sg.a,sg.b]){
  const d=Math.hypot(pt[0],pt[1]);if(d<cd0){cd0=d;centerKey=pt[0]+','+pt[1];}}
 const bfs=adj=>{const seen=new Set([centerKey]),q=[centerKey];
  while(q.length){const u=q.pop();for(const v of adj.get(u)||[])
   if(!seen.has(v)){seen.add(v);q.push(v);}}return seen;};
 const reachFrom=bfs(adjF),reachTo=bfs(adjR); // llegar / poder salir
 const snap=pl=>{
  let best=null,bd=1e18;
  for(const sg of segs){const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
   let t=((pl.anchor[0]-sg.a[0])*dx+(pl.anchor[1]-sg.a[1])*dz)/L2;
   t=Math.max(.06,Math.min(.94,t));
   const qx=sg.a[0]+dx*t,qz=sg.a[1]+dz*t,d=Math.hypot(pl.anchor[0]-qx,pl.anchor[1]-qz);
   const ka=sg.a[0]+','+sg.a[1],kb=sg.b[0]+','+sg.b[1];
   let conn=1e9;
   for(const fwd of[true,false]){
    if(sg.r.roundabout?fwd!==((sg.r.lf||0)>0):!legalDir(sg.r,fwd))continue;
    const up=fwd?ka:kb,down=fwd?kb:ka;
    conn=Math.min(conn,(reachFrom.has(up)?0:400)+(reachTo.has(down)?0:400));}
   const score=d+conn+(sg.r.roundabout?35:0)+(sg.r.bridge?25:0)-(['secondary','tertiary'].includes(sg.r.c)?4:0);
   if(score<bd){bd=score;best={sg,t,qx,qz,d};}}
  if(!best){pl.status='sin-acceso';return;}
  const r=best.sg.r,fwd=legalDir(r,true),dir=fwd?[best.sg.ux,best.sg.uz]:[-best.sg.ux,-best.sg.uz];
  const side=((pl.anchor[0]-best.qx)*(-dir[1])+(pl.anchor[1]-best.qz)*dir[0])>=0?1:-1;
  let cross=null,cd=1e9;
  for(const c of(data.signs||[])){if(c.k!=='crossing')continue;
   const d=Math.hypot(c.x-best.qx,c.z-best.qz);if(d<cd){cd=d;cross=c;}}
  let stop=null,sd=1e9;
  for(const st of busStops){if(st.cls==='C')continue;
   const d=Math.hypot(st.centerX-best.qx,st.centerZ-best.qz);
   if(d<sd){sd=d;stop=st;}}
  pl.access={x:best.qx,z:best.qz,ri:best.sg.ri,seg:best.sg.i,a:best.sg.a,b:best.sg.b,
   dir,side,snap_m:Math.round(best.d),road:r.n||'vía sin nombre',cls:r.c,
   crossing_m:cross?Math.round(cd):null,
   bus_stop:stop&&sd<180?{name:stop.name||'',lines:stop.lines||[],dist_m:Math.round(sd)}:null};
  pl.status=best.d<=160?'listo':'revisar-acceso';};
 lifePlaces.forEach(snap);lifePortals.forEach(snap);
 // Cobertura total: cada segmento de la red queda en una zona.
 const zoneSegs={},zoneKm={};let segTotal=0;
 for(const sg of segs){const zn=lifeZoneAt((sg.a[0]+sg.b[0])/2,(sg.a[1]+sg.b[1])/2);
  if(!zn)continue;sg.zone=zn.id;segTotal++;
  zoneSegs[zn.id]=(zoneSegs[zn.id]||0)+1;
  zoneKm[zn.id]=(zoneKm[zn.id]||0)+sg.L/1000;}
 // Puertas de zona: transiciones reales de la red donde cambia la
 // zona, preferencia por vías principales y separación mínima.
 const rank={secondary:0,tertiary:1,unclassified:2,residential:3,living_street:4};
 const cands=[];
 for(const sg of segs){if(sg.r.roundabout||sg.r.bridge||sg.L<18)continue;
  const za=lifeZoneAt(sg.a[0],sg.a[1]),zb=lifeZoneAt(sg.b[0],sg.b[1]);
  if(!za||!zb||za.id===zb.id)continue;
  for(const fwd of[true,false]){if(!legalDir(sg.r,fwd))continue;
   const from=fwd?za:zb,to=fwd?zb:za,pt=fwd?sg.a:sg.b;
   cands.push({x:pt[0],z:pt[1],dir:fwd?[sg.ux,sg.uz]:[-sg.ux,-sg.uz],
    from:from.id,to:to.id,zone:to,ri:sg.ri,seg:sg.i,cls:sg.r.c,
    road:sg.r.n||'',rank:rank[sg.r.c]??5});}}
 cands.sort((a,b)=>a.rank-b.rank);
 lifeGateways=[];
 for(const c of cands){if(lifeGateways.length>=90)break;
  if(lifeGateways.some(g=>Math.hypot(g.x-c.x,g.z-c.z)<150))continue;
  lifeGateways.push(c);}
 window.__citiLife={zones:lifeZones.length,places:lifePlaces.length,
  portals:lifePortals.length,poiAdded,ready:lifePlaces.filter(x=>x.status==='listo').length,
  review:lifePlaces.filter(x=>x.status!=='listo').map(x=>x.id+':'+(x.access?x.access.snap_m:'-')),
  gateways:lifeGateways.length,segmentsAssigned:segTotal,segmentsTotal:segs.length,
  zoneSegs,zoneKm:Object.fromEntries(Object.entries(zoneKm).map(([k,v])=>[k,+v.toFixed(1)])),
  maxSnap:Math.max(0,...lifePlaces.map(x=>x.access?x.access.snap_m:999)),
  withCrossing:lifePlaces.filter(x=>x.access&&x.access.crossing_m!==null&&x.access.crossing_m<=80).length,
  withBus:lifePlaces.filter(x=>x.access&&x.access.bus_stop).length};
 window.__citiLifePlaces=lifePlaces;window.__citiLifePortals=lifePortals;
 window.__citiLifeGateways=lifeGateways;}

// Carril compartido (v5.13): lanes=1 sin oneway = un solo carril legal
// en AMBOS sentidos (513 vías, 27,9 km). No es 1+1 (pintaría dos
// carriles donde hay uno) ni sentido único (prohibiría circular al
// revés donde la calle real lo permite). lf/lb se quedan como dato
// físico de pintura; la legalidad pasa por legalLanes().
const isSharedRoad=r=>!!r&&!r.oneway&&!r.roundabout&&((r.lf||0)+(r.lb||0)===1);
const legalLanes=(r,fwd)=>isSharedRoad(r)?1:(fwd?(r.lf||0):(r.lb||0));
const legalDir=(r,fwd)=>legalLanes(r,fwd)>0;
const SIGN_NAMES={'R-1':'Ceda el paso','R-2':'STOP','R-101':'Entrada prohibida','R-301':'Velocidad máxima','R-302':'Giro a la izquierda prohibido','R-303':'Giro a la derecha prohibido','R-305':'Adelantamiento prohibido','R-307':'Parada y estacionamiento prohibidos','R-308':'Estacionamiento prohibido','R-309':'Zona de estacionamiento limitado','R-400':'Sentido obligatorio','R-402':'Intersección de sentido giratorio','R-403':'Únicas direcciones permitidas','P-1':'Intersección con prioridad','P-2':'Intersección con prioridad a la derecha','P-3':'Semáforos','P-4':'Intersección con circulación giratoria','P-20a':'Paso para peatones','P-25':'Circulación en los dos sentidos','S-13':'Paso para peatones','S-15a':'Calle sin salida','S-17':'Estacionamiento','S-19':'Parada de autobús','S-47':'Calle residencial','S-51a':'Carril reservado a autobuses','R-407a':'Vía reservada a ciclos','R-3':'Calzada con prioridad','R-4':'Fin de calzada con prioridad','R-401b':'Paso obligatorio','P-13':'Curva peligrosa','P-14':'Curvas peligrosas','P-15':'Resalto','P-15a':'Badén','P-15b':'Resalto','P-16':'Pendiente','P-17':'Estrechamiento','P-19':'Pavimento deslizante','P-20c':'Peatones','P-22a':'Ciclistas','P-22b':'Ciclistas','P-26':'Desprendimientos','P-27':'Muelle','P-31':'Congestión','P-32':'Obstrucción en la calzada','P-33':'Visibilidad reducida','S-11':'Sentido único','S-200':'Preseñalización de glorieta','S-203':'Carriles en glorieta','S-800':'Panel complementario','P-21':'Niños','S-28':'Poblado','S-700':'Orientación urbana','S-720':'Lugar de interés'};
function gridAdd(grid,x,z,item,cell=50){const k=Math.floor(x/cell)+','+Math.floor(z/cell);
 if(!grid.has(k))grid.set(k,[]);grid.get(k).push(item);}
// Combos de giro por carril en la planta (v5.2), como las flechas
// pintadas de la avenida: izquierda/recto/derecha según las salidas
// LEGALES de cada cruce (sentidos lf/lb de la red), para saber en qué
// carril ponerse y cuándo llega el giro. Dato OSM turn:lanes manda
// donde existe; el resto es inferido de la red, igual que la vertical
// derivada, y nunca se presenta como inventario real.
// __TURN_COMBOS_START__
function laneTurnMovements(n,moves){
 const has=m=>moves.includes(m),out=Array.from({length:n},()=>[]);
 if(has('T'))out.forEach(a=>a.push('T'));
 if(has('L')&&has('R')&&!has('T')){
  // Sin recto (cruce en T): mitad izquierda gira a la izquierda,
  // mitad derecha a la derecha y el carril central, si lo hay, a ambas.
  out.forEach((a,i)=>{if(i<(n-1)/2)a.push('L');
   else if(i>(n-1)/2)a.push('R');else a.push('L','R');});
 }else{
  // Con recto, todos los carriles pueden seguir; el giro solo se
  // anuncia desde su lado: izquierda desde el carril izquierdo y
  // derecha desde el derecho (combo recto+giro, como en la avenida).
  if(has('L')){if(has('T')||has('R'))out[0].push('L');
   else out.forEach(a=>a.push('L'));}
  if(has('R')){if(has('T')||has('L'))out[n-1].push('R');
   else out.forEach(a=>a.push('R'));}}
 return out.map(a=>['L','T','R'].filter(m=>a.includes(m)));}
function parseTurnLanes(turn,n){
 const parts=String(turn).split('|');if(parts.length!==n)return null;
 const out=[];
 for(const part of parts){const moves=[];
  for(const tok of part.split(';')){
   if(tok.includes('left'))moves.push('L');
   else if(tok.includes('right'))moves.push('R');
   else if(tok==='through'||tok==='none'||tok.startsWith('merge'))moves.push('T');
   else return null;}
  if(!moves.length)return null;
  out.push(['L','T','R'].filter(m=>moves.includes(m)));}
 return out;}
function approachTurnInfo(sg,endB,nodes){
 const r=sg.r;if(r.roundabout||r.c==='service'||sg.L<12)return null;
 const node=endB?sg.b:sg.a,arms=nodes.get(node[0]+','+node[1])||[];
 if(arms.some(a=>a.sg.r.roundabout))return null; // glorieta: manda el anillo
 const n=legalLanes(r,endB);if(!n)return null;
 // Cruce de verdad: al menos 3 brazos geométricos distintos. Una curva
 // o la continuación de la misma calle (2 brazos) no lleva combo.
 const dirs=[];
 for(const a of arms)if(!dirs.some(d=>d[0]*a.out[0]+d[1]*a.out[1]>.966))dirs.push(a.out);
 if(dirs.length<3)return null;
 const hx=endB?sg.ux:-sg.ux,hz=endB?sg.uz:-sg.uz,exits=[];
 for(const a of arms){if(a.sg===sg)continue;
  const er=a.sg.r;if(er.roundabout||er.c==='service')continue;
  if(!!er.bridge!==!!r.bridge)continue; // puente sobre calle: no es salida
  if(!legalDir(er,a.atA))continue; // salida legal (compartido = ambos)
  if(exits.some(e=>e[0]*a.out[0]+e[1]*a.out[1]>.966))continue;
  exits.push(a.out);}
 const moves=[];
 for(const e of exits){
  const ang=Math.atan2(hx*e[1]-hz*e[0],hx*e[0]+hz*e[1])*180/Math.PI;
  if(Math.abs(ang)>150)continue; // cambio de sentido: no se anuncia
  const kind=Math.abs(ang)<=30?'T':(ang>30?'R':'L');
  if(!moves.includes(kind))moves.push(kind);}
 if(!moves.length)return null;
 moves.sort((a,b)=>'LTR'.indexOf(a)-'LTR'.indexOf(b));
 // turn:lanes OSM solo al final de la vía y en su sentido (lf).
 let lanes=null,src='inferido';
 if(endB&&r.turn&&sg.i===r.pts.length-2){
  lanes=parseTurnLanes(r.turn,n);if(lanes)src='OSM';}
 if(!lanes)lanes=laneTurnMovements(n,moves);
 // Distancia del combo al centro del cruce: fuera de la caja del cruce
 // transversal, como la pintura de la avenida antes de la línea.
 let crossHalf=0;
 for(const a of arms)if(a.sg!==sg)crossHalf=Math.max(crossHalf,a.sg.r.w/2);
 const back=Math.min(Math.max(11,Math.min(18,crossHalf+8)),
  Math.max(7,sg.L*.6));
 return {node,heading:[hx,hz],lanes,moves,src,back};}
// __TURN_COMBOS_END__
function buildRoadIndex(data){roadSegs=[];roadGrid=new Map();
 data.roads.forEach((r,ri)=>{for(let i=0;i<r.pts.length-1;i++){
  const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)continue;
  const sg={r,ri,i,a,b,ux:(b[0]-a[0])/L,uz:(b[1]-a[1])/L,L};roadSegs.push(sg);
  for(let gx=Math.floor((Math.min(a[0],b[0])-30)/50);gx<=Math.floor((Math.max(a[0],b[0])+30)/50);gx++)
   for(let gz=Math.floor((Math.min(a[1],b[1])-30)/50);gz<=Math.floor((Math.max(a[1],b[1])+30)/50);gz++)
    gridAdd(roadGrid,gx*50+25,gz*50+25,sg);}});
 // Nodos de la red final -> combos de giro de cada acceso, precalculados
 // una vez (la planta solo dibuja; no recalcula la red en cada frame).
 const nodes=new Map();
 for(const sg of roadSegs)for(const[pt,atA]of[[sg.a,true],[sg.b,false]]){
  const k=pt[0]+','+pt[1];if(!nodes.has(k))nodes.set(k,[]);
  nodes.get(k).push({sg,atA,out:atA?[sg.ux,sg.uz]:[-sg.ux,-sg.uz]});}
 let turnApproaches=0,turnLanes=0;
 for(const sg of roadSegs){
  sg.turnA=approachTurnInfo(sg,false,nodes);
  sg.turnB=approachTurnInfo(sg,true,nodes);
  sg.rbA=(nodes.get(sg.a[0]+','+sg.a[1])||[]).some(a=>a.sg.r.roundabout);
  sg.rbB=(nodes.get(sg.b[0]+','+sg.b[1])||[]).some(a=>a.sg.r.roundabout);
  for(const info of[sg.turnA,sg.turnB])if(info){
   turnApproaches++;turnLanes+=info.lanes.length;}}
 // Grafo dirigido base (v5.13) desde la geometría final planarizada:
 // nodos = extremos de segmento, arista por sentido LEGAL (compartido
 // genera las dos), con carriles/límite/clase y paradas como nodos
 // colgando de su segmento. Es la base para tráfico/bus/peatones;
 // data/grafo.json viejo no se carga porque hereda el 1+0 sin shared.
 {const gNodes=new Map(),gEdges=[],adj=new Map();
  const nodeId=pt=>{const k=pt[0]+','+pt[1];
   if(!gNodes.has(k))gNodes.set(k,{id:k,x:pt[0],z:pt[1],kind:'road'});
   return k;};
  const addEdge=(from,to,props)=>{const e={from,to,...props};gEdges.push(e);
   if(!adj.has(from))adj.set(from,[]);adj.get(from).push(e);return e;};
  for(const sg of roadSegs){const r=sg.r;
   for(const fwd of[true,false]){
    if(r.roundabout){if(fwd!==((r.lf||0)>0))continue;}
    else if(!legalDir(r,fwd))continue;
    addEdge(nodeId(fwd?sg.a:sg.b),nodeId(fwd?sg.b:sg.a),
     {kind:'road',ri:sg.ri,seg:sg.i,fwd,lanes:legalLanes(r,fwd),
      shared:isSharedRoad(r)?1:0,roundabout:r.roundabout?1:0,
      cls:r.c,name:r.n||'',limit:r.maxspeed||null,length:Math.round(sg.L*10)/10,
      ux:fwd?sg.ux:-sg.ux,uz:fwd?sg.uz:-sg.uz});}}
  let stopEdges=0;
  for(const st of busStops){
   if(st.cls==='C'||st.ri===undefined)continue;
   const id='bus:'+st.osm_id;
   gNodes.set(id,{id,x:st.x,z:st.z,kind:'bus_stop',cls:st.cls,
    name:st.name||'',lines:st.lines||[]});
   // Ancla: nodos extremos del segmento servido, en el sentido de la
   // parada (el bus entra desde el nodo de aguas arriba y sale al de
   // aguas abajo pasando por el nodo parada).
   let sg=null,sgd=1e9;
   for(const q of roadSegs){if(q.ri!==st.ri)continue;
    const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],L2=dx*dx+dz*dz||1;
    let t=((st.qx-q.a[0])*dx+(st.qz-q.a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(st.qx-(q.a[0]+dx*t),st.qz-(q.a[1]+dz*t));
    if(d<sgd){sgd=d;sg=q;}}
   if(!sg)continue;
   const up=nodeId(st.fwd?sg.a:sg.b),down=nodeId(st.fwd?sg.b:sg.a);
   addEdge(up,id,{kind:'bus_stop_in',ri:st.ri,cls:st.cls,length:0});
   addEdge(id,down,{kind:'bus_stop_out',ri:st.ri,cls:st.cls,length:0});
   stopEdges+=2;}
  // Nodos de vida (v5.14): lugares/portales colgando de su acceso
  // legal + rutas origen-destino por escenario (Dijkstra). Los actores
  // futuros nacen aquí o en un portal y desaparecen al llegar.
  let lifeEdges=0;const lifeNodes=[];
  for(const pl of[...lifePlaces,...lifePortals]){
   if(!pl.access||pl.status==='sin-acceso')continue;
   const id=(pl.external?'portal:':'life:')+pl.id;
   pl.nodeId=id;lifeNodes.push(pl);
   gNodes.set(id,{id,x:pl.access.x,z:pl.access.z,kind:pl.external?'portal':'place',
    name:pl.name,zone:pl.zone||'',type:pl.type,confidence:pl.confidence});
   const a=pl.access.a,b=pl.access.b,r=data.roads[pl.access.ri];
   for(const fwd of[true,false]){
    if(r.roundabout?fwd!==((r.lf||0)>0):!legalDir(r,fwd))continue;
    const up=nodeId(fwd?a:b),down=nodeId(fwd?b:a);
    addEdge(up,id,{kind:'life_in',place:pl.id,length:0});
    addEdge(id,down,{kind:'life_out',place:pl.id,length:0});
    lifeEdges+=2;}}
  const dijkstra=src=>{const dist=new Map([[src,0]]),prev=new Map(),pq=[[0,src]];
   while(pq.length){let bi=0;for(let i=1;i<pq.length;i++)if(pq[i][0]<pq[bi][0])bi=i;
    const[d,u]=pq.splice(bi,1)[0];if(d>(dist.get(u)??1e18))continue;
    for(const e of adj.get(u)||[]){const nd=d+(e.length||0);
     if(nd<(dist.get(e.to)??1e18)){dist.set(e.to,nd);prev.set(e.to,u);pq.push([nd,e.to]);}}}
   return{dist,prev};};
  const od={},tripsByScenario={};let odPairs=0,odReachable=0;
  for(const src of lifeNodes){const{dist}=dijkstra(src.nodeId);od[src.id]={};
   for(const dst of lifeNodes){if(dst===src)continue;odPairs++;
    const d=dist.get(dst.nodeId);
    if(d!==undefined){odReachable++;od[src.id][dst.id]=Math.round(d);}}}
  let seed=20261231;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  for(const sc of(lifeData&&lifeData.scenarios)||[]){
   const trips=[];
   for(let i=0;i<70;i++){
    const pick=()=>{let tot=0;const ws=lifeNodes.map(pl=>{
      const w=(sc.weights[pl.type]||1)*(pl.intensity||3)*(pl.external?1.4:1);
      tot+=w;return w;});let x=rnd()*tot;
     for(let k=0;k<lifeNodes.length;k++){x-=ws[k];if(x<=0)return lifeNodes[k];}
     return lifeNodes[lifeNodes.length-1];};
    const a=pick(),b=pick();if(!a||!b||a===b)continue;
    const d=od[a.id]&&od[a.id][b.id];if(d===undefined||d<120)continue;
    trips.push({from:a.id,to:b.id,fromName:a.name,toName:b.name,
     metres:d,actor:b.type==='school'?'nino':b.type==='health'?'mayor':
      b.type==='station'?'peaton':b.type==='university'?'estudiante':'coche'});}
   tripsByScenario[sc.id]=trips;}
  window.__citiLifeOD={nodes:lifeNodes.length,edges:lifeEdges,pairs:odPairs,
   reachable:odReachable,reachablePct:odPairs?+(100*odReachable/odPairs).toFixed(1):0,
   scenarios:Object.fromEntries(Object.entries(tripsByScenario).map(([k,v])=>[k,v.length]))};
  window.__citiLifeTrips=tripsByScenario;window.__citiLifeMatrix=od;
  directedGraph={nodes:gNodes,edges:gEdges,adj};
  window.__citiDirectedGraph=directedGraph;window.__citiBusStopList=busStops;
  window.__citiGraph={nodes:gNodes.size,edges:gEdges.length,stopEdges,
   sharedEdges:gEdges.filter(e=>e.shared).length};}
 window.__citiProfe={roadSegs:roadSegs.length,signs:signRegistry.length,
  turnApproaches,turnLanes,busStops:busStops.length,
  graphNodes:directedGraph?directedGraph.nodes.size:0,
  graphEdges:directedGraph?directedGraph.edges.length:0};}
function buildSignGrid(){signGrid=new Map();
 for(const it of signRegistry)gridAdd(signGrid,it.x,it.z,it);
 if(window.__citiProfe)window.__citiProfe.signs=signRegistry.length;}
const signMats=[]; const signMat=m=>{m.userData.base=m.color.clone();m.color.copy(m.userData.base).multiplyScalar(1.18);signMats.push(m);return m;};
let relief=null; const buildingPolys=[]; const bGrid=new Map();
function groundY(x,z){ // metros locales -> altura visual en unidades
 if(!relief) return 0; const {grid,elev_m}=relief; const min=Math.min(...elev_m);
 // Sin extrapolar fuera del relieve: 84 vías salen del bbox SRTM y la
 // extrapolación bilineal disparaba la cota (coche hundido/flotando en
 // los bordes del mapa). Fuera, cota del borde más cercano.
 const u=Math.max(0,Math.min(grid-1,(x+1660)/3320*(grid-1))),
       v=Math.max(0,Math.min(grid-1,(1555-z)/3110*(grid-1))); // x oeste->este, z sur(+)
 const i=Math.max(0,Math.min(grid-2,Math.floor(u))), j=Math.max(0,Math.min(grid-2,Math.floor(v)));
 const fu=u-i, fv=v-j, g=(jj,ii)=>elev_m[jj*grid+ii];
 const e=g(j,i)*(1-fu)*(1-fv)+g(j,i+1)*fu*(1-fv)+g(j+1,i)*(1-fu)*fv+g(j+1,i+1)*fu*fv;
 return (e-min)*EXAG*S;
}
// Tablero de puente: arco suave 0 en estribos -> máx. en centro (sin escalón)
let deckSegs=[],signalSys=null; const deckGrid=new Map();
// Superficie vial TAL COMO SE DIBUJA (cinta recortada, subdiv. 12 m, tablero
// de puente): muestrearla es lo que mantiene las ruedas sobre la carretera.
const roadSurfGrid=new Map();
function roadSurfY(x,z,refY=null,heading=null){
 // Dos niveles posibles en el mismo punto (tablero de puente y calle de
 // debajo): NO manda siempre el puente ni siempre la calle de debajo.
 // Manda el nivel en el que ya va el coche (refY = su cota actual): así
 // al subir la rampa se queda sobre el tablero (antes, si una rueda
 // salía del semiancho de calzada hacia la acera del puente, el muestreo
 // caía a la calle de debajo y el coche se hundía bajo el tablero), y
 // circulando por debajo del puente no salta encima de él.
 let bestB=null,bdB=1e9,bestG=null,bdG=1e9;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
  for(const sg of (roadSurfGrid.get((Math.floor(x/25)+i)+','+(Math.floor(z/25)+j))||[])){
   const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
   let t=((x-sg.a[0])*dx+(z-sg.a[1])*dz)/L2;
   // Sin disco en los extremos: un tramo no sigue mandando más allá de su
   // final (la calle de acceso al puente tapaba el tablero en la rampa y
   // el coche se quedaba en su cota, hundido bajo el puente).
   if(t<-1.2/Math.sqrt(L2)||t>1+1.2/Math.sqrt(L2))continue;
   t=Math.max(0,Math.min(1,t));
   const px=sg.a[0]+dx*t,pz=sg.a[1]+dz*t,d=Math.hypot(x-px,z-pz);
   // Huella del puente = calzada + aceras del tablero (la lámina gris de
   // las capturas): dentro de ella la superficie es el tablero.
   if(sg.bridge){if(d<=sg.h+2.6&&d<bdB){bdB=d;bestB={sg,t,px,pz};}}
   else if(d<=sg.h+.8&&d<bdG){bdG=d;bestG={sg,t,px,pz};}}
 const heightOf=best=>{
  const {sg,t,px,pz}=best,L=Math.hypot(sg.b[0]-sg.a[0],sg.b[1]-sg.a[1])||1;
  const ux=(sg.b[0]-sg.a[0])/L,uz=(sg.b[1]-sg.a[1])/L,nx=-uz,nz=ux;
  const lat=Math.max(-sg.h,Math.min(sg.h,(x-px)*nx+(z-pz)*nz));
  const dist=t*L;
  // Cota en el punto exacto (sin trocear en chunks de 12 m): en cresta de
  // rampa el chunk dejaba la rueda bajo la cinta dibujada.
  const corner=side=>{const cx=sg.a[0]+ux*dist+nx*side*sg.h,cz=sg.a[1]+uz*dist+nz*side*sg.h;
   return groundY(cx,cz)+.004+bridgeLift(sg.r,sg.cum+dist,sg.Ltot);};
  const f=(lat+sg.h)/(2*sg.h||1);
  // El polígono de unión del cruce se dibuja 6 cm sobre la cinta: sin
  // este resalte la rueda se hundía 6 cm en cada cruce.
  const endD=Math.min(dist,L-dist),bump=.0006*Math.max(0,1-endD/(sg.h+2.5));
  return corner(-1)+(corner(1)-corner(-1))*f+bump;};
 const yB=bestB?heightOf(bestB):null,yG=bestG?heightOf(bestG):null;
 if(yB===null)return yG;
 if(yG===null)return yB;
 // Dirección de marcha: sobre el puente el candidato de suelo es la
 // calle que cruza por debajo (perpendicular) y al revés circulando por
 // debajo. El nivel alineado con la marcha manda, salvo que el coche
 // vaya claramente por debajo del tablero.
 if(heading!==null&&heading!==undefined){
  const fx=Math.sin(heading),fz=Math.cos(heading);
  const al=best=>{const dx=best.sg.b[0]-best.sg.a[0],dz=best.sg.b[1]-best.sg.a[1],
    L=Math.hypot(dx,dz)||1;return Math.abs((dx*fx+dz*fz)/L);};
  const aB=al(bestB),aG=al(bestG);
  if(aB>.65&&aG<.65&&(refY===null||refY===undefined||refY>yG-.001))return yB;
  if(aG>.65&&aB<.65)return yG;}
 // Sesgo al tablero: en la rampa la calle de debajo aparece de golpe y
 // por cercanía absoluta robaba el nivel, hundiendo el coche bajo el
 // puente. Por debajo de verdad, refY está en el suelo y manda el suelo.
 if(refY!==null&&refY!==undefined)
  return Math.abs(yB-refY)*.55<=Math.abs(yG-refY)?yB:yG;
 return yB; // sin referencia (cámara/tráfico): el tablero, como antes
}
function bridgeLift(r,dist,L){if(!r.bridge||L<3)return 0;
 // Altura de tablero según longitud: en puentes cortos el arco anterior
 // (2,2 m en 15 m) era una rampa imposible y el coche pegaba saltos.
 const H=L<8?.006:L<16?.010:L<35?.016:.026, ramp=Math.min(26,L*.5);
 const t=Math.max(0,Math.min(1,Math.min(dist,(L-dist))/ramp));
 return H*t*t*(3-2*t);}
function deckLiftAt(x,z){let best=0,bd=1e9;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
  for(const sg of (deckGrid.get((Math.floor(x/40)+i)+','+(Math.floor(z/40)+j))||[])){
   const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
   let t=((x-sg.a[0])*dx+(z-sg.a[1])*dz)/L2;
   // Sin disco en los extremos: un tramo no sigue mandando más allá de su
   // final (la calle de acceso al puente tapaba el tablero en la rampa y
   // el coche se quedaba en su cota, hundido bajo el puente).
   if(t<-1.2/Math.sqrt(L2)||t>1+1.2/Math.sqrt(L2))continue;
   t=Math.max(0,Math.min(1,t));
   const d=Math.hypot(x-(sg.a[0]+dx*t),z-(sg.a[1]+dz*t));
   if(d<sg.w/2+1.6&&d<bd){bd=d;best=sg.la+(sg.lb-sg.la)*t;}}
 return best;}
function merged(pos,col){const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 g.computeVertexNormals(); return g;}
function tri(pos,a,b,c){pos.push(...a,...b,...c);}
function flatPoly(pts,yOff,color,pos,col){
 const v=pts.map(p=>new THREE.Vector2(p[0]*S,p[1]*S));
 let faces=[]; try{faces=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){return;}
 const c=new THREE.Color(color);
 for(const f of faces)for(const i of f){const p=pts[i];pos.push(p[0]*S,groundY(p[0],p[1])+yOff,p[1]*S);col.push(c.r,c.g,c.b);}
}
// Polígono subdividido: cada vértice sigue el relieve (río pegado al terreno,
// sin lámina plana elevada sobre puentes/carreteras)
function flatPolySubdiv(pts,yOff,color,pos,col,maxEdge=18){
 const v=pts.map(p=>new THREE.Vector2(p[0]*S,p[1]*S));
 let faces=[]; try{faces=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){return;}
 const c=new THREE.Color(color);
 const emit=q=>{pos.push(q[0]*S,groundY(q[0],q[1])+yOff,q[1]*S);col.push(c.r,c.g,c.b);};
 const sub=(a,b,d,depth)=>{
  const L=Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-d[0],b[1]-d[1]),Math.hypot(d[0]-a[0],d[1]-a[1]));
  if(L<=maxEdge||depth>7){emit(a);emit(b);emit(d);return;}
  const ab=[(a[0]+b[0])/2,(a[1]+b[1])/2],bd=[(b[0]+d[0])/2,(b[1]+d[1])/2],da=[(d[0]+a[0])/2,(d[1]+a[1])/2];
  sub(a,ab,da,depth+1);sub(ab,b,bd,depth+1);sub(da,bd,d,depth+1);sub(ab,bd,da,depth+1);};
 for(const f of faces)sub(pts[f[0]],pts[f[1]],pts[f[2]],0);
}
async function init(){
 await bootStage(16,'Descargando Girona…');
 const [data,rel,par,zonas]=await Promise.all([
  fetch('data/girona.json').then(r=>r.json()),
  fetch('data/relieve.json').then(r=>r.json()),
  fetch('data/paradas.json').then(r=>r.ok?r.json():null).catch(()=>null),
  fetch('data/zonas.json').then(r=>r.ok?r.json():null).catch(()=>null)]);
 await bootStage(26,'Datos de Girona recibidos…');
 relief={grid:rel.meta.grid,elev_m:rel.elev_m};
 window.__citiParadasRaw=par;
 for(const r of data.roads)r.shared=isSharedRoad(r)?1:0;
 window.__citiShared={roads:data.roads.filter(r=>r.shared).length};
 // Ensanche mínimo cómodo (v3.4): 72 tramos de avenida (5,42 km) tenían
 // carriles de 3,25 m pintados sobre calzada de 3,0 m/carril; el carril
 // exterior quedaba en 2,0-2,25 m y el coche de 1,8 m iba justísimo
 // (captura Samuel). Se ensancha SOLO esos a 3,25 m reales por carril;
 // aceras, superficie de ruedas y pintura heredan el nuevo ancho.
 window.__citiWidened={roads:0,km:0};
 for(const r of data.roads){const tot=(r.lf||0)+(r.lb||0);
  if(tot&&r.c!=='service'&&(r.lane_w||0)>=3.25&&r.w<tot*3.25){
   let L=0;for(let i=1;i<r.pts.length;i++)L+=Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]);
   r.w=tot*3.25;window.__citiWidened.roads++;window.__citiWidened.km+=L/1000;}}
 // Rotondas (v3.5): carriles circulatorios cómodos y legibles. El dato
 // OSM trae el anillo como 1+1 o 1+0 aunque la circulación es de sentido
 // único antihorario; se agrupa cada glorieta, se mide su diámetro y se
 // fijan 2 carriles donde cabe (diámetro >=21 m) o 1 carril ancho en
 // minirrotondas. Se ensancha solo el anillo estrecho (a 8,6 m en
 // 2 carriles / 7,6 m en 1) y los accesos que tocan el anillo con
 // carril físico <3,25 m. Pintura, flechas, aceras (con su guarda
 // anti-invasión), superficie de ruedas y recorte de edificios heredan
 // estos anchos, así nada queda invadiendo la calzada nueva.
 window.__citiRoundabouts={groups:0,twoLane:0,oneLane:0,degenerate:0,widenedRoads:0,accessWidened:0,minLane:99};
 {const rbIdx=data.roads.map((r,i)=>r.roundabout?i:-1).filter(i=>i>=0);
  const parent=new Map(rbIdx.map(i=>[i,i]));
  const find=x=>parent.get(x)===x?x:(parent.set(x,find(parent.get(x))),parent.get(x));
  const nodeOwner=new Map();
  for(const ri of rbIdx)for(const pt of data.roads[ri].pts){const k=pt[0]+','+pt[1];
   if(nodeOwner.has(k)){const a=find(ri),b=find(nodeOwner.get(k));if(a!==b)parent.set(a,b);}
   else nodeOwner.set(k,ri);}
  const groups=new Map();
  for(const ri of rbIdx){const root=find(ri);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(ri);}
  for(const idx of groups.values()){
   let cx=0,cz=0,wsum=0,Ltot=0;
   for(const ri of idx){const pts=data.roads[ri].pts;
    for(let i=0;i<pts.length-1;i++){const L=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);
     cx+=(pts[i][0]+pts[i+1][0])/2*L;cz+=(pts[i][1]+pts[i+1][1])/2*L;wsum+=L;Ltot+=L;}}
   if(Ltot<5){window.__citiRoundabouts.degenerate+=idx.length;
    for(const ri of idx){data.roads[ri].rbLanes=0;data.roads[ri].rbPaintW=0;}continue;}
   cx/=wsum;cz/=wsum;let rsum=0;
   for(const ri of idx){const pts=data.roads[ri].pts;
    for(let i=0;i<pts.length-1;i++){const L=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);
     rsum+=Math.hypot((pts[i][0]+pts[i+1][0])/2-cx,(pts[i][1]+pts[i+1][1])/2-cz)*L;}}
   const diam=2*rsum/wsum,lanes=diam>=21?2:1;
   window.__citiRoundabouts.groups++;
   if(lanes===2)window.__citiRoundabouts.twoLane++;else window.__citiRoundabouts.oneLane++;
   for(const ri of idx){const r=data.roads[ri],target=lanes===2?8.6:7.6;
    if(r.w<target){r.w=target;window.__citiRoundabouts.widenedRoads++;}
    r.rbLanes=lanes;
    // Ancho pintado: 2 carriles de 3,7-4,0 m con margen a ambos bordes
    // (antes flechas a +-2,6 m sin divisor: carriles desiguales);
    // 1 carril ancho de 4,6 m centrado en minirrotondas.
    r.rbPaintW=lanes===2?Math.min(r.w-1.2,8.0):Math.min(r.w-1.6,4.6);
    window.__citiRoundabouts.minLane=Math.min(window.__citiRoundabouts.minLane,r.rbPaintW/lanes);}}
  // Entradas/salidas: acceso que toca el anillo con carril <3,25 m se
  // ensancha a 3,25 m reales por carril (solo ese acceso).
  const rbNodes=new Set(nodeOwner.keys());
  for(const r of data.roads){if(r.roundabout||r.c==='service')continue;
   const tot=(r.lf||0)+(r.lb||0);if(!tot||r.w>=tot*3.25)continue;
   if(rbNodes.has(r.pts[0][0]+','+r.pts[0][1])||rbNodes.has(r.pts[r.pts.length-1][0]+','+r.pts[r.pts.length-1][1])){
    r.w=tot*3.25;window.__citiRoundabouts.accessWidened++;}}}
 await bootStage(34,'Uniendo calles y cruces…');
 // ===== Red vial planarizada (sin solapes) =====
 // La simplificación OSM dejó ~400 cruces sin nodo compartido: las cintas se
 // cruzaban unas sobre otras. Se parte cada segmento en sus intersecciones
 // reales (salvo puente sobre calle, que va a distinto nivel) y el nodo
 // insertado es idéntico en ambas vías, así carreteras, aceras, pintura y
 // semáforos comparten el mismo cruce.
 {const segs=[];
  data.roads.forEach((r,ri)=>{for(let i=0;i<r.pts.length-1;i++){
   const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(L>.5)segs.push({ri,i,a,b,L,bridge:!!r.bridge,cuts:[]});}});
  const grid=new Map(),CELL=60;
  segs.forEach((sg,idx)=>{
   for(let gx=Math.floor(Math.min(sg.a[0],sg.b[0])/CELL);gx<=Math.floor(Math.max(sg.a[0],sg.b[0])/CELL);gx++)
    for(let gz=Math.floor(Math.min(sg.a[1],sg.b[1])/CELL);gz<=Math.floor(Math.max(sg.a[1],sg.b[1])/CELL);gz++){
     const k=gx+','+gz;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(idx);}});
  const seen=new Set(),nodeSnap=new Map();
  const snap=(sg,t,pt)=>{const end=t<.5?sg.a:sg.b,k=end[0]+','+end[1];
   if(!nodeSnap.has(k))nodeSnap.set(k,pt);};
  for(const cell of grid.values())for(let ii=0;ii<cell.length;ii++)for(let jj=ii+1;jj<cell.length;jj++){
   const A=segs[cell[ii]],B=segs[cell[jj]],key=cell[ii]+'_'+cell[jj];
   if(seen.has(key))continue;seen.add(key);
   if(A.ri===B.ri&&Math.abs(A.i-B.i)<=1)continue;
   if(A.bridge!==B.bridge)continue; // puente sobre calle: no es cruce a nivel
   const d1x=A.b[0]-A.a[0],d1z=A.b[1]-A.a[1],d2x=B.b[0]-B.a[0],d2z=B.b[1]-B.a[1];
   const den=d1x*d2z-d1z*d2x;if(Math.abs(den)<1e-9)continue;
   const ex=B.a[0]-A.a[0],ez=B.a[1]-A.a[1];
   const t=(ex*d2z-ez*d2x)/den,u=(ex*d1z-ez*d1x)/den;
   if(t<=0||t>=1||u<=0||u>=1)continue;
   const pt=[A.a[0]+d1x*t,A.a[1]+d1z*t];
   const nearA=Math.min(t,1-t)*A.L<2.5,nearB=Math.min(u,1-u)*B.L<2.5;
   // Cruce en T: el extremo ya está sobre la vía que pasa (redondeo a metros
   // enteros); se ajusta ese nodo al punto exacto y se parte solo la vía
   // pasante, para que ambas compartan nodo de verdad.
   if(nearA)snap(A,t,pt);else A.cuts.push({t,pt});
   if(nearB)snap(B,u,pt);else B.cuts.push({t:u,pt});}
  if(nodeSnap.size)for(const r of data.roads)
   r.pts=r.pts.map(pt=>nodeSnap.get(pt[0]+','+pt[1])||pt);
  const cutsByRoad=new Map();
  for(const sg of segs)if(sg.cuts.length){
   if(!cutsByRoad.has(sg.ri))cutsByRoad.set(sg.ri,new Map());
   cutsByRoad.get(sg.ri).set(sg.i,sg.cuts.sort((x,y)=>x.t-y.t));}
  for(const [ri,bySeg] of cutsByRoad){const r=data.roads[ri],pts=[];
   for(let i=0;i<r.pts.length-1;i++){pts.push(r.pts[i]);
    for(const c of (bySeg.get(i)||[]))pts.push(c.pt);}
   pts.push(r.pts[r.pts.length-1]);r.pts=pts;}}
 // Brazos incidentes en cada nodo de la red ya planarizada
 const roadArms=new Map();
 data.roads.forEach((r,ri)=>{
  const cum=[0];for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
  const Ltot=cum[cum.length-1];
  for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],L=cum[i+1]-cum[i];if(L<.5)continue;
   const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L;
   for(const [pt,dx,dz,dist] of [[A,ux,uz,cum[i]],[B,-ux,-uz,cum[i+1]]]){
    const k=pt[0]+','+pt[1];
    if(!roadArms.has(k))roadArms.set(k,{pt,arms:[]});
    roadArms.get(k).arms.push({ri,seg:i,ux:dx,uz:dz,h:r.w/2,c:r.c,bridge:!!r.bridge,
     lift:bridgeLift(r,dist,Ltot),ang:Math.atan2(dz,dx),segL:L});}}});
 // Recorte de un brazo para salir de la caja del cruce: distancia a lo largo
 // del brazo hasta dejar atrás la envolvente de cada brazo transversal.
 const armTrim=(arm,arms)=>{let t=0;
  for(const o of arms){if(o===arm)continue;
   if(o.ri===arm.ri){ // misma vía: inglete de curva, no caja transversal
    const dot=Math.max(-1,Math.min(1,arm.ux*o.ux+arm.uz*o.uz));
    t=Math.max(t,arm.h*Math.tan((Math.PI-Math.acos(dot))/2));continue;}
   const dot=arm.ux*o.ux+arm.uz*o.uz;
   if(dot<-.92)continue; // continuación de la misma calle con otro id OSM
   const sin=Math.max(Math.abs(arm.ux*o.uz-arm.uz*o.ux),.04);
   // bifurcación aguda: recortar hasta que las calzadas se separan del todo
   t=Math.max(t,(dot>.7?arm.h+o.h:o.h)/sin);}
  return Math.min(t,35,arm.segL||35);};
 // Vías paralelas solapadas (doble calzada/servicio duplicado): se estrecha
 // la cinta de asfalto de cada segmento hasta la mitad de la distancia entre
 // ejes, para que las dos calzadas no se pisen. La pintura (carriles) cabe
 // dentro; acera y datos no cambian.
 await bootStage(42,'Paradas de autobús…');
 // ===== Capa de paradas de autobús (v5.13) =====
 // Registro propio, no señal suelta: cada parada OSM (185) queda con
 // vía/sentido servido, posición proyectada al carril derecho, tramo
 // reservado de 20 m (bus 12 m + entrada/salida) recortado/desplazado
 // lo mínimo contra cruce y paso, clase A/B/C de la auditoría del
 // 31-12 y exclusión de aparcamiento en todo el tramo. Donde el margen
 // no da para bahía se ensancha lo mínimo (<=0,85 m, solo si no hay
 // edificio pegado); donde ni eso cabe, parada en carril modelada
 // (cola detrás y ceder al salir en poblado, para el tráfico futuro).
 // Clase C no se pinta ni se rutea: revisar antes de usar.
 {const metaByPt=new Map();
  for(const p of(window.__citiParadasRaw?.paradas||[]))
   if(p.kind==='bus_stop')metaByPt.set(p.x+','+p.z,p);
  busRoutes=window.__citiParadasRaw?.rutas||[];
  const junctionPts=[];
  for(const{pt,arms}of roadArms.values())
   if(new Set(arms.map(a=>a.ri)).size>=3)junctionPts.push(pt);
  const crossings=(data.signs||[]).filter(x=>x.k==='crossing');
  const distTo=(x,z,list)=>{let d=1e9;
   for(const q of list){const dd=Math.hypot(q[0]!==undefined?q[0]-x:q.x-x,
    q[1]!==undefined?q[1]-z:q.z-z);if(dd<d)d=dd;}return d;};
  const buildingClear=(x,z,rad)=>{ // sin huella de edificio a <rad
   for(const b of data.buildings){const pts=b.pts;
    let ins=false;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
     const xi=pts[i][0],zi=pts[i][1],xj=pts[j][0],zj=pts[j][1];
     if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))ins=!ins;
     const dx=xj-xi,dz=zj-zi,L2=dx*dx+dz*dz||1;
     let t=((x-xi)*dx+(z-zi)*dz)/L2;t=Math.max(0,Math.min(1,t));
     if(Math.hypot(x-(xi+dx*t),z-(zi+dz*t))<rad)return false;}
    if(ins)return false;}
   return true;};
  const nearestSeg=(x,z,onlyRi=-1)=>{let best=null,bd=1e9;
   data.roads.forEach((r,ri)=>{if(onlyRi>=0&&ri!==onlyRi)return;
    for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],
     dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;
     let t=((x-a[0])*dx+(z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
     const qx=a[0]+dx*t,qz=a[1]+dz*t,d=Math.hypot(x-qx,z-qz);
     if(d<bd){bd=d;best={r,ri,i,t,qx,qz,ux:dx/Math.sqrt(L2),uz:dz/Math.sqrt(L2)};}}});
   return{best,bd};};
  busStops=[];busStopGrid=new Map();
  for(const sg of(data.signs||[]).filter(x=>x.k==='bus_stop')){
   const meta=metaByPt.get(sg.x+','+sg.z)||{};
   const{best,bd}=nearestSeg(sg.x,sg.z);
   if(!best){continue;}
   const r=best.r,n=[-best.uz,best.ux];
   const side=Math.sign((sg.x-best.qx)*n[0]+(sg.z-best.qz)*n[1])||1;
   let fwd=side>0; // sentido cuyo lado derecho es el de la parada
   const wrongSide=!legalDir(r,fwd);
   if(wrongSide)fwd=!fwd;
   const dir=fwd?[best.ux,best.uz]:[-best.ux,-best.uz];
   const total=(r.lf||0)+(r.lb||0),
    laneW=total?Math.min(Math.max(r.lane_w||3,3),r.w/total):3,
    carW=total*laneW,margin=Math.max(0,(r.w-carW)/2),
    lanesDir=legalLanes(r,fwd);
   const jDist=distTo(best.qx,best.qz,junctionPts),
    cDist=distTo(best.qx,best.qz,crossings);
   // Conflicto real del tramo reservado: cruce/paso dentro de los
   // 20 m longitudinales y a <8 m laterales del eje servido. La
   // distancia euclídea sola castigaba paradas junto a una calle
   // lateral que el bus ni toca.
   const conflicts=(x,z)=>{
    let n=0;
    for(const list of[junctionPts,crossings])for(const q of list){
     const qx=q[0]!==undefined?q[0]:q.x,qz=q[1]!==undefined?q[1]:q.z;
     const dx=qx-x,dz=qz-z,lon=dx*dir[0]+dz*dir[1],
      lat=dx*(-dir[1])+dz*dir[0];
     if(Math.abs(lon)<12&&Math.abs(lat)<8)n++;}
    return n;};
   const hardC=bd>25||wrongSide||['service','living_street'].includes(r.c);
   // Desplazamiento mínimo del tramo reservado: alejarse de
   // cruce/paso sin salirse de la misma vía, máximo 10 m. Así una
   // parada pegada al paso se salva moviendo la zona, no la calle.
   let cx=best.qx,cz=best.qz,shift=0;
   if(!hardC&&conflicts(cx,cz)>0){
    const score=(x,z,sh)=>-conflicts(x,z)*100+
     Math.min(distTo(x,z,junctionPts),distTo(x,z,crossings),25)-Math.abs(sh)*.3;
    let bestScore=score(cx,cz,0);
    for(const sh of[-10,-8,-6,-4,-2,2,4,6,8,10]){
     const tx=best.qx+dir[0]*sh,tz=best.qz+dir[1]*sh;
     const re=nearestSeg(tx,tz,best.ri);
     if(!re.best||re.bd>2)continue;
     const sc=score(re.best.qx,re.best.qz,sh);
     if(sc>bestScore+.5){bestScore=sc;cx=re.best.qx;cz=re.best.qz;shift=sh;}}}
   const jDist2=distTo(cx,cz,junctionPts),cDist2=distTo(cx,cz,crossings);
   let cls;
   if(hardC||conflicts(cx,cz)>0)cls='C';
   else if(jDist2>=20&&cDist2>=15&&(lanesDir>=2||margin>=1.85))cls='A';
   else cls='B';
   // Tipo de parada y ensanche mínimo donde hace falta sitio.
   let bay='carril',widen=0;
   if(cls!=='C'&&margin>=1.85)bay='bahia-margen';
   else if(cls!=='C'&&margin>=1.0){
    const need=Math.min(.85,Math.max(0,2.55-margin));
    const px=cx+n[0]*side*(r.w/2+need/2),pz=cz+n[1]*side*(r.w/2+need/2);
    if(need>.15&&buildingClear(px,pz,1.0)){bay='bahia-ensanche';widen=need;}}
   const offset=bay==='carril'
    ?side*(carW/2-laneW/2)
    :side*Math.min(r.w/2+widen-1.3,carW/2+margin/2+widen/2);
   const swW={secondary:2.3,tertiary:2.1,residential:1.8,
    unclassified:1.8,living_street:1.4}[r.c]||0;
   const st={osm_id:meta.osm_id||null,x:sg.x,z:sg.z,
    name:meta.name||'',ref:meta.ref||'',lines:meta.lines||[],
    shelter:meta.shelter==='yes',bench:meta.bench==='yes',
    operator:meta.operator||'',cls,ri:best.ri,road:r.n||'',roadCls:r.c,
    fwd,dir,side,wrongSide,distRoad:Math.round(bd*10)/10,
    qx:cx,qz:cz,shiftM:shift,margin:Math.round(margin*100)/100,
    lanesDir,shared:isSharedRoad(r)?1:0,
    junctionM:Math.round(jDist2),crossingM:Math.round(cDist2),
    reserveM:cls==='C'?0:20,bay,widenM:Math.round(widen*100)/100,
    offset,centerX:cx+n[0]*offset,centerZ:cz+n[1]*offset,
    poleX:cx+n[0]*side*(r.w/2+.65),poleZ:cz+n[1]*side*(r.w/2+.65),
    blocksLane:cls!=='C'&&bay==='carril'&&lanesDir<2,
    marquesina:cls!=='C'&&meta.shelter==='yes'&&swW>=1.8};
   busStops.push(st);gridAdd(busStopGrid,st.centerX,st.centerZ,st);}
  const byCls=c=>busStops.filter(x=>x.cls===c).length;
  window.__citiBusStops={total:busStops.length,A:byCls('A'),B:byCls('B'),
   C:byCls('C'),named:busStops.filter(x=>x.name).length,
   withLines:busStops.filter(x=>x.lines.length).length,
   routes:busRoutes.length,
   bayMargin:busStops.filter(x=>x.bay==='bahia-margen').length,
   bayWiden:busStops.filter(x=>x.bay==='bahia-ensanche').length,
   widenTotalM:Math.round(busStops.reduce((a,x)=>a+x.widenM,0)*10)/10,
   inLane:busStops.filter(x=>x.bay==='carril'&&x.cls!=='C').length,
   shifted:busStops.filter(x=>x.shiftM).length,
   marquesinas:busStops.filter(x=>x.marquesina).length,
   wrongSide:busStops.filter(x=>x.wrongSide).length};}
 const segHalf=new Map();
 {const segs=[];
  data.roads.forEach((r,ri)=>{for(let i=0;i<r.pts.length-1;i++){
   const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(L>.5){const tot=r.rbLanes||((r.lf||0)+(r.lb||0)),
     lw=r.rbLanes?r.rbPaintW/r.rbLanes:Math.max(r.lane_w||3,3);
    segs.push({ri,i,a,b,L,h:r.w/2,ux:(b[0]-a[0])/L,uz:(b[1]-a[1])/L,
     minHalf:Math.min(r.w/2,tot*lw/2+.2)});}}});
  const grid=new Map(),CELL=50;
  segs.forEach((sg,idx)=>{
   for(let gx=Math.floor((Math.min(sg.a[0],sg.b[0])-20)/CELL);gx<=Math.floor((Math.max(sg.a[0],sg.b[0])+20)/CELL);gx++)
    for(let gz=Math.floor((Math.min(sg.a[1],sg.b[1])-20)/CELL);gz<=Math.floor((Math.max(sg.a[1],sg.b[1])+20)/CELL);gz++){
     const k=gx+','+gz;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(idx);}});
  const distPtSeg=(px,pz,sg)=>{const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1];
   let t=((px-sg.a[0])*dx+(pz-sg.a[1])*dz)/(dx*dx+dz*dz||1);t=Math.max(0,Math.min(1,t));
   return [Math.hypot(px-(sg.a[0]+dx*t),pz-(sg.a[1]+dz*t)),t];};
  const seen=new Set();
  for(const cell of grid.values())for(let ii=0;ii<cell.length;ii++)for(let jj=ii+1;jj<cell.length;jj++){
   const A=segs[cell[ii]],B=segs[cell[jj]],key=cell[ii]+'_'+cell[jj];
   if(seen.has(key))continue;seen.add(key);
   if(A.ri===B.ri&&Math.abs(A.i-B.i)<=1)continue;
   if(Math.abs(A.ux*B.uz-A.uz*B.ux)>.25)continue;
   let d=1e9;
   for(const [sg,other] of [[A,B],[B,A]]){
    const steps=Math.max(2,Math.ceil(sg.L/10));
    for(let k=1;k<steps;k++){const f=k/steps;
     const [dd,tt]=distPtSeg(sg.a[0]+(sg.b[0]-sg.a[0])*f,sg.a[1]+(sg.b[1]-sg.a[1])*f,other);
     if(tt>.05&&tt<.95&&dd<d)d=dd;}}
   if(d>=(A.h+B.h)-.3)continue;
   // Nunca estrechar bajo los carriles pintados (coche 1,8 m en carril
   // de 3 m): si dos calzadas se pisan un poco, manda que el coche quepa.
   for(const sg of [A,B]){const k=sg.ri+':'+sg.i,cap=Math.max(sg.minHalf,d/2+.15);
    segHalf.set(k,Math.min(segHalf.get(k)??sg.h,cap));}}}
 const halfAt=(r,ri,i)=>segHalf.get(ri+':'+i)??r.w/2;
 // Rejilla de superficie vial para el contacto de ruedas
 data.roads.forEach((r,ri)=>{const cum=[0];
  for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
  const Ltot=cum[cum.length-1];
  for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1];
   if(Math.hypot(B[0]-A[0],B[1]-A[1])<.5)continue;
   const sg={a:A,b:B,h:halfAt(r,ri,i),r,cum:cum[i],Ltot,bridge:!!r.bridge};
   for(let gx=Math.floor((Math.min(A[0],B[0])-16)/25);gx<=Math.floor((Math.max(A[0],B[0])+16)/25);gx++)
    for(let gz=Math.floor((Math.min(A[1],B[1])-16)/25);gz<=Math.floor((Math.max(A[1],B[1])+16)/25);gz++){
     const k=gx+','+gz;if(!roadSurfGrid.has(k))roadSurfGrid.set(k,[]);roadSurfGrid.get(k).push(sg);}}});
 await bootStage(50,'Terreno y ríos…');
 // Terreno: cubre TODA la red (las calles llegan a 3,9x4,1 km, más que
 // el relieve 3,32x3,11 km; fuera del SRTM la cota es la del borde),
 // malla de ~17 m y corredor nivelado suave bajo la calzada: rebaje de
 // 35 cm fundido en 3 m fuera del borde, en vez de la zanja de 1,8 m que
 // separaba el terreno de las calles y dejaba bordes flotando.
 {const X0=-2050,X1=2050,Z0=-2050,Z1=2250,NX=242,NZ=254,pos=[],col=[],idx=[],
   c1=new THREE.Color(0x8fbf6f),c2=new THREE.Color(0x5d8a4a);
  const segGrid=new Map();
  for(const r of data.roads)for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1];
   for(let gx=Math.floor((Math.min(a[0],b[0])-40)/80);gx<=Math.floor((Math.max(a[0],b[0])+40)/80);gx++)
    for(let gz=Math.floor((Math.min(a[1],b[1])-40)/80);gz<=Math.floor((Math.max(a[1],b[1])+40)/80);gz++){
     const k=gx+','+gz;if(!segGrid.has(k))segGrid.set(k,[]);segGrid.get(k).push([a,b,r.w]);}}
  const corridor=(x,z)=>{let best=1e9,bw=7;
   for(const seg of (segGrid.get(Math.floor(x/80)+','+Math.floor(z/80))||[])){
    const d=distSeg(x,z,seg[0],seg[1]);if(d<best){best=d;bw=seg[2];}}
   const over=best-bw/2; if(over>=3)return 0;
   const t=Math.max(0,over/3); return .0035*(1-t*t*(3-2*t));};
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
   const x=X0+(X1-X0)*i/(NX-1),z=Z1-(Z1-Z0)*j/(NZ-1);
   const y=groundY(x,z)-corridor(x,z);
   pos.push(x*S,y,z*S);const c=c1.clone().lerp(c2,Math.min(1,Math.max(0,y)*2.2));col.push(c.r,c.g,c.b);}
  for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){const a=j*NX+i;idx.push(a,a+1,a+NX,a+1,a+NX+1,a+NX);}
  const g=merged(pos,col);g.setIndex(idx);
  layers.terreno.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})));}
 // Agua y verde
 // Río pegado al terreno: 10 cm sobre el relieve (antes 3 m, por encima de
 // puentes y carreteras), subdividido para seguir la cota bajo cada puente.
 for(const [items,layer,color,y] of [[data.water,'agua',0x2f7fc4,.0010],[data.green,'verde',0x4e9a51,.0012]]){
  const pos=[],col=[];
  for(const it of items){ if(layer==='agua'){const xs=it.pts.map(q=>q[0]),zs=it.pts.map(q=>q[1]); if(Math.min(...xs)>340&&Math.max(...xs)<530&&Math.min(...zs)>580&&Math.max(...zs)<1200)continue;} if(it.line){ // río como cinta ancha subdividida
     for(let i=0;i<it.pts.length-1;i++){const A=it.pts[i],B=it.pts[i+1],segL=Math.hypot(B[0]-A[0],B[1]-A[1]);if(segL<.5)continue;
      const steps=Math.max(1,Math.ceil(segL/10)),dx=(B[0]-A[0])/segL,dz=(B[1]-A[1])/segL,nx=-dz,nz=dx;
      for(let st=0;st<steps;st++){const a=[A[0]+(B[0]-A[0])*st/steps,A[1]+(B[1]-A[1])*st/steps],b=[A[0]+(B[0]-A[0])*(st+1)/steps,A[1]+(B[1]-A[1])*(st+1)/steps];
       for(const [o1,o2] of [[-14,-4.7],[-4.7,4.7],[4.7,14]])
        flatPolySubdiv([[a[0]+nx*o1,a[1]+nz*o1],[a[0]+nx*o2,a[1]+nz*o2],[b[0]+nx*o2,b[1]+nz*o2],[b[0]+nx*o1,b[1]+nz*o1]],y,color,pos,col,12);}}
    } else if(layer==='verde'&&it.pts.length<3){
     // OSM solo guarda el punto del parque (178 zonas sin huella): disco
     // orientativo de 7 m para que la capa verde no salga vacía.
     const c=it.pts[0],disc=[];
     for(let k=0;k<10;k++)disc.push([c[0]+Math.cos(k/10*6.283)*7,c[1]+Math.sin(k/10*6.283)*7]);
     flatPolySubdiv(disc,y,color,pos,col,9);
    } else flatPolySubdiv(it.pts,y,color,pos,col,18);}
  layers[layer].add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));}
 // Calles sin solapes: cada cinta se recorta al salir de la caja de su
 // cruce y cada nodo se cierra con UN polígono de unión (antes: cintas a
 // todo ancho cruzándose + disco en cada vértice, de ahí los solapes).
 {const pos=[],col=[],cAsf=new THREE.Color(0x30353b),cMain=cAsf; // un solo asfalto: el cambio de clase se leía como corte en primera persona
  const armOf=(pt,ri,seg,ux,uz)=>{const node=roadArms.get(pt[0]+','+pt[1]);
   return node?node.arms.find(a=>a.ri===ri&&a.seg===seg&&Math.abs(a.ux-ux)<.01&&Math.abs(a.uz-uz)<.01):null;};
  data.roads.forEach((r,ri)=>{const c=['secondary','tertiary'].includes(r.c)?cMain:cAsf;
   const cum=[0];for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
   const Ltot=cum[cum.length-1];
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],segL=cum[i+1]-cum[i];if(segL<.5)continue;
    const ux=(B[0]-A[0])/segL,uz=(B[1]-A[1])/segL,w=halfAt(r,ri,i);
    if(r.bridge){const sg={a:A,b:B,w:r.w,la:bridgeLift(r,cum[i],Ltot),lb:bridgeLift(r,cum[i+1],Ltot)};deckSegs.push(sg);
     for(let gx=Math.floor((Math.min(A[0],B[0])-15)/40);gx<=Math.floor((Math.max(A[0],B[0])+15)/40);gx++)
      for(let gz=Math.floor((Math.min(A[1],B[1])-15)/40);gz<=Math.floor((Math.max(A[1],B[1])+15)/40);gz++){
       const k=gx+','+gz;if(!deckGrid.has(k))deckGrid.set(k,[]);deckGrid.get(k).push(sg);}}
    const nodeA=roadArms.get(A[0]+','+A[1]),nodeB=roadArms.get(B[0]+','+B[1]);
    const armA=armOf(A,ri,i,ux,uz),armB=armOf(B,ri,i,-ux,-uz);
    // Solape bajo el polígono de unión: antes la cinta terminaba justo
    // en el recorte y en primera persona se veía la junta/desunión.
    let d0=armA&&nodeA?Math.max(0,armTrim(armA,nodeA.arms)-2.5):0;
    let d1=armB&&nodeB?Math.min(segL,segL-armTrim(armB,nodeB.arms)+2.5):segL;
    if(d1-d0<.3){d0=0;d1=segL;} // tramo corto: entero bajo las uniones, sin hueco
    const steps=Math.max(1,Math.ceil((d1-d0)/8)),nx=-uz*w,nz=ux*w;
    for(let st=0;st<steps;st++){
     const da=d0+(d1-d0)*st/steps,db=d0+(d1-d0)*(st+1)/steps;
     const a=[A[0]+ux*da,A[1]+uz*da],b=[A[0]+ux*db,A[1]+uz*db];
     const la=bridgeLift(r,cum[i]+da,Ltot),lb=bridgeLift(r,cum[i]+db,Ltot);
     const q=[[a[0]+nx,a[1]+nz,la],[a[0]-nx,a[1]-nz,la],[b[0]-nx,b[1]-nz,lb],[b[0]+nx,b[1]+nz,lb]]
       .map(pt=>[pt[0]*S,groundY(pt[0],pt[1])+.004+pt[2],pt[1]*S]);
     tri(pos,q[0],q[1],q[2]);tri(pos,q[0],q[2],q[3]);
     for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);}}});
  // Discos de asfalto en vértices internos: dos cintas rectangulares en
  // una curva dejaban una cuña sin asfaltar (corte visible a ras de suelo).
  data.roads.forEach((r,ri)=>{const cum=[0];
   for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
   const Ltot=cum[cum.length-1];
   for(let i=1;i<r.pts.length-1;i++){const pt=r.pts[i];
    const h=Math.max(halfAt(r,ri,i-1),halfAt(r,ri,i)),lift=bridgeLift(r,cum[i],Ltot);
    const cy=groundY(pt[0],pt[1])+.00412+lift;
    for(let k=0;k<14;k++){const a1=k/14*6.2832,a2=(k+1)/14*6.2832;
     const p=[pt[0]+Math.cos(a1)*h,pt[1]+Math.sin(a1)*h],q=[pt[0]+Math.cos(a2)*h,pt[1]+Math.sin(a2)*h];
     tri(pos,[pt[0]*S,cy,pt[1]*S],
       [p[0]*S,groundY(p[0],p[1])+.00412+lift,p[1]*S],
       [q[0]*S,groundY(q[0],q[1])+.00412+lift,q[1]*S]);
     for(let j=0;j<3;j++)col.push(cAsf.r,cAsf.g,cAsf.b);}}});
  // Polígono de unión por nodo: vértices = bordes de cada brazo a su
  // distancia de recorte, ordenados por ángulo, abanico desde el centro.
  // Fondo de saco: semicírculo. Altura 6 cm sobre la cinta: tapa la junta
  // sin flotar; jitter por nodo para que dos uniones vecinas no hagan z-fight.
  for(const {pt,arms} of roadArms.values()){
   const jitter=0;
   const c=arms.some(a=>['secondary','tertiary'].includes(a.c))?cMain:cAsf;
   const lift=Math.max(...arms.map(a=>a.lift));
   const cy=groundY(pt[0],pt[1])+.00425+lift+jitter;
   const verts=[];
   if(arms.length===1){const a=arms[0],h=halfAt(data.roads[a.ri],a.ri,a.seg);
    for(let k=0;k<=8;k++){const th=a.ang+Math.PI/2+Math.PI*k/8;
     verts.push([pt[0]+Math.cos(th)*h,pt[1]+Math.sin(th)*h]);}
   }else{
    for(const a of arms){const t=armTrim(a,arms),h=halfAt(data.roads[a.ri],a.ri,a.seg);
     const nx=-a.uz,nz=a.ux,cx=pt[0]+a.ux*t,cz=pt[1]+a.uz*t;
     verts.push([cx+nx*h,cz+nz*h],[cx-nx*h,cz-nz*h]);}
    verts.sort((p,q)=>Math.atan2(p[1]-pt[1],p[0]-pt[0])-Math.atan2(q[1]-pt[1],q[0]-pt[0]));}
   for(let k=0;k<verts.length;k++){const p=verts[k],q=verts[(k+1)%verts.length];
    tri(pos,[pt[0]*S,cy,pt[1]*S],
      [p[0]*S,groundY(p[0],p[1])+.00425+lift+jitter,p[1]*S],
      [q[0]*S,groundY(q[0],q[1])+.00425+lift+jitter,q[1]*S]);
    for(let j=0;j<3;j++)col.push(c.r,c.g,c.b);}}
  // Pretiles y pilas de puente
  {const cRail=new THREE.Color(0xb9b2a2),cPier=new THREE.Color(0x9a9484);
   for(const r of data.roads){if(!r.bridge)continue;const w=r.w/2;
    const cum=[0];for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
    const Ltot=cum[cum.length-1];if(Ltot<8)continue;
    for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],segL=cum[i+1]-cum[i],steps=Math.max(1,Math.ceil(segL/10));
     for(let st=0;st<steps;st++){const a=[A[0]+(B[0]-A[0])*st/steps,A[1]+(B[1]-A[1])*st/steps],b=[A[0]+(B[0]-A[0])*(st+1)/steps,A[1]+(B[1]-A[1])*(st+1)/steps];
      const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L;
      const la=bridgeLift(r,cum[i]+segL*st/steps,Ltot),lb=bridgeLift(r,cum[i]+segL*(st+1)/steps,Ltot);
      for(const side of[-1,1]){const ex=nx*side*(w-.18),ez=nz*side*(w-.18);
       const b0=[(a[0]+ex)*S,groundY(a[0]+ex,a[1]+ez)+.004+la,(a[1]+ez)*S],b1=[(b[0]+ex)*S,groundY(b[0]+ex,b[1]+ez)+.004+lb,(b[1]+ez)*S];
       const t0=[b0[0],b0[1]+.009,b0[2]],t1=[b1[0],b1[1]+.009,b1[2]];
       tri(pos,b0,b1,t1);tri(pos,b0,t1,t0);for(let k=0;k<6;k++)col.push(cRail.r,cRail.g,cRail.b);}}}
    // pilas cada ~32 m en puentes largos, del tablero al suelo
    if(Ltot>42)for(let d=26;d<Ltot-14;d+=32){
     let i=0;while(i<cum.length-2&&cum[i+1]<d)i++;
     const A=r.pts[i],B=r.pts[i+1],segL=cum[i+1]-cum[i]||1,t=(d-cum[i])/segL;
     const cx=A[0]+(B[0]-A[0])*t,cz=A[1]+(B[1]-A[1])*t;
     const dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L,ux=dx/L,uz=dz/L;
     const top=groundY(cx,cz)+bridgeLift(r,d,Ltot),bot=groundY(cx,cz)-.012,hw=w*.72,ht=.65;
     const cs=[[cx+nx*hw+ux*ht,cz+nz*hw+uz*ht],[cx-nx*hw+ux*ht,cz-nz*hw+uz*ht],[cx-nx*hw-ux*ht,cz-nz*hw-uz*ht],[cx+nx*hw-ux*ht,cz+nz*hw-uz*ht]];
     for(let k=0;k<4;k++){const p=cs[k],q=cs[(k+1)%4];
      tri(pos,[p[0]*S,bot,p[1]*S],[q[0]*S,bot,q[1]*S],[q[0]*S,top,q[1]*S]);
      tri(pos,[p[0]*S,bot,p[1]*S],[q[0]*S,top,q[1]*S],[p[0]*S,top,p[1]*S]);
      for(let j=0;j<6;j++)col.push(cPier.r,cPier.g,cPier.b);}}}}
  layers.calles.add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));}

 await bootStage(60,'Calles y aceras…');
 // Aceras peatonales: banda elevada + bordillo a ambos lados, fuera de la calzada
 // (borde interior exactamente en w/2: no estrecha carriles ni tapa la pintura).
 // Rebaje a nivel de calzada en pasos de cebra y corte en cruces (esquinas).
 {const pos=[],col=[],idx=[];let vc=0;
  const cTop=new THREE.Color(0xcfc8b8),cTop2=new THREE.Color(0xc4bda9),cCurb=new THREE.Color(0x8f8a7d),cSide=new THREE.Color(0xa79f8d);
  const SW={secondary:2.3,tertiary:2.1,residential:1.8,unclassified:1.8,living_street:1.4};
  // Rejilla de calzadas: ninguna acera/relleno se dibuja pisando otra calle
  const segGrid=new Map();
  data.roads.forEach((r,ri)=>{for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1];
   for(let gx=Math.floor((Math.min(A[0],B[0])-22)/25);gx<=Math.floor((Math.max(A[0],B[0])+22)/25);gx++)
    for(let gz=Math.floor((Math.min(A[1],B[1])-22)/25);gz<=Math.floor((Math.max(A[1],B[1])+22)/25);gz++){
     const k=gx+','+gz;if(!segGrid.has(k))segGrid.set(k,[]);segGrid.get(k).push({A,B,h:r.w/2,ri,seg:i});}}});
  const invades=(x,z,exceptRi=-1,exceptSeg=-9)=>{
   for(const sg of (segGrid.get(Math.floor(x/25)+','+Math.floor(z/25))||[])){
    if(sg.ri===exceptRi&&sg.seg===exceptSeg)continue; // solo el tramo propio: en curvas cerradas la acera cortaba sobre el tramo anterior
    if(distSeg(x,z,sg.A,sg.B)<sg.h-.05)return true;}
   return false;};
  // Cruces: punto compartido por >1 vía -> radio de corte según la vía transversal
  // Brazos incidentes en cada punto (dirección saliente, semiancho, acera)
  const nodeArms=new Map();
  data.roads.forEach((r,ri)=>{const sw=SW[r.c]||1.3;
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<.5)continue;
    const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L;
    for(const [pt,dx,dz] of [[A,ux,uz],[B,-ux,-uz]]){const k=pt[0]+','+pt[1];
     if(!nodeArms.has(k))nodeArms.set(k,{pt,arms:[]});
     const arms=nodeArms.get(k).arms;
     if(!arms.some(e=>e.ri===ri&&Math.abs(e.ux-dx)<.01&&Math.abs(e.uz-dz)<.01))
      arms.push({ri,ux:dx,uz:dz,h:r.w/2,sw,ang:Math.atan2(dz,dx)});}}});
  // Recorte antes de un cruce según el ángulo: en cruces agudos hace falta
  // retroceder más para no invadir la calzada transversal.
  const trimArm=(arm,arms)=>{let t=0;
   for(const o of arms){if(o.ri===arm.ri)continue;
    const sin=Math.abs(arm.ux*o.uz-arm.uz*o.ux);if(sin<.08)continue;
    t=Math.max(t,(o.h+.10)/sin);}
   return Math.min(t,16);};
  const trimAt=(pt,ri,ux,uz)=>{const node=nodeArms.get(pt[0]+','+pt[1]);if(!node)return 0;
   return trimArm({ri,ux,uz},node.arms);};
  // Pasos de cebra en rejilla para rebajes
  const crossGrid=new Map();
  for(const sg of (data.signs||[]).filter(x=>x.k==='crossing')){
   const k=Math.floor(sg.x/12)+','+Math.floor(sg.z/12);
   if(!crossGrid.has(k))crossGrid.set(k,[]);crossGrid.get(k).push(sg);}
  // factor 0 = rebajado a calzada, 1 = bordillo completo, según distancia
  // longitudinal al paso de cebra más cercano sobre esta misma calle
  const curbFactor=(x,z,ux,uz,halfW)=>{
   let best=1e9;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    for(const sg of (crossGrid.get((Math.floor(x/12)+i)+','+(Math.floor(z/12)+j))||[])){
     const dx=sg.x-x,dz=sg.z-z,lon=Math.abs(dx*ux+dz*uz),lat=Math.abs(dx*uz-dz*ux);
     if(lat<halfW+1.2&&lon<best)best=lon;}
   if(best<=1.4)return 0; if(best>=3.2)return 1; return (best-1.4)/1.8;};
  const vert=(x,y,z,c)=>{pos.push(x*S,y,z*S);col.push(c.r,c.g,c.b);return vc++;};
  data.roads.forEach((r,ri)=>{const sw=SW[r.c];if(!sw)return;
   const half=r.w/2;
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1];
    const segL=Math.hypot(B[0]-A[0],B[1]-A[1]);if(segL<.8)continue;
    const ux=(B[0]-A[0])/segL,uz=(B[1]-A[1])/segL,nx=-uz,nz=ux;
    let ta=trimAt(A,ri,ux,uz),tb=trimAt(B,ri,ux,uz);
    const maxTrim=Math.max(0,segL-1.0); // tramo corto: recortar menos, no dejar hueco
    if(ta+tb>maxTrim&&ta+tb>0){const f=maxTrim/(ta+tb);ta*=f;tb*=f;}
    const t0=ta,t1=segL-tb;if(t1-t0<.4)continue;
    const steps=Math.max(1,Math.ceil((t1-t0)/6)); // tramos cortos: la guarda ve todo el cuadrilátero
    for(let st=0;st<steps;st++){
     const d0=t0+(t1-t0)*st/steps,d1=t0+(t1-t0)*(st+1)/steps;
     const p0=[A[0]+ux*d0,A[1]+uz*d0],p1=[A[0]+ux*d1,A[1]+uz*d1];
     const f0=curbFactor(p0[0],p0[1],ux,uz,half),f1=curbFactor(p1[0],p1[1],ux,uz,half);
     // Si la acera completa pisaría otra calzada, se prueba estrecha
     // (45 %) antes de dejar hueco: esquina ordenada sin invadir calle.
     for(const side of[-1,1])for(const swUse of[sw,sw*.45]){
      const topC=(st+i)%2?cTop:cTop2;
      const corner=(p,f,off)=>{const x=p[0]+nx*side*off,z=p[1]+nz*side*off;
       return [x,z,groundY(x,z)+deckLiftAt(p[0],p[1])+.0042+f*.0011];}; // 12 cm sobre calzada, 1 cm en rebaje
      const i0=corner(p0,f0,half+.15),i1=corner(p1,f1,half+.15),o0=corner(p0,f0,half+swUse),o1=corner(p1,f1,half+swUse);
      // Guarda completa: esquinas, bordes y centro; si cualquier punto pisa
      // otra calzada, ese trozo de acera no se dibuja (antes solo el centro
      // de tramos de 18 m y las esquinas cruzaban la calle transversal).
      let bad=false;
      for(let u=0;u<=2&&!bad;u++)for(let v=0;v<=2;v++){
       const qx=(i0[0]*(2-u)+i1[0]*u)/2*(2-v)/2+(o0[0]*(2-u)+o1[0]*u)/2*v/2;
       const qz=(i0[1]*(2-u)+i1[1]*u)/2*(2-v)/2+(o0[1]*(2-u)+o1[1]*u)/2*v/2;
       if(invades(qx,qz,ri,i)){bad=true;break;}}
      if(bad)continue;
      const vTi0=vert(i0[0],i0[2],i0[1],topC),vTi1=vert(i1[0],i1[2],i1[1],topC);
      const vTo0=vert(o0[0],o0[2],o0[1],topC),vTo1=vert(o1[0],o1[2],o1[1],topC);
      const vCi0=vert(i0[0],i0[2],i0[1],cCurb),vCi1=vert(i1[0],i1[2],i1[1],cCurb);
      const vBi0=vert(i0[0],groundY(i0[0],i0[1])+deckLiftAt(p0[0],p0[1])+.0038,i0[1],cCurb);
      const vBi1=vert(i1[0],groundY(i1[0],i1[1])+deckLiftAt(p1[0],p1[1])+.0038,i1[1],cCurb);
      const vSo0=vert(o0[0],o0[2],o0[1],cSide),vSo1=vert(o1[0],o1[2],o1[1],cSide);
      const vBo0=vert(o0[0],groundY(o0[0],o0[1])+deckLiftAt(p0[0],p0[1])-.004,o0[1],cSide);
      const vBo1=vert(o1[0],groundY(o1[0],o1[1])+deckLiftAt(p1[0],p1[1])-.004,o1[1],cSide);
      if(side>0)idx.push(vTi0,vTo0,vTi1,vTi1,vTo0,vTo1, vCi0,vBi0,vCi1,vCi1,vBi0,vBi1, vSo0,vSo1,vBo0,vSo1,vBo1,vBo0);
      else idx.push(vTi0,vTi1,vTo0,vTi1,vTo1,vTo0, vCi0,vCi1,vBi0,vCi1,vBi1,vBi0, vSo0,vBo0,vSo1,vSo1,vBo0,vBo1);
      break;}}}});
  // Esquinas continuas: relleno redondeado entre brazos de un cruce o curva,
  // con el borde interior siempre fuera de todas las calzadas incidentes.
  const TAU=Math.PI*2, norm=a=>((a%TAU)+TAU)%TAU;
  for(const {pt,arms} of nodeArms.values()){
   if(arms.length<2)continue;
   const junction=new Set(arms.map(a=>a.ri)).size>1;
   if(!junction&&arms.length===2){
    const dot=arms[0].ux*arms[1].ux+arms[0].uz*arms[1].uz;
    if(dot<-.98)continue;} // vértice recto: las bandas ya se unen
   const sorted=[...arms].sort((a,b)=>a.ang-b.ang),deck=deckLiftAt(pt[0],pt[1]);
   for(let gi=0;gi<sorted.length;gi++){
    const A=sorted[gi],B=sorted[(gi+1)%sorted.length];
    const delta=norm(B.ang-A.ang);if(delta<.22)continue;
    const nA=[-A.uz,A.ux],nB=[B.uz,-B.ux]; // normales hacia el hueco entre brazos
    const tA=junction?trimArm(A,arms):0,tB=junction?trimArm(B,arms):0;
    const S_in=[pt[0]+A.ux*tA+nA[0]*(A.h+.15),pt[1]+A.uz*tA+nA[1]*(A.h+.15)];
    const S_out=[pt[0]+A.ux*tA+nA[0]*(A.h+A.sw),pt[1]+A.uz*tA+nA[1]*(A.h+A.sw)];
    const E_in=[pt[0]+B.ux*tB+nB[0]*(B.h+.15),pt[1]+B.uz*tB+nB[1]*(B.h+.15)];
    const E_out=[pt[0]+B.ux*tB+nB[0]*(B.h+B.sw),pt[1]+B.uz*tB+nB[1]*(B.h+B.sw)];
    let inner=[],outer=[];
    if(delta<=Math.PI+.05){ // esquina de calle: arco redondeado
     const aS=Math.atan2(S_in[1]-pt[1],S_in[0]-pt[0]),aE=Math.atan2(E_in[1]-pt[1],E_in[0]-pt[0]);
     const dArc=norm(aE-aS);if(dArc<.05||dArc>Math.PI+.6)continue;
     const n=Math.max(6,Math.min(28,Math.ceil(dArc/.10))),swGap=(A.sw+B.sw)/2;
     const rS=Math.hypot(S_in[0]-pt[0],S_in[1]-pt[1]),rE=Math.hypot(E_in[0]-pt[0],E_in[1]-pt[1]);
     for(let k=0;k<=n;k++){
      if(k===0){inner.push(S_in);outer.push(S_out);continue;}
      if(k===n){inner.push(E_in);outer.push(E_out);continue;}
      const th=aS+dArc*k/n,dx=Math.cos(th),dz=Math.sin(th);let r=0;
      for(const arm of arms){const dot=dx*arm.ux+dz*arm.uz;if(dot<-.2)continue;
       r=Math.max(r,(arm.h+.22)/Math.max(Math.abs(dx*arm.uz-dz*arm.ux),.05));}
      r=Math.min(Math.max(r,rS+(rE-rS)*k/n),24);
      inner.push([pt[0]+dx*r,pt[1]+dz*r]);
      outer.push([pt[0]+dx*(r+swGap),pt[1]+dz*(r+swGap)]);}
    } else { // lado interior de una curva: inglete entre líneas de bordillo
     const miter=(oA,oB)=>{const den=A.ux*B.uz-A.uz*B.ux;if(Math.abs(den)<.05)return null;
      const px=nB[0]*oB-nA[0]*oA,pz=nB[1]*oB-nA[1]*oA;
      const t=(px*B.uz-pz*B.ux)/den;if(Math.abs(t)>24)return null;
      return [pt[0]+nA[0]*oA+A.ux*t,pt[1]+nA[1]*oA+A.uz*t];};
     const mIn=miter(A.h+.15,B.h+.15),mOut=miter(A.h+A.sw,B.h+B.sw);
     if(!mIn||!mOut)continue;
     inner=[S_in,mIn,E_in];outer=[S_out,mOut,E_out];}
    // Guarda: si el relleno pisara cualquier calzada, primero se prueba
    // estrecho (45 %); solo si ni así cabe se deja sin rellenar.
    const fillBad=out=>{for(let k=0;k<inner.length-1;k++){
     const p0=inner[k],p1=inner[k+1],q0=out[k],q1=out[k+1];
     const steps=Math.max(1,Math.ceil(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])));
     for(let st=0;st<=steps;st++)for(let v=0;v<=2;v++){
      const fx=st/steps,fy=v/2;
      const qx=(p0[0]+(p1[0]-p0[0])*fx)*(1-fy)+(q0[0]+(q1[0]-q0[0])*fx)*fy;
      const qz=(p0[1]+(p1[1]-p0[1])*fx)*(1-fy)+(q0[1]+(q1[1]-q0[1])*fx)*fy;
      if(invades(qx,qz))return true;}}return false;};
    if(fillBad(outer)){
     const narrow=inner.map((q,k)=>[q[0]+(outer[k][0]-q[0])*.45,q[1]+(outer[k][1]-q[1])*.45]);
     if(fillBad(narrow))continue; outer=narrow;}
    const topY=q=>groundY(q[0],q[1])+deck+.0050; // 3 cm bajo la acera: rellena sin z-fight
    for(let k=0;k<inner.length-1;k++){
     const i0=inner[k],i1=inner[k+1],o0=outer[k],o1=outer[k+1];
     const vI0=vert(i0[0],topY(i0),i0[1],cTop),vI1=vert(i1[0],topY(i1),i1[1],cTop);
     const vO0=vert(o0[0],topY(o0),o0[1],cTop),vO1=vert(o1[0],topY(o1),o1[1],cTop);
     const vC0=vert(i0[0],topY(i0),i0[1],cCurb),vC1=vert(i1[0],topY(i1),i1[1],cCurb);
     const vB0=vert(i0[0],groundY(i0[0],i0[1])+deck+.0038,i0[1],cCurb);
     const vB1=vert(i1[0],groundY(i1[0],i1[1])+deck+.0038,i1[1],cCurb);
     const vS0=vert(o0[0],topY(o0),o0[1],cSide),vS1=vert(o1[0],topY(o1),o1[1],cSide);
     const vD0=vert(o0[0],groundY(o0[0],o0[1])+deck-.004,o0[1],cSide);
     const vD1=vert(o1[0],groundY(o1[0],o1[1])+deck-.004,o1[1],cSide);
     idx.push(vI0,vO0,vI1,vI1,vO0,vO1, vC0,vB0,vC1,vC1,vB0,vB1, vS0,vS1,vD0,vS1,vD1,vD0);
    }}}
  const g=merged(pos,col);g.setIndex(idx);
  layers.aceras.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true})));}
 await bootStage(68,'Edificios…');
 // Edificios extruidos fusionados (1 draw call), recortados contra
 // TODAS las calzadas (v3.5): la huella OSM de algunos edificios
 // atravesaba calles (y el ensanche de rotondas/accesos puede crear
 // nuevos solapes). Cada huella se resta contra el corredor de cada
 // segmento cercano (semiancho + 0,25 m de resguardo); lo que queda
 // se extruye y también manda en colisión. No se desplaza ni se
 // inventa huella: solo se recorta lo que pisaba calzada, y si un
 // edificio quedaba entero sobre la calle desaparece (contado).
 {const pos=[],col=[],pal=[0xe8e0d0,0xded2bd,0xf0e7d6,0xd8c9ae,0xe2c9b8].map(h=>new THREE.Color(h));
  const area=poly=>{let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;};
  const clipHalf=(poly,a,b,keepInside)=>{ // arista a->b de corredor CCW: interior = izquierda
   const out=[],cross=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
   for(let i=0;i<poly.length;i++){const cur=poly[i],prv=poly[(i+poly.length-1)%poly.length];
    const cc=cross(cur),cp=cross(prv);
    const inC=keepInside?cc>=-1e-9:cc<=1e-9,inP=keepInside?cp>=-1e-9:cp<=1e-9;
    if(inC!==inP){const t=cp/(cp-cc);out.push([prv[0]+(cur[0]-prv[0])*t,prv[1]+(cur[1]-prv[1])*t]);}
    if(inC)out.push(cur);}
   return out;};
  const subtractQuad=(poly,quad)=>{
   if(area(quad)<0)quad=[...quad].reverse();
   let pieces=[],current=[poly];
   for(let e=0;e<4&&current.length;e++){const a=quad[e],b=quad[(e+1)%4],next=[];
    for(const pc of current){
     const outside=clipHalf(pc,a,b,false),inside=clipHalf(pc,a,b,true);
     if(outside.length>=3&&Math.abs(area(outside))>.05)pieces.push(outside);
     if(inside.length>=3&&Math.abs(area(inside))>.05)next.push(inside);}
    current=next;}
   return pieces;}; // lo que sigue en current estaba dentro del corredor: fuera
  // Rejilla de corredores viales con el ancho ya ensanchado
  const corrGrid=new Map();
  data.roads.forEach(r=>{for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1];
   if(Math.hypot(B[0]-A[0],B[1]-A[1])<.5)continue;
   const sg={A,B,h:r.w/2+.25,x0:Math.min(A[0],B[0])-r.w*.8-1,x1:Math.max(A[0],B[0])+r.w*.8+1,z0:Math.min(A[1],B[1])-r.w*.8-1,z1:Math.max(A[1],B[1])+r.w*.8+1};
   for(let gx=Math.floor((Math.min(A[0],B[0])-25)/50);gx<=Math.floor((Math.max(A[0],B[0])+25)/50);gx++)
    for(let gz=Math.floor((Math.min(A[1],B[1])-25)/50);gz<=Math.floor((Math.max(A[1],B[1])+25)/50);gz++){
     const k=gx+','+gz;if(!corrGrid.has(k))corrGrid.set(k,[]);corrGrid.get(k).push(sg);}}});
  const stats={total:data.buildings.length,affected:0,fullyRemoved:0,pieces:0,removedArea:0,keptArea:0};
  window.__citiBuildings=stats;window.__citiAudit={roads:data.roads,buildingPolys,layers};
  data.buildings.forEach((b,bi)=>{const c=pal[bi%pal.length];
   const xs=b.pts.map(q=>q[0]),zs=b.pts.map(q=>q[1]);
   const cand=new Set();
   for(let gx=Math.floor((Math.min(...xs)-10)/50);gx<=Math.floor((Math.max(...xs)+10)/50);gx++)
    for(let gz=Math.floor((Math.min(...zs)-10)/50);gz<=Math.floor((Math.max(...zs)+10)/50);gz++)
     for(const sg of (corrGrid.get(gx+','+gz)||[]))cand.add(sg);
   const bboxOf=pts=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
    for(const q of pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
    return {pts,x0,x1,z0,z1};};
   let pieces=[bboxOf(b.pts)];const area0=Math.abs(area(b.pts));
   for(const sg of cand){if(!pieces.length)break;
    if(sg.x1<Math.min(...xs)||sg.x0>Math.max(...xs)||sg.z1<Math.min(...zs)||sg.z0>Math.max(...zs))continue;
    const dx=sg.B[0]-sg.A[0],dz=sg.B[1]-sg.A[1],L=Math.hypot(dx,dz)||1;
    const ux=dx/L,uz=dz/L,nx=-uz*sg.h,nz=ux*sg.h;
    // Corredor con extremos cuadrados extendidos: en curvas los
    // corredores vecinos se solapan y no dejan cuña sin recortar.
    const A=[sg.A[0]-ux*sg.h,sg.A[1]-uz*sg.h],B=[sg.B[0]+ux*sg.h,sg.B[1]+uz*sg.h];
    const quad=[[A[0]+nx,A[1]+nz],[B[0]+nx,B[1]+nz],[B[0]-nx,B[1]-nz],[A[0]-nx,A[1]-nz]];
    const qb=bboxOf(quad),next=[];
    for(const pc of pieces){
     if(pc.x1<qb.x0||pc.x0>qb.x1||pc.z1<qb.z0||pc.z0>qb.z1){next.push(pc);continue;}
     for(const cut of subtractQuad(pc.pts,quad))next.push(bboxOf(cut));}
    pieces=next;}
   pieces=pieces.map(pc=>pc.pts);
   const area1=pieces.reduce((t,pc)=>t+Math.abs(area(pc)),0);
   stats.keptArea+=area1;
   if(area0-area1>.5){stats.affected++;stats.removedArea+=area0-area1;}
   if(!pieces.length){stats.fullyRemoved++;return;}
   stats.pieces+=pieces.length;
   for(const pts of pieces){
    buildingPolys.push(pts);
    const pxs=pts.map(q=>q[0]),pzs=pts.map(q=>q[1]);
    for(let gx=Math.floor(Math.min(...pxs)/50);gx<=Math.floor(Math.max(...pxs)/50);gx++)
     for(let gz=Math.floor(Math.min(...pzs)/50);gz<=Math.floor(Math.max(...pzs)/50);gz++){
      const k=gx+','+gz;if(!bGrid.has(k))bGrid.set(k,[]);bGrid.get(k).push(pts);}
    const base=pts.map(p=>[p[0]*S,groundY(p[0],p[1]),p[1]*S]);
    const top=base.map(p=>[p[0],p[1]+b.h*S,p[2]]);
    const v=pts.map(p=>new THREE.Vector2(p[0]*S,p[1]*S));let faces=[];
    try{faces=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){}
    for(const f of faces)for(const i of f){pos.push(...top[i]);col.push(c.r,c.g,c.b);}
    for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length;
     tri(pos,base[i],base[j],top[j]);tri(pos,base[i],top[j],top[i]);
     for(let k=0;k<6;k++)col.push(c.r*.92,c.g*.92,c.b*.92);}}});
  layers.edificios.add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true})));}
 prepareLife(data,zonas); // zonas/lugares sobre la red final, antes de pintar
 await bootStage(74,'Pintura vial…');
 // Señalización horizontal procedural (auditada): calzada centrada en la
 // envolvente (carriles de lane_w, márgenes = aparcamiento sin pintar),
 // recorte en cruces para no atravesar la caja del cruce, sin línea central
 // en convivencia ni separadores en glorieta, discontinuas con fase continua.
 {const pos=[],col=[],white=new THREE.Color(0xf4f4ee),yellow=new THREE.Color(0xffc928);
  const quad=(a,b,off,half,c,y)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;
   if(L>10){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];quad(a,m,off,half,c,y);quad(m,b,off,half,c,y);return;}
   const nx=-dz/L,nz=dx/L;
   const q=[[a[0]+nx*(off-half),a[1]+nz*(off-half)],[a[0]+nx*(off+half),a[1]+nz*(off+half)],[b[0]+nx*(off+half),b[1]+nz*(off+half)],[b[0]+nx*(off-half),b[1]+nz*(off-half)]]
    .map(pt=>[pt[0]*S,groundY(pt[0],pt[1])+y+deckLiftAt(pt[0],pt[1]),pt[1]*S]);
   tri(pos,q[0],q[1],q[2]);tri(pos,q[0],q[2],q[3]);for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);};
  // Flechas de carril, triángulo de ceda y STOP en el suelo (v3.3):
  // señalización que puntúa, en la misma malla fusionada de pintura.
  const sigCounts={arrows:0,turnArrows:0,roundaboutArrows:0,roundaboutEntryArrows:0,roundaboutExitArrows:0,yieldGround:0,stopGround:0};
  window.__citiSignaling=sigCounts;
  const poly=(pts,c,y)=>{const q=pts.map(pt=>[pt[0]*S,groundY(pt[0],pt[1])+y+deckLiftAt(pt[0],pt[1]),pt[1]*S]);
   for(let i=1;i<q.length-1;i++){tri(pos,q[0],q[i],q[i+1]);for(let k=0;k<3;k++)col.push(c.r,c.g,c.b);}};
  const bar=(a,b,half,c,y)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L;
   poly([[a[0]+nx*half,a[1]+nz*half],[a[0]-nx*half,a[1]-nz*half],[b[0]-nx*half,b[1]-nz*half],[b[0]+nx*half,b[1]+nz*half]],c,y);};
  // Exclusión de aparcamiento en el tramo reservado de parada (A/B):
  // 20 m + media plaza, solo en el lado derecho del sentido servido.
  const inBusReserve=(x,z)=>busStops.some(st=>{if(st.cls==='C')return false;
   const dx=x-st.qx,dz=z-st.qz,lon=dx*st.dir[0]+dz*st.dir[1],
    latR=dx*(-st.dir[1])+dz*st.dir[0];
   return Math.abs(lon)<12.7&&latR>-1.5&&latR<6;});
  const arrow=(cx,cz,ux,uz,kind,y)=>{
   const nx=-uz,nz=ux,side=kind==='left'?1:(kind==='right'?-1:0);
   // izquierda del conductor = normal (uz,-ux) = -(nx,nz)
   bar([cx-ux*2.3,cz-uz*2.3],[cx+ux*.5,cz+uz*.5],.17,white,y);
   if(!side){poly([[cx+ux*2.4,cz+uz*2.4],[cx+ux*.3+nx*.8,cz+uz*.3+nz*.8],[cx+ux*.3-nx*.8,cz+uz*.3-nz*.8]],white,y);}
   else{const hx=ux*.55-nx*side*.85,hz=uz*.55-nz*side*.85,hl=Math.hypot(hx,hz),dx=hx/hl,dz=hz/hl;
    bar([cx+ux*.2,cz+uz*.2],[cx+ux*.2+dx*1.5,cz+uz*.2+dz*1.5],.17,white,y);
    const tx=cx+ux*.2+dx*2.6,tz=cz+uz*.2+dz*2.6,px=-dz,pz=dx;
    poly([[tx,tz],[cx+ux*.2+dx*1.3+px*.75,cz+uz*.2+dz*1.3+pz*.75],[cx+ux*.2+dx*1.3-px*.75,cz+uz*.2+dz*1.3-pz*.75]],white,y);}
   sigCounts.arrows++;};
  const LET={S:[[1,1],[0,1],[0,.55],[1,.55],[1,0],[0,0]],T:[[0,1],[1,1],[.5,1],[.5,0]],
   O:[[0,0],[0,1],[1,1],[1,0],[0,0]],P:[[0,0],[0,1],[1,1],[1,.5],[0,.5]]};
  const stopWord=(cx,cz,ux,uz,y)=>{const nx=-uz,nz=ux,word='STOP',lw=.95,gap=.35,tot=word.length*lw+(word.length-1)*gap;
   [...word].forEach((ch,li)=>{const pts=LET[ch],off0=-tot/2+li*(lw+gap);
    for(let i=0;i<pts.length-1;i++){const A=pts[i],B=pts[i+1];
     const pa=[cx+nx*(off0+A[0]*lw)+ux*(A[1]*2.6-1.3),cz+nz*(off0+A[0]*lw)+uz*(A[1]*2.6-1.3)];
     const pb=[cx+nx*(off0+B[0]*lw)+ux*(B[1]*2.6-1.3),cz+nz*(off0+B[0]*lw)+uz*(B[1]*2.6-1.3)];
     bar(pa,pb,.11,white,y);}});};
  // nodos compartidos -> recorte según ancho de la vía transversal
  const nodeRoads=new Map();
  data.roads.forEach((r,ri)=>{for(const pt of r.pts){const k=pt[0]+','+pt[1];
   if(!nodeRoads.has(k))nodeRoads.set(k,[]);const a=nodeRoads.get(k);
   if(!a.some(e=>e.ri===ri))a.push({ri,w:r.w});}});
  const trimAt=(pt,ri,ux,uz)=>{const node=roadArms.get(pt[0]+','+pt[1]);
   if(!node)return 0;let t=0;
   for(const o of node.arms){if(o.ri===ri)continue;
    const dot=ux*o.ux+uz*o.uz;if(dot<-.92)continue;
    const sin=Math.max(Math.abs(ux*o.uz-uz*o.ux),.04);
    t=Math.max(t,(o.h+.3)/sin);}
   return Math.min(t,35);};
  data.roads.forEach((r,ri)=>{const total=(r.lf||0)+(r.lb||0);
   if(!total||r.c==='service')return;
   const laneW=r.rbLanes?r.rbPaintW/r.rbLanes:Math.min(Math.max(r.lane_w||3,3),r.w/total),
    carW=r.rbLanes?r.rbPaintW:total*laneW,y=.0054; // pintura SOBRE el pavimento unificado: cinta .0040, discos .00412 y unión .00425 (v3.6 la tapó al unificar; polygonOffset no basta con profundidad logarítmica)
   const cum=[0];for(let i=1;i<r.pts.length;i++)cum.push(cum[i-1]+Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]));
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],L=cum[i+1]-cum[i];if(L<2)continue;
    const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L;
    const d0=trimAt(A,ri,ux,uz),d1=L-trimAt(B,ri,ux,uz);if(d1-d0<1.5)continue;
    const P=d=>[A[0]+ux*d,A[1]+uz*d],a=P(d0),b=P(d1);
    if(r.c!=='living_street'){quad(a,b,-carW/2+.18,.08,white,y);quad(a,b,carW/2-.18,.08,white,y);}
    if(r.roundabout){ // divisor discontinuo entre los 2 carriles del anillo
     if(r.rbLanes===2){const startD=cum[i]+d0,endD=cum[i]+d1;
      for(let d=Math.floor(startD/6)*6;d<endD;d+=6){
       const s0=Math.max(startD,d),s1=Math.min(endD,d+3);if(s1-s0<.4)continue;
       quad(P(s0-cum[i]),P(s1-cum[i]),0,.08,white,y);}}
     continue;}
    if(r.c==='living_street')continue;
    for(let k=1;k<total;k++){const off=-carW/2+k*laneW,center=(k===r.lb&&r.lb>0&&r.lf>0);
     if(center&&total>=4){quad(a,b,off,.10,yellow,y);continue;}
     // discontinua 3 m / hueco 3 m con fase por distancia acumulada de la vía
     const startD=cum[i]+d0,endD=cum[i]+d1;
     for(let d=Math.floor(startD/6)*6;d<endD;d+=6){
      const s0=Math.max(startD,d),s1=Math.min(endD,d+3);if(s1-s0<.4)continue;
      quad(P(s0-cum[i]),P(s1-cum[i]),off,center?.09:.08,white,y);}}
    // Flechas por carril y sentido cada ~55 m (no en glorieta/convivencia)
    if(!r.roundabout&&r.c!=='living_street'){
     const startD=cum[i]+d0,endD=cum[i]+d1;
     for(let d=Math.ceil((startD+18)/55)*55;d<endD-8;d+=55){
      const c=P(d-cum[i]);
      for(let k=0;k<total;k++){const off=-carW/2+(k+.5)*laneW,nx=-uz,nz=ux;
       if(r.shared){ // un carril, dos sentidos: flecha a cada lado
        arrow(c[0]+nx*(off+.62),c[1]+nz*(off+.62),ux,uz,'through',y+.0001);
        arrow(c[0]+nx*(off-.62),c[1]+nz*(off-.62),-ux,-uz,'through',y+.0001);
        continue;}
       const fwd=k>=(r.lb||0);
       arrow(c[0]+nx*off,c[1]+nz*off,fwd?ux:-ux,fwd?uz:-uz,'through',y+.0001);}}
     // Flechas de giro OSM (turn:lanes) al final de la vía, por carril
     if(r.turn&&i===r.pts.length-2&&r.lf){
      const lanesTurn=String(r.turn).split('|'),c=P(Math.max(d0,d1-9));
      lanesTurn.slice(0,r.lf).forEach((tv,k)=>{
       const kind=tv.includes('left')?'left':(tv.includes('right')?'right':'through');
       const off=-carW/2+(r.lb+k+.5)*laneW,nx=-uz,nz=ux;
       arrow(c[0]+nx*off,c[1]+nz*off,ux,uz,kind,y+.0002);sigCounts.turnArrows++;});}
    }
   }});

  // Flechas de sentido en TODAS las rotondas (v3.4): anillo antihorario
  // (España; z sur+, tangente antihoraria=(rz,-rx) desde el centro) y
  // flechas de entrada en los carriles que llegan a cada acceso. Antes
  // la glorieta se excluía de las flechas y no se leía cómo circular.
  {const rbIdx=data.roads.map((r,i)=>r.roundabout?i:-1).filter(i=>i>=0);
   const parent=new Map(rbIdx.map(i=>[i,i]));
   const find=x=>parent.get(x)===x?x:(parent.set(x,find(parent.get(x))),parent.get(x));
   const nodeOwner=new Map();
   for(const ri of rbIdx)for(const pt of data.roads[ri].pts){const k=pt[0]+','+pt[1];
    if(nodeOwner.has(k)){const a=find(ri),b=find(nodeOwner.get(k));if(a!==b)parent.set(a,b);}
    else nodeOwner.set(k,ri);}
   const centers=new Map();
   for(const ri of rbIdx){const root=find(ri);if(!centers.has(root))centers.set(root,{x:0,z:0,w:0});
    const c=centers.get(root),pts=data.roads[ri].pts;
    for(let i=0;i<pts.length-1;i++){const L=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);
     c.x+=(pts[i][0]+pts[i+1][0])/2*L;c.z+=(pts[i][1]+pts[i+1][1])/2*L;c.w+=L;}}
   for(const c of centers.values()){c.x/=c.w||1;c.z/=c.w||1;}
   const rbNodes=new Set(nodeOwner.keys());
   for(const ri of rbIdx){const r=data.roads[ri],c=centers.get(find(ri));
    for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],
     L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<4)continue;
     const n=Math.max(1,Math.round(L/18));
     for(let k=0;k<n;k++){const t=(k+.5)/n,mx=A[0]+(B[0]-A[0])*t,mz=A[1]+(B[1]-A[1])*t;
      let rx=mx-c.x,rz=mz-c.z;const rl=Math.hypot(rx,rz)||1;rx/=rl;rz/=rl;
      const tx=rz,tz=-rx,offs=r.rbLanes===2?[-r.rbPaintW/4,r.rbPaintW/4]:[0]; // centro exacto de cada carril
      for(const off of offs){arrow(mx+rx*off,mz+rz*off,tx,tz,'through',.0057);
       sigCounts.roundaboutArrows++;}}}}
   // Entradas: segmento cuyo extremo toca el anillo; flecha en cada
   // carril de llegada, ~13 m antes del acceso, apuntando a la rotonda.
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    const total=(r.lf||0)+(r.lb||0);if(!total)return;
    const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),carW=total*laneW;
    for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],
     L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<7)continue;
     const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,nx=-uz,nz=ux;
     for(const endB of[true,false]){
      const node=endB?B:A,other=endB?A:B;
      if(!rbNodes.has(node[0]+','+node[1]))continue;
      if(rbNodes.has(other[0]+','+other[1]))continue;
      const back=Math.min(13,Math.max(6,L-3));
      const cx=node[0]-(endB?ux:-ux)*back,cz=node[1]-(endB?uz:-uz)*back;
      const entry=r.shared?[0]:endB?Array.from({length:r.lf||0},(_,k)=>(r.lb||0)+k)
                      :Array.from({length:r.lb||0},(_,k)=>k);
      for(const k of entry){const off=-carW/2+(k+.5)*laneW;
       arrow(cx+nx*off,cz+nz*off,endB?ux:-ux,endB?uz:-uz,'through',.0057);
       sigCounts.roundaboutEntryArrows++;}
      // Ceda en suelo en la entrada (v3.8): solo donde no manda ya un
      // semáforo ni un stop/ceda OSM a <=25 m del acceso.
      if(entry.length&&!(data.signs||[]).some(sg=>['traffic_signals','stop','give_way'].includes(sg.k)&&
          Math.hypot(sg.x-node[0],sg.z-node[1])<=25)){
       const dirx=endB?ux:-ux,dirz=endB?uz:-uz;
       const offC=-carW/2+(entry[0]+entry.length/2)*laneW,halfW=entry.length*laneW/2-.15;
       const gx=node[0]-dirx*4.6,gz=node[1]-dirz*4.6;
       for(let o=-halfW;o<halfW;o+=.9)
        quad([gx-dirx*.22,gz-dirz*.22],[gx+dirx*.22,gz+dirz*.22],offC+o+.3,.3,white,.0056);
       const apex=[gx-dirx*3.6+nx*offC,gz-dirz*3.6+nz*offC],
        b1=[gx-dirx*1.4+nx*(offC-1.15),gz-dirz*1.4+nz*(offC-1.15)],
        b2=[gx-dirx*1.4+nx*(offC+1.15),gz-dirz*1.4+nz*(offC+1.15)];
       bar(apex,b1,.14,white,.0056);bar(apex,b2,.14,white,.0056);bar(b1,b2,.14,white,.0056);
       sigCounts.roundaboutYieldGround=(sigCounts.roundaboutYieldGround||0)+1;}
      // Salida: flecha en cada carril que abandona el anillo, alineada
      // con su centro y apuntando fuera de la rotonda.
      const exit=r.shared?[0]:endB?Array.from({length:r.lb||0},(_,k)=>k)
                     :Array.from({length:r.lf||0},(_,k)=>(r.lb||0)+k);
      for(const k of exit){const off=-carW/2+(k+.5)*laneW;
       arrow(cx+nx*off,cz+nz*off,endB?-ux:ux,endB?-uz:uz,'through',.0057);
       sigCounts.roundaboutExitArrows++;}}}});}
  // Ceda/stop pintados en el suelo en los 18+6 puntos OSM: triángulo y
  // línea discontinua (ceda) o línea de detención + STOP (stop), solo
  // sobre los carriles del acceso, antes del cruce.
  for(const sg of (data.signs||[]).filter(x=>['stop','give_way'].includes(x.k))){
   let best=null,bd=1e9;
   for(const r of data.roads)for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],
    dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;
    let t=((sg.x-a[0])*dx+(sg.z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(sg.x-(a[0]+dx*t),sg.z-(a[1]+dz*t));
    if(d<bd){bd=d;best={a,b,r,t};}}
   if(!best||bd>25)continue;
   const r=best.r,dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],L=Math.hypot(dx,dz)||1;
   let ux=dx/L,uz=dz/L;
   // Sentido de aproximación: oneway manda; si no, hacia el extremo
   // cercano (el nodo OSM suele estar en el cruce al que se cede).
   let fwd=r.oneway===1?true:(r.oneway===-1?false:best.t>=.5);
   if(!legalDir(r,fwd))fwd=!fwd; // acceso legal (compartido: ambos)
   if(!fwd){ux=-ux;uz=-uz;}
   const total=(r.lf||0)+(r.lb||0),laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),
    carW=total*laneW,nx=-uz,nz=ux;
   const offC=r.shared?0:fwd?(carW/2-(r.lf*laneW)/2):(-carW/2+(r.lb*laneW)/2),
    halfW=(legalLanes(r,fwd)*laneW)/2-.15;
   if(halfW<.6)continue;
   const cx=sg.x-ux*3.2,cz=sg.z-uz*3.2,y=.0056;
   if(sg.k==='stop'){
    quad([cx-ux*.28,cz-uz*.28],[cx+ux*.28,cz+uz*.28],offC,halfW,white,y);
    stopWord(cx-ux*4.6+nx*offC,cz-uz*4.6+nz*offC,ux,uz,y);
    sigCounts.stopGround++;
   }else{
    for(let o=-halfW;o<halfW;o+=.9)
     quad([cx-ux*.22,cz-uz*.22],[cx+ux*.22,cz+uz*.22],offC+o+.3,.3,white,y);
    const apex=[cx-ux*3.4+nx*offC,cz-uz*3.4+nz*offC],
     b1=[cx-ux*1.2+nx*(offC-1.15),cz-uz*1.2+nz*(offC-1.15)],
     b2=[cx-ux*1.2+nx*(offC+1.15),cz-uz*1.2+nz*(offC+1.15)];
    bar(apex,b1,.14,white,y);bar(apex,b2,.14,white,y);bar(b1,b2,.14,white,y);
    sigCounts.yieldGround++;
   }}

  // Cuadro amarillo (no bloquear) en intersecciones con semáforo:
  // borde + rayado diagonal dentro de la caja del cruce.
  {const sigPts=(data.signs||[]).filter(x=>x.k==='traffic_signals');
   sigCounts.yellowBoxes=0;const boxCenters=[];
   const inside=(x,z,poly)=>{let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const xi=poly[i][0],zi=poly[i][1],xj=poly[j][0],zj=poly[j][1];
     if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))ins=!ins;}return ins;};
   for(const{pt,arms}of roadArms.values()){
    if(arms.length<3||arms.some(a=>data.roads[a.ri].roundabout))continue;
    if(!sigPts.some(sg=>Math.hypot(sg.x-pt[0],sg.z-pt[1])<=30))continue;
    if(boxCenters.some(q=>Math.hypot(q[0]-pt[0],q[1]-pt[1])<38))continue;boxCenters.push(pt);
    const verts=[];
    for(const a of arms){const r=data.roads[a.ri],total=(r.lf||0)+(r.lb||0);if(!total)continue;
     const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),h=total*laneW/2;
     let t=0;for(const o of arms){if(o.ri===a.ri)continue;
      const dot=a.ux*o.ux+a.uz*o.uz;if(dot<-.92)continue;
      t=Math.max(t,(o.h+.3)/Math.max(Math.abs(a.ux*o.uz-a.uz*o.ux),.04));}
     t=Math.min(t,26);const nx=-a.uz,nz=a.ux,cx=pt[0]+a.ux*t,cz=pt[1]+a.uz*t;
     verts.push([cx+nx*h,cz+nz*h],[cx-nx*h,cz-nz*h]);}
    if(verts.length<6)continue;
    verts.sort((a,b)=>Math.atan2(a[1]-pt[1],a[0]-pt[0])-Math.atan2(b[1]-pt[1],b[0]-pt[0]));
    for(let k=0;k<verts.length;k++)bar(verts[k],verts[(k+1)%verts.length],.14,yellow,.00575);
    const xs=verts.map(v=>v[0]),zs=verts.map(v=>v[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    for(let c=x0-z1;c<x1-z0;c+=3.2){let prev=null;
     for(let x=x0;x<=x1;x+=1.1){const z=x-c;
      if(z<z0||z>z1||!inside(x,z,verts)){prev=null;continue;}
      if(prev)bar(prev,[x,z],.10,yellow,.00572);prev=[x,z];}}
    sigCounts.yellowBoxes++;}}
  // Parkings laterales urbanos: plazas en cordón SOLO en la banda de
  // margen fuera de los carriles (envolvente OSM - carriles >=1,85 m/lado).
  // No se estrecha ningún carril de circulación; plazas señalizadas con
  // línea de borde y ticks, ocupadas ~2/3 con coches aparcados.
  {const spots=[],zones=[];sigCounts.parkingBays=0;sigCounts.parkedCars=0;sigCounts.blueBays=0;sigCounts.motoBays=0;sigCounts.loadingZones=0;sigCounts.busLaneM=0;
   const nearBad=(x,z)=>(data.signs||[]).some(sg=>['crossing','traffic_signals'].includes(sg.k)&&Math.hypot(sg.x-x,sg.z-z)<9)||inBusReserve(x,z);
   data.roads.forEach((r,ri)=>{const total=(r.lf||0)+(r.lb||0);
    if(!total||r.roundabout||r.bridge||['service','living_street'].includes(r.c))return;
    const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),carW=total*laneW,margin=(r.w-carW)/2;
    if(margin<1.85)return;
    for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<16)continue;
     const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,nx=-uz,nz=ux;
     const d0=trimAt(A,ri,ux,uz)+5,d1=L-trimAt(B,ri,ux,uz)-5;if(d1-d0<11)continue;
     for(const side of[-1,1]){
      const hSeg=Math.abs(Math.sin((ri+1)*91.7+(i+1)*157.3+side*41.9)*24634.63)%1;
      if(hSeg>.46)continue; // no todas las calles: vida urbana sin saturar
      const type=(['secondary','tertiary'].includes(r.c)&&hSeg<.075)?'loading':
       hSeg<.11?'bike':hSeg<.16?'moto':hSeg<.29?'blue':'parking';
      const offIn=side*(carW/2+.12),offOut=side*(r.w/2-.12),offC=side*(carW/2+margin/2);
      // Sin zona de aparcamiento/carga/bici sobre el tramo reservado
      // de una parada A/B (antes solo se excluían coches a <9 m).
      let zoneBad=false;
      for(let d=d0;d<=d1;d+=4)if(inBusReserve(A[0]+ux*d+nx*offC,A[1]+uz*d+nz*offC)){zoneBad=true;break;}
      if(zoneBad)continue;
      const lineCol=type==='blue'?new THREE.Color(0x2f7fe0):type==='bike'?new THREE.Color(0x2e9e5b):white;
      if(type==='bike')quad([A[0]+ux*d0,A[1]+uz*d0],[A[0]+ux*d1,A[1]+uz*d1],offC,Math.max(.55,margin/2-.18),new THREE.Color(0x276b45),.00545);
      quad([A[0]+ux*d0,A[1]+uz*d0],[A[0]+ux*d1,A[1]+uz*d1],offIn,.07,lineCol,.0055);
      quad([A[0]+ux*d0,A[1]+uz*d0],[A[0]+ux*d1,A[1]+uz*d1],offOut,.07,lineCol,.0055);
      const dirx=side>0?ux:-ux,dirz=side>0?uz:-uz;
      zones.push({x:A[0]+ux*(d0+3)+nx*offC,z:A[1]+uz*(d0+3)+nz*offC,ex:A[0]+ux*(d1-3)+nx*offC,ez:A[1]+uz*(d1-3)+nz*offC,fx:dirx,fz:dirz,type,half:r.w/2,oneway:r.oneway,lf:r.lf,lb:r.lb,c:r.c,n:r.n||'',side});
      if(type==='loading'){ // M-7.9 zigzag amarillo carga/descarga
       let flip=1;for(let d=d0;d+3<=d1;d+=3){const o1=flip>0?offIn:offOut,o2=flip>0?offOut:offIn;
        bar([A[0]+ux*d+nx*o1,A[1]+uz*d+nz*o1],[A[0]+ux*(d+3)+nx*o2,A[1]+uz*(d+3)+nz*o2],.11,yellow,.0056);flip*=-1;}
       sigCounts.loadingZones++;
       const cx=A[0]+ux*((d0+d1)/2)+nx*offC,cz=A[1]+uz*((d0+d1)/2)+nz*offC;
       if(hSeg<.055){spots.push({x:cx,z:cz,ux,uz,hash:hSeg*10,kind:'van'});sigCounts.parkedCars++;}
       continue;}
      if(type==='bike'){sigCounts.bikeLaneM=(sigCounts.bikeLaneM||0)+Math.round(d1-d0);
       for(let d=d0+8;d<d1-4;d+=34){const cx=A[0]+ux*d+nx*offC,cz=A[1]+uz*d+nz*offC;
        poly([[cx+ux*1.1,cz+uz*1.1],[cx-ux*.8+nx*.55,cz-uz*.8+nz*.55],[cx-ux*.8-nx*.55,cz-uz*.8-nz*.55]],white,.0056);}
       continue;}
      const bayL=type==='moto'?2.3:5.4;
      for(let d=d0;d+bayL-.2<=d1;d+=bayL){const cx=A[0]+ux*(d+bayL/2),cz=A[1]+uz*(d+bayL/2);
       if(nearBad(cx+nx*offC,cz+nz*offC))continue;
       bar([A[0]+ux*d+nx*offIn,A[1]+uz*d+nz*offIn],[A[0]+ux*d+nx*offOut,A[1]+uz*d+nz*offOut],.07,lineCol,.0055);
       if(type==='blue')sigCounts.blueBays++;else if(type==='moto')sigCounts.motoBays++;else sigCounts.parkingBays++;
       const hash=Math.abs(Math.sin((ri+1)*127.1+(i+1)*311.7+d*17.3+side*74.7)*43758.5453)%1;
       if(hash<(type==='moto'?.55:.68)){spots.push({x:cx+nx*offC,z:cz+nz*offC,ux,uz,hash,kind:type==='moto'?'moto':'car'});sigCounts.parkedCars++;}}}}});
   window.__citiParking=spots;window.__citiZones=zones;}

  // Carril bus S-51a solo en avenidas 2+2 seleccionadas: reserva el
  // carril derecho existente, no estrecha los demás. M-7.8 amarilla
  // continua (parada prohibida) junto a accesos semaforizados.
  {data.roads.forEach((r,ri)=>{const total=(r.lf||0)+(r.lb||0);
    if(r.c!=='secondary'||total<4||r.roundabout||r.bridge)return;
    const h=Math.abs(Math.sin((ri+3)*67.3)*12543.2)%1;if(h>.30)return;
    const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),carW=total*laneW;
    for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<55)continue;
     const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,nx=-uz,nz=ux;
     for(const side of[-1,1]){const off=side*(carW/2-laneW);
      quad(A,B,off,.09,white,.00555);
      for(let d=18;d<L-10;d+=42){const cx=A[0]+ux*d+nx*side*(carW/2-laneW/2),cz=A[1]+uz*d+nz*side*(carW/2-laneW/2);
       poly([[cx+ux*2.2,cz+uz*2.2],[cx-ux*1.6+nx*1.0,cz-uz*1.6+nz*1.0],[cx-ux*1.6-nx*1.0,cz-uz*1.6-nz*1.0]],yellow,.0056);}
      sigCounts.busLaneM+=Math.round(L);
      (window.__citiZones=window.__citiZones||[]).push({x:A[0]+ux*8+nx*side*(carW/2-laneW/2),z:A[1]+uz*8+nz*side*(carW/2-laneW/2),fx:side>0?ux:-ux,fz:side>0?uz:-uz,type:'buslane',half:r.w/2,oneway:r.oneway,lf:r.lf,lb:r.lb,c:r.c,n:r.n||'',side});}}});}
  // Zona reservada de parada A/B (v5.13): borde amarillo + zigzag
  // M-7.9 y BUS en el suelo sobre el tramo de 20 m. En bahía de margen
  // la zona ocupa el margen; con ensanche mínimo se pinta la lengüeta
  // de asfalto nueva (<=0,85 m) con taper de entrada/salida; en carril
  // se marca el carril derecho. Clase C: sin pintura (revisar).
  {let painted=0;
   const busWord=(cx,cz,ux,uz,y)=>{const nx=-uz,nz=ux;
    // BUS con trazos simples, legible en el sentido de marcha
    const L={B:[[0,0],[0,1],[.62,1],[.62,.55],[0,.55],[.62,.55],[.62,0],[0,0]],
     U:[[0,1],[0,0],[.62,0],[.62,1]],S:[[ .62,1],[0,1],[0,.55],[.62,.55],[.62,0],[0,0]]};
    'BUS'.split('').forEach((ch,li)=>{const pts=L[ch],off0=-1.55+li*1.05;
     for(let i=0;i<pts.length-1;i++){
      const pa=[cx+nx*(off0+pts[i][0])*.95+ux*(pts[i][1]*2.4-1.2),
                cz+nz*(off0+pts[i][0])*.95+uz*(pts[i][1]*2.4-1.2)];
      const pb=[cx+nx*(off0+pts[i+1][0])*.95+ux*(pts[i+1][1]*2.4-1.2),
                cz+nz*(off0+pts[i+1][0])*.95+uz*(pts[i+1][1]*2.4-1.2)];
      bar(pa,pb,.10,yellow,y);}});};
   for(const st of busStops){if(st.cls==='C')continue;
    const r=data.roads[st.ri],dir=st.dir,n=[-dir[1],dir[0]];
    const total=(r.lf||0)+(r.lb||0),
     laneW=total?Math.min(Math.max(r.lane_w||3,3),r.w/total):3,
     carW=total*laneW;
    // Bordes laterales de la zona en coordenadas derecha de marcha:
    // interior = borde del carril, exterior = bordillo (+ensanche).
    const latIn=st.bay==='carril'?carW/2-laneW+.12:carW/2+.10;
    const latOut=st.bay==='carril'?carW/2-.12:r.w/2+st.widenM-.10;
    if(latOut-latIn<.7)continue;
    const P=(lon,lat)=>[st.qx+dir[0]*lon+n[0]*lat,
                        st.qz+dir[1]*lon+n[1]*lat];
    const y=.00562;
    if(st.widenM>0){ // lengüeta de asfalto del ensanche mínimo
     const asphalt=new THREE.Color(0x2e3438);
     poly([P(-14,r.w/2-.05),P(-10,r.w/2+st.widenM),P(10,r.w/2+st.widenM),
           P(14,r.w/2-.05)],asphalt,.00542);}
    bar(P(-10,latIn),P(10,latIn),.09,yellow,y);
    bar(P(-10,latOut),P(10,latOut),.09,yellow,y);
    bar(P(-10,latIn),P(-10,latOut),.09,yellow,y);
    bar(P(10,latIn),P(10,latOut),.09,yellow,y);
    let flip=1;
    for(let d=-10;d+2.5<=10;d+=2.5){
     bar(P(d,flip>0?latIn+.15:latOut-.15),
         P(d+2.5,flip>0?latOut-.15:latIn+.15),.08,yellow,y);flip*=-1;}
    const bc=P(0,(latIn+latOut)/2);
    busWord(bc[0],bc[1],dir[0],dir[1],y+.00003);
    painted++;}
   sigCounts.busStopZones=painted;}
  // Marcas horizontales de zona/lugar (v5.14): umbral de acceso,
  // zigzag amarillo donde no se para (escuela/salud/estación/mercado)
  // y chevrons de entrada; puertas de zona con banda de color.
  {let placeMarks=0,zigzags=0,gateMarks=0;
   const rules=(lifeData&&lifeData.signRules)||{};
   for(const pl of[...lifePlaces,...lifePortals]){
    if(!pl.access||pl.status==='revisar-acceso')continue;
    const r=data.roads[pl.access.ri];if(!r||r.roundabout)continue;
    const total=(r.lf||0)+(r.lb||0),laneW=total?Math.min(Math.max(r.lane_w||3,3),r.w/total):3,
     carW=Math.max(3,total*laneW),dir=pl.access.dir,n=[-dir[1],dir[0]],
     col=new THREE.Color(LIFE_COLORS[pl.type]||0xffffff),y=.00566;
    const P=(lon,lat)=>[pl.access.x+dir[0]*lon+n[0]*lat,
                         pl.access.z+dir[1]*lon+n[1]*lat];
    bar(P(0,-carW/2+.15),P(0,carW/2-.15),.22,col,y);placeMarks++;
    const hz=(rules[pl.type]||{}).horizontal||[];
    if(hz.includes('zigzag-amarillo-acceso')){
     const latIn=carW/2-1.15,latOut=carW/2-.18;let flip=1;
     for(let d=-9;d+2.25<=9;d+=2.25){
      bar(P(d,flip>0?latIn:latOut),P(d+2.25,flip>0?latOut:latIn),.09,yellow,y);
      flip*=-1;}zigzags++;}
    if(hz.includes('chevrons'))for(const lon of[-5,5]){
     poly([P(lon+1.4,0),P(lon-.8,1.0),P(lon-.8,-1.0)],col,y+.00002);}}
   for(const g of lifeGateways){
    const r=data.roads[g.ri];if(!r)continue;
    const total=(r.lf||0)+(r.lb||0),laneW=total?Math.min(Math.max(r.lane_w||3,3),r.w/total):3,
     carW=Math.max(3,total*laneW),dir=g.dir,n=[-dir[1],dir[0]],
     col=new THREE.Color(g.zone.speed_kmh<=20?0xd92323:0x18c8b9),y=.00564;
    const P=(lon,lat)=>[g.x+dir[0]*lon+n[0]*lat,g.z+dir[1]*lon+n[1]*lat];
    bar(P(2,-carW/2+.15),P(2,carW/2-.15),.26,col,y);
    poly([P(5.2,0),P(3.2,1.1),P(3.2,-1.1)],col,y+.00002);gateMarks++;}
   sigCounts.lifePlaceMarks=placeMarks;sigCounts.lifeZigzags=zigzags;
   sigCounts.lifeGatewayMarks=gateMarks;}
  // Cebras en pasos OSM: franjas dentro de la calzada, no sobre vías de servicio
  for(const sg of (data.signs||[]).filter(x=>x.k==='crossing')){
   let best=null,bd=1e9;for(const r of data.roads)for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;let t=((sg.x-a[0])*dx+(sg.z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));const d=Math.hypot(sg.x-(a[0]+dx*t),sg.z-(a[1]+dz*t));if(d<bd){bd=d;best={a,b,r};}}
   if(!best||bd>18||best.r.c==='service')continue;
   const dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
   const total=(best.r.lf||0)+(best.r.lb||0),carW=Math.min(best.r.w,total*Math.max(best.r.lane_w||3,3));
   for(let off=-carW/2+.65;off<carW/2-.35;off+=1.3)
    quad([sg.x-ux*1.35,sg.z-uz*1.35],[sg.x+ux*1.35,sg.z+uz*1.35],off,.30,white,.0055);}
  layers.senalizacion.add(new THREE.Mesh(merged(pos,col),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})));
  {const spots=window.__citiParking||[],pal=[0xb8bcc2,0x3a4a63,0x7a2020,0xe8e6df,0x2e5e4e,0x22252b,0x8a6d3b,0x5b7fa6];
   const body=new THREE.InstancedMesh(new THREE.BoxGeometry(.018,.0055,.045),new THREE.MeshLambertMaterial({color:0xffffff}),Math.max(1,spots.length));
   const cab=new THREE.InstancedMesh(new THREE.BoxGeometry(.016,.0045,.023),new THREE.MeshLambertMaterial({color:0x1c2733}),Math.max(1,spots.length));
   const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=new THREE.Vector3(1,1,1),col=new THREE.Color();
   spots.forEach((sp,i)=>{const y=groundY(sp.x,sp.z)+.004,yaw=Math.atan2(sp.ux,sp.uz);
    q.setFromEuler(e.set(0,yaw,0));
    const sc=sp.kind==='van'?new THREE.Vector3(1.15,1.7,1.55):sp.kind==='moto'?new THREE.Vector3(.45,.75,.48):one;
    m.compose(new THREE.Vector3(sp.x*S,y+.0032*sc.y,sp.z*S),q,sc);body.setMatrixAt(i,m);
    body.setColorAt(i,col.setHex(pal[Math.floor(sp.hash*pal.length)%pal.length]));
    m.compose(new THREE.Vector3(sp.x*S,y+.0078*sc.y,sp.z*S),q,sc);cab.setMatrixAt(i,m);});
   body.instanceMatrix.needsUpdate=true;cab.instanceMatrix.needsUpdate=true;
   if(body.instanceColor)body.instanceColor.needsUpdate=true;
   layers.senalizacion.add(body);layers.senalizacion.add(cab);}
  // Marquesinas solo donde OSM dice shelter=yes y la acera dibujada
  // da >=1,8 m (clase A/B): techo fino + 2 postes en la acera, sin
  // invadir la zona reservada ni tapar el poste S-19.
  {const sh=busStops.filter(x=>x.marquesina);
   if(sh.length){
    const roof=new THREE.InstancedMesh(
     new THREE.BoxGeometry(.042,.0016,.016),
     new THREE.MeshLambertMaterial({color:0x1f6f5b}),sh.length);
    const post=new THREE.InstancedMesh(
     new THREE.CylinderGeometry(.00045,.00045,.024,6),
     new THREE.MeshLambertMaterial({color:0x39434c}),sh.length*2);
    const m=new THREE.Matrix4(),q=new THREE.Quaternion(),
     e=new THREE.Euler(),one=new THREE.Vector3(1,1,1);
    sh.forEach((st,i)=>{const r=data.roads[st.ri];
     const n=[-st.dir[1],st.dir[0]],lat=r.w/2+1.05;
     const cx=st.qx+n[0]*lat,cz=st.qz+n[1]*lat;
     const y=groundY(cx,cz)+.0055,yaw=Math.atan2(st.dir[0],st.dir[1]);
     q.setFromEuler(e.set(0,yaw,0));
     m.compose(new THREE.Vector3(cx*S,y+.024,cz*S),q,one);
     roof.setMatrixAt(i,m);
     [-1.7,1.7].forEach((d,k)=>{
      m.compose(new THREE.Vector3((cx+st.dir[0]*d)*S,y+.012,
       (cz+st.dir[1]*d)*S),q,one);
      post.setMatrixAt(i*2+k,m);});});
    roof.instanceMatrix.needsUpdate=true;
    post.instanceMatrix.needsUpdate=true;
    layers.senalizacion.add(roof);layers.senalizacion.add(post);}}}
 await bootStage(82,'Señales verticales…');
 // Vertical reglamentaria básica a escala real (v3.3):
 // - STOP octogonal y ceda triangular invertido en puntos OSM (18+6),
 //   orientados al conductor que se aproxima, poste en acera derecha.
 // - Límite de velocidad derivado (inferido) donde cambia el maxspeed
 //   entre tramos conectados: disco blanco, anillo rojo y número.
 // - Sentido prohibido derivado (inferido) en la salida de vías de
 //   sentido único que desembocan en cruce: disco rojo con banda.
 // Todo instanciado: 1 draw call por tipo de señal.
 {let segGridV=null;
  const nearestRoad=(x,z)=>{ // rejilla: solo segmentos a <=30 m del punto
   if(!segGridV){segGridV=new Map();
    for(const r of data.roads)for(let k=0;k<r.pts.length-1;k++){
     const a=r.pts[k],b=r.pts[k+1],sg={r,a,b};
     for(let gx=Math.floor((Math.min(a[0],b[0])-30)/50);gx<=Math.floor((Math.max(a[0],b[0])+30)/50);gx++)
      for(let gz=Math.floor((Math.min(a[1],b[1])-30)/50);gz<=Math.floor((Math.max(a[1],b[1])+30)/50);gz++){
       const key=gx+','+gz;if(!segGridV.has(key))segGridV.set(key,[]);
       segGridV.get(key).push(sg);}}}
   let best=null,bd=1e9;
   for(const{r,a,b}of(segGridV.get(Math.floor(x/50)+','+Math.floor(z/50))||[])) {
    const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;
    let t=((x-a[0])*dx+(z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
    const qx=a[0]+dx*t,qz=a[1]+dz*t,d=Math.hypot(x-qx,z-qz);
    if(d<bd){bd=d;best={r,qx,qz,t,ux:dx/Math.sqrt(L2),uz:dz/Math.sqrt(L2)};}}
   return {best,bd};};
  const approachDir=(best)=>{const r=best.r;
   let fwd=r.oneway===1?true:(r.oneway===-1?false:best.t>=.5);
   if(!legalDir(r,fwd))fwd=!fwd;
   return fwd?[best.ux,best.uz]:[-best.ux,-best.uz];};
  const poleSide=(x,z,best,dir)=>{ // acera derecha del que se aproxima
   const nx=-dir[1],nz=dir[0],lat=best.r.w/2+.65;
   return [best.qx+nx*lat,best.qz+nz*lat];};
  const items={stop:[],give_way:[],speed:[],noentry:[],giratorio:[],mandatory:[],onlydirs:[],noturn:[],crosswalk:[],bus:[],living:[],deadend:[],onewayinfo:[],rbwarn:[],pedwarn:[],twoway:[],priorityRoad:[],endPriority:[],intPriority:[],intRight:[],signalWarn:[],curve:[],advised:[],slope:[],narrow:[],noOvertake:[],endSpeed:[],endLiving:[],parking:[],loading:[],blueZone:[],endBlue:[],noStop:[],noPark:[],busLane:[],bikeLane:[],motoPark:[],extra:[]};
  for(const sg of (data.signs||[]).filter(x=>['stop','give_way'].includes(x.k))){
   const {best,bd}=nearestRoad(sg.x,sg.z);if(!best||bd>25)continue;
   const dir=approachDir(best),[bx,bz]=poleSide(sg.x,sg.z,best,dir);
   items[sg.k].push({x:bx,z:bz,fx:-dir[0],fz:-dir[1],back:1});}
  // Extremos compartidos -> cambios de límite y salidas de sentido único
  const ends=new Map();
  data.roads.forEach((r,ri)=>{if(r.pts.length<2)return;
   [[r.pts[0],0],[r.pts[r.pts.length-1],1]].forEach(([pt,end])=>{
    const k=pt[0]+','+pt[1];if(!ends.has(k))ends.set(k,[]);
    ends.get(k).push({ri,end,pt});});});
  const seenSpeed=[],seenNo=[];
  const far=(list,x,z,d)=>list.every(q=>Math.hypot(q[0]-x,q[1]-z)>=d);
  for(const es of ends.values()){
   if(es.length<2)continue;
   for(const {ri,end,pt} of es){const r=data.roads[ri];
    const a=r.pts[end===0?0:r.pts.length-2],b=r.pts[end===0?1:r.pts.length-1];
    const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
    // Límite al entrar en un tramo con maxspeed distinto del vecino
    if(r.maxspeed&&legalDir(r,end===0)&&
       es.some(o=>o.ri!==ri&&data.roads[o.ri].maxspeed&&data.roads[o.ri].maxspeed!==r.maxspeed)){
     const dir=end===0?[ux,uz]:[-ux,-uz];
     const px=pt[0]+dir[0]*6-dir[1]*(r.w/2+.65),pz=pt[1]+dir[1]*6+dir[0]*(r.w/2+.65);
     if(far(seenSpeed,px,pz,28)){seenSpeed.push([px,pz]);
      items.speed.push({x:px,z:pz,fx:-dir[0],fz:-dir[1],v:r.maxspeed,back:-1});}}
    // Sentido prohibido en la salida de sentido único hacia un cruce
    if(r.oneway&&!r.roundabout&&r.c!=='service'&&es.length>=3&&
       ((r.oneway===1&&end===1)||(r.oneway===-1&&end===0))){
     const dir=r.oneway===1?[ux,uz]:[-ux,-uz]; // marcha legal saliendo
     const px=pt[0]+dir[1]*(r.w/2+.65),pz=pt[1]-dir[0]*(r.w/2+.65); // derecha del que entraría mal
     if(far(seenNo,px,pz,30)){seenNo.push([px,pz]);
      items.noentry.push({x:px,z:pz,fx:dir[0],fz:dir[1],back:-1});}}
   }}

  // ===== Vertical aprovechable del catálogo DGT (v3.8) =====
  // Estudio: el catálogo oficial (RD 465/2025, anexo I) tiene cientos de
  // variantes P/R/S; en este mapa urbano solo se coloca lo que el dato
  // sostiene sin inventar: OSM real (pasos, paradas bus, stop/ceda) o
  // derivado por regla de la red legal (sentidos/carriles/velocidad),
  // marcado inferido en el informe. Nada de parking, servicios, escolar
  // ni restricciones de masa/giro sin dato: eso sería inventar.
  // Varias señales compatibles comparten poste (ver agrupación abajo):
  // p. ej. R-1 ceda + R-402 giratorio en la entrada de glorieta, o
  // R-400/R-403/R-302/R-303 + R-301 en una intersección.
  const vCounts={rbYield:0,rbGiratorio:0,mandatory:0,onlyDirs:0,noTurn:0,
   crosswalk:0,bus:0,living:0,deadEnd:0,onewayInfo:0,rbWarn:0,pedWarn:0,twoWay:0,priorityRoad:0,endPriority:0,intPriority:0,intRight:0,signalWarn:0,curve:0,advised:0,slope:0,narrow:0,noOvertake:0,endSpeed:0,endLiving:0,parking:0,loading:0,blueZone:0,endBlue:0,noStop:0,noPark:0,busLane:0,bikeLane:0,motoPark:0};
  const major=r=>['secondary','tertiary'].includes(r.c);
  const rightOf=dir=>[-dir[1],dir[0]]; // derecha del conductor (z sur+)
  const addSign=(list,it,minD=0)=>{
   if(minD&&list.some(q=>q.v===it.v&&Math.hypot(q.x-it.x,q.z-it.z)<minD))return false;
   list.push(it);return true;};
  const roadLen=r=>{let L=0;for(let i=1;i<r.pts.length;i++)
   L+=Math.hypot(r.pts[i][0]-r.pts[i-1][0],r.pts[i][1]-r.pts[i-1][1]);return L;};
  // Punto a `dist` metros desde un extremo de la vía, con dirección de
  // entrada (end=0: se entra avanzando; end=1: se entra retrocediendo).
  const fromEnd=(r,end,dist)=>{
   const pts=end===0?r.pts:[...r.pts].reverse();let d=dist;
   for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],
    L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;
    if(d<=L)return{pt:[a[0]+(b[0]-a[0])*d/L,a[1]+(b[1]-a[1])*d/L],
     dir:[(b[0]-a[0])/L,(b[1]-a[1])/L]};
    d-=L;}
   const a=pts[pts.length-2]||pts[0],b=pts[pts.length-1],
    L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
   return{pt:b,dir:[(b[0]-a[0])/L,(b[1]-a[1])/L]};};
  const poleAt=(pt,dir,lat)=>{const n=rightOf(dir);
   return[pt[0]+n[0]*lat,pt[1]+n[1]*lat];};
  const nearKind=(x,z,kinds,rad)=>(data.signs||[]).some(sg=>
   kinds.includes(sg.k)&&Math.hypot(sg.x-x,sg.z-z)<=rad);
  // --- Glorietas: R-402 en toda entrada + R-1 donde no manda semáforo
  // ni stop/ceda OSM (48 de 59 entradas en la auditoría v3.5), mismo
  // poste. P-4 de aviso a ~38 m solo en accesos de avenida.
  {const rbNodes=new Set();
   for(const r of data.roads)if(r.roundabout)
    for(const pt of r.pts)rbNodes.add(pt[0]+','+pt[1]);
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    for(const end of[0,1]){const node=end===0?r.pts[0]:r.pts[r.pts.length-1];
     if(!rbNodes.has(node[0]+','+node[1]))continue;
     const lanes=legalLanes(r,end===1);if(!lanes)continue;
     // Dirección de aproximación: hacia el nodo del anillo.
     const a=end===1?r.pts[r.pts.length-2]:r.pts[1],b=node,
      L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dir=[(b[0]-a[0])/L,(b[1]-a[1])/L];
     const back=[node[0]-dir[0]*5.5,node[1]-dir[1]*5.5];
     const[px,pz]=poleAt(back,dir,r.w/2+.65);
     const base={x:px,z:pz,fx:-dir[0],fz:-dir[1],back:1};
     if(addSign(items.giratorio,{...base,v:'R-402',prio:1},14))vCounts.rbGiratorio++;
     if(!nearKind(node[0],node[1],['traffic_signals','stop','give_way'],25))
      if(addSign(items.give_way,{...base,v:'R-1-gl',prio:0},14))vCounts.rbYield++;
     if(roadLen(r)>48){
      const w=fromEnd(r,end===1?0:1,roadLen(r)-38);
      const[wx,wz]=poleAt(w.pt,dir,r.w/2+.65);
      if(addSign(items.rbwarn,{x:wx,z:wz,fx:-dir[0],fz:-dir[1],v:'P-4',prio:3,back:1},26))
       vCounts.rbWarn++;}}});}
  // --- Intersecciones: dirección obligatoria / únicas direcciones /
  // giro prohibido derivados del grafo legal (sentidos OSM). Solo donde
  // el dato decide: única salida legal en giro (R-400), dos salidas con
  // una tercera geométrica ilegal en avenida (R-403), o giro ilegal con
  // alternativas en avenida (R-302/R-303). Sin saturar: en residencial
  // solo el giro único no evidente.
  {const out=new Map(),inc=new Map(),geom=new Map();
   const push=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
   data.roads.forEach((r,ri)=>{for(let i=0;i<r.pts.length-1;i++){
    const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(L<.5)continue;const u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    push(geom,a[0]+','+a[1],{ri,i,u});push(geom,b[0]+','+b[1],{ri,i,u:[-u[0],-u[1]]});
    if(legalDir(r,true)){push(out,a[0]+','+a[1],{ri,i,u});push(inc,b[0]+','+b[1],{ri,i,u});}
    if(legalDir(r,false)){push(out,b[0]+','+b[1],{ri,i,u:[-u[0],-u[1]]});
     push(inc,a[0]+','+a[1],{ri,i,u:[-u[0],-u[1]]});}}});
   const turnDeg=(u,v)=>Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])*180/Math.PI;
   const kindOf=a=>Math.abs(a)<35?'straight':(a<-35?'left':'right');
   for(const[nodeKey,ins]of inc){
    const arms=geom.get(nodeKey)||[];if(arms.length<3)continue;
    const node=nodeKey.split(',').map(Number);
    for(const e of ins){const r=data.roads[e.ri];
     if(r.roundabout||r.c==='service')continue;
     const outs=[];
     for(const o of(out.get(nodeKey)||[])){
      if(o.ri===e.ri&&o.i===e.i)continue; // cambio de sentido no cuenta
      if(data.roads[o.ri].roundabout)continue;
      if(!outs.some(q=>Math.abs(turnDeg(o.u,q.u))<12))outs.push(o);}
     if(!outs.length)continue;
     const legal=outs.map(o=>kindOf(turnDeg(e.u,o.u)));
     const illegal=[];
     for(const g of arms){if(g.ri===e.ri&&g.i===e.i)continue;
      if(data.roads[g.ri].roundabout)continue;
      if(outs.some(o=>Math.abs(turnDeg(g.u,o.u))<12))continue;
      const a=turnDeg(e.u,g.u);if(Math.abs(a)>150)continue;
      const k=kindOf(a);if(!illegal.includes(k))illegal.push(k);}
     const back=[node[0]-e.u[0]*7.5,node[1]-e.u[1]*7.5];
     const[px,pz]=poleAt(back,e.u,r.w/2+.65);
     const base={x:px,z:pz,fx:-e.u[0],fz:-e.u[1],back:1};
     if(outs.length===1&&(legal[0]!=='straight'||illegal.length)){
      if(addSign(items.mandatory,{...base,v:legal[0],prio:1},major(r)?25:105))vCounts.mandatory++;
     }else if(outs.length===2&&illegal.length&&!legal.includes('straight')){
      const v=[...new Set(legal)].sort().join('+');
      if(addSign(items.onlydirs,{...base,v,prio:1},major(r)?22:40))vCounts.onlyDirs++;
     }else if(outs.length>=2){
      for(const k of illegal){if(k==='straight')continue;
       if(addSign(items.noturn,{...base,v:k,prio:1},major(r)?22:125))vCounts.noTurn++;}
     }}}}
  // --- Paso de peatones S-13: pasos OSM sin semáforo en avenida
  // (secundaria/terciaria). Los 1.278 sin semáforo en residencial se
  // quedan para una fase por zona: ponerlos todos saturaría el mapa.
  // Una cara por sentido legal, en el mismo poste. P-20a de aviso a
  // 30 m solo en secundaria sin semáforo.
  {const seen=[];
   for(const sg of(data.signs||[]).filter(x=>x.k==='crossing')){
    const{best,bd}=nearestRoad(sg.x,sg.z);
    if(!best||bd>18||best.r.c==='service'||best.r.c==='living_street')continue;
    if(seen.some(q=>Math.hypot(q[0]-sg.x,q[1]-sg.z)<(major(best.r)?12:105)))continue;
    if(nearKind(sg.x,sg.z,['traffic_signals'],35))continue;
    seen.push([sg.x,sg.z]);const r=best.r;
    for(const fwd of[true,false]){
     if(!legalDir(r,fwd))continue;
     const dir=fwd?[best.ux,best.uz]:[-best.ux,-best.uz];
     const[px,pz]=poleAt([sg.x,sg.z],dir,r.w/2+.65);
     if(addSign(items.crosswalk,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'S-13',prio:4,back:1},0))
      vCounts.crosswalk++;
     if(best.r.c==='secondary'){
      const ax=sg.x-dir[0]*(r.c==='secondary'?30:24),az=sg.z-dir[1]*(r.c==='secondary'?30:24);
      const nb=nearestRoad(ax,az);
      if(nb.best&&nb.best.r===r&&nb.bd<r.w/2+4){
       const[wx,wz]=poleAt([ax,az],dir,r.w/2+.65);
       if(addSign(items.pedwarn,{x:wx,z:wz,fx:-dir[0],fz:-dir[1],v:'P-20a',prio:3,back:1},r.c==='secondary'?25:55))
        vCounts.pedWarn++;}}}}}
  // --- Parada de autobús S-19 desde el registro de paradas (v5.13):
  // poste en la acera del lado OSM, cara al sentido servido. La
  // deduplicación ya no se come la pareja de sentidos opuestos: solo
  // fusiona postes del mismo sentido a <6 m. Las 2 paradas a >25 m de
  // la calle quedan en el registro como C sin poste inventado.
  for(const st of busStops){
   if(st.distRoad>25)continue;
   const dup=items.bus.some(q=>Math.hypot(q.x-st.poleX,q.z-st.poleZ)<6&&
    q.fx*(-st.dir[0])+q.fz*(-st.dir[1])>.9);
   if(dup)continue;
   items.bus.push({x:st.poleX,z:st.poleZ,fx:-st.dir[0],fz:-st.dir[1],
    v:'S-19',prio:4,back:1,stopCls:st.cls,stopName:st.name,
    stopLines:st.lines});
   vCounts.bus++;}
  // --- Zona de coexistencia S-47, calzada sin salida S-15a, sentido
  // único S-11 y circulación en dos sentidos P-25: derivados de clase
  // de vía y sentidos, con separación mínima para no saturar.
  for(const es of ends.values()){
   if(es.length<2)continue;
   for(const{ri,end,pt}of es){const r=data.roads[ri];
    const entering=legalDir(r,end===0);if(!entering)continue;
    const w=fromEnd(r,end,6),dir=w.dir;
    const[px,pz]=poleAt(w.pt,dir,r.w/2+.65);
    const base={x:px,z:pz,fx:-dir[0],fz:-dir[1],back:1};
    if(r.c==='living_street'&&es.some(o=>o.ri!==ri&&data.roads[o.ri].c!=='living_street'))
     if(addSign(items.living,{...base,v:'S-47',prio:4},25))vCounts.living++;
    if(r.oneway&&r.c!=='service'&&es.some(o=>o.ri!==ri&&!data.roads[o.ri].oneway)){
     const lanes=Math.min(3,(r.lf||0)+(r.lb||0));
     if(addSign(items.onewayinfo,{...base,v:'S-11-'+lanes,prio:4},major(r)?60:185))vCounts.onewayInfo++;}}}
  {const endCount=new Map();
   for(const[pt,es]of ends)endCount.set(pt,es.length);
   data.roads.forEach(r=>{
    if(r.c==='service'||r.roundabout)return;
    for(const end of[0,1]){
     const deadPt=end===0?r.pts[0]:r.pts[r.pts.length-1];
     const entryPt=end===0?r.pts[r.pts.length-1]:r.pts[0];
     if(endCount.get(deadPt[0]+','+deadPt[1])!==1)continue;
     if((endCount.get(entryPt[0]+','+entryPt[1])||0)<2)continue;
     if(roadLen(r)<28)continue;
     // Se entra desde entryPt: si el fondo está al final, avance lf.
     if(!legalDir(r,end===0))continue;
     const w=fromEnd(r,end===1?0:1,6),dir=w.dir;
     const[px,pz]=poleAt(w.pt,dir,r.w/2+.65);
     if(addSign(items.deadend,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'S-15a',prio:4,back:1},25))
      vCounts.deadEnd++;}});
   // P-25: al salir de un sentido único de avenida hacia vía de doble
   // sentido, aviso antes del cruce.
   for(const es of ends.values()){if(es.length<2)continue;
    for(const{ri,end,pt}of es){const r=data.roads[ri];
     if(!r.oneway||r.c==='service')continue;
     const exiting=(r.oneway===1&&end===1)||(r.oneway===-1&&end===0);
     if(!exiting)continue;
     if(!es.some(o=>o.ri!==ri&&!data.roads[o.ri].oneway&&data.roads[o.ri].c!=='service'))continue;
     const w=fromEnd(r,end===1?0:1,Math.max(6,roadLen(r)-22)),dir=w.dir;
     const[px,pz]=poleAt(w.pt,dir,r.w/2+.65);
     if(addSign(items.twoway,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'P-25',prio:3,back:1},major(r)?60:185))
      vCounts.twoWay++;}}}

  // ===== Más vida urbana v3.9: saturación moderada, solo red/geometría =====
  {for(const es of ends.values()){if(es.length<2)continue;
    for(const{ri,end,pt}of es){const r=data.roads[ri];if(r.roundabout||r.c==='service')continue;
     const entering=legalDir(r,end===0),exiting=legalDir(r,end===1);
     const hasMinor=es.some(o=>o.ri!==ri&&!major(data.roads[o.ri])&&data.roads[o.ri].c!=='service');
     const hasMajor=es.some(o=>o.ri!==ri&&major(data.roads[o.ri]));
     const regulated=nearKind(pt[0],pt[1],['traffic_signals','stop','give_way'],28);
     const put=(list,code,prio,w,minD,key)=>{const[px,pz]=poleAt(w.pt,w.dir,r.w/2+.65);
      if(addSign(list,{x:px,z:pz,fx:-w.dir[0],fz:-w.dir[1],v:code,prio,back:1},minD))vCounts[key]++;};
     if(entering&&major(r)&&hasMinor&&!regulated)put(items.priorityRoad,'R-3',0,fromEnd(r,end,8),95,'priorityRoad');
     if(exiting&&major(r)&&hasMinor&&!regulated&&roadLen(r)>70)put(items.intPriority,'P-1',3,fromEnd(r,end===0?0:1,Math.max(8,roadLen(r)-34)),95,'intPriority');
     if(exiting&&major(r)&&!hasMajor&&es.some(o=>o.ri!==ri&&!data.roads[o.ri].roundabout))put(items.endPriority,'R-4',0,fromEnd(r,end===0?0:1,Math.max(8,roadLen(r)-10)),110,'endPriority');
     if(exiting&&!major(r)&&!hasMajor&&es.length>=4&&!regulated&&roadLen(r)>55)put(items.intRight,'P-2',3,fromEnd(r,end===0?0:1,Math.max(8,roadLen(r)-26)),135,'intRight');
     if(exiting&&r.c==='living_street'&&es.some(o=>o.ri!==ri&&data.roads[o.ri].c!=='living_street'))put(items.endLiving,'S-48',4,fromEnd(r,end===0?0:1,Math.max(6,roadLen(r)-7)),25,'endLiving');
     if(entering&&!r.maxspeed&&es.some(o=>o.ri!==ri&&data.roads[o.ri].maxspeed&&data.roads[o.ri].maxspeed<=30))put(items.endSpeed,'R-501',2,fromEnd(r,end,7),55,'endSpeed');}}}
  {for(const sg of(data.signs||[]).filter(x=>x.k==='traffic_signals')){
    const{best,bd}=nearestRoad(sg.x,sg.z);if(!best||bd>25||!major(best.r))continue;
    const dir=approachDir(best),back=[best.qx-dir[0]*38,best.qz-dir[1]*38];
    const nb=nearestRoad(back[0],back[1]);if(!nb.best||nb.best.r!==best.r)continue;
    const[px,pz]=poleAt(back,dir,best.r.w/2+.65);
    if(addSign(items.signalWarn,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'P-3',prio:3,back:1},75))vCounts.signalWarn++;}}
  {const sharp=[];
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    for(let i=1;i<r.pts.length-1;i++){const a=r.pts[i-1],b=r.pts[i],c=r.pts[i+1];
     const u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],lu=Math.hypot(...u),lv=Math.hypot(...v);
     if(lu<16||lv<16)continue;const uu=[u[0]/lu,u[1]/lu],vv=[v[0]/lv,v[1]/lv];
     const ang=Math.atan2(uu[0]*vv[1]-uu[1]*vv[0],uu[0]*vv[0]+uu[1]*vv[1])*180/Math.PI;
     if(Math.abs(ang)>=38)sharp.push({r,b,uu,ang});}});
   for(const sh of sharp){const r=sh.r,multi=sharp.some(o=>o!==sh&&o.r===r&&Math.hypot(o.b[0]-sh.b[0],o.b[1]-sh.b[1])<95);
    for(const fwd of[true,false]){if(!legalDir(r,fwd))continue;
     const dir=fwd?sh.uu:[-sh.uu[0],-sh.uu[1]],turn=fwd?sh.ang:-sh.ang,side=turn>0?'right':'left';
     const back=[sh.b[0]-dir[0]*27,sh.b[1]-dir[1]*27],nb=nearestRoad(back[0],back[1]);
     if(!nb.best||nb.best.r!==r||nb.bd>r.w/2+5)continue;
     const[px,pz]=poleAt(back,dir,r.w/2+.65),base={x:px,z:pz,fx:-dir[0],fz:-dir[1],back:1};
     const code=(multi?'P-14':'P-13')+(side==='right'?'a':'b');
     if(addSign(items.curve,{...base,v:code+'-'+side,prio:3},72)){vCounts.curve++;
      if(addSign(items.advised,{...base,v:'S-7-'+(Math.abs(sh.ang)>=62?20:30),prio:4},0))vCounts.advised++;
      if((r.shared||(r.lf&&r.lb))&&(r.lf+r.lb)<=2&&addSign(items.noOvertake,{...base,v:'R-305',prio:1},0))vCounts.noOvertake++;}}}}
  {data.roads.forEach(r=>{if(r.roundabout||r.c==='service'||roadLen(r)<55)return;
    for(const end of[0,1]){const entering=legalDir(r,end===0);if(!entering)continue;
     const a=fromEnd(r,end,4),b=fromEnd(r,end,Math.min(roadLen(r)-4,64));
     const dist=Math.hypot(b.pt[0]-a.pt[0],b.pt[1]-a.pt[1]);if(dist<35)continue;
     const grade=(groundY(b.pt[0],b.pt[1])-groundY(a.pt[0],a.pt[1]))/(EXAG*S)/dist*100;
     if(Math.abs(grade)<9)continue;const[px,pz]=poleAt(a.pt,a.dir,r.w/2+.65);
     const code=(grade>0?'P-16b':'P-16a')+'-'+Math.min(18,Math.round(Math.abs(grade)));
     if(addSign(items.slope,{x:px,z:pz,fx:-a.dir[0],fz:-a.dir[1],v:code,prio:3,back:1},205))vCounts.slope++;}});
   for(const es of ends.values()){if(es.length<2)continue;const maxW=Math.max(...es.map(o=>data.roads[o.ri].w));
    for(const{ri,end,pt}of es){const r=data.roads[ri];if(r.roundabout||r.c==='service')continue;
     const entering=legalDir(r,end===0);if(!entering)continue;
     if(!(r.w<=maxW-2&&r.w<=maxW*.74)&&!(r.bridge&&r.w<6.4))continue;
     const w=fromEnd(r,end,5),back=[pt[0]-w.dir[0]*24,pt[1]-w.dir[1]*24],nb=nearestRoad(back[0],back[1]);
     if(!nb.best||nb.bd>nb.best.r.w/2+5)continue;const[px,pz]=poleAt(back,w.dir,nb.best.r.w/2+.65);
     if(addSign(items.narrow,{x:px,z:pz,fx:-w.dir[0],fz:-w.dir[1],v:'P-17',prio:3,back:1},65))vCounts.narrow++;}}}
  // S-17 estacionamiento: solo donde la envolvente OSM deja banda lateral
  // fuera de los carriles de circulación (no se estrecha ningún carril).
  {const seenP=[];
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service'||r.c==='living_street'||r.bridge)return;
    const lanes=(r.lf||0)+(r.lb||0);if(!lanes)return;
    const carW=lanes*Math.max(r.lane_w||3,3),margin=(r.w-carW)/2;
    if(margin<1.85||roadLen(r)<55)return; // banda >=1,85 m por lado
    for(let d=28;d<roadLen(r)-18;d+=150){const w=fromEnd(r,0,d);
     if(nearKind(w.pt[0],w.pt[1],['traffic_signals','crossing','bus_stop'],20))continue;
     const dir=legalDir(r,true)?w.dir:[-w.dir[0],-w.dir[1]];
     const[px,pz]=poleAt(w.pt,dir,r.w/2+.65);
     if(seenP.some(q=>Math.hypot(q[0]-px,q[1]-pz)<145))continue;seenP.push([px,pz]);
     if(addSign(items.parking,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'S-17',prio:4,back:1},0))vCounts.parking++;}});}

  // Zonas del suelo -> vertical: R-308+panel carga, R-309/R-504 zona
  // azul, S-51a carril bus, R-407a ciclos, S-17 motos. Inferido.
  {const seenZ=[];
   for(const zn of(window.__citiZones||[])){
    const key=zn.type;if(seenZ.some(q=>q[2]===key&&Math.hypot(q[0]-zn.x,q[1]-zn.z)<(key==='buslane'?120:135)))continue;
    seenZ.push([zn.x,zn.z,key]);
    const n=rightOf([zn.fx,zn.fz]),px=zn.x+n[0]*(zn.half+.65),pz=zn.z+n[1]*(zn.half+.65);
    const base={x:px,z:pz,fx:-zn.fx,fz:-zn.fz,back:1};
    if(key==='loading'&&addSign(items.loading,{...base,v:'R-308-CYD',prio:1},0))vCounts.loading++;
    if(key==='blue'&&addSign(items.blueZone,{...base,v:'R-309',prio:2},0)){vCounts.blueZone++;
      const eb={x:zn.ex+n[0]*(zn.half+.65),z:zn.ez+n[1]*(zn.half+.65),fx:-zn.fx,fz:-zn.fz,back:1};
      if(addSign(items.endBlue,{...eb,v:'R-504',prio:2},0))vCounts.endBlue++;}
    if(key==='buslane'&&addSign(items.busLane,{...base,v:'S-51a',prio:4},0))vCounts.busLane++;
    if(key==='bike'&&addSign(items.bikeLane,{...base,v:'R-407a',prio:1},0))vCounts.bikeLane++;
    if(key==='moto'&&addSign(items.motoPark,{...base,v:'S-17-MOTO',prio:4},0))vCounts.motoPark++;}}
  // R-307 parada prohibida en accesos semaforizados de avenida y
  // R-308 estacionamiento prohibido en calles estrechas sin margen.
  {for(const sg of(data.signs||[]).filter(x=>x.k==='traffic_signals')){
    const{best,bd}=nearestRoad(sg.x,sg.z);if(!best||bd>25||!major(best.r))continue;
    const dir=approachDir(best),back=[best.qx-dir[0]*16,best.qz-dir[1]*16];
    const[px,pz]=poleAt(back,dir,best.r.w/2+.65);
    if(addSign(items.noStop,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'R-307',prio:1,back:1},95))vCounts.noStop++;}
   data.roads.forEach(r=>{const total=(r.lf||0)+(r.lb||0);
    if(!total||r.roundabout||r.bridge||['service','living_street'].includes(r.c))return;
    const carW=total*Math.max(r.lane_w||3,3);if((r.w-carW)/2>=1.85||roadLen(r)<70)return;
    const w=fromEnd(r,0,18),dir=r.lf?w.dir:[-w.dir[0],-w.dir[1]];
    const[px,pz]=poleAt(w.pt,dir,r.w/2+.65);
    if(addSign(items.noPark,{x:px,z:pz,fx:-dir[0],fz:-dir[1],v:'R-308',prio:1,back:1},230))vCounts.noPark++;});}
  // ===== v4.0: mínimo 60 códigos defendibles + salidas de glorieta =====
  // Samuel pidió 50-60 códigos, salidas 1ª/2ª/3ª y combos de hasta 3 por
  // poste para aprender señales. Todo lo nuevo sale de geometría/red OSM
  // (nombres, sentidos, carriles, puentes, agua, verde, zonas del suelo)
  // y queda marcado inferido en el informe: no es inventario real.
  const extraCounts={};
  const addExtra=(code,base,prio=4,label='',minD=70,opts={})=>{
   const it={...base,v:code,code,prio,label,back:base.back??1,...opts};
   if(minD&&items.extra.some(q=>q.code===code&&Math.hypot(q.x-it.x,q.z-it.z)<minD))return false;
   items.extra.push(it);extraCounts[code]=(extraCounts[code]||0)+1;return true;};
  const baseAt=(pt,dir,lat)=>{const[px,pz]=poleAt(pt,dir,lat);
   return{x:px,z:pz,fx:-dir[0],fz:-dir[1],back:1};};
  const onRoad=(r,end,dist,code,label,prio=4,minD=80)=>{
   if(roadLen(r)<dist+12)return false;const w=fromEnd(r,end,dist);
   return addExtra(code,baseAt(w.pt,w.dir,r.w/2+.65),prio,label,minD);};
  const beforeNode=(r,end,dist,code,label,prio=4,minD=80)=>{
   const L=roadLen(r);if(L<dist+14)return false;
   const w=fromEnd(r,end===1?0:1,L-dist);
   const node=end===1?r.pts[r.pts.length-1]:r.pts[0];
   const a=end===1?r.pts[r.pts.length-2]:r.pts[1];
   const dl=Math.hypot(node[0]-a[0],node[1]-a[1])||1;
   const dir=[(node[0]-a[0])/dl,(node[1]-a[1])/dl];
   return addExtra(code,baseAt(w.pt,dir,r.w/2+.65),prio,label,minD);};
  const shortName=n=>(n||'').replace(/^(Carrer|Calle|Avinguda|Avenida|Passeig|Paseo|Plaça|Plaza|Camí|Camino|Ronda|Travessera)\s+(de\s+la\s+|de\s+les\s+|de\s+l'|de\s+|d')?/i,'').slice(0,22);
  // --- Zonas de vida (v5.14): vertical específica por lugar y puerta
  // de zona, por el sistema de postes/combos existente (auditoría de
  // despeje incluida). Curado/inferido: avisa y enseña, no inventario.
  {let placeSigns=0,gateSigns=0;const rules=(lifeData&&lifeData.signRules)||{};
   for(const pl of[...lifePlaces,...lifePortals]){
    if(!pl.access||pl.status==='revisar-acceso')continue;
    const r=data.roads[pl.access.ri];if(!r||r.roundabout)continue;
    const dir=pl.access.dir,
     back=[pl.access.x-dir[0]*26,pl.access.z-dir[1]*26],
     base=baseAt(back,dir,r.w/2+.65),
     list=(rules[pl.type]||{}).vertical||[['P-20c','peatones'],['S-720','{name}']];
    list.slice(0,3).forEach(([code,label],i)=>{
     const lab=String(label).replace('{name}',shortName(pl.name)||pl.name.slice(0,22));
     if(addExtra(code,base,code.startsWith('R-')?1:code.startsWith('P-')?3:4,lab,0))placeSigns++;});}
   for(const g of lifeGateways){
    const r=data.roads[g.ri];if(!r)continue;
    const pt=[g.x+g.dir[0]*8,g.z+g.dir[1]*8],
     base=baseAt(pt,g.dir,r.w/2+.65);
    if(addExtra('S-700',base,4,shortName(g.zone.name)||g.zone.name.slice(0,22),0))gateSigns++;
    const code=g.zone.speed_kmh<=20?'S-47':'R-301',
     lab=g.zone.speed_kmh<=20?'20':String(g.zone.speed_kmh);
    if(addExtra(code,base,2,lab,0))gateSigns++;
    if(addExtra('P-20c',base,3,'peatones',0))gateSigns++;}
   window.__citiLifeSigns={placeSigns,gateSigns,
    total:placeSigns+gateSigns}; }
  // --- Glorietas: S-200 con salidas numeradas en orden antihorario y
  // nombres OSM, S-203 si hay 2+ carriles de entrada, R-401b junto a
  // ceda+giratorio (combo de 3), S-300/S-700 en cada salida.
  {const rbIdx=data.roads.map((r,i)=>r.roundabout?i:-1).filter(i=>i>=0);
   const parent=new Map(rbIdx.map(i=>[i,i]));
   const find=x=>parent.get(x)===x?x:(parent.set(x,find(parent.get(x))),parent.get(x));
   const owner=new Map();
   for(const ri of rbIdx)for(const pt of data.roads[ri].pts){const k=pt[0]+','+pt[1];
    if(owner.has(k)){const a=find(ri),b=find(owner.get(k));if(a!==b)parent.set(a,b);}
    else owner.set(k,ri);}
   const groups=new Map();
   for(const ri of rbIdx){const root=find(ri);
    if(!groups.has(root))groups.set(root,[]);groups.get(root).push(ri);}
   const rbNodes=new Set(owner.keys());
   for(const idx of groups.values()){
    const pts=[];for(const ri of idx)for(const pt of data.roads[ri].pts)pts.push(pt);
    const cx=pts.reduce((a,p)=>a+p[0],0)/pts.length,cz=pts.reduce((a,p)=>a+p[1],0)/pts.length;
    const arms=[];
    data.roads.forEach((r,ri)=>{if(r.roundabout||r.c==='service')return;
     for(const end of[0,1]){const node=end===0?r.pts[0]:r.pts[r.pts.length-1];
      if(!rbNodes.has(node[0]+','+node[1]))continue;
      // el brazo pertenece a esta glorieta si su nodo es de su grupo
      if(find(owner.get(node[0]+','+node[1]))!==find(idx[0]))continue;
      const a=end===1?r.pts[r.pts.length-2]:r.pts[1];
      const L=Math.hypot(node[0]-a[0],node[1]-a[1])||1;
      arms.push({r,ri,end,node,dirIn:[(node[0]-a[0])/L,(node[1]-a[1])/L],
       entry:legalLanes(r,end===1),exit:legalLanes(r,end===0),
       theta:Math.atan2(node[1]-cz,node[0]-cx),name:r.n||''});}});
    // deduplica brazos por vía+extremo
    const uniq=[...new Map(arms.map(a=>[a.ri+':'+a.end,a])).values()];
    for(const arm of uniq){
     const exits=uniq.filter(a=>a.exit>0).map(a=>{
       let delta=(arm.theta-a.theta)%(Math.PI*2);if(delta<0)delta+=Math.PI*2;
       if(delta<.12)delta+=Math.PI*2; // la propia entrada es la última
       return{...a,delta};}).sort((a,b)=>a.delta-b.delta)
      .map((a,i)=>({...a,num:i+1}));
     if(arm.entry>0&&exits.length){
      const label=exits.map(e=>e.num+'ª '+(shortName(e.name)||'salida')).join('|');
      beforeNode(arm.r,arm.end,58,'S-200',label,4,20);
      // Panel grande en la ISLETA central mirando a esta entrada: se lee
      // la salida sin buscar el poste, bajo (centro 1,45 m) y dentro de
      // la isleta (62 % del radio, centro 1,45 m) sin tapar el anillo.
      const ringR=Math.max(...pts.map(q=>Math.hypot(q[0]-cx,q[1]-cz)));
      const islandR=ringR-4.6;
      if(islandR>=4.5&&exits.length>=2){
       const ux=(arm.node[0]-cx)/(Math.hypot(arm.node[0]-cx,arm.node[1]-cz)||1),
             uz=(arm.node[1]-cz)/(Math.hypot(arm.node[0]-cx,arm.node[1]-cz)||1);
       addExtra('S-200',{x:cx+ux*islandR*.62,z:cz+uz*islandR*.62,
        fx:-arm.dirIn[0],fz:-arm.dirIn[1],back:1},4,label,0,
        {island:true,fixed:true,h:.0145});
       // Señal reglamentaria en la isleta verde, junto al panel y baja
       // (centro 1,24 m): R-402 sentido giratorio mirando a la entrada,
       // dentro de la isleta, sin tapar anillo ni circulación.
       items.giratorio.push({x:cx+ux*islandR*.62-uz*1.08,
        z:cz+uz*islandR*.62+ux*1.08,fx:-arm.dirIn[0],fz:-arm.dirIn[1],
        v:'R-402',code:'R-402',prio:1,back:1,fixed:true,h:.0124});}
      if(arm.entry>=2)beforeNode(arm.r,arm.end,40,'S-203',
       '1ª →|2ª-3ª ↑',4,20);
      // R-401b paso obligatorio por la derecha, mismo poste que
      // R-1 ceda + R-402 giratorio (combo de 3 para aprender).
      const back=[arm.node[0]-arm.dirIn[0]*5.5,arm.node[1]-arm.dirIn[1]*5.5];
      addExtra('R-401b',baseAt(back,arm.dirIn,arm.r.w/2+.65),1,'→',14);
      const straight=exits.find(e=>Math.abs(e.delta-Math.PI)<.55&&major(e.r));
      if(straight&&major(arm.r))beforeNode(arm.r,arm.end,80,'S-250',
       '↑ '+(shortName(straight.name)||'itinerario'),4,90);
     }
     if(arm.exit>0&&arm.name){
      const dirOut=[-arm.dirIn[0],-arm.dirIn[1]];
      const pt=[arm.node[0]+dirOut[0]*11,arm.node[1]+dirOut[1]*11];
      const base=baseAt(pt,dirOut,arm.r.w/2+.65);
      base.fx=arm.dirIn[0];base.fz=arm.dirIn[1]; // cara a quien circula
      addExtra(major(arm.r)?'S-300':'S-700',base,4,
       '→ '+shortName(arm.name),16);
     }}}}
  // --- Carriles: final/aumento/bifurcación/confluencia/preseñalización
  {const nodeEdges=new Map();
   const pushE=(k,v)=>{if(!nodeEdges.has(k))nodeEdges.set(k,[]);nodeEdges.get(k).push(v);};
   data.roads.forEach((r,ri)=>{if(r.roundabout||r.c==='service'||r.pts.length<2)return;
    for(const end of[0,1]){const node=end===0?r.pts[0]:r.pts[r.pts.length-1];
     const a=end===1?r.pts[r.pts.length-2]:r.pts[1];
     const L=Math.hypot(node[0]-a[0],node[1]-a[1])||1;
     const into=[(node[0]-a[0])/L,(node[1]-a[1])/L];
     pushE(node[0]+','+node[1],{r,ri,end,node,into,
      inL:legalLanes(r,end===1),outL:legalLanes(r,end===0)});}});
   const ang=(u,v)=>Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])*180/Math.PI;
   for(const edges of nodeEdges.values()){
    if(edges.length<3)continue;
    for(const e of edges){
     if(!e.inL)continue;
     const outs=edges.filter(o=>o!==e&&o.outL>0&&!(o.ri===e.ri&&o.end!==e.end&&Math.abs(ang(e.into,[-o.into[0],-o.into[1]]))>150));
     const cont=outs.filter(o=>Math.abs(ang(e.into,[-o.into[0],-o.into[1]]))<28)
      .sort((a,b)=>Math.abs(ang(e.into,[-a.into[0],-a.into[1]]))-Math.abs(ang(e.into,[-b.into[0],-b.into[1]])))[0];
     if(cont){
      const inL=e.inL,outL=cont.outL,double=(legalDir(e.r,true)&&legalDir(e.r,false));
      if(inL===2&&outL===1)beforeNode(e.r,e.end,36,double?'S-52a':'S-52c','2→1',4,110);
      else if(inL===3&&outL===2&&!double)beforeNode(e.r,e.end,36,'S-52','3→2',4,110);
      else if(inL===1&&outL===2)beforeNode(e.r,e.end,36,'S-53','1→2',4,110);
      else if(inL===2&&outL===3)beforeNode(e.r,e.end,36,'S-53b','2→3',4,110);
     }
     // bifurcación: dos salidas divergentes con 2-3 carriles de entrada
     const branches=outs.filter(o=>Math.abs(ang(e.into,[-o.into[0],-o.into[1]]))>18);
     if(e.inL>=2&&major(e.r)&&branches.length>=2){
      const side=branches.some(o=>ang(e.into,[-o.into[0],-o.into[1]])>18)?'b':'a';
      const code=e.inL>=3?(side==='b'?'S-61b':'S-61a'):
       (((legalDir(e.r,true)&&legalDir(e.r,false))&&side==='b')?'S-61c':(side==='b'?'S-60b':'S-60a'));
      beforeNode(e.r,e.end,44,code,e.inL+' carriles',4,230);
     }
     if(e.inL>=2&&major(e.r)&&outs.length>=2){
      const dirs=outs.map(o=>{const a=ang(e.into,[-o.into[0],-o.into[1]]);
       return a<-35?'←':a>35?'→':'↑';});
      beforeNode(e.r,e.end,52,'S-260',[...new Set(dirs)].join(' '),4,150);
      const dest=outs.find(o=>o.r.n&&major(o.r));
      if(dest)beforeNode(e.r,e.end,72,'S-220','→ '+shortName(dest.r.n),4,170);
     }
     if(major(e.r)&&outs.length>=3)
      beforeNode(e.r,e.end,24,'R-304','↩',1,170);
    }
    // confluencia: dos entradas se juntan en una salida
    for(const o of edges){if(!o.outL)continue;
     const ins=edges.filter(e=>e!==o&&e.inL>0);
     if(ins.length<2)continue;
     const main=ins.find(e=>Math.abs(ang(e.into,[-o.into[0],-o.into[1]]))<28);
     const sideIn=ins.find(e=>e!==main&&Math.abs(ang([-o.into[0],-o.into[1]],e.into))>18);
     if(main&&sideIn&&major(main.r)&&Math.abs(ang([-o.into[0],-o.into[1]],sideIn.into))<58){
      const a=ang([-o.into[0],-o.into[1]],sideIn.into);
      const code=o.outL>=2?(a>0?'S-71b':'S-71a'):(a>0?'S-70b':'S-70a');
      beforeNode(main.r,main.end,40,code,'confluencia',4,280);
     }}}
   // S-68: 1 carril propio y 2 en sentido opuesto (y al revés)
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    if(r.lf===1&&r.lb===2)onRoad(r,0,30,'S-68','1 | 2',4,160);
    if(r.lb===1&&r.lf===2)onRoad(r,1,30,'S-68','1 | 2',4,160);});}
  // --- Peligro por geometría: perfil, resalte/badén, pavimento, peatones,
  // ciclistas, desprendimiento, muelle, escalón, congestión, obstrucción,
  // visibilidad y otros peligros con panel.
  {const waterPts=[];for(const w of data.water||[])for(const p of w.pts)waterPts.push(p);
   const nearWater=(x,z,d)=>waterPts.some(p=>Math.hypot(p[0]-x,p[1]-z)<=d);
   const greenPts=(data.green||[]).map(g=>g.pts[0]);
   const nearGreen=(x,z,d)=>greenPts.some(p=>Math.hypot(p[0]-x,p[1]-z)<=d);
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    const L=roadLen(r);
    if(r.bridge&&L>18){onRoad(r,0,8,'P-19','deslizante',3,150);
     onRoad(r,0,8,'S-810',Math.round(L)+' m',4,0);
     onRoad(r,0,8,'S-890b','lluvia',4,0);}
    if(r.c==='living_street'&&L>45){onRoad(r,legalDir(r,true)?0:1,16,'P-15a','resalte',3,170);
     onRoad(r,legalDir(r,true)?0:1,16,'S-28','20',4,170);
}
    // perfil irregular / badén por cambio de pendiente del relieve
    for(let i=1;i<r.pts.length-1;i++){const a=r.pts[i-1],b=r.pts[i],c=r.pts[i+1];
     const l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]);
     if(l1<18||l2<18)continue;
     const g1=(groundY(b[0],b[1])-groundY(a[0],a[1]))/(EXAG*S)/l1*100;
     const g2=(groundY(c[0],c[1])-groundY(b[0],b[1]))/(EXAG*S)/l2*100;
     if(Math.abs(g2-g1)>=11&&legalDir(r,true)){
      const dir=[(b[0]-a[0])/l1,(b[1]-a[1])/l1];
      const back=[b[0]-dir[0]*24,b[1]-dir[1]*24];
      addExtra(g2>g1?'P-15b':'P-15',baseAt(back,dir,r.w/2+.65),3,
       g2>g1?'badén':'perfil',190);break;}}
    // desprendimiento: talud lateral fuerte del relieve
    if(L>70&&legalDir(r,true)){const w=fromEnd(r,0,Math.min(50,L/2));
     const n=rightOf(w.dir);
     const lat=(groundY(w.pt[0]+n[0]*16,w.pt[1]+n[1]*16)-
       groundY(w.pt[0]-n[0]*16,w.pt[1]-n[1]*16))/(EXAG*S);
     if(Math.abs(lat)>7){onRoad(r,0,26,'P-26','desprend.',3,260);
      onRoad(r,0,26,'S-810','100 m',4,0);}}
    // muelle: fondo de saco junto al agua
    for(const end of[0,1]){const node=end===0?r.pts[0]:r.pts[r.pts.length-1];
     const deg=(ends.get(node[0]+','+node[1])||[]).length;
     if(deg===1&&nearWater(node[0],node[1],18)&&L>35)
      beforeNode(r,end,30,'P-27','muelle',3,220);}
    if(r.bridge&&r.w<6.6&&L>16){onRoad(r,0,6,'P-30','escalón',3,180);
     onRoad(r,0,6,'P-50','puente',3,0);onRoad(r,0,6,'S-860','ESTRECHO',4,0);}
   });
   for(const sg of(data.signs||[]).filter(x=>x.k==='traffic_signals')){
    const{best,bd}=nearestRoad(sg.x,sg.z);if(!best||bd>25||!major(best.r))continue;
    const dir=approachDir(best),back=[best.qx-dir[0]*52,best.qz-dir[1]*52];
    const nb=nearestRoad(back[0],back[1]);if(!nb.best||nb.best.r!==best.r)continue;
    const base=baseAt(back,dir,best.r.w/2+.65);
    if(addExtra('P-31',base,3,'congestión',190))
     addExtra('S-800',base,4,'50 m',0);
    const back2=[best.qx-dir[0]*18,best.qz-dir[1]*18];
    addExtra('S-49',baseAt(back2,dir,best.r.w/2+.65),4,'MOTO·BICI',150);}
   for(const zn of(window.__citiZones||[])){
    const n=rightOf([zn.fx,zn.fz]);
    const base={x:zn.x+n[0]*(zn.half+.65),z:zn.z+n[1]*(zn.half+.65),
     fx:-zn.fx,fz:-zn.fz,back:1};
    if(zn.type==='loading')addExtra('P-32',base,3,'obstrucción',170);
    if(zn.type==='bike'){
     if(addExtra(zn.oneway?'S-64a':'S-64b',base,4,'BICI',270)){
      addExtra('P-22b',base,3,'ciclistas',0);
      addExtra('S-891',base,4,'1,5 m',0);}
     addExtra('R-421',base,1,'BICI·VMP',420);}
   }
   // pasos con bici cerca: P-20c/P-22a/R-422 en el mismo poste que S-13
   for(const sg of(data.signs||[]).filter(x=>x.k==='crossing')){
    const{best,bd}=nearestRoad(sg.x,sg.z);if(!best||bd>18||!major(best.r))continue;
    const bikeNear=(window.__citiZones||[]).some(z=>z.type==='bike'&&
     Math.hypot(z.x-sg.x,z.z-sg.z)<70);
    if(!bikeNear)continue;
    const dir=approachDir(best),back=[sg.x-dir[0]*26,sg.z-dir[1]*26];
    const base=baseAt(back,dir,best.r.w/2+.65);
    if(addExtra('P-20c',base,3,'peatón·bici',210)){
     addExtra('P-22a',base,3,'ciclistas',0);
     addExtra('R-422',base,1,'a pie',0);}}
   // visibilidad reducida en curva cerrada con edificios pegados
   data.roads.forEach(r=>{if(r.roundabout||!legalDir(r,true))return;
    for(let i=1;i<r.pts.length-1;i++){const a=r.pts[i-1],b=r.pts[i],c=r.pts[i+1];
     const u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];
     const lu=Math.hypot(...u),lv=Math.hypot(...v);if(lu<20||lv<20)continue;
     const ang=Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])*180/Math.PI);
     if(ang<58)continue;
     const dir=[u[0]/lu,u[1]/lu],back=[b[0]-dir[0]*30,b[1]-dir[1]*30];
     const base=baseAt(back,dir,r.w/2+.65);
     if(addExtra('P-33',base,3,'visibilidad',360))
      addExtra('S-890c',base,4,'niebla',0);
     break;}});
   // verde próximo: peatones e interés recreativo/geográfico
   for(const g of greenPts){const{best,bd}=nearestRoad(g[0],g[1]);
    if(!best||bd>45||best.r.c==='service')continue;
    const dir=approachDir(best);
    const base=baseAt([best.qx,best.qz],dir,best.r.w/2+.65);
    addExtra('S-720',base,4,'VERDE',520);
    if(nearWater(g[0],g[1],90))addExtra('S-730',base,4,'RIU',0);}
  }
  // --- Prioridad en puente estrecho, fines de prohibición y obligación
  {data.roads.forEach(r=>{if(!r.bridge||r.roundabout||roadLen(r)<16)return;
    if((r.shared||(r.lf&&r.lb))&&r.w<7){onRoad(r,0,5,'R-5','prior. contr.',0,170);
     onRoad(r,1,5,'R-6','prioridad',0,170);}
    onRoad(r,0,5,'S-520',shortName(r.n)||'RIU',4,170);
    onRoad(r,0,5,'R-413','luces',1,0);});
   // bajo puente: túnel/paso inferior donde una calle cruza bajo otra
   const bridges=data.roads.filter(r=>r.bridge);
   data.roads.forEach(r=>{if(r.bridge||r.roundabout||r.c==='service'||!legalDir(r,true))return;
    for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1];
     let hit=null;
     for(const br of bridges)for(let j=0;j<br.pts.length-1&&!hit;j++){
      const c=br.pts[j],d=br.pts[j+1];
      const d1=[b[0]-a[0],b[1]-a[1]],d2=[d[0]-c[0],d[1]-c[1]];
      const den=d1[0]*d2[1]-d1[1]*d2[0];if(Math.abs(den)<1e-9)continue;
      const t=((c[0]-a[0])*d2[1]-(c[1]-a[1])*d2[0])/den;
      const u=((c[0]-a[0])*d1[1]-(c[1]-a[1])*d1[0])/den;
      if(t>0&&t<1&&u>0&&u<1)hit=[a[0]+d1[0]*t,a[1]+d1[1]*t];}
     if(!hit)continue;
     const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dir=[(b[0]-a[0])/L,(b[1]-a[1])/L];
     const back=[hit[0]-dir[0]*22,hit[1]-dir[1]*22];
     const base=baseAt(back,dir,r.w/2+.65);
     if(addExtra('S-5',base,4,'paso inferior',210)){
      addExtra('R-413',base,1,'luces',0);
      const fwd=[hit[0]+dir[0]*22,hit[1]+dir[1]*22];
      addExtra('S-6',baseAt(fwd,dir,r.w/2+.65),4,'fin paso',0);
      addExtra('S-14b',base,4,'peatones',0);}
     break;}});
   data.roads.forEach(r=>{if(r.roundabout||r.c==='service')return;
    const L=roadLen(r);

    if(r.c==='living_street'&&L>60)
     onRoad(r,legalDir(r,true)?1:0,10,'S-29','fin 20',4,260);
    if(major(r)&&(r.shared||(r.lf&&r.lb))&&(r.lf+r.lb)<=2&&L>110){
     onRoad(r,0,42,'R-306','camiones',1,330);
     onRoad(r,0,Math.min(L-14,170),'R-503','fin adel.',2,330);
     onRoad(r,0,Math.min(L-14,170),'R-500','fin prohib.',2,0);}
    if(r.c==='residential'&&legalDir(r,true)&&L>100)
     onRoad(r,0,36,'R-502','fin adel.',2,620);
   });
   // paneles y fines sobre postes ya existentes (combos de 3)
   items.noPark.forEach((it,i)=>{const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    if(i%2)addExtra('S-820',base,4,'50 m →',0);
    else addExtra('S-830',base,4,'← 25 · 25 →',0);});
   for(const it of items.noStop){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('R-505',base,2,'fin parada',0);}
   for(const it of items.priorityRoad){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('S-850',base,4,'↑ prioridad',0);}
   for(const it of items.loading){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('S-880a',base,4,'camiones',0);addExtra('S-860',base,4,'CARGA',0);}
   for(const it of items.busLane){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('S-880c',base,4,'autobuses',0);}
   for(const it of items.bikeLane){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('S-880d',base,4,'ciclos',0);
    addExtra('S-65a',base,4,'BICI',360);}
   for(const it of items.mandatory){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra(it.v==='left'?'S-870b':'S-870a',base,4,'ramal',470);}
   for(const it of items.give_way.slice(0,80)){const base={x:it.x,z:it.z,fx:it.fx,fz:it.fz,back:it.back};
    addExtra('S-840',base,4,'STOP 50 m',430);}
  }
  window.__citiExtraCounts=extraCounts;
  // Prioridades de apilado en poste compartido para las ya existentes.
  items.stop.forEach(it=>it.prio=0);items.give_way.forEach(it=>{if(it.prio===undefined)it.prio=0;});
  items.noentry.forEach(it=>it.prio=1);items.speed.forEach(it=>it.prio=2);
  // Agrupación en postes: señales a <=6 m con cara igual u opuesta
  // comparten poste (máx. 3 por cara), apiladas por prioridad. Así no
  // se desperdicia un poste por señal donde coinciden compatibles.
  const codeOf={stop:'R-2',give_way:'R-1',speed:'R-301',noentry:'R-101',giratorio:'R-402',mandatory:'R-400',onlydirs:'R-403',crosswalk:'S-13',bus:'S-19',living:'S-47',deadend:'S-15a',onewayinfo:'S-11',rbwarn:'P-4',pedwarn:'P-20a',twoway:'P-25',priorityRoad:'R-3',endPriority:'R-4',intPriority:'P-1',intRight:'P-2',signalWarn:'P-3',advised:'S-7',narrow:'P-17',noOvertake:'R-305',endSpeed:'R-501',endLiving:'S-48',parking:'S-17',loading:'R-308',blueZone:'R-309',endBlue:'R-504',noStop:'R-307',noPark:'R-308',busLane:'S-51a',bikeLane:'R-407a',motoPark:'S-17'};
  for(const[k,list]of Object.entries(items))for(const it of list){
   if(it.code)continue;
   it.code=k==='noturn'?(it.v==='left'?'R-302':'R-303'):
    k==='curve'?String(it.v).split('-').slice(0,2).join('-'):
    k==='slope'?String(it.v).split('-').slice(0,2).join('-'):codeOf[k];}
  // v5.12: sobre el +15 % de v5.11, +5 % general adicional y +10 % en
  // rotonda/dirección con letras (Samuel: visibilidad perfecta para
  // aprender). Dimensiones reales de cada cara para apilar sin solapes
  // y auditar esquinas fuera de calzada.
  const SIGN_SCALE=1.15*1.05,DIR_SCALE=1.15*1.10;
  const DIR_CODES=['S-200','S-203','S-220','S-250','S-260','S-300','S-700'];
  for(const[k,list]of Object.entries(items))for(const it of list){
   const big=['S-200','S-203','S-220','S-300','S-700'].includes(it.code);
   const dir=it.island||DIR_CODES.includes(it.code);
   // dims incluye halo/silueta: lo auditado es todo lo que se dibuja.
   const dims=it.island?[1.664,1.144]:k==='extra'?(big?[1.404,1.404]:[.915,.915]):
    k==='stop'||k==='speed'||k==='noentry'?[.79,.79]:
    k==='give_way'?[.90,.80]:[.78,.78];
   const sc=dir?DIR_SCALE:SIGN_SCALE;
   it.faceW=dims[0]*sc;it.faceH=dims[1]*sc;it.bigPanel=k==='extra'&&big&&!it.island;}
  const allItems=Object.values(items).flat();
  signRegistry=allItems;buildSignGrid(); // registro semántico Profe: código/posición/cara consultables
  const codeCounts={};for(const it of allItems)codeCounts[it.code]=(codeCounts[it.code]||0)+1;
  const poles=[];
  for(const it of[...allItems].sort((a,b)=>(a.prio??4)-(b.prio??4))){
   if(it.fixed){it.slot=0;continue;} // panel de isleta: posición propia
   let pole=null;
   for(const q of poles){
    if(it.bigPanel||q.noJoin)continue; // panel de orientación: poste propio
    if(Math.hypot(q.x-it.x,q.z-it.z)>9)continue;
    const dot=q.fx*it.fx+q.fz*it.fz;
    const side=dot>.85?0:(dot<-.85?1:-1);if(side<0)continue;
    if(q.slots[side]>=3)continue;
    pole=q;it.slot=q.slots[side]++;break;}
   if(!pole){pole={x:it.x,z:it.z,fx:it.fx,fz:it.fz,slots:[1,0],members:[],noJoin:!!it.bigPanel};
    poles.push(pole);it.slot=0;}
   it.x=pole.x;it.z=pole.z;it.pole=pole;pole.members.push(it);}
  // Centros según altura real de cada cara v5.12: hueco de 7 cm entre
  // señales apiladas y borde inferior nunca por debajo de 1,15 m.
  for(const pole of poles){
   pole.poleH=2.9;
   for(const side of[0,1]){
    const stack=pole.members.filter(it=>(it.fx*pole.fx+it.fz*pole.fz>.85?0:1)===side)
     .sort((a,b)=>a.slot-b.slot);
    if(!stack.length)continue;
    const totalH=stack.reduce((a,it)=>a+it.faceH,0)+.07*(stack.length-1);
    let centerM=Math.max(3.35,1.15+totalH-stack[0].faceH/2);
    stack.forEach((it,i)=>{
     if(i)centerM-=(stack[i-1].faceH+it.faceH)/2+.07;
     it.h=centerM*S;
     pole.poleH=Math.max(pole.poleH,centerM+it.faceH/2+.18);});}}
  window.__citiVertical={...vCounts,
   stop:items.stop.length,yieldTotal:items.give_way.length,
   speed:items.speed.length,noEntry:items.noentry.length,
   signs:allItems.length,poles:poles.length,
   multiPoles:poles.filter(q=>q.members.length>1).length,
   maxPerPole:Math.max(...poles.map(q=>q.members.length)),codeCounts,codes:Object.keys(codeCounts).length,triplePoles:poles.filter(q=>q.members.length>=3).length};window.__citiPoles=poles;
  // Despeje: ningún poste derivado dentro de la envolvente de ninguna
  // calzada (esquina de cruce / calzada paralela). Se retrocede por la
  // acera y se abre lateral hasta quedar fuera; rejilla espacial 50 m.
  {const grid=new Map();
   for(const r of data.roads)for(let k=0;k<r.pts.length-1;k++){
    const a=r.pts[k],b=r.pts[k+1],sg={a,b,h:r.w/2},
     steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/40));
    for(let q=0;q<=steps;q++){const x=a[0]+(b[0]-a[0])*q/steps,z=a[1]+(b[1]-a[1])*q/steps,
     key=Math.floor(x/50)+','+Math.floor(z/50);
     if(!grid.has(key))grid.set(key,[]);grid.get(key).push(sg);}}
   const inBuilding=(x,z)=>{for(const poly of(bGrid.get(Math.floor(x/50)+','+Math.floor(z/50))||[])){
     let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const xi=poly[i][0],zi=poly[i][1],xj=poly[j][0],zj=poly[j][1];
      if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside;}
     if(inside)return true;}return false;};
   const clearAt=(x,z,margin=.25)=>{if(inBuilding(x,z))return false;
    const gx=Math.floor(x/50),gz=Math.floor(z/50);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
     for(const sg of (grid.get((gx+i)+','+(gz+j))||[])){
      const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
      let t=((x-sg.a[0])*dx+(z-sg.a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
      if(Math.hypot(x-(sg.a[0]+dx*t),z-(sg.a[1]+dz*t))<sg.h+margin)return false;}
    return true;};
   for(const pole of poles){
    if(clearAt(pole.x,pole.z))continue;
    const it=pole.members[0];
    const bx=it.fx*(it.back||-1),bz=it.fz*(it.back||-1),rx=it.fz,rz=-it.fx;
    let done=false;
    for(let back=0;back<=34&&!done;back+=2)
     for(let lat=-15;lat<=17;lat+=1){
      const x=pole.x+bx*back+rx*lat,z=pole.z+bz*back+rz*lat;
      if(clearAt(x,z)){pole.x=x;pole.z=z;
       for(const m of pole.members){m.x=x;m.z=z;}done=true;break;}}
    if(!done)for(let rad=2;rad<=42&&!done;rad+=2)for(let a=0;a<32;a++){
      const x=pole.x+Math.cos(a/32*6.283)*rad,z=pole.z+Math.sin(a/32*6.283)*rad;
      if(clearAt(x,z)){pole.x=x;pole.z=z;for(const m of pole.members){m.x=x;m.z=z;}done=true;break;}}
    pole.cleared=done;}
   window.__citiVertical.polesInRoad=poles.filter(q=>!clearAt(q.x,q.z)).length;
   // Con caras v5.12 no basta el poste: ninguna esquina de ninguna
   // cara (muestreada en 5 puntos) puede invadir la envolvente de una
   // calzada ni un edificio. Si invade, el poste retrocede/se abre por
   // la acera lo mínimo posible; los paneles de isleta ya van dentro.
   const segDist=(x,z,sg)=>{const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],
     L2=dx*dx+dz*dz||1;let t=((x-sg.a[0])*dx+(z-sg.a[1])*dz)/L2;
     t=Math.max(0,Math.min(1,t));
     return Math.hypot(x-(sg.a[0]+dx*t),z-(sg.a[1]+dz*t));};
   const localSegs=(x,z)=>{const seen=new Set(),out=[];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
     for(const sg of(grid.get((Math.floor(x/50)+i)+','+(Math.floor(z/50)+j))||[]))
      if(!seen.has(sg)&&segDist(x,z,sg)<24){seen.add(sg);out.push(sg);}
    return out;};
   const clearLocal=(segs,x,z,margin)=>!inBuilding(x,z)&&
    segs.every(sg=>segDist(x,z,sg)>=sg.h+margin);
   const faceClear=(pole,dx=0,dz=0)=>{
    if(!pole._segs)pole._segs=localSegs(pole.x,pole.z);
    return pole.members.every(it=>{
     const cx=pole.x+dx+it.fx*.14,cz=pole.z+dz+it.fz*.14,rx=it.fz,rz=-it.fx;
     return[-1,-.5,0,.5,1].every(q=>clearLocal(pole._segs,cx+rx*q*it.faceW/2,cz+rz*q*it.faceW/2,.05));});};
   let movedFacePoles=0,maxFaceMove=0;
   for(let poleIdx=0;poleIdx<poles.length;poleIdx++){const pole=poles[poleIdx];
    if(faceClear(pole))continue;
    const bx=-pole.fx,bz=-pole.fz,rx=pole.fz,rz=-pole.fx,cands=[];
    for(let back=0;back<=4.01;back+=.5)for(let lat=-4;lat<=4.01;lat+=.5)
     cands.push([back,lat,Math.hypot(back,lat)]);
    cands.sort((a,b)=>a[2]-b[2]);
    for(const[back,lat,d]of cands){
     const dx=bx*back+rx*lat,dz=bz*back+rz*lat;
     if(!clearLocal(pole._segs,pole.x+dx,pole.z+dz,.25)||!faceClear(pole,dx,dz))continue;
     pole.x+=dx;pole.z+=dz;
     for(const m of pole.members){m.x=pole.x;m.z=pole.z;}
     pole.faceMove=d;movedFacePoles++;maxFaceMove=Math.max(maxFaceMove,d);break;}
    if(faceClear(pole))continue;
    if(pole.members.length>1){ // caras opuestas: separar postes y reintentar
     for(const m of pole.members.splice(1)){
      const np={x:pole.x,z:pole.z,fx:m.fx,fz:m.fz,slots:[1,0],members:[m],noJoin:!!m.bigPanel,poleH:pole.poleH};
      m.pole=np;m.slot=0;poles.push(np);}
     poleIdx--;continue;}
    // Último recurso en esquinas cerradas: búsqueda radial completa.
    for(let rad=.25;rad<=12.01&&!faceClear(pole);rad+=.25)
     for(let a=0;a<64;a++){
      const dx=Math.cos(a/64*6.283)*rad,dz=Math.sin(a/64*6.283)*rad;
      if(!clearLocal(pole._segs,pole.x+dx,pole.z+dz,.25)||!faceClear(pole,dx,dz))continue;
      pole.x+=dx;pole.z+=dz;
      for(const m of pole.members){m.x=pole.x;m.z=pole.z;}
      pole.faceMove=rad;movedFacePoles++;maxFaceMove=Math.max(maxFaceMove,rad);break;}}
   poles.forEach(q=>q.faceBad=!faceClear(q));
   window.__citiVertical.faceInRoad=poles.filter(q=>q.faceBad).length;
   window.__citiVertical.movedFacePoles=movedFacePoles;
   window.__citiVertical.maxFaceMove=+maxFaceMove.toFixed(2);
   window.__citiVertical.signScale=SIGN_SCALE;window.__citiVertical.dirScale=DIR_SCALE;}
  if(window.__citiSignaling)Object.assign(window.__citiSignaling,
   {stopSigns:items.stop.length,yieldSigns:items.give_way.length,
    speedSigns:items.speed.length,noEntrySigns:items.noentry.length});
  const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0004,.0004,.028,6),
   new THREE.MeshLambertMaterial({color:0x8a949c}),Math.max(1,poles.length));
  const m=new THREE.Matrix4(),one=new THREE.Vector3(1,1,1);
  poles.forEach((q,i)=>{const y=groundY(q.x,q.z)+deckLiftAt(q.x,q.z);
   const h=(q.poleH||2.9)*S;
   m.compose(new THREE.Vector3(q.x*S,y+h/2,q.z*S),new THREE.Quaternion(),
    new THREE.Vector3(1,h/.028,1));
   pole.setMatrixAt(i,m);});
  layers.vertical.add(pole);
  const shapeGeo=(pts)=>{const sh=new THREE.Shape();
   pts.forEach((q,i)=>i?sh.lineTo(q[0]*SIGN_SCALE*S,q[1]*SIGN_SCALE*S):sh.moveTo(q[0]*SIGN_SCALE*S,q[1]*SIGN_SCALE*S));
   return new THREE.ShapeGeometry(sh);};
  const oct=[];for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;
   oct.push([Math.cos(a)*.32,Math.sin(a)*.32]);}
  const place=(mesh,list,h=.026,fwd=.11)=>{list.forEach((it,i)=>{h=it.h??.026;
   const y=groundY(it.x,it.z)+deckLiftAt(it.x,it.z);
   const yaw=Math.atan2(it.fx,it.fz);
   const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0));
   m.compose(new THREE.Vector3((it.x+it.fx*fwd)*S,y+h,(it.z+it.fz*fwd)*S),q,one);mesh.setMatrixAt(i,m);});
   mesh.instanceMatrix.needsUpdate=true;layers.vertical.add(mesh);};
  const basic=(geo,color,n)=>new THREE.InstancedMesh(geo,
   signMat(new THREE.MeshBasicMaterial({color,side:THREE.FrontSide})),Math.max(1,n));
  const tri=[[-.36,.30],[0,-.34],[.36,.30]]; // CCW: cara hacia el conductor
  const discGeo=new THREE.CircleGeometry(.0032*SIGN_SCALE,20);
  // Dorso gris: desde detrás solo se ve el reverso y el poste, nunca
  // el número espejado ni el poste atravesando la cara del conductor.
  const flipped=list=>list.map(it=>({...it,fx:-it.fx,fz:-it.fz}));
  place(basic(shapeGeo(oct),0x9aa1a8,items.stop.length),flipped(items.stop),.026,.09);
  place(basic(shapeGeo(tri),0x9aa1a8,items.give_way.length),flipped(items.give_way),.026,.09);
  place(basic(discGeo,0x9aa1a8,items.noentry.length),flipped(items.noentry),.026,.09);
  place(basic(discGeo,0x9aa1a8,items.speed.length),flipped(items.speed),.026,.09);
  // Halo blanco retrorreflectante: despega la señal de cielo/edificios/noche
 // sin cambiar el pictograma oficial (rojo/azul/amarillo saturados).
 place(basic(shapeGeo(oct.map(q=>[q[0]*1.23,q[1]*1.23])),0xffffff,items.stop.length),items.stop,.026,.100);
 place(basic(shapeGeo(tri.map(q=>[q[0]*1.25,q[1]*1.25-.02])),0xffffff,items.give_way.length),items.give_way,.026,.100);
 place(basic(new THREE.CircleGeometry(.00395*SIGN_SCALE,24),0xffffff,items.noentry.length),items.noentry,.026,.100);
 place(basic(new THREE.CircleGeometry(.00395*SIGN_SCALE,24),0xffffff,items.speed.length),items.speed,.026,.100);
 place(basic(shapeGeo(oct),0xe30613,items.stop.length),items.stop);
  place(basic(shapeGeo(oct.map(q=>[q[0]*.82,q[1]*.82])),0xffffff,items.stop.length),items.stop,.026,.14);
  place(basic(shapeGeo(tri),0xe30613,items.give_way.length),items.give_way);
  place(basic(shapeGeo(tri.map(q=>[q[0]*.68,q[1]*.68+.05])),0xffffff,items.give_way.length),items.give_way,.026,.14);
  place(basic(discGeo,0xe30613,items.noentry.length),items.noentry);
  place(basic(new THREE.PlaneGeometry(.0048*SIGN_SCALE,.0013*SIGN_SCALE),0xffffff,items.noentry.length),items.noentry,.026,.14);
  // Límite: disco blanco + anillo rojo + número (textura por valor)
  place(basic(discGeo,0xffffff,items.speed.length),items.speed);
  place(basic(new THREE.RingGeometry(.00245*SIGN_SCALE,.0032*SIGN_SCALE,24),0xe30613,items.speed.length),items.speed,.026,.14);
  const bySpeed=new Map();
  items.speed.forEach(it=>{if(!bySpeed.has(it.v))bySpeed.set(it.v,[]);
   bySpeed.get(it.v).push(it);});
  for(const [v,list] of bySpeed){
   const cv=document.createElement('canvas');cv.width=cv.height=192;
   const cx=cv.getContext('2d');cx.scale(1,1);cx.fillStyle='#111';cx.font='bold 104px system-ui';
   cx.textAlign='center';cx.textBaseline='middle';cx.fillText(String(v),96,100);
   const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=ANISO;
   const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(.0042*SIGN_SCALE,.0042*SIGN_SCALE),
    signMat(new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.FrontSide})),
    Math.max(1,list.length));
   place(mesh,list,.026,.17);}
  // Pictogramas DGT en lienzo (una textura por tipo/variante, instanciado):
  // obligación azul, prohibición giro, peligro triangular e indicación.
  const signTex=draw=>{const cv=document.createElement('canvas');
   cv.width=cv.height=256;const c=cv.getContext('2d');c.scale(2,2);draw(c);
   const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t;};
  const arrowDraw=(c,x,y,ang,len=42,w=13,color='#fff')=>{
   c.save();c.translate(x,y);c.rotate(ang);c.fillStyle=color;
   c.fillRect(-w/2,-len/2,w,len*.62);
   c.beginPath();c.moveTo(0,-len/2-14);c.lineTo(w*1.15,-len/2+12);
   c.lineTo(-w*1.15,-len/2+12);c.closePath();c.fill();c.restore();};
  const blueDisc=(c)=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,63,0,7);c.fill();
   c.fillStyle='#004b9b';c.beginPath();c.arc(64,64,58,0,7);c.fill();
   c.strokeStyle='#004b9b';c.lineWidth=5;c.beginPath();c.arc(64,64,60,0,7);c.stroke();
   c.strokeStyle='#fff';c.lineWidth=6;c.beginPath();c.arc(64,64,52,0,7);c.stroke();};
  const blueSquare=c=>{c.fillStyle='#fff';c.fillRect(1,1,126,126);
   c.fillStyle='#004b9b';c.fillRect(6,6,116,116);
   c.strokeStyle='#004b9b';c.lineWidth=5;c.strokeRect(4,4,120,120);
   c.strokeStyle='#fff';c.lineWidth=6;c.strokeRect(11,11,106,106);};
  const dangerTri=c=>{c.fillStyle='#fff';c.beginPath();
   c.moveTo(64,3);c.lineTo(127,117);c.lineTo(1,117);c.closePath();c.fill();
   c.strokeStyle='#e30613';c.lineWidth=5;c.stroke();
   c.beginPath();c.moveTo(64,11);c.lineTo(119,110);c.lineTo(9,110);c.closePath();
   c.fillStyle='#fff';c.fill();c.strokeStyle='#e30613';c.lineWidth=17;c.stroke();};
  const pedDraw=(c,x,y,s,color='#111')=>{c.fillStyle=color;c.strokeStyle=color;
   c.beginPath();c.arc(x,y-22*s,7*s,0,7);c.fill();c.lineWidth=7*s;c.lineCap='round';
   c.beginPath();c.moveTo(x,y-14*s);c.lineTo(x-3*s,y+8*s);
   c.moveTo(x-3*s,y+8*s);c.lineTo(x-13*s,y+26*s);
   c.moveTo(x-3*s,y+8*s);c.lineTo(x+11*s,y+24*s);
   c.moveTo(x,y-8*s);c.lineTo(x+14*s,y+4*s);
   c.moveTo(x,y-8*s);c.lineTo(x-13*s,y+2*s);c.stroke();};
  const TEX={
   'mandatory-left':c=>{blueDisc(c);arrowDraw(c,64,70,-Math.PI/2);},
   'mandatory-right':c=>{blueDisc(c);arrowDraw(c,64,70,Math.PI/2);},
   'mandatory-straight':c=>{blueDisc(c);arrowDraw(c,64,70,0);},
   'only-left+right':c=>{blueDisc(c);arrowDraw(c,44,72,-Math.PI/2,36,11);
    arrowDraw(c,84,72,Math.PI/2,36,11);},
   'only-left+straight':c=>{blueDisc(c);arrowDraw(c,44,72,-Math.PI/2,36,11);
    arrowDraw(c,84,72,0,36,11);},
   'only-right+straight':c=>{blueDisc(c);arrowDraw(c,44,72,0,36,11);
    arrowDraw(c,84,72,Math.PI/2,36,11);},
   'noturn-left':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill();
    arrowDraw(c,64,70,-Math.PI/2,42,13,'#111');
    c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();
    c.beginPath();c.moveTo(24,104);c.lineTo(104,24);c.stroke();},
   'noturn-right':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill();
    arrowDraw(c,64,70,Math.PI/2,42,13,'#111');
    c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();
    c.beginPath();c.moveTo(24,104);c.lineTo(104,24);c.stroke();},
   'giratorio':c=>{blueDisc(c);c.strokeStyle='#fff';c.lineWidth=11;
    c.beginPath();c.arc(64,64,30,Math.PI*.15,Math.PI*1.55);c.stroke();
    arrowDraw(c,38,44,-2.25,26,10);},
   'crosswalk':c=>{blueSquare(c);c.fillStyle='#fff';c.beginPath();
    c.moveTo(64,18);c.lineTo(112,104);c.lineTo(16,104);c.closePath();c.fill();
    pedDraw(c,64,62,.82);c.fillStyle='#111';
    for(let i=0;i<3;i++)c.fillRect(34+i*22,96,13,7);},
   'bus':c=>{blueSquare(c);c.fillStyle='#fff';c.fillRect(28,26,72,62);
    c.fillStyle='#004b9b';c.fillRect(35,34,58,24);c.fillRect(35,66,16,12);
    c.fillRect(77,66,16,12);c.fillStyle='#fff';
    c.beginPath();c.arc(42,94,9,0,7);c.arc(86,94,9,0,7);c.fill();},
   'living':c=>{blueSquare(c);c.strokeStyle='#fff';c.lineWidth=7;
    c.beginPath();c.moveTo(24,58);c.lineTo(52,34);c.lineTo(80,58);c.stroke();
    c.strokeRect(32,58,40,34);pedDraw(c,94,72,.72,'#fff');
    c.fillStyle='#fff';c.font='bold 26px system-ui';c.textAlign='center';
    c.fillText('20',52,118);},
   'deadend':c=>{c.fillStyle='#fff';c.fillRect(4,4,120,120);
    c.strokeStyle='#111';c.lineWidth=5;c.strokeRect(7,7,114,114);
    c.fillStyle='#e30613';c.fillRect(18,18,92,24);
    c.fillStyle='#111';c.fillRect(55,42,18,66);},
   'oneway-1':c=>{blueSquare(c);arrowDraw(c,64,72,0,52,15);},
   'oneway-2':c=>{blueSquare(c);arrowDraw(c,42,72,0,52,14);
    arrowDraw(c,86,72,0,52,14);},
   'oneway-3':c=>{blueSquare(c);arrowDraw(c,30,72,0,52,12);
    arrowDraw(c,64,72,0,52,12);arrowDraw(c,98,72,0,52,12);},
   'rbwarn':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=8;
    c.beginPath();c.arc(64,78,22,0,7);c.stroke();
    arrowDraw(c,42,62,-2.25,20,8,'#111');},
   'pedwarn':c=>{dangerTri(c);pedDraw(c,64,74,.9);},
   'twoway':c=>{dangerTri(c);arrowDraw(c,48,80,0,38,10,'#111');
    arrowDraw(c,80,80,Math.PI,38,10,'#111');},
   'priorityRoad':c=>{c.save();c.translate(64,64);c.rotate(Math.PI/4);c.fillStyle='#fff';c.fillRect(-42,-42,84,84);c.strokeStyle='#111';c.lineWidth=5;c.strokeRect(-42,-42,84,84);c.fillStyle='#ffcc00';c.fillRect(-30,-30,60,60);c.restore();},
   'endPriority':c=>{c.save();c.translate(64,64);c.rotate(Math.PI/4);c.fillStyle='#fff';c.fillRect(-42,-42,84,84);c.strokeStyle='#111';c.lineWidth=5;c.strokeRect(-42,-42,84,84);c.fillStyle='#ffcc00';c.fillRect(-30,-30,60,60);c.restore();c.strokeStyle='#111';c.lineWidth=9;c.beginPath();c.moveTo(28,100);c.lineTo(100,28);c.stroke();},
   'intPriority':c=>{dangerTri(c);c.fillStyle='#111';c.fillRect(58,38,12,62);c.fillRect(34,62,60,10);},
   'intRight':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=10;c.beginPath();c.moveTo(64,104);c.lineTo(64,58);c.lineTo(98,58);c.stroke();},
   'signalWarn':c=>{dangerTri(c);c.fillStyle='#111';c.fillRect(52,34,24,64);['#e30613','#ffcc00','#1d9e4b'].forEach((col,i)=>{c.fillStyle=col;c.beginPath();c.arc(64,46+i*22,8,0,7);c.fill();});},
   'curve-right':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(42,104);c.quadraticCurveTo(42,58,84,54);c.stroke();arrowDraw(c,88,54,Math.PI/2,24,9,'#111');},
   'curve-left':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(86,104);c.quadraticCurveTo(86,58,44,54);c.stroke();arrowDraw(c,40,54,-Math.PI/2,24,9,'#111');},
   'curves-right':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=11;c.lineCap='round';c.beginPath();c.moveTo(38,104);c.quadraticCurveTo(38,76,62,72);c.quadraticCurveTo(88,68,88,48);c.stroke();},
   'curves-left':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=11;c.lineCap='round';c.beginPath();c.moveTo(90,104);c.quadraticCurveTo(90,76,66,72);c.quadraticCurveTo(40,68,40,48);c.stroke();},
   'advised-20':c=>{blueSquare(c);c.fillStyle='#fff';c.font='bold 54px system-ui';c.textAlign='center';c.fillText('20',64,82);},
   'advised-30':c=>{blueSquare(c);c.fillStyle='#fff';c.font='bold 54px system-ui';c.textAlign='center';c.fillText('30',64,82);},
   'slope-up':c=>{dangerTri(c);c.fillStyle='#111';c.beginPath();c.moveTo(28,98);c.lineTo(100,58);c.lineTo(100,98);c.closePath();c.fill();},
   'slope-down':c=>{dangerTri(c);c.fillStyle='#111';c.beginPath();c.moveTo(28,58);c.lineTo(100,98);c.lineTo(28,98);c.closePath();c.fill();},
   'narrow':c=>{dangerTri(c);c.strokeStyle='#111';c.lineWidth=9;c.beginPath();c.moveTo(38,104);c.lineTo(54,44);c.moveTo(90,104);c.lineTo(74,44);c.stroke();},
   'noOvertake':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.fillStyle='#111';c.fillRect(28,52,26,34);c.fillStyle='#e30613';c.fillRect(74,52,26,34);c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();},
   'endSpeed':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.strokeStyle='#111';c.lineWidth=6;c.beginPath();c.arc(64,64,56,0,7);c.stroke();c.lineWidth=13;c.beginPath();c.moveTo(28,100);c.lineTo(100,28);c.stroke();},
   'endLiving':c=>{blueSquare(c);c.strokeStyle='#fff';c.lineWidth=7;c.beginPath();c.moveTo(24,58);c.lineTo(52,34);c.lineTo(80,58);c.stroke();c.strokeRect(32,58,40,34);pedDraw(c,94,72,.72,'#fff');c.strokeStyle='#e30613';c.lineWidth=11;c.beginPath();c.moveTo(18,110);c.lineTo(110,18);c.stroke();},
   'parking':c=>{blueSquare(c);c.fillStyle='#fff';c.font='bold 76px system-ui';c.textAlign='center';c.fillText('P',64,88);},
   'loading':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,52,42,0,7);c.fill();c.strokeStyle='#e30613';c.lineWidth=12;c.beginPath();c.arc(64,52,38,0,7);c.stroke();c.beginPath();c.moveTo(36,80);c.lineTo(92,24);c.stroke();c.fillStyle='#fff';c.fillRect(14,98,100,24);c.strokeStyle='#111';c.lineWidth=3;c.strokeRect(14,98,100,24);c.fillStyle='#111';c.font='bold 17px system-ui';c.textAlign='center';c.fillText('CARGA',64,116);},
   'blueZone':c=>{c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();c.fillStyle='#004b9b';c.fillRect(34,34,60,60);c.fillStyle='#fff';c.font='bold 44px system-ui';c.textAlign='center';c.fillText('P',64,80);},
   'noStop':c=>{c.fillStyle='#004b9b';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();c.beginPath();c.moveTo(26,102);c.lineTo(102,26);c.moveTo(26,26);c.lineTo(102,102);c.stroke();},
   'noPark':c=>{c.fillStyle='#004b9b';c.beginPath();c.arc(64,64,60,0,7);c.fill();c.strokeStyle='#e30613';c.lineWidth=16;c.beginPath();c.arc(64,64,53,0,7);c.stroke();c.beginPath();c.moveTo(26,102);c.lineTo(102,26);c.stroke();},
   'busLane':c=>{blueSquare(c);c.fillStyle='#fff';c.fillRect(24,30,80,52);c.fillStyle='#004b9b';c.fillRect(32,38,64,24);c.fillStyle='#fff';c.font='bold 24px system-ui';c.textAlign='center';c.fillText('BUS',64,108);},
   'bikeLane':c=>{blueDisc(c);c.strokeStyle='#fff';c.lineWidth=7;c.beginPath();c.arc(42,82,17,0,7);c.arc(88,82,17,0,7);c.stroke();c.beginPath();c.moveTo(42,82);c.lineTo(62,52);c.lineTo(88,82);c.lineTo(58,82);c.lineTo(48,58);c.stroke();},
   'motoPark':c=>{blueSquare(c);c.fillStyle='#fff';c.font='bold 58px system-ui';c.textAlign='center';c.fillText('P',64,72);c.font='bold 22px system-ui';c.fillText('MOTO',64,104);}};
  const canvasSigns=(list,keyOf)=>{
   const byKey=new Map();
   for(const it of list){const k=keyOf(it);
    if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(it);}
   for(const[k,group]of byKey){if(!TEX[k])continue;
    const geo=new THREE.PlaneGeometry(.0078*SIGN_SCALE,.0078*SIGN_SCALE); // 78→94,2 cm
    place(basic(geo,0x9aa1a8,group.length),flipped(group),.026,.09);
    const mesh=new THREE.InstancedMesh(geo,
     signMat(new THREE.MeshBasicMaterial({map:signTex(TEX[k]),transparent:true,
      side:THREE.FrontSide})),Math.max(1,group.length));
    place(mesh,group,.026,.14);
    if(group[0].island){ // dos patas cortas en la isleta, sin poste alto
     const leg=new THREE.InstancedMesh(new THREE.CylinderGeometry(.00045,.00045,.0115,6),
      new THREE.MeshLambertMaterial({color:0x8a949c}),group.length*2);
     group.forEach((it,i)=>{const y=groundY(it.x,it.z)+deckLiftAt(it.x,it.z);
      const rx=it.fz,rz=-it.fx;
      [-.63,.63].forEach((off,j)=>{
       m.compose(new THREE.Vector3((it.x+rx*off)*S,y+.00575,(it.z+rz*off)*S),
        new THREE.Quaternion(),one);leg.setMatrixAt(i*2+j,m);});});
     leg.instanceMatrix.needsUpdate=true;layers.vertical.add(leg);}}};
  canvasSigns(items.giratorio,()=>'giratorio');
  canvasSigns(items.mandatory,it=>'mandatory-'+it.v);
  canvasSigns(items.onlydirs,it=>'only-'+it.v);
  canvasSigns(items.noturn,it=>'noturn-'+it.v);
  canvasSigns(items.crosswalk,()=>'crosswalk');
  canvasSigns(items.bus,()=>'bus');
  canvasSigns(items.living,()=>'living');
  canvasSigns(items.deadend,()=>'deadend');
  canvasSigns(items.onewayinfo,it=>'oneway-'+it.v.slice(-1));
  canvasSigns(items.rbwarn,()=>'rbwarn');
  canvasSigns(items.pedwarn,()=>'pedwarn');
  canvasSigns(items.twoway,()=>'twoway');
  canvasSigns(items.priorityRoad,()=>'priorityRoad');canvasSigns(items.endPriority,()=>'endPriority');
  canvasSigns(items.intPriority,()=>'intPriority');canvasSigns(items.intRight,()=>'intRight');
  canvasSigns(items.signalWarn,()=>'signalWarn');
  canvasSigns(items.curve,it=>(it.v.startsWith('P-14')?'curves-':'curve-')+it.v.split('-')[1]);
  canvasSigns(items.advised,it=>'advised-'+it.v.split('-')[1]);
  canvasSigns(items.slope,it=>it.v.startsWith('P-16b')?'slope-up':'slope-down');
  canvasSigns(items.narrow,()=>'narrow');canvasSigns(items.noOvertake,()=>'noOvertake');
  canvasSigns(items.endSpeed,()=>'endSpeed');canvasSigns(items.endLiving,()=>'endLiving');
  canvasSigns(items.parking,()=>'parking');canvasSigns(items.loading,()=>'loading');
  canvasSigns(items.blueZone,()=>'blueZone');canvasSigns(items.endBlue,()=>'endSpeed');canvasSigns(items.noStop,()=>'noStop');
  canvasSigns(items.noPark,()=>'noPark');canvasSigns(items.busLane,()=>'busLane');
  canvasSigns(items.bikeLane,()=>'bikeLane');canvasSigns(items.motoPark,()=>'motoPark');
  // v4.0: pictogramas genéricos por familia + paneles de orientación.
  // El código va en una franja pequeña inferior: es un simulador de
  // aprendizaje y Samuel pidió aprovecharlo para aprender señales.
  {const extraTex=it=>{
    const big=['S-200','S-203','S-220','S-300','S-700'].includes(it.code);
    const cv=document.createElement('canvas');
    cv.width=big?640:320;cv.height=it.island?440:(big?640:320);
    const c=cv.getContext('2d'),ts=big?2:1.6;c.scale(ts,ts); // v5.18: panel grande +25 % lienzo
    const W=cv.width/ts,H=cv.height/ts;
    const lines=String(it.label||'').split('|').filter(Boolean);
    const text=(t,x,y,size,color='#0b2a4a',weight='bold')=>{
     c.fillStyle=color;c.font=weight+' '+size+'px system-ui';
     c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);};
    const wrap=(t,x,y,size,maxW,color='#0b2a4a')=>{
     const words=String(t).split(' ');let line='',yy=y;
     for(const w of words){const test=line?line+' '+w:w;
      if(c.measureText(test).width>maxW&&line){text(line,x,yy,size,color);yy+=size*1.15;line=w;}
      else line=test;}
     if(line)text(line,x,yy,size,color);return yy;};
    if(it.island){
     c.fillStyle='#fff';c.fillRect(3,3,W-6,H-6);
     c.strokeStyle='#004b9b';c.lineWidth=9;c.strokeRect(6,6,W-12,H-12);
     c.fillStyle='#004b9b';c.fillRect(6,6,W-12,44);
     text('SALIDAS →',W/2,29,33,'#fff');
     let yy=86;
     for(const line of lines.slice(0,4)){text(line,W/2,yy,37);yy+=42;}
    }else if(it.code==='S-200'){
     c.fillStyle='#fff';c.fillRect(4,4,W-8,H-8);
     c.strokeStyle='#004b9b';c.lineWidth=8;c.strokeRect(7,7,W-14,H-14);
     text('GLORIETA',W/2,28,34);
     const cx=W/2,cy=150,R=62;
     c.strokeStyle='#333';c.lineWidth=24;c.beginPath();c.arc(cx,cy,R,0,7);c.stroke();
     c.strokeStyle='#fff';c.lineWidth=3;c.setLineDash([8,7]);
     c.beginPath();c.arc(cx,cy,R,0,7);c.stroke();c.setLineDash([]);
     // entrada abajo; salidas en sentido antihorario desde la entrada
     c.strokeStyle='#333';c.lineWidth=20;c.beginPath();
     c.moveTo(cx,cy+R);c.lineTo(cx,H-34);c.stroke();
     arrowDraw(c,cx,H-58,0,34,12,'#fff');
     const n=lines.length;
     lines.forEach((line,i)=>{
      const delta=(i+1)/(n+1)*Math.PI*2; // orden 1ª,2ª,3ª antihorario
      const a=Math.PI/2-delta;
      const x1=cx+Math.cos(a)*R,y1=cy+Math.sin(a)*R;
      const x2=cx+Math.cos(a)*(R+34),y2=cy+Math.sin(a)*(R+34);
      c.strokeStyle='#333';c.lineWidth=16;c.beginPath();
      c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
      c.fillStyle='#004b9b';c.beginPath();c.arc(x2,y2,18,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke();
      text(String(i+1),x2,y2,24,'#fff');});
     let yy=252;
     for(const line of lines.slice(0,4)){text(line,W/2,yy,25);yy+=25;}
    }else if(it.code==='S-203'||it.code==='S-260'){
     c.fillStyle='#fff';c.fillRect(4,4,W-8,H-8);
     c.strokeStyle='#004b9b';c.lineWidth=8;c.strokeRect(7,7,W-14,H-14);
     text(it.code==='S-203'?'CARRIL GLORIETA':'CARRILES',W/2,34,29);
     arrowDraw(c,W*.32,150,-.5,86,22,'#111');
     arrowDraw(c,W*.68,150,0,86,22,'#111');
     text(lines[0]||'1ª',W*.32,238,31);text(lines[1]||'2ª-3ª',W*.68,238,31);
     text('derecha · interior',W/2,282,23,'#333');
    }else if(['S-220','S-250','S-300','S-320','S-520','S-700','S-720','S-730','S-750','S-770'].includes(it.code)){
     c.fillStyle=it.code==='S-720'||it.code==='S-730'?'#e8f3e8':'#fff';
     c.fillRect(4,4,W-8,H-8);c.strokeStyle='#004b9b';c.lineWidth=6;
     c.strokeRect(7,7,W-14,H-14);
     c.font='bold 34px system-ui';
     wrap(lines.join(' ')||it.code,W/2,H/2-18,34,W-44);
    }else if(it.code[0]==='P'){
     c.fillStyle='#fff';c.beginPath();c.moveTo(W/2,10);
     c.lineTo(W-12,H-34);c.lineTo(12,H-34);c.closePath();c.fill();
     c.strokeStyle='#e30613';c.lineWidth=17;c.stroke();
     c.font='bold 30px system-ui';wrap(lines.join(' ')||'!',W/2,H*.62,30,W-76);
    }else if(/^R-[0-9]$/.test(it.code)||['R-5','R-6'].includes(it.code)){
     c.fillStyle='#fff';c.fillRect(18,18,W-36,W-70);
     c.strokeStyle='#004b9b';c.lineWidth=5;c.strokeRect(18,18,W-36,W-70);
     arrowDraw(c,W/2,72,it.code==='R-5'?Math.PI:0,54,15,
      it.code==='R-5'?'#e30613':'#111');
     arrowDraw(c,W/2,122,it.code==='R-5'?0:Math.PI,54,15,
      it.code==='R-5'?'#111':'#e30613');
    }else if(it.code.startsWith('R-4')||['R-401b','R-406','R-410','R-411','R-413','R-417','R-420','R-421','R-422'].includes(it.code)){
     blueDisc(c); // lienzo 192: el disco se dibuja a escala de 128
     c.save();c.translate(W/2,H/2-16);c.scale(1.35,1.35);c.translate(-64,-64);
     blueDisc(c);c.restore();
     c.font='bold 30px system-ui';
     wrap(lines.join(' ')||it.code,W/2,H/2-16,30,118,'#fff');
    }else if(it.code.startsWith('R-')){
     c.fillStyle='#fff';c.beginPath();c.arc(W/2,H/2-16,76,0,7);c.fill();
     c.strokeStyle='#e30613';c.lineWidth=16;
     c.beginPath();c.arc(W/2,H/2-16,68,0,7);c.stroke();
     c.font='bold 29px system-ui';
     wrap(lines.join(' ')||it.code,W/2,H/2-16,29,112);
     c.strokeStyle='#e30613';c.lineWidth=13;c.beginPath();
     c.moveTo(W/2-48,H/2+32);c.lineTo(W/2+48,H/2-64);c.stroke();
    }else if(/^S-8/.test(it.code)){
     c.fillStyle='#fff';c.fillRect(10,42,W-20,92);
     c.strokeStyle='#004b9b';c.lineWidth=5;c.strokeRect(10,42,W-20,92);
     c.font='bold 34px system-ui';wrap(lines.join(' ')||it.code,W/2,88,34,W-36);
    }else{
     blueSquare(c);c.save();c.translate(W/2,H/2-16);
     c.scale(1.35,1.35);c.translate(-64,-64);blueSquare(c);c.restore();
     c.font='bold 32px system-ui';
     wrap(lines.join(' ')||it.code,W/2,H/2-16,32,126,'#fff');
    }
    c.fillStyle='#004b9b';c.fillRect(0,H-30,W,30); // v5.24 franja de código azul, no negra
    text(it.code,W/2,H-15,23,'#fff');
    const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;
    return t;}; // v5.19 mipmaps en TODOS los paneles: sin temblor/pixel a distancia; la memoria sigue capada por el recorte por radio (v5.17)
   const byKey=new Map();
   for(const it of items.extra){
    const k=it.code+'|'+(it.label||'')+(it.island?'|isleta':'');
    if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(it);}
   for(const group of byKey.values()){
    const big=['S-200','S-203','S-220','S-300','S-700'].includes(group[0].code);
    const sc=(group[0].island||DIR_CODES.includes(group[0].code))?DIR_SCALE:SIGN_SCALE;
    const geo=group[0].island?new THREE.PlaneGeometry(.016*sc,.011*sc):new THREE.PlaneGeometry((big?.0135:.0088)*sc,(big?.0135:.0088)*sc);
    place(basic(geo,0x9aa1a8,group.length),flipped(group),.026,.09);
    // v5.24 halo blanco 4 % mayor tras el panel (antes silueta negra
    // 0x14181c: Samuel, «el negro en los carteles no queda bien»):
    // despega el panel del cielo/edificios sin marco negro.
    const edge=group[0].island?new THREE.PlaneGeometry(.016*sc*1.04,.011*sc*1.04):new THREE.PlaneGeometry((big?.0135:.0088)*sc*1.04,(big?.0135:.0088)*sc*1.04);
    place(basic(edge,0xffffff,group.length),group,.026,.115);
    const mesh=new THREE.InstancedMesh(geo,
     signMat(new THREE.MeshBasicMaterial({map:extraTex(group[0]),transparent:true,
      side:THREE.FrontSide})),Math.max(1,group.length));
    place(mesh,group,.026,.14);
    if(group[0].island){ // patas del panel de salidas ampliado
     const leg=new THREE.InstancedMesh(new THREE.CylinderGeometry(.00045,.00045,.0082,6),
      new THREE.MeshLambertMaterial({color:0x8a949c}),group.length*2);
     group.forEach((it,i)=>{const y=groundY(it.x,it.z)+deckLiftAt(it.x,it.z);
      const rx=it.fz,rz=-it.fx;
      [-.70,.70].forEach((off,j)=>{
       m.compose(new THREE.Vector3((it.x+rx*off)*S,y+.0041,(it.z+rz*off)*S),
        new THREE.Quaternion(),one);leg.setMatrixAt(i*2+j,m);});});
     leg.instanceMatrix.needsUpdate=true;layers.vertical.add(leg);}}}
}
 await bootStage(92,'Semáforos…');
 // ===== Sistema semafórico de circulación =====
 // 128 puntos OSM -> cruces por proximidad (enlace simple 40 m). Cada semáforo
 // se asocia a su acceso (calle más cercana, sentido hacia el centro del cruce),
 // fase por eje dominante del cruce, línea de detención pintada, peatonal en
 // pasos cercanos y desfase de ola verde (~30 km/h) según posición del cruce.
 {const sig=data.signals,parent=sig.map((_,i)=>i);
  const find=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;};
  for(let i=0;i<sig.length;i++)for(let j=i+1;j<sig.length;j++)
   if(Math.hypot(sig[i][0]-sig[j][0],sig[i][1]-sig[j][1])<=40)parent[find(i)]=find(j);
  const groups=new Map();
  sig.forEach((p,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i);});
  const clusters=[...groups.values()].map(idxs=>{
   const cx=idxs.reduce((a,i)=>a+sig[i][0],0)/idxs.length,cz=idxs.reduce((a,i)=>a+sig[i][1],0)/idxs.length;
   return {idxs,cx,cz,offset:((cx*.72+cz*.69)/8.3%60+60)%60};});
  // Rejilla de segmentos para auditar que ningún poste quede en calzada
  const segGrid=new Map(),CELL=40;
  for(const r of data.roads)for(let k=0;k<r.pts.length-1;k++){const a=r.pts[k],b=r.pts[k+1];
   const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,sg={r,a,b,ux:dx/L,uz:dz/L};
   for(let gx=Math.floor((Math.min(a[0],b[0])-14)/CELL);gx<=Math.floor((Math.max(a[0],b[0])+14)/CELL);gx++)
    for(let gz=Math.floor((Math.min(a[1],b[1])-14)/CELL);gz<=Math.floor((Math.max(a[1],b[1])+14)/CELL);gz++){
     const key=gx+','+gz;if(!segGrid.has(key))segGrid.set(key,[]);segGrid.get(key).push(sg);}}
  const nearSegs=(x,z)=>{const out=[];
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    for(const sg of (segGrid.get((Math.floor(x/CELL)+i)+','+(Math.floor(z/CELL)+j))||[]))out.push(sg);
   return out;};
  const segDist=(x,z,sg)=>{const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
   let t=((x-sg.a[0])*dx+(z-sg.a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
   return Math.hypot(x-(sg.a[0]+dx*t),z-(sg.a[1]+dz*t));};
  // profundidad dentro de la envolvente de alguna calzada (<=0 = en acera)
  const depthAt=(x,z)=>{let m=-1e9;
   for(const sg of nearSegs(x,z))m=Math.max(m,sg.r.w/2-.2-segDist(x,z,sg));return m;};
  // huella de edificios: ningún poste corregido puede quedar dentro
  const bGrid=new Map();
  for(const b of data.buildings){const xs=b.pts.map(q=>q[0]),zs=b.pts.map(q=>q[1]);
   const bb={pts:b.pts,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
   for(let gx=Math.floor(bb.x0/CELL);gx<=Math.floor(bb.x1/CELL);gx++)
    for(let gz=Math.floor(bb.z0/CELL);gz<=Math.floor(bb.z1/CELL);gz++){
     const key=gx+','+gz;if(!bGrid.has(key))bGrid.set(key,[]);bGrid.get(key).push(bb);}}
  const inBuilding=(x,z)=>{for(const b of (bGrid.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))||[])){
    if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;let inside=false;const pts=b.pts;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){const xi=pts[i][0],zi=pts[i][1],xj=pts[j][0],zj=pts[j][1];
     if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/((zj-zi)||1e-9)+xi))inside=!inside;}
    if(inside)return true;}return false;};
  const postBad=(x,z)=>depthAt(x,z)>0||inBuilding(x,z);
  // Solo se mueven los postes auditados (en calzada/margen o en edificio):
  // se busca la esquina de acera libre más cercana; el resto queda intacto.
  const clearOfRoad=(x,z,hx,hz,side)=>{if(!postBad(x,z))return[x,z];
   let bx=x,bz=z,bs=1e9;
   for(const back of[0,1,2,3,4.5,6,8,10,13,16,20,25,30,40])for(const extra of[0,.7,1.4,2.1,2.8,3.5,4.2,5,6.5,8])
    for(const lat of[0,-.7,-1.4]){
    const cx=x-hx*back-hz*side*(extra+lat),cz=z-hz*back+hx*side*(extra+lat);
    const score=(postBad(cx,cz)?1000+Math.max(0,depthAt(cx,cz))+(inBuilding(cx,cz)?50:0):0)+back+extra*2+Math.abs(lat)*3;
    if(score<bs){bx=cx;bz=cz;bs=score;}}
   if(postBad(bx,bz))for(let r=1;r<=18;r+=1)for(let a=0;a<24;a++){
    const cx=x+Math.cos(a/24*6.283)*r,cz=z+Math.sin(a/24*6.283)*r;
    if(!postBad(cx,cz))return[cx,cz];}
   return[bx,bz];};
  // acceso de cada semáforo: segmento de calle más cercano, proyectado al eje
  const items=sig.map((p,i)=>{
   let best=null,bd=1e9;
   for(const r of data.roads)for(let k=0;k<r.pts.length-1;k++){const a=r.pts[k],b=r.pts[k+1];
    const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;
    let t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
    const q=[a[0]+dx*t,a[1]+dz*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(d<bd){bd=d;const L=Math.sqrt(L2);best={r,q,ux:dx/L,uz:dz/L};}}
   const cl=clusters.find(c=>c.idxs.includes(i));
   let hx=best.ux,hz=best.uz;
   if((cl.cx-p[0])*hx+(cl.cz-p[1])*hz<0){hx=-hx;hz=-hz;} // sentido hacia el cruce
   const fwd=(hx*best.ux+hz*best.uz)>0;
   const lanes=Math.max(1,fwd?(best.r.lf||1):(best.r.lb||1));
   const total=(best.r.lf||0)+(best.r.lb||0),laneW=total?Math.min(Math.max(best.r.lane_w||3,3),best.r.w/total):3;
   const carW=total?total*laneW:best.r.w;
   // banda de carriles del acceso (coords. normal n=(-uz,ux), derecha del eje)
   const centerOff=-carW/2+(best.r.lb||0)*laneW;
   let band=fwd?[centerOff,carW/2]:[-carW/2,centerOff];
   if(band[1]-band[0]<1.5)band=fwd?[0,carW/2]:[-carW/2,0];
   // Esquina derecha del acceso: lateral sobre la acera (fuera de la
   // envolvente w/2, no solo de los carriles) y longitudinal antes de la
   // calle transversal. Derecha del conductor en x=este,z=sur: (-hz,hx).
   const rx=-hz,rz=hx,s=(best.q[0]-cl.cx)*hx+(best.q[1]-cl.cz)*hz;
   let crossW=0;for(const sg of nearSegs(cl.cx,cl.cz))
    if(Math.abs(sg.ux*hx+sg.uz*hz)<.45&&segDist(cl.cx,cl.cz,sg)<14)crossW=Math.max(crossW,sg.r.w);
   const target=-((crossW||7)/2+1.1);
   let sp=s;if(s>target&&s>-18)sp=target;else if(s<=-18)sp=s-1;else sp=s-.6;
   const bx=best.q[0]+hx*(sp-s),bz=best.q[1]+hz*(sp-s),lat=best.r.w/2+.65;
   const pole=clearOfRoad(bx+rx*lat,bz+rz*lat,hx,hz,1);
   return {p,cl,hx,hz,ux:best.ux,uz:best.uz,axis:Math.atan2(hz,hx),w:best.r.w,
    stopW:Math.min(best.r.w,Math.max(2.6,lanes*laneW)),band,
    poleX:pole[0],poleZ:pole[1],stopX:bx+hx*1.1,stopZ:bz+hz*1.1,phase:0};});
  // sin postes solapados en la misma esquina: el duplicado retrocede por la acera
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){let n=0;
   while(Math.hypot(items[i].poleX-items[j].poleX,items[i].poleZ-items[j].poleZ)<1.5&&n<4){
    items[j].poleX+=-items[j].hx*2.4-items[j].hz*.8;
    items[j].poleZ+=-items[j].hz*2.4+items[j].hx*.8;n++;}
   if(postBad(items[j].poleX,items[j].poleZ)){
    const q=clearOfRoad(items[j].poleX,items[j].poleZ,items[j].hx,items[j].hz,1);
    items[j].poleX=q[0];items[j].poleZ=q[1];}}
  // Separación final: si al despejar un poste volvió junto a otro, se
  // desplaza a la derecha por la acera y se vuelve a despejar.
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)
   if(Math.hypot(items[i].poleX-items[j].poleX,items[i].poleZ-items[j].poleZ)<1.5){
    items[j].poleX+=-items[j].hz*1.8-items[j].hx*1.2;
    items[j].poleZ+=items[j].hx*1.8-items[j].hz*1.2;
    const q=clearOfRoad(items[j].poleX,items[j].poleZ,items[j].hx,items[j].hz,1);
    items[j].poleX=q[0];items[j].poleZ=q[1];}
  for(const cl of clusters){ // eje dominante y reparto en 2 fases compatibles
   let sx=0,sy=0;for(const i of cl.idxs){sx+=Math.cos(2*items[i].axis);sy+=Math.sin(2*items[i].axis);}
   const dom=Math.atan2(sy,sx)/2;
   for(const i of cl.idxs){let d=Math.abs(((items[i].axis-dom)%Math.PI+Math.PI)%Math.PI);
    if(d>Math.PI/2)d=Math.PI-d;items[i].phase=(cl.idxs.length>1&&d>Math.PI/4)?1:0;}}
  // postes en la esquina derecha, cabezales orientados al conductor y 3 lámparas
  const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0007,.0007,.034,5),new THREE.MeshLambertMaterial({color:0x7d8891}),sig.length);
  const head=new THREE.InstancedMesh(new THREE.BoxGeometry(.0032,.0105,.0028),new THREE.MeshLambertMaterial({color:0x1e5631}),sig.length);
  const lamp=new THREE.InstancedMesh(new THREE.SphereGeometry(.00115,8,6),new THREE.MeshBasicMaterial({color:0xffffff}),sig.length*3);
  const m=new THREE.Matrix4(),one=new THREE.Vector3(1,1,1);
  const stopPos=[],stopCol=[],white=new THREE.Color(0xf4f4ee);
  items.forEach((it,i)=>{const px=it.poleX,pz=it.poleZ,y=groundY(px,pz)+deckLiftAt(px,pz);
   const yaw=Math.atan2(-it.hx,-it.hz),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0));
   m.compose(new THREE.Vector3(px*S,y+.017,pz*S),new THREE.Quaternion(),one);pole.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(px*S,y+.0355,pz*S),q,one);head.setMatrixAt(i,m);
   [.039,.0355,.032].forEach((h,k)=>{
    m.compose(new THREE.Vector3((px-it.hx*.17)*S,y+h,(pz-it.hz*.17)*S),new THREE.Quaternion(),one);
    lamp.setMatrixAt(i*3+k,m);lamp.setColorAt(i*3+k,new THREE.Color(0x331111));});
   // línea de detención solo sobre los carriles del acceso, antes del cruce
   const nx=-it.uz,nz=it.ux,[o0,o1]=it.band;
   const qd=[[it.stopX+nx*o0-it.hx*.22,it.stopZ+nz*o0-it.hz*.22],
             [it.stopX+nx*o1-it.hx*.22,it.stopZ+nz*o1-it.hz*.22],
             [it.stopX+nx*o1+it.hx*.22,it.stopZ+nz*o1+it.hz*.22],
             [it.stopX+nx*o0+it.hx*.22,it.stopZ+nz*o0+it.hz*.22]]
    .map(pt=>[pt[0]*S,groundY(pt[0],pt[1])+.0056+deckLiftAt(pt[0],pt[1]),pt[1]*S]); // detención sobre pavimento unificado
   tri(stopPos,qd[0],qd[1],qd[2]);tri(stopPos,qd[0],qd[2],qd[3]);
   for(let k=0;k<6;k++)stopCol.push(white.r,white.g,white.b);});
  const stopMesh=new THREE.Mesh(merged(stopPos,stopCol),
   new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  // peatonal: en ambas esquinas del paso de cebra (sobre la acera, fuera de
  // la calzada), cabezal mirando al peatón que espera en la acera de enfrente
  const crossings=(data.signs||[]).filter(x=>x.k==='crossing'),pedItems=[];
  for(const cl of clusters){
   const near=crossings.map(c=>({c,d:Math.hypot(c.x-cl.cx,c.z-cl.cz)}))
    .filter(o=>o.d<=30).sort((a,b)=>a.d-b.d);
   const chosen=[];
   for(const o of near){if(chosen.length>=6)break;
    if(chosen.some(q=>Math.hypot(q.c.x-o.c.x,q.c.z-o.c.z)<8))continue;chosen.push(o);}
   for(const o of chosen){
    let ni=cl.idxs[0],nd=1e9;
    for(const i of cl.idxs){const d=Math.hypot(sig[i][0]-o.c.x,sig[i][1]-o.c.z);if(d<nd){nd=d;ni=i;}}
    let best=null,bd=1e9;
    for(const sg of nearSegs(o.c.x,o.c.z)){const d=segDist(o.c.x,o.c.z,sg);
     if(d<bd){bd=d;best=sg;}}
    if(!best||bd>18||best.r.c==='service')continue;
    const dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],L2=dx*dx+dz*dz||1;
    let t=((o.c.x-best.a[0])*dx+(o.c.z-best.a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
    const qx=best.a[0]+dx*t,qz=best.a[1]+dz*t;
    const sign=((qx-cl.cx)*best.ux+(qz-cl.cz)*best.uz)>=0?1:-1; // lado lejos del cruce
    for(const side of[-1,1]){const nx=-best.uz,nz=best.ux,lat=best.r.w/2+.65;
     const ex=qx+nx*side*lat+best.ux*sign*1.9,ez=qz+nz*side*lat+best.uz*sign*1.9;
     // despejar de cualquier calzada moviéndose por la acera (ambos sentidos)
     let bx=ex,bz=ez;
     if(postBad(ex,ez)){let bs=1e9;
      for(const back of[0,1.2,2.4,3.6,5,7,9,12,16,20,25,30,40])for(const extra of[0,.7,1.4,2.1,2.8,3.5,4.2,5,6.5,8])
       for(const dir of[1,-1])for(const lat of[0,-.7,-1.4]){
        const cx=ex+best.ux*dir*back+nx*side*(extra+lat),
         cz=ez+best.uz*dir*back+nz*side*(extra+lat);
        const score=(postBad(cx,cz)?1000+Math.max(0,depthAt(cx,cz))+(inBuilding(cx,cz)?50:0):0)+back+extra*2+Math.abs(lat)*3;
        if(score<bs){bx=cx;bz=cz;bs=score;}}
      if(postBad(bx,bz))for(let r=1;r<=18;r+=1)for(let a=0;a<24;a++){
       const cx=ex+Math.cos(a/24*6.283)*r,cz=ez+Math.sin(a/24*6.283)*r;
       if(!postBad(cx,cz)){bx=cx;bz=cz;r=99;break;}}}
     pedItems.push({x:bx,z:bz,cl,phase:1-items[ni].phase,
      fx:-nx*side,fz:-nz*side});}}} // mira a través del paso
  // Sin postes peatonales duplicados del mismo paso (cruces vecinos
  // compartían paso): se queda el primero de cada esquina.
  for(let i=pedItems.length-1;i>=0;i--)
   if(pedItems.some((q,j)=>j<i&&Math.hypot(q.x-pedItems[i].x,q.z-pedItems[i].z)<2))
    pedItems.splice(i,1);
  const pedPole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0006,.0006,.024,5),new THREE.MeshLambertMaterial({color:0x7d8891}),Math.max(1,pedItems.length));
  const pedHead=new THREE.InstancedMesh(new THREE.BoxGeometry(.0026,.007,.0022),new THREE.MeshLambertMaterial({color:0x1e5631}),Math.max(1,pedItems.length));
  const pedLamp=new THREE.InstancedMesh(new THREE.SphereGeometry(.001,8,6),new THREE.MeshBasicMaterial({color:0xffffff}),Math.max(1,pedItems.length*2));
  pedItems.forEach((pd,i)=>{const y=groundY(pd.x,pd.z)+deckLiftAt(pd.x,pd.z);
   const yaw=Math.atan2(pd.fx,pd.fz),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0));
   m.compose(new THREE.Vector3(pd.x*S,y+.012,pd.z*S),new THREE.Quaternion(),one);pedPole.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(pd.x*S,y+.0255,pd.z*S),q,one);pedHead.setMatrixAt(i,m);
   [.0275,.0235].forEach((h,k)=>{m.compose(new THREE.Vector3((pd.x+pd.fx*.15)*S,y+h,(pd.z+pd.fz*.15)*S),new THREE.Quaternion(),one);
    pedLamp.setMatrixAt(i*2+k,m);pedLamp.setColorAt(i*2+k,new THREE.Color(0x331111));});});
  layers.semaforos.add(pole,head,lamp,stopMesh,pedPole,pedHead,pedLamp);
  signalSys={items,pedItems,clusters,lamp,pedLamp,last:-1};}
 buildRoadIndex(data); // índice semántico Profe sobre la geometría final
 document.getElementById('stats').textContent=
  `${data.buildings.length} edificios · ${data.roads.length} tramos · carriles ≥3 m, rotondas de 2 carriles cómodos donde cabe · aceras y esquinas con bordillo · ${data.signals.length} semáforos en esquina en ${signalSys?signalSys.clusters.length:0} cruces (ciclo 60 s, ola verde) · coche 4,5×1,8 m · flechas en carriles, entradas, salidas y anillo antihorario; edificios recortados fuera de calzada, ceda/stop en suelo y vertical reglamentaria con cara al conductor (límites y sentido prohibido derivados, marcados inferido); primera persona panorámica 120° (+20 % sobre 100°) con espejos funcionales/movibles sin deformar mandos ni espejos, interior moderno con pantalla Profe DGT integrada e inclinada, tablero en capas y zona de pies despejada; vertical oficial con halo retrorreflectante día/noche · computadora Profe DGT activa: localización vía/carril/límite, registro de señales, sensores 360° con planta tipo Tesla en pantalla del coche y panel, voz por speakers con subtítulos, pregunta interactiva y pausa-flash; cuadro del volante vivo (velocímetro 0-240, marcas 30/40/50/100, consejo de marcha/rutina) y computadora con más datos de aprendizaje (semáforo/señales, distancia de detención, pendiente y lección DGT contextual) flechitas de orientación por carril y combos de giro izquierda/recto/derecha por carril en la planta (próximo cruce en ámbar con distancia y movimientos de mi carril) para orientarse y saber cuándo girar en primera persona; carrocería fina estilo GT elegante con capó inclinado subido, frontal/trasera afinados (faros rasgados, pilotos redondos, difusor y escapes), pilares/esquinas de ventana más finos y espejos laterales modernos de carcasa ovalada baja en la base del pilar A/esquina de la puerta (posición de los círculos de Samuel), al color de la carrocería y orientados al conductor para verlos girando la cabeza sin tapar pantallas; detalles finos de carrocería (nervios del capó, juntas de puerta, matrículas, reflectores, spoiler y llantas de radios) y cabeza 3D flotante transparente en la posición y altura del piloto sentado, que gira mirando hacia donde mira la cámara sin tapar la vista; espejos laterales un poco más hacia el habitáculo (rayas verdes de Samuel en planta, no sobre el capó) y ajuste horizontal del asiento/cabeza hacia los lados (±10 cm, guardado) en el panel Vista; mensajes de acción del cuadro y la computadora parpadean al aparecer/cambiar (urgente frenar en rojo-ámbar con recordatorio, texto siempre legible); paneles Profe/Vista transparentes y minimizables, Profe aún más transparente en modo ciudad y pantalla del coche ancha integrada sobre el tablero sin tapar el parabrisas; pasos de rueda reparados en las 4 llantas con aleta y paso recortado, y señales verticales +15 % y otro +5 % general (+10 % rotonda/dirección con letras), colores oficiales saturados con bordes/halos de máximo contraste y esquinas fuera de calzada · ${window.__citiVertical?window.__citiVertical.signs:0} señales verticales DGT en ${window.__citiVertical?window.__citiVertical.poles:0} postes (varias por poste donde coinciden; derivadas marcadas inferido en informe) · capa de paradas de autobús: ${window.__citiBusStops?window.__citiBusStops.total:0} paradas OSM con nombre/líneas re-extraídos (A ${window.__citiBusStops?window.__citiBusStops.A:0} listas con zona reservada, B ${window.__citiBusStops?window.__citiBusStops.B:0} en carril/bahía, C ${window.__citiBusStops?window.__citiBusStops.C:0} a revisar sin pintar ni rutear), zona BUS de 20 m sin aparcamiento, bahía en margen o ensanche mínimo donde faltaba sitio y marquesina solo donde OSM dice shelter · carril compartido legal en ambos sentidos en ${window.__citiShared?window.__citiShared.roads:0} vías de un carril (Profe, combos, planta y grafo ya no lo tratan como sentido único) · grafo dirigido base desde la geometría final (${window.__citiGraph?window.__citiGraph.nodes:0} nodos, ${window.__citiGraph?window.__citiGraph.edges:0} aristas por sentido legal, paradas A/B como nodos) listo para el tráfico por capas · coche v5.15 híbrido visibilidad: cabina alta (ojo 1,37 m, techo ~1,47 m, cintura 0,92 m, asientos +8 cm, interior +4,5 cm) y capó curvo estilo Ferrari con caída 0,94->0,74 m estrechándose al morro, faros/parrilla reacomodados y espejos en su planta z=0,68 a la cintura nueva, para ver las líneas cercanas (~2,9 m de suelo ciego) sin perder la línea GT · v5.16 laterales frontales uniformes (corona de aleta continua con el capó, sin escalón) y anti-bloqueo de pestaña (resolución adaptativa, sin blur en móvil, espejos/repintados aligerados) · zonas de vida v5.14: ${window.__citiLife?window.__citiLife.zones:0} zonas cubriendo ${window.__citiLife?window.__citiLife.segmentsAssigned:0}/${window.__citiLife?window.__citiLife.segmentsTotal:0} segmentos, ${window.__citiLife?window.__citiLife.ready:0}/${window.__citiLife?window.__citiLife.places:0} lugares con acceso listo + ${window.__citiLife?window.__citiLife.portals:0} portales externos (Trueta, Estadi, Salt, Sant Feliu, Santa Coloma), ${window.__citiLife?window.__citiLife.gateways:0} puertas de zona en transiciones reales, vertical/horizontal específica por tipo de lugar y matriz origen-destino ${window.__citiLifeOD?window.__citiLifeOD.reachablePct:0}% alcanzable con escenarios escolar/punta/mercado/comercio/ocio/partido/sábado listos para actores (curado sobre OSM, no inventario oficial) · v5.17 memoria GPU: modo seguro móvil (sin antialias en táctil, DPR ≤1,25 solo a la baja, far por modo), paneles con lienzo menor sin mipmaps y recorte por distancia con texturas solo en radio útil contra el crash «¡Vaya!» de Chrome · v5.18 aleta frontal uniforme sobre la rueda (corona continua hasta el arco, sin escalón), calidad recuperada sin crash (DPR adaptativo 1,25->1,5 solo si sobra frame, paneles con lienzo mayor y mipmaps, anisotropía 8) y pantalla computadora más legible (50 cm, lienzo 960x461 y letra de datos/lección mayor) · v5.19 calidad estabilizada: antialias de vuelta y DPR fijo 1,75 en móvil desde el arranque (antes 1,25 sin antialias esperando subir, de ahí el pixelado), anisotropía 16, mipmaps en todos los paneles y solo bajada de emergencia si el frame se sostiene lento, sin oscilar; memoria de texturas sigue capada por distancia contra el crash · v5.20 pantalla de espera/intro: overlay opaco desde el primer pintado que bloquea todo toque mientras la ciudad se monta (~15 s en móvil), progreso real por fases de carga (datos, calles, aceras, edificios, pintura, vertical, semáforos) cediendo el hilo para que la barra pinte, y desbloqueo solo con la ciudad construida y frames estables; si algo falla o tarda >60 s, mensaje con botón de recargar en vez de intro eterna · v5.21 imagen más estable: DPR 2 fijo con antialias también en móvil (la calidad original, sin el dentado de 1,75 en primera persona), emergencia solo con frame sostenido >42 ms y suelo 1,5 sin caer a pixelado ni oscilar, compensado con recorte de instancias a 360 m en conducción y espejos cada 3 frames; memoria de texturas sigue capada por distancia contra el crash · v5.22 encuadre inicial tras la intro: la cámara se reencuadra al terminar la carga con la cota real del relieve (antes se encuadraba antes de cargar, con cota cero, y el coche aparecía abajo/descentrado), ya alejada ~36 m y centrada en el coche sin tener que minimizar a mano; botón Modo ciudad y simulacro con su distancia cercana de siempre · v5.23 calidad genial estable: DPR 2 fijo con antialias toda la sesión, sin la bajada de emergencia que pixelaba la primera persona a los pocos segundos (capturas 22:28 vs anteriores nítidas), compensado con recorte de instancias a 340 m; memoria de texturas sigue capada por distancia contra el crash · v5.24 mundo estable al acercar/alejar: postes, cabezales de semáforo, caras de señal, pictogramas, coches aparcados y marquesinas fuera del recorte por distancia (ya no desaparecen al hacer zoom ni al desplazar la vista; solo se recortan los paneles de orientación con lienzo grande, con foco en lo mirado y crecimiento inmediato), y sin negro dominante en carteles: halo blanco tras el panel, franja de código y bordes en azul oficial, texto azul marino, postes galvanizados claros y cabezales de semáforo verde oscuro (el pictograma oficial negro de peatón/flechas se queda, es el del catálogo DGT) · v5.25 fichas Drive DGT en la computadora: las 22 fichas t01-t11 y los paneles A/E/M/N/P/R/S de la repo DGT-GASDRIVE de Samuel pasados a data/fichas.json (236 tarjetas de señal por código, 286 tarjetas de estudio normas/auxilios/mecánica/medio, 842 preguntas y 101 tips); la lección de la pantalla Profe muestra la tarjeta de la señal que tienes delante con su referencia de ficha, rotando tarjetas/tips sin señal protagonista, y el test pregunta del banco real con su explicación; pantalla más legible (una fila menos, letra mayor, caja de lección más alta) y conducción menos errática: pedales analógicos con rampa, dirección suavizada, límite de tirón y física en subpasos fijos de 1/120 s igual a cualquier fps, para poder leer la pantalla conduciendo · v5.26 marcas de misión y de cada coche conductor: registro de puertas como datos (data/misiones.json), primera misión completa «Incorporación: ¿quién afloja?» en Carrer d'Emili Grahit con actor prioritario, pregunta A/B/C, cinta de ruta hasta la próxima puerta, banda de decisión, fin de carril, hueco entre coches pintado y medido en verde/ámbar/rojo, pausa-flash si fuerzas en paralelo y veredicto 6 criterios; cada coche conductor (tú, actor y tráfico del simulacro) lleva halo de huella, chevron, estela de trayectoria, cinta de frenado según velocidad, flecha de intención con intermitente y etiqueta mínima en los relevantes, sin teñir la carrocería; ayudas guiado/avisos/examen (en examen sin marcas de misión) y pavimento oficial DGT intocable · v5.27 sensor de trayectoria siempre con tu coche: chevrons verdes sobre el pavimento delante (trayectoria real caminando la red por sentidos legales, gira con tu intermitente en el próximo cruce) y detrás (de dónde vienes), salidas laterales del cruce en ámbar si no has elegido, y color de plan verde/ámbar/rojo ante cruce, ceda, paso, semáforo o sentido contrario, en libre, ciudad, primera persona, misión y simulacro; solo se apaga en examen o desde Capas, sin texturas nuevas`;
 await bootStage(96,'Estabilizando la ciudad…');
 buildCullRegistry();
}

// ===== Recorte por distancia: solo paneles con textura grande =====
// v5.17: toda Girona se dibujaba siempre y cientos de texturas de
// panel con nombre residentes en GPU (>200 MB estimados) hacían que
// Chrome matara la pestaña («¡Vaya!»). El recorte compactaba TODOS
// los InstancedMesh de vertical/semáforos/señalización a un radio
// alrededor del COCHE, con histéresis del 25 % al cambiar el zoom.
// v5.24 (Samuel: «cuando me acerco mucho, me alejo mucho, desaparecen
// los postes de las señales y los semáforos; estabiliza también las
// otras partes del mundo»): ese recorte era la causa. Al desplazar la
// vista lejos del coche, lo mirado quedaba fuera del radio y los
// postes se esfumaban; al hacer zoom, el radio solo se recalculaba
// tras variar un 25 % y todo aparecía/desaparecía de golpe.
// Arreglo: fuera del recorte todo lo que no lleva textura grande
// (postes, cabezales y patas de semáforo, caras y halos de señal,
// pictogramas compartidos de 256 px, números de límite, coches
// aparcados, marquesinas): es geometría instanciada barata, una
// llamada de dibujo por tipo, y ya no puede desaparecer nunca.
// Solo se recortan los paneles de orientación con lienzo propio
// (>=320 px, la memoria que causaba el crash), con foco en lo que se
// está mirando (objetivo de la cámara en órbita; el coche en
// conducción), radio generoso y crecimiento inmediato al alejar:
// el borde del recorte queda fuera de la vista, sin saltos.
// Lámparas de semáforo fuera del recorte: su índice lo usa stepSignals.
let cullReg=[],cullCX=1e9,cullCZ=1e9,cullR=0;
function buildCullRegistry(){
 cullReg=[];const texRefs=new Map();
 for(const layer of[layers.vertical,layers.semaforos,layers.senalizacion])
  layer.traverse(o=>{if(!o.isInstancedMesh)return;
   if(signalSys&&(o===signalSys.lamp||o===signalSys.pedLamp))return;
   o.frustumCulled=false; // instanciado repartido por la ciudad: sin culling por malla
   const tex=(o.material&&o.material.map)||null;
   if(!tex||!tex.image||tex.image.width<=256)return; // v5.24: solo paneles con lienzo grande
   const n=o.count,mat=new Float32Array(o.instanceMatrix.array.subarray(0,n*16));
   const col=o.instanceColor?new Float32Array(o.instanceColor.array.subarray(0,n*3)):null;
   const pos=new Float32Array(n*2);
   for(let i=0;i<n;i++){pos[i*2]=mat[i*16+12];pos[i*2+1]=mat[i*16+14];}
   texRefs.set(tex,(texRefs.get(tex)||0)+1);
   cullReg.push({mesh:o,n,mat,col,pos,tex,texLive:false,near:n});});
 for(const e of cullReg)e.texShared=e.tex&&texRefs.get(e.tex)>1;
 cullCX=1e9;updateCull(true);}
function updateCull(force){
 if(!cullReg.length)return;
 const drive=(typeof firstPerson!=='undefined'&&firstPerson)||(typeof driving!=='undefined'&&driving);
 // Foco en lo mirado, no solo en el coche: en órbita manda el objetivo
 // de la cámara (si desplazas la vista, los paneles de ahí se quedan).
 const cx=drive&&typeof P!=='undefined'&&P?P.x*S:controls.target.x,
       cz=drive&&typeof P!=='undefined'&&P?P.z*S:controls.target.z;
 const camD=camera.position.distanceTo(controls.target);
 const R=drive?4.2:Math.max(4.2,Math.min(40,camD*2.4)); // >=420 m: borde fuera de vista
 const far=(typeof firstPerson!=='undefined'&&firstPerson)?9:Math.max(12,Math.min(70,R*2.2));
 if(Math.abs(camera.far-far)>1){camera.far=far;camera.updateProjectionMatrix();}
 // Crecer enseguida al alejar (nada aparece de golpe); encoger solo
 // con un cambio grande (zoom muy adentro o pasar a conducir), y aun
 // así el radio mínimo de 420 m deja el borde lejos de la vista.
 if(!force&&Math.hypot(cx-cullCX,cz-cullCZ)<.12&&R<cullR*1.03&&R>cullR*.6)return;
 cullCX=cx;cullCZ=cz;cullR=R;const R2=R*R;let nearTot=0,texLive=0,texBytes=0;
 for(const e of cullReg){let k=0;
  for(let i=0;i<e.n;i++){const dx=e.pos[i*2]-cx,dz=e.pos[i*2+1]-cz;
   if(dx*dx+dz*dz>R2)continue;
   e.mesh.instanceMatrix.array.set(e.mat.subarray(i*16,i*16+16),k*16);
   if(e.col&&e.mesh.instanceColor)
    e.mesh.instanceColor.array.set(e.col.subarray(i*3,i*3+3),k*3);
   k++;}
  e.near=k;nearTot+=k;e.mesh.count=k;e.mesh.visible=k>0;
  e.mesh.instanceMatrix.needsUpdate=true;
  if(e.col&&e.mesh.instanceColor)e.mesh.instanceColor.needsUpdate=true;
  if(e.tex&&!e.texShared){
   if(k>0&&!e.texLive){e.tex.needsUpdate=true;e.texLive=true;}
   else if(k===0&&e.texLive){e.tex.dispose();e.texLive=false;}}
  if(e.tex&&(e.texLive||e.texShared)){texLive++;
   const im=e.tex.image;if(im)texBytes+=im.width*im.height*4*(e.tex.generateMipmaps?1.33:1);}}
 window.__citiCull={meshes:cullReg.length,total:cullReg.reduce((a,e)=>a+e.n,0),
  near:nearTot,radiusM:Math.round(R*100),texLive,
  texMB:+(texBytes/1048576).toFixed(1),dpr:dprCur};}

// ===== Coche jugador 4,5×1,8 m: dirección hidráulica, peso e inercia =====
const car=new THREE.Group(); scene.add(car); let cabinMesh=null, interiorMirror=null; const sideMirrorGroups=[];
const M=m=>m*S;
{const redM=new THREE.MeshLambertMaterial({color:0xd92323});
 const darkRedM=new THREE.MeshLambertMaterial({color:0xb81c1c});
 const floorM=new THREE.MeshLambertMaterial({color:0x252a2e});
 const trimM=new THREE.MeshLambertMaterial({color:0x14181b});
 const chromeM=new THREE.MeshLambertMaterial({color:0xc8d2d8});
 const panel=(w,h,d,mat,x,y,z,rx=0,rz=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(M(w),M(h),M(d)),mat);
  m.position.set(M(x),M(y),M(z));m.rotation.x=rx;m.rotation.z=rz;car.add(m);return m;};
 // Carrocería hueca y fina (v5.4): solo paneles exteriores, sin bloque
 // macizo atravesando el habitáculo.
 // v5.15 híbrido visibilidad (análisis 31-dic, voto de Samuel): cabina
 // más alta (ojo 1,37 m, techo ~1,47 m, cintura 0,92 m) Y capó curvo
 // con caída estilo Ferrari, no meseta cuadrada: perfil 0,94 m junto
 // al parabrisas -> 0,885 m en el medio -> 0,74 m en el borde del
 // morro, estrechándose 1,66 -> ~1,44 m con esquinas achaflanadas y
 // cúpula central (power dome) con nervios. El suelo pasa a verse a
 // ~2,9 m del parachoques (antes ~4,0 m): líneas cercanas legibles.
 panel(1.64,.08,4.34,floorM,0,.32,0); // suelo del habitáculo/maletero
 {const hoodM=redM.clone();hoodM.side=THREE.DoubleSide;
  // Rejilla longitudinal x transversal: caída curva + estrechamiento
  // + corona central; faldones laterales de 6 cm cierran el panel.
  const prof=[[0.78,0.940,0.830],[1.05,0.922,0.828],[1.35,0.895,0.815],
   [1.65,0.855,0.795],[1.92,0.800,0.765],[2.10,0.762,0.735],[2.24,0.740,0.700]];
  const across=[-1,-0.72,-0.38,0,0.38,0.72,1];
  const topY=(y,u)=>y+0.018*(1-u*u)-0.030*Math.pow(Math.abs(u),3); // cúpula + caída a aletas
  const pos=[],idx=[];
  prof.forEach(([z,y,hw])=>across.forEach(u=>pos.push(M(u*hw),M(topY(y,u)),M(z))));
  const NA=across.length;
  for(let i=0;i<prof.length-1;i++)for(let j=0;j<NA-1;j++){
   const a=i*NA+j,b=a+1,c=a+NA,d=c+1;idx.push(a,c,b,b,c,d);}
  // faldón perimetral (laterales + borde delantero) hacia abajo 6 cm
  const skirt=(pts)=>{const st=pos.length/3;
   pts.forEach(([x,y,z])=>pos.push(M(x),M(y),M(z)));
   pts.forEach(([x,y,z])=>pos.push(M(x),M(y-0.06),M(z)));
   for(let i=0;i<pts.length-1;i++){const a=st+i,b=a+1,c=st+pts.length+i,d=c+1;
    idx.push(a,b,c,b,d,c);}};
  for(const sx of[-1,1])skirt(prof.map(([z,y,hw])=>[sx*hw,topY(y,sx),z]));
  {const [z,y,hw]=prof[prof.length-1];
   skirt(across.map(u=>[u*hw,topY(y,u),z]));}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();
  car.add(new THREE.Mesh(g,hoodM));
  // Nervios de la cúpula y salidas de aire junto al parabrisas (Ferrari)
  for(const sx of[-1,1]){
   for(let i=0;i<prof.length-1;i++){
    const [z0,y0]=prof[i],[z1,y1]=prof[i+1];
    const seg=new THREE.Mesh(new THREE.BoxGeometry(M(.022),M(.010),M(z1-z0+.02)),darkRedM);
    seg.position.set(M(sx*.36),M((topY(y0,.44)+topY(y1,.44))/2+.004),M((z0+z1)/2));
    seg.rotation.x=Math.atan2(y0-y1,z1-z0);car.add(seg);}
   panel(.30,.012,.16,trimM,sx*.52,.945,.92,.06);}} // rejilla capó
 panel(1.66,.06,1.08,redM,0,.87,-1.70,-.05); // tapa del maletero
 // Frontal/trasera GT elegantes y finos (v5.5): morro afilado e
 // inclinado, splitter e intake bajos, cola recogida con labio,
 // difusor y barra de luz; nada de bloques gruesos ni piezas flotantes.
 panel(1.62,.44,.07,redM,0,.54,2.20,-.10); // frontal inclinado bajo (v5.15)
 panel(1.58,.42,.06,redM,0,.64,-2.20,.08); // trasera recogida
 panel(1.78,.09,.16,trimM,0,.27,2.22); // splitter delantero
 panel(1.22,.17,.04,trimM,0,.43,2.255); // intake central bajo
 for(const iy of[.39,.43,.47])panel(1.10,.014,.02,chromeM,0,iy,2.28);
 panel(.72,.055,.035,trimM,0,.615,2.255); // parrilla fina
 panel(1.26,.022,.03,chromeM,0,.655,2.255); // filete frontal
 panel(1.52,.035,.20,trimM,0,.93,-2.16,-.10); // labio trasero
 panel(1.52,.02,.16,redM,0,.955,-2.15,-.10);
 panel(1.42,.045,.035,darkRedM,0,.80,-2.245); // barra de luz trasera
 panel(1.58,.24,.08,trimM,0,.36,-2.23); // difusor trasero
 for(const fx of[-.60,-.30,0,.30,.60])panel(.025,.20,.10,floorM,fx,.34,-2.27);
 panel(1.64,.50,.06,floorM,0,.60,.94); // mamparo tras el salpicadero
 panel(1.64,.50,.06,floorM,0,.60,-1.20); // mamparo tras la banqueta
 for(const sx of[-1,1]){
  panel(.06,.62,2.16,redM,sx*.87,.61,0); // puertas (cintura a 0,92 m, v5.15)
  panel(.06,.62,.43,redM,sx*.87,.61,-2.035); // aleta trasera
  // v5.16 laterales frontales uniformes (marca verde de Samuel): el
  // hombro de aleta era 3 cajas escalonadas contra el capó curvo y la
  // aleta baja una caja plana a 0,80 m: se veía el escalón. Ahora una
  // sola superficie continua que sigue el perfil exacto del capó
  // (mismos z/y/ancho), corona de aleta tipo Ferrari que nace en la
  // cintura de la puerta (x 0,905, a ras del junquillo) y muere en el
  // morro estrechándose, con nervio oscuro continuo en vez de juntas.
  {const fprof=[[0.78,0.910,0.830,0.905],[1.05,0.892,0.828,0.905],
     [1.35,0.865,0.815,0.902],[1.65,0.825,0.795,0.898],
     [1.92,0.770,0.765,0.890],[2.10,0.732,0.735,0.878],[2.24,0.710,0.700,0.862]];
   const fM=redM.clone();fM.side=THREE.DoubleSide;
   // v5.18 partecita verde sobre la rueda delantera: la corona, la
   // aleta extrudida (borde recto, cara plana x=0,90) y el flanco se
   // solapaban con distinto x/y y se veía el escalón sobre el paso
   // de rueda. Ahora la corona baja en una sola superficie hasta el
   // arco de la rueda (y hasta el faldón tras él), con muestras
   // extra sobre el arco; la aleta extrudida queda retranqueada
   // detrás y el flanco duplicado desaparece.
   const interp=(z,i)=>{for(let j=0;j<fprof.length-1;j++){const a=fprof[j],b=fprof[j+1];
     if(z<=b[0])return a[i]+(b[i]-a[i])*(z-a[0])/(b[0]-a[0]);}return fprof[fprof.length-1][i];};
   const profS=[0.78,1.05,1.08,1.20,1.35,1.45,1.55,1.65,1.82,1.92,2.10,2.24]
    .map(z=>[z,interp(z,1),interp(z,2),interp(z,3)]);
   const archLow=z=>{const dz=z-1.45;
     if(z<1.08)return null;
     if(Math.abs(dz)<0.385)return Math.max(0.30,0.34+Math.sqrt(0.385*0.385-dz*dz)-0.012);
     return 0.30;};
   const ribbon=(ptsFn,mat)=>{const pos=[],idx=[],rows=profS.map(ptsFn);
    rows.forEach(r=>r.forEach(([x,y,z])=>pos.push(M(sx*x),M(y),M(z))));
    const NA=rows[0].length;
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<NA-1;j++){
     const a=i*NA+j,b=a+1,c=a+NA,d=c+1;
     if(sx>0)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();car.add(new THREE.Mesh(g,mat));};
   // Corona: borde del capó -> cresta de aleta -> flanco exterior
   ribbon(([z,ey,hw,ox])=>{const low=archLow(z);
     return [[hw-0.03,ey-0.006,z],[(hw+ox)/2,ey+0.040,z],
     [ox,ey+0.014,z],[ox,low===null?Math.max(0.60,ey-0.16):Math.min(ey-0.02,low),z]];},fM);
   // Nervio continuo bajo la cresta, en línea con el de la puerta
   const cM=darkRedM.clone();cM.side=THREE.DoubleSide;
   ribbon(([z,ey,hw,ox])=>[[ox+0.002,ey-0.055,z],[ox+0.002,ey-0.073,z]],cM);}
  panel(.16,.05,1.04,redM,sx*.80,.925,-1.70,-.05); // hombro trasero
  panel(.025,.025,2.14,chromeM,sx*.905,.915,0); // junquillo de cintura
  panel(.02,.018,2.10,darkRedM,sx*.905,.64,0); // nervio lateral
  panel(.025,.035,.22,trimM,sx*.91,.82,.42); // tirador puerta delantera
  panel(.025,.035,.22,trimM,sx*.91,.82,-.62); // tirador puerta trasera
  panel(.30,.14,.04,trimM,sx*.68,.43,2.24); // intake lateral frontal
  panel(.025,.10,.42,trimM,sx*.905,.70,-.88); // toma lateral trasera GT
  panel(.02,.018,.40,chromeM,sx*.91,.76,-.88); // filete de la toma
  panel(.07,.16,2.16,darkRedM,sx*.865,.36,0); // talonera bajo puertas
  for(const wz of[1.45,-1.45]){ // paso de rueda reparado (v5.11, marca verde)
   // Aleta lateral completa entre puerta y aleta extrema, con el paso
   // recortado en arco sobre la llanta: antes quedaba el hueco abierto
   // y solo el labio flotando. Fondo oscuro de paso tras el neumático.
   const sh=new THREE.Shape();
   // Borde superior: delante cae con el morro (0,92 atrás -> 0,80
   // delante), detrás a la cintura nueva. El eje local +x mira a -z
   // en el lado +x y a +z en el -x: se asigna según sx y wz.
   const front=wz>0;
   // v5.18: borde superior en polilínea siguiendo la corona (antes
   // recta 0,905->0,795 contra la corona curva: escalón visible).
   // Eje local +x: mira a -z en el lado +x y a +z en el -x.
   const topAt=z=>front?0.924-0.145*Math.max(0,Math.min(1,(z-0.78)/1.46)):0.92;
   sh.moveTo(M(-.37),M(.30));
   for(let i=0;i<=6;i++){const lx=-.37+.74*i/6,z=wz+(sx>0?-lx:lx);
    sh.lineTo(M(lx),M(topAt(z)-0.012));}
   sh.lineTo(M(.37),M(.30));
   sh.lineTo(M(.373),M(.30));
   sh.absarc(0,M(.34),M(.375),-0.107,Math.PI+0.107,false);
   sh.closePath();
   const fenderM=redM.clone();fenderM.side=THREE.DoubleSide;
   const fender=new THREE.Mesh(
    new THREE.ExtrudeGeometry(sh,{depth:M(.045),bevelEnabled:false,curveSegments:24}),fenderM); // v5.18 retranqueada tras la corona
   fender.rotation.y=sx>0?Math.PI/2:-Math.PI/2;
   fender.position.set(sx*M(.835),0,M(wz));car.add(fender);
   const linerM=trimM.clone();linerM.side=THREE.DoubleSide;
   const liner=new THREE.Mesh(new THREE.CircleGeometry(M(.37),24),linerM);
   liner.rotation.y=Math.PI/2;liner.position.set(sx*M(.69),M(.34),M(wz));car.add(liner);
   const arch=new THREE.Mesh(new THREE.TorusGeometry(M(.385),M(.028),6,24,Math.PI),trimM);
   arch.rotation.y=Math.PI/2;arch.position.set(sx*M(.90),M(.34),M(wz));car.add(arch);}}
 // Detalles finos de carrocería (v5.6): nervios del capó, juntas de
 // puerta, filete bajo talonera, matrículas y reflectores. Todo a ras
 // de los paneles existentes, sin piezas flotantes ni bloques gruesos.
 for(const sx of[-1,1]){
  panel(.012,.56,.018,trimM,sx*.905,.61,.80); // junta delantera de puerta
  panel(.012,.56,.018,trimM,sx*.905,.61,-.18); // junta trasera / pilar B
  panel(.018,.016,2.10,chromeM,sx*.905,.285,0); // filete bajo talonera
  panel(.16,.035,.02,new THREE.MeshBasicMaterial({color:0xff3333}),sx*.68,.48,-2.275); // reflector trasero
 }
 panel(.46,.11,.015,new THREE.MeshBasicMaterial({color:0xf4f6f7}),0,.50,2.285,-.10); // matrícula delantera
 panel(.46,.12,.015,new THREE.MeshBasicMaterial({color:0xf4f6f7}),0,.645,-2.255,.08); // matrícula trasera
 panel(.38,.018,.02,trimM,0,.50,2.295,-.10);
 panel(.38,.018,.02,trimM,0,.645,-2.265,.08);
 // Cabina distinguible: cristales transparentes alrededor y techo negro.
 // En primera persona se oculta el conjunto y manda el interior (syncFP),
 // así el cristal nunca tapa la vista del conductor.
 cabinMesh=new THREE.Group(); car.add(cabinMesh);
 const glassM=new THREE.MeshLambertMaterial({color:0x9fd3e8,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide});
 const blackM=new THREE.MeshLambertMaterial({color:0x111417});
 // Cristales a ras de la cabina (sin esquinas sobresalientes): parabrisas y
 // luneta trapezoidales y laterales poligonales siguiendo la inclinación de
 // los pilares, cerrando justo contra el techo negro.
 const roof=new THREE.Mesh(new THREE.BoxGeometry(M(1.44),M(.055),M(1.34)),blackM);
 roof.position.set(0,M(1.47),M(-.265)); cabinMesh.add(roof); // techo v5.15 ~1,47 m
 const spoiler=new THREE.Mesh(new THREE.BoxGeometry(M(1.34),M(.028),M(.20)),blackM);
 spoiler.position.set(0,M(1.48),M(-1.02)); spoiler.rotation.x=.10; cabinMesh.add(spoiler); // labio de techo fino
 const trapGlass=(wBot,wTop,h)=>{const g=new THREE.BufferGeometry();
  const v=[-wBot/2,-h/2,0, wBot/2,-h/2,0, wTop/2,h/2,0, -wBot/2,-h/2,0, wTop/2,h/2,0, -wTop/2,h/2,0];
  g.setAttribute('position',new THREE.Float32BufferAttribute(v.map(x=>M(x)),3));g.computeVertexNormals();
  return new THREE.Mesh(g,glassM);};
 const windshield=trapGlass(1.50,1.40,.64);
 windshield.position.set(0,M(1.17),M(.60)); windshield.rotation.x=-.62; cabinMesh.add(windshield);
 const rearGlass=trapGlass(1.50,1.40,.54);
 rearGlass.position.set(0,M(1.17),M(-1.06)); rearGlass.rotation.x=.41; cabinMesh.add(rearGlass);
 for(const sx of[-1,1]){
  // Lateral: [z,y] frente-abajo, frente-arriba (bajo el techo), atrás-arriba, atrás-abajo
  const pts=[[0.785,0.92],[0.445,1.42],[-0.97,1.42],[-1.15,0.92]];
  const g=new THREE.BufferGeometry(),v=[];
  for(const i of[0,1,2,0,2,3])v.push(sx*M(.79),M(pts[i][1]),M(pts[i][0]));
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();
  cabinMesh.add(new THREE.Mesh(g,glassM));
  // Esquinas de ventana finas (v5.4): pilares A/B/C de 4-5 cm en vez
  // de 6-7 cm, con junquillo cromado de techo y cintura.
  const aPillar=new THREE.Mesh(new THREE.BoxGeometry(M(.045),M(.66),M(.05)),blackM);
  aPillar.position.set(sx*M(.755),M(1.17),M(.60)); aPillar.rotation.x=-.62; cabinMesh.add(aPillar);
  const bPillar=new THREE.Mesh(new THREE.BoxGeometry(M(.04),M(.52),M(.045)),blackM);
  bPillar.position.set(sx*M(.79),M(1.17),M(-.18)); cabinMesh.add(bPillar);
  const cPillar=new THREE.Mesh(new THREE.BoxGeometry(M(.05),M(.58),M(.06)),blackM);
  cPillar.position.set(sx*M(.755),M(1.17),M(-1.06)); cPillar.rotation.x=.41; cabinMesh.add(cPillar);
  const rail=new THREE.Mesh(new THREE.BoxGeometry(M(.025),M(.025),M(1.36)),chromeM);
  rail.position.set(sx*M(.755),M(1.44),M(-.265)); cabinMesh.add(rail);
  // Retrovisores laterales modernos (v5.10): un poco más hacia el
  // habitáculo, donde las rayas verdes de Samuel en planta (centro
  // z=0,68, altura 0,985 m), 12 cm por detrás de la esquina de la
  // puerta de v5.9 (z=0,80) y lejos del capó/aleta de v5.8. La base
  // nace en la puerta, junto al arranque del cristal lateral.
  // Desde el ojo (0,42,-0,10) quedan a +36°/-61°: con el giro de
  // cabeza de 46° entran casi centrados y se leen enteros.
  const baseM=new THREE.Mesh(new THREE.CylinderGeometry(M(.035),M(.055),M(.13),10),blackM);
  baseM.position.set(sx*M(.865),M(.96),M(.655)); baseM.rotation.z=sx*.35; cabinMesh.add(baseM);
  const stalk=new THREE.Mesh(new THREE.CylinderGeometry(M(.016),M(.022),M(.17),10),blackM);
  stalk.position.set(sx*M(.925),M(.99),M(.67));
  stalk.rotation.z=sx*1.18; cabinMesh.add(stalk); // brazo corto ascendente
  const mg=new THREE.Group(); mg.position.set(sx*M(.99),M(1.02),M(.68));
  mg.rotation.y=sx>0?.59:-.87; cabinMesh.add(mg);
  sideMirrorGroups.push({g:mg,sx,base:mg.rotation.y});
  const housing=new THREE.Mesh(new THREE.SphereGeometry(M(.5),20,14),redM);
  housing.scale.set(.225,.118,.052); mg.add(housing); // carcasa ovalada moderna
  const bezel=new THREE.Mesh(new THREE.CircleGeometry(M(.5),24),blackM);
  bezel.scale.set(.205,.102,1); bezel.position.z=M(-.027); bezel.rotation.y=Math.PI; mg.add(bezel);
  const mGlass=new THREE.Mesh(new THREE.CircleGeometry(M(.5),24),mirrorMat(sx>0?'left':'right'));
  mGlass.scale.set(.19,.09,1); mGlass.position.z=M(-.030); mGlass.rotation.y=Math.PI; mg.add(mGlass);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(M(.12),M(.014),M(.008)),
   new THREE.MeshBasicMaterial({color:0xffa500}));
  strip.position.set(sx*M(-.01),M(-.030),M(.027)); mg.add(strip); // intermitente en carcasa
  const lip=new THREE.Mesh(new THREE.BoxGeometry(M(.17),M(.010),M(.010)),chromeM);
  lip.position.set(0,M(-.055),M(-.008)); mg.add(lip);}
 // Faros rasgados tipo GT y pilotos redondos con aro cromado (v5.5),
 // escapes gemelos en el difusor: frontal/trasera finos y elegantes.
 for(const sx of[-1,1]){
  panel(.46,.065,.04,trimM,sx*.55,.685,2.245,0,sx*.07); // carcasa faro
  panel(.42,.040,.025,new THREE.MeshBasicMaterial({color:0xfff2b0}),sx*.55,.685,2.27,0,sx*.07);
  panel(.38,.014,.02,chromeM,sx*.55,.725,2.265,0,sx*.07); // ceja DRL
  for(const dx of[.52,.70]){
   const tl=new THREE.Mesh(new THREE.CylinderGeometry(M(.062),M(.062),M(.035),18),
    new THREE.MeshBasicMaterial({color:0xff2222}));
   tl.rotation.x=Math.PI/2; tl.position.set(sx*M(dx),M(.72),M(-2.255)); car.add(tl);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(M(.068),M(.008),6,20),chromeM);
   ring.position.set(sx*M(dx),M(.72),M(-2.272)); car.add(ring);}
  const exh=new THREE.Mesh(new THREE.CylinderGeometry(M(.045),M(.045),M(.12),14),chromeM);
  exh.rotation.x=Math.PI/2; exh.position.set(sx*M(.58),M(.30),M(-2.28)); car.add(exh);
  const exhIn=new THREE.Mesh(new THREE.CylinderGeometry(M(.034),M(.034),M(.02),14),trimM);
  exhIn.rotation.x=Math.PI/2; exhIn.position.set(sx*M(.58),M(.30),M(-2.345)); car.add(exhIn);}}
const wheels=[],frontPivots=[],wheelPivots=[];
{const wg=new THREE.CylinderGeometry(M(.33),M(.33),M(.24),14);
 const wm=new THREE.MeshLambertMaterial({color:0x151515});
 const hub=new THREE.CylinderGeometry(M(.16),M(.16),M(.26),8);
 const hm=new THREE.MeshLambertMaterial({color:0xcccccc});
 for(const [sx,sz,front] of [[-1,1.45,1],[1,1.45,1],[-1,-1.45,0],[1,-1.45,0]]){
  const pivot=new THREE.Group(); pivot.position.set(sx*M(.82),M(.33),M(sz)); car.add(pivot);
  const spin=new THREE.Group(); pivot.add(spin);
  const w=new THREE.Mesh(wg,wm); w.rotation.z=Math.PI/2; spin.add(w);
  const h=new THREE.Mesh(hub,hm); h.rotation.z=Math.PI/2; spin.add(h);
  for(let a=0;a<3;a++){const spoke=new THREE.Mesh(new THREE.BoxGeometry(M(.275),M(.045),M(.52)),hm);
   spoke.rotation.x=a*Math.PI/3; spin.add(spoke);} // llanta de 6 radios
  wheels.push(spin); wheelPivots.push({pivot,sx:sx*.82,sz}); if(front)frontPivots.push(pivot);}}

// Interior primera persona: asientos delanteros, salpicadero, volante, pilares, espejo
const interior=new THREE.Group(); car.add(interior); let fpWheel=null,driverSeat=null,teacherDraw=null,teacherLast=0,clusterDraw=null,clusterLast=0,clusterLocLast=0; const fpFrame=new THREE.Group(); fpFrame.visible=false; car.add(fpFrame);
{const redFp=new THREE.MeshLambertMaterial({color:0xd92323}),dark=new THREE.MeshLambertMaterial({color:0x252a2e}),seatM=new THREE.MeshLambertMaterial({color:0x46525e}),trim=new THREE.MeshLambertMaterial({color:0x171b1e});
 const box=(parent,w,h,d,mat,x,y,z,rx=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(M(w),M(h),M(d)),mat);
  m.position.set(M(x),M(y),M(z));m.rotation.x=rx;parent.add(m);return m;};
 // Caja con esquinas redondeadas (extrusión de rectángulo redondeado).
 // Faltaba esta definición en v4.3: el módulo moría aquí y la pantalla
 // quedaba negra con la interfaz viva. rot gira en X (pedales) o en Y
 // (alas del salpicadero) según axis.
 const rounded=(parent,w,h,d,r,mat,x,y,z,rot=0,axis='x')=>{
  const rr=Math.max(0,Math.min(r,w/2,h/2)),hw=w/2-rr,hh=h/2-rr;
  const sh=new THREE.Shape();
  sh.moveTo(-hw,-h/2);sh.lineTo(hw,-h/2);sh.absarc(hw,-hh,rr,-Math.PI/2,0,false);
  sh.lineTo(w/2,hh);sh.absarc(hw,hh,rr,0,Math.PI/2,false);
  sh.lineTo(-hw,h/2);sh.absarc(-hw,hh,rr,Math.PI/2,Math.PI,false);
  sh.lineTo(-w/2,-hh);sh.absarc(-hw,-hh,rr,Math.PI,Math.PI*1.5,false);
  const g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,curveSegments:6});
  g.translate(0,0,-d/2);g.scale(S,S,S);
  const m=new THREE.Mesh(g,mat);
  m.position.set(M(x),M(y),M(z));
  if(axis==='y')m.rotation.y=rot;else m.rotation.x=rot;
  parent.add(m);return m;};
 // ===== Interior moderno (coches actuales) =====
 // Salpicadero en capas: tapa blanda rebajada, banda decorativa, salidas
 // de aire finas y consola flotante. La pantalla va INTEGRADA en una
 // hornacina central (como un compacto/SUV actual): centro x=0,08 m,
 // a 68 cm del ojo, inclinada hacia atrás y girada hacia el conductor;
 // su tercio inferior nace dentro del tablero, sin atravesarlo ni
 // quedar flotando delante. Cota superior 1,075 m: por debajo de la
 // visual al retrovisor interior y sin tapar los laterales.
 const soft=new THREE.MeshLambertMaterial({color:0x2b3138});
 const satin=new THREE.MeshLambertMaterial({color:0x8a6a4a});
 const accent=new THREE.MeshBasicMaterial({color:0x18c8b9});
 const carpet=new THREE.MeshLambertMaterial({color:0x1c2024});
 rounded(interior,1.36,.20,.30,.10,soft,0,.905,.62);       // cuerpo salpicadero (v5.15 +4,5 cm)
 rounded(interior,.44,.05,.31,.025,trim,-.46,1.02,.60);    // tapa izquierda de la hornacina
 rounded(interior,.44,.05,.31,.025,trim,.50,1.02,.60);     // tapa derecha
 rounded(interior,.54,.16,.05,.03,trim,.04,.955,.53);      // fondo de hornacina ancha
 // Costuras y filete cromado del tablero (detalle de coche actual)
 for(const sx of[-1,1])box(interior,.38,.008,.008,satin,sx*.46,1.043,.47);
 box(interior,1.10,.010,.010,satin,0,.873,.452);
 for(const sx of[-1,1])
  rounded(interior,.30,.14,.22,.07,soft,sx*.70,.855,.52,sx*.42,'y'); // alas bajas
 // Banda decorativa continua + luz ambiental fina bajo ella
 rounded(interior,1.24,.035,.025,.015,satin,0,.89,.455);
 box(interior,1.20,.012,.012,accent,0,.863,.452);
 for(const sx of[-1,1]){const tw=new THREE.Mesh(new THREE.CylinderGeometry(M(.035),M(.035),M(.018),14),trim);
  tw.rotation.x=Math.PI/2.6;tw.position.set(sx*M(.62),M(1.03),M(.52));interior.add(tw);} // tweeters tablero
 // Salidas de aire finas a ambos lados y en el centro bajo la pantalla
 for(const dx of[-.58,-.40,.44,.62]){rounded(interior,.15,.045,.03,.02,trim,dx,.945,.455);
  box(interior,.13,.010,.012,satin,dx,.945,.438);}
 rounded(interior,.38,.04,.03,.018,trim,.04,.83,.455);
 box(interior,.34,.010,.012,satin,.04,.83,.438);
 // Cuadro digital tras el volante (izquierda), bajo la visual a la calle.
 // v4.9 (verde en captura): adelantado a z=0,435 y subido a y=1,015 para
 // que la tapa derecha del tablero (frente z=0,445, cota 1,00) no lo tape
 // y quede sobre el radio horizontal del volante, entero y utilizable.
 rounded(interior,.34,.13,.035,.05,trim,.44,1.06,.435);
 {const cv=document.createElement('canvas');cv.width=768;cv.height=288;
  const c=cv.getContext('2d');c.fillStyle='#07131c';c.fillRect(0,0,768,288);
  c.fillStyle='#fff';c.font='bold 54px system-ui';c.textAlign='center';
  c.fillText('0',185,168);c.fillText('D',470,150);
  c.font='24px system-ui';c.fillStyle='#9fd8d2';c.fillText('km/h',185,202);c.fillText('marcha',470,186);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=ANISO;
  // Cuadro vivo (v5.0): velocímetro de turismo 0-240 con aguja conectada
  // al acelerador (P.v), marcas de límites 30/40/50/100, límite vigente,
  // marcha P-R-N-D con consejo y rutina. Se repinta en stepCluster.
  clusterDraw=(kmh,gear)=>{if(typeof drawClusterCanvas==='function'){
   drawClusterCanvas(c,768,288,kmh,gear);tex.needsUpdate=true;}};
  const cl=new THREE.Mesh(new THREE.PlaneGeometry(M(.30),M(.112)),new THREE.MeshBasicMaterial({map:tex}));
  cl.position.set(M(.44),M(1.06),M(.414));cl.rotation.y=Math.PI;interior.add(cl);}
 // Pantalla principal = PROFE DGT ancha e integrada sobre el tablero:
 // 48x23 cm (antes 35,5x21,5), crece a ambos lados (x -0,20..0,28),
 // inclinada hacia atrás (0,20 rad) y girada al conductor, apoyada en
 // una peana sobre el salpicadero y adelantada a su frente (z=0,46)
 // para que el tablero no la tape. Cota superior ~1,07 m, como antes:
 // no sube hacia el parabrisas ni tapa retrovisores.
 // v4.9 (rojo en captura): con z=0,50 y giro -0,10 el borde izquierdo
 // del display quedaba a z~0,49, tras el frente del cuerpo del tablero
 // (z=0,47), que se metía en cuña sobre la computadora. Adelantada a
 // z=0,46 y giro -0,04: todo el display (z<=0,46) va por delante del
 // frente del tablero; la cuña desaparece sin tocar el tablero.
 rounded(interior,.34,.09,.10,.035,trim,.04,.93,.545,.20); // peana sobre tablero
 {const sg=new THREE.Group();sg.position.set(M(.04),M(1.005),M(.46));
  sg.rotation.set(.20,-.04,0);interior.add(sg);
  rounded(sg,.50,.235,.028,.035,trim,0,0,0); // v5.18 un poco mayor
  box(sg,.40,.012,.010,accent,0,-.108,-.020); // filete luminoso inferior
  const cv=document.createElement('canvas');cv.width=960;cv.height=461; // v5.18 lienzo mayor: texto nítido
  const c=cv.getContext('2d');
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=ANISO;
  teacherDraw=(kmh,gear)=>{
   if(PROFE.ready&&typeof drawProfeCanvas==='function'){drawProfeCanvas(c,960,461,kmh,gear);tex.needsUpdate=true;return;}
   c.fillStyle='#06251f';c.fillRect(0,0,960,461);
   c.fillStyle='#0d4d3f';c.fillRect(0,0,960,86);
   c.fillStyle='#ffcc00';c.font='bold 42px system-ui';c.textAlign='left';
   c.fillText('🎓 PROFE DGT',28,50);
   c.fillStyle='#fff';c.font='bold 38px system-ui';
   c.fillText('Sensores 360°',28,160);
   c.font='32px system-ui';c.fillStyle='#bfe8d8';
   c.fillText('Localizando vía y carril…',28,220);
   c.fillStyle='#ffcc00';c.font='bold 46px system-ui';
   c.fillText(Math.round(Math.abs(kmh))+' km/h · '+gear,28,348);
   tex.needsUpdate=true;};
  teacherDraw(0,'P');
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(M(.465),M(.218)),
   new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide}));
  scr.position.z=M(-.032);scr.rotation.y=Math.PI;sg.add(scr);}
 // Consola flotante con hueco inferior, selector y cargador
 rounded(interior,.30,.10,.72,.045,soft,0,.70,.16);
 rounded(interior,.24,.035,.34,.018,trim,0,.765,.02);
 box(interior,.20,.012,.012,accent,0,.745,-.16);
 box(interior,.05,.16,.05,trim,0,.82,.28,.30);
 const knob=new THREE.Mesh(new THREE.SphereGeometry(M(.042),10,8),trim);
 knob.position.set(0,M(.905),M(.255));interior.add(knob);
 // Zona de pies: hueco libre, alfombrillas, pedales y reposapiés.
 // El salpicadero termina a 0,76 m y la consola flota: piernas despejadas.
 for(const sx of[-1,1]){
  rounded(interior,.52,.025,.62,.05,carpet,sx*.42,.375,.48);
  rounded(interior,.58,.20,.10,.06,soft,sx*.42,.72,.62);} // rodillera rebajada
 rounded(interior,.11,.20,.025,.02,trim,.34,.48,.72,-.55); // freno
 rounded(interior,.07,.24,.025,.02,trim,.52,.48,.72,-.55); // acelerador
 rounded(interior,.13,.26,.025,.02,trim,.68,.47,.70,-.45); // reposapiés
 for(const dx of[.34,.52,.68])box(interior,.055,.012,.012,satin,dx,.52,.685);
 // Asientos delanteros con respaldo, reposacabezas y banqueta trasera
 for(const sx of[-1,1]){
  // Asiento del piloto en su propio grupo (v5.8): el ajuste
  // horizontal del panel Vista lo desplaza a los lados con la
  // cabeza y la cámara, como correr el asiento.
  const seatParent=sx>0?(driverSeat=new THREE.Group(),interior.add(driverSeat),driverSeat):interior;
  box(seatParent,.56,.16,.55,seatM,sx*.42,.56,-.18); // banqueta alta ~0,64 m (v5.15)
  box(seatParent,.56,.70,.15,seatM,sx*.42,.92,-.47,.12);
  box(seatParent,.30,.18,.12,seatM,sx*.42,1.34,-.54); // reposacabezas sobre el ojo
  rounded(interior,.07,.38,1.30,.05,soft,sx*.82,.76,.02); // panel de puerta
  rounded(interior,.10,.07,.72,.035,dark,sx*.79,.82,-.05); // apoyabrazos
  box(interior,.025,.025,.30,satin,sx*.755,.94,.18); // tirador
  box(interior,.015,.012,.95,accent,sx*.775,.705,.02); // luz ambiental puerta
  // Speaker de puerta (rejilla visible): la voz de la Profe sale de aquí
  const spk=new THREE.Mesh(new THREE.CylinderGeometry(M(.105),M(.105),M(.025),20),trim);
  spk.rotation.z=Math.PI/2;spk.position.set(sx*M(.775),M(.64),M(.34));interior.add(spk);
  const spkRing=new THREE.Mesh(new THREE.TorusGeometry(M(.082),M(.012),8,24),accent);
  spkRing.rotation.y=Math.PI/2;spkRing.position.set(sx*M(.76),M(.64),M(.34));interior.add(spkRing);
  const spkCone=new THREE.Mesh(new THREE.CylinderGeometry(M(.045),M(.065),M(.02),16),dark);
  spkCone.rotation.z=Math.PI/2;spkCone.position.set(sx*M(.755),M(.64),M(.34));interior.add(spkCone);}
 box(interior,1.45,.16,.48,seatM,0,.56,-.92);
 box(interior,1.45,.55,.14,seatM,0,.88,-1.12,.10);
 // Volante a la IZQUIERDA (España): el morro va a +z, así que el lado
 // del conductor es +x. Aro, radios y buje frente al asiento izquierdo.
 fpWheel=new THREE.Group();fpWheel.position.set(M(.42),M(.985),M(.40));fpWheel.rotation.x=-.35;interior.add(fpWheel);
 fpWheel.add(new THREE.Mesh(new THREE.TorusGeometry(M(.19),M(.025),8,28),trim));
 box(fpWheel,.36,.045,.03,trim,0,0,0);
 box(fpWheel,.045,.20,.03,trim,0,-.09,0);
 for(const sx of[-1,1]){rounded(fpWheel,.085,.055,.035,.018,dark,sx*.145,.01,-.005);
  box(fpWheel,.045,.012,.012,accent,sx*.145,.025,-.025);}
 box(interior,.16,.14,.30,trim,.42,.925,.52,-.35); // columna de dirección
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(M(.06),M(.06),M(.05),14),trim);
 hub.rotation.x=Math.PI/2;fpWheel.add(hub);
 // Retrovisor interior (visible también a través del parabrisas)
 box(interior,.04,.08,.03,trim,0,1.44,.48);
 const mirror=new THREE.Group();mirror.position.set(0,M(1.38),M(.48));interior.add(mirror);
 interiorMirror=mirror;
 box(mirror,.28,.085,.025,trim,0,0,0);
 const mGlass=new THREE.Mesh(new THREE.PlaneGeometry(M(.26),M(.065)),mirrorMat('center'));
 mGlass.position.z=M(-.016);mGlass.rotation.y=Math.PI;mirror.add(mGlass);
 // Marco solo primera persona: pilares A, borde de techo y retrovisores
 // laterales, para que al ocultar la cabina de cristal siga habiendo coche.
 for(const sx of[-1,1]){
  box(fpFrame,.055,.76,.06,trim,sx*.77,1.17,.60,-.62); // pilar A fino
  // Espejo moderno un poco más hacia el habitáculo (v5.10, rayas
  // verdes en planta), igual que fuera: no sobre el capó.
  const baseM=new THREE.Mesh(new THREE.CylinderGeometry(M(.035),M(.055),M(.13),10),trim);
  baseM.position.set(sx*M(.865),M(.96),M(.655));baseM.rotation.z=sx*.35;fpFrame.add(baseM);
  const stalk=new THREE.Mesh(new THREE.CylinderGeometry(M(.016),M(.022),M(.17),10),trim);
  stalk.position.set(sx*M(.925),M(.99),M(.67));stalk.rotation.z=sx*1.18;fpFrame.add(stalk);
  const mg=new THREE.Group();mg.position.set(sx*M(.99),M(1.02),M(.68));
  mg.rotation.y=sx>0?.59:-.87; fpFrame.add(mg);
  sideMirrorGroups.push({g:mg,sx,base:mg.rotation.y});
  const housing=new THREE.Mesh(new THREE.SphereGeometry(M(.5),20,14),redFp);
  housing.scale.set(.225,.118,.052);mg.add(housing);
  const bezel=new THREE.Mesh(new THREE.CircleGeometry(M(.5),24),trim);
  bezel.scale.set(.205,.102,1);bezel.position.z=M(-.027);bezel.rotation.y=Math.PI;mg.add(bezel);
  const sg=new THREE.Mesh(new THREE.CircleGeometry(M(.5),24),mirrorMat(sx>0?'left':'right'));
  sg.scale.set(.19,.09,1);sg.position.z=M(-.030);sg.rotation.y=Math.PI;mg.add(sg);
  box(mg,.17,.010,.010,trim,0,-.055,-.008);}
 box(fpFrame,1.56,.06,.24,trim,0,1.50,.28);
 box(fpFrame,1.56,.04,1.30,trim,0,1.52,-.30);}
 // Cabeza 3D flotante transparente (v5.7) en la posición del piloto:
 // sobre el asiento izquierdo (x=0,42), centro justo detrás del punto
 // de ojo (z=-0,22 frente a ojo z=-0,10) y a la altura de ojos elegida
 // (viewAdj.eyeH, sincronizada en updatePilotHead). Gira con la mirada
 // de la cámara (viewAdj.yaw). Carcasa de cristal FrontSide: desde
 // fuera/ciudad se ve la cabeza sentada; en primera persona la cámara
 // queda dentro/delante y no tiñe ni tapa la vista. Flecha ámbar sobre
 // la cabeza marca la dirección de mirada.
 const pilotHead=new THREE.Group(); pilotHead.position.set(M(.42),M(1.35),M(-.22)); car.add(pilotHead);
 {const skin=new THREE.MeshLambertMaterial({color:0xffd9b8,transparent:true,opacity:.30,depthWrite:false});
  const hairM=new THREE.MeshLambertMaterial({color:0x3a2a20,transparent:true,opacity:.42,depthWrite:false});
  const featM=new THREE.MeshBasicMaterial({color:0x20262c,transparent:true,opacity:.75,depthWrite:false});
  const skull=new THREE.Mesh(new THREE.SphereGeometry(M(.105),22,16),skin);
  skull.scale.set(.92,1.14,1.0); pilotHead.add(skull);
  const jaw=new THREE.Mesh(new THREE.SphereGeometry(M(.075),18,12),skin);
  jaw.scale.set(.88,.82,.92); jaw.position.set(0,M(-.075),M(.018)); pilotHead.add(jaw);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(M(.108),22,14),hairM);
  hair.scale.set(.95,1.05,1.02); hair.position.set(0,M(.028),M(-.018)); pilotHead.add(hair);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(M(.018),M(.045),10),skin);
  nose.rotation.x=Math.PI/2; nose.position.set(0,M(-.012),M(.112)); pilotHead.add(nose);
  for(const sx of[-1,1]){
   const eye=new THREE.Mesh(new THREE.SphereGeometry(M(.011),10,8),featM);
   eye.position.set(sx*M(.038),M(.018),M(.098)); pilotHead.add(eye);
   const ear=new THREE.Mesh(new THREE.SphereGeometry(M(.020),10,8),skin);
   ear.scale.set(.45,.8,.65); ear.position.set(sx*M(.098),M(-.005),0); pilotHead.add(ear);}
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(M(.038),M(.046),M(.11),12),skin);
  neck.position.set(0,M(-.165),M(-.01)); pilotHead.add(neck);
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(M(.026),M(.085),12),
   new THREE.MeshBasicMaterial({color:0xffc928,transparent:true,opacity:.9,depthWrite:false}));
  arrow.rotation.x=Math.PI/2; arrow.position.set(0,M(.165),M(.055)); pilotHead.add(arrow);}
const P={x:-64,z:211,yaw:Math.atan2(53,14),v:0,steer:0,pitch:0,roll:0,pitchRoad:0,rollRoad:0,grade:0,acc:0,carY:null};
// Superficie de rodadura visual (relieve + tablero de puente) y pendiente
// real bajo el coche: muestreo en los ejes delantero/trasero y en ambos
// lados, para que el coche se incline como la carretera que pisa.
const surfaceY=(x,z,refY=null,heading=null)=>roadSurfY(x,z,refY,heading)??(groundY(x,z)+deckLiftAt(x,z)+.004); // cota de la calzada dibujada, en el nivel del coche
function roadSlope(x,z,yaw){
 const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw),WB=1.45,TW=.82;
 const yF=surfaceY(x+fx*WB,z+fz*WB,P.carY,yaw),yR=surfaceY(x-fx*WB,z-fz*WB,P.carY,yaw);
 const yP=surfaceY(x+rx*TW,z+rz*TW,P.carY,yaw),yM=surfaceY(x-rx*TW,z-rz*TW,P.carY,yaw);
 // Cabeceo/balanceo VISUALES: la cota dibujada va exagerada xEXAG, así que
 // el ángulo sale de la superficie tal como se ve (morro arriba = pitch<0).
 const pitch=-Math.atan2(yF-yR,2*WB*S), roll=Math.atan2(yP-yM,2*TW*S);
 // Pendiente REAL para el peso: deshacer EXAG en el relieve; el tablero de
 // puente ya va a escala de metros. Tope 25 % contra artefactos del SRTM.
 const gF=groundY(x+fx*WB,z+fz*WB),gR=groundY(x-fx*WB,z-fz*WB);
 const dF=deckLiftAt(x+fx*WB,z+fz*WB),dR=deckLiftAt(x-fx*WB,z-fz*WB);
 let grade=((gF-gR)/EXAG+(dF-dR))/(2*WB*S);
 grade=Math.max(-.25,Math.min(.25,grade));
 return {pitch,roll,grade};
}
const input={gas:0,brake:0,left:0,right:0};
let driving=false, firstPerson=false, cityMode=true, camPos=new THREE.Vector3(0,30,34);
// Ajuste de vista primera persona: altura de ojos, panorámica (FOV) y
// mirada a los lados (botones o arrastrar sobre la pantalla). Se guarda.
const viewAdj={eyeH:1.37,seatX:0,fov:120,yaw:0,yawTarget:0,mirrorC:0,mirrorS:0,fovV:2,eyeV:3}; // ojo 1,37 m v5.15; seatX>0 = asiento a la derecha (hacia el centro)
try{const saved=JSON.parse(localStorage.getItem('citiViewAdj')||'null');
 if(saved){const rawEye=+saved.eyeH||1.30;
  // Cabina alta v5.15: lo guardado sube 7 cm una sola vez (eyeV=3),
  // conservando el ajuste relativo que tuviera Samuel.
  viewAdj.eyeH=saved.eyeV===3?Math.max(1.12,Math.min(1.44,rawEye))
   :Math.max(1.12,Math.min(1.44,rawEye+.07));
  viewAdj.seatX=Math.max(-.10,Math.min(.10,+saved.seatX||0));
  // +20 % de panorámica sobre la escala anterior (100° -> 120°), una sola vez:
  // fovV marca la escala nueva para no volver a escalar lo que elija después.
  const rawFov=+saved.fov||100;
  viewAdj.fov=saved.fovV===2?Math.max(74,Math.min(120,rawFov))
   :(rawFov>=94?120:Math.max(74,Math.min(120,Math.round(rawFov*1.2))));
  viewAdj.mirrorC=Math.max(-20,Math.min(20,+saved.mirrorC||0));
  viewAdj.mirrorS=Math.max(-20,Math.min(20,+saved.mirrorS||0));}}catch(e){}
{const eyeH=document.getElementById('eyeH'),seatX=document.getElementById('seatX'),eyeFov=document.getElementById('eyeFov'),mirC=document.getElementById('mirrorC'),mirS=document.getElementById('mirrorS');
 const show=()=>{document.getElementById('eyeVal').textContent=viewAdj.eyeH.toFixed(2)+' m';
  const cm=Math.round(viewAdj.seatX*100);
  document.getElementById('seatXVal').textContent=cm===0?'centro':(cm>0?'▶ ':'◀ ')+Math.abs(cm)+' cm';
  document.getElementById('fovVal').textContent=viewAdj.fov+'°';
  document.getElementById('mirrorCVal').textContent=viewAdj.mirrorC+'°';
  document.getElementById('mirrorSVal').textContent=viewAdj.mirrorS+'°';
  if(interiorMirror)interiorMirror.rotation.y=viewAdj.mirrorC*Math.PI/180;
  for(const m of sideMirrorGroups)m.g.rotation.y=(m.base||0)+m.sx*viewAdj.mirrorS*Math.PI/180;}; // base orientada al conductor + ajuste ±20°
 eyeH.value=viewAdj.eyeH;seatX.value=viewAdj.seatX;eyeFov.value=viewAdj.fov;mirC.value=viewAdj.mirrorC;mirS.value=viewAdj.mirrorS;show();
 const save=()=>{try{localStorage.setItem('citiViewAdj',JSON.stringify(viewAdj));}catch(e){}};
 eyeH.oninput=()=>{viewAdj.eyeH=+eyeH.value;show();save();};
 seatX.oninput=()=>{viewAdj.seatX=+seatX.value;show();save();updatePilotHead();};
 eyeFov.oninput=()=>{viewAdj.fov=+eyeFov.value;show();save();};
 mirC.oninput=()=>{viewAdj.mirrorC=+mirC.value;show();save();};
 mirS.oninput=()=>{viewAdj.mirrorS=+mirS.value;show();save();};
 const hold=(id,v)=>{const b=document.getElementById(id);
  const on=e=>{e.preventDefault();viewAdj.yawTarget=v;};
  const off=e=>{e.preventDefault();if(viewAdj.yawTarget===v)viewAdj.yawTarget=0;};
  b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);
  b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);};
 hold('lookL',.80);hold('lookR',-.80); // giro de cabeza 46°: espejos junto al habitáculo (+36°/-61°) entran casi centrados
 document.getElementById('lookC').onclick=()=>{viewAdj.yawTarget=0;viewAdj.yaw=0;};
 // Arrastrar en primera persona = girar la cabeza; al soltar, al frente.
 let dragLook=null;
 renderer.domElement.addEventListener('pointerdown',e=>{
  if(firstPerson)dragLook={x:e.clientX,yaw:viewAdj.yawTarget};});
 renderer.domElement.addEventListener('pointermove',e=>{
  if(dragLook&&firstPerson)viewAdj.yawTarget=Math.max(-1.05,Math.min(1.05,
   dragLook.yaw+(dragLook.x-e.clientX)/220));});
 const endLook=()=>{if(dragLook){dragLook=null;viewAdj.yawTarget=0;}};
 renderer.domElement.addEventListener('pointerup',endLook);
 renderer.domElement.addEventListener('pointercancel',endLook);}
const hud=document.getElementById('hud');let gearSel='D',wheelSteer=null;
// Cabeza 3D del piloto (v5.7): sincroniza altura con el ajuste de
// asiento/ojos y giro con la mirada de la cámara. Sustituye al
// indicador 2D de la esquina (v5.6): la cabeza va sentada en su sitio.
function updatePilotHead(){
 if(typeof pilotHead==='undefined'||!pilotHead)return;
 // +x es el lado izquierdo (conductor): seatX>0 (a la derecha,
 // hacia el centro) resta x en cabeza, asiento y cámara.
 pilotHead.position.x=M(.42-viewAdj.seatX);
 pilotHead.position.y=M(viewAdj.eyeH-.02);
 pilotHead.rotation.y=viewAdj.yaw;
 if(driverSeat)driverSeat.position.x=M(-viewAdj.seatX);}
function syncModes(){document.body.classList.toggle('cityMode',cityMode&&!driving&&!firstPerson);
 document.getElementById('vCity').classList.toggle('on',cityMode&&!driving&&!firstPerson);
 document.getElementById('vDrive').classList.toggle('on',driving);
 document.getElementById('vFirst').classList.toggle('on',firstPerson);}
function setDrive(on){driving=on;if(on){firstPerson=false;cityMode=false;}syncFP();syncModes();controls.enabled=!on&&!firstPerson;
 if(on){const b=P.yaw+Math.PI;camPos.set((P.x+Math.sin(b)*10)*S,surfaceY(P.x+Math.sin(b)*10,P.z+Math.cos(b)*10)+M(4),(P.z+Math.cos(b)*10)*S);}}
function syncFP(){fpFrame.visible=firstPerson;updatePilotHead();document.getElementById('viewAdjust').classList.toggle('on',firstPerson);syncModes();if(cabinMesh)cabinMesh.visible=!firstPerson;controls.enabled=!driving&&!firstPerson;document.getElementById('vFirst').classList.toggle('on',firstPerson);
 // Plano cercano: en primera persona el interior está a <1 m (0,01 u.);
 // con el near general de 0,1 u. (10 m) volante y tablero se recortaban.
 camera.near=firstPerson?.0008:.01;camera.updateProjectionMatrix();}
document.getElementById('vDrive').onclick=()=>setDrive(!driving);
document.getElementById('vFirst').onclick=()=>{firstPerson=!firstPerson;if(firstPerson){driving=false;cityMode=false;}syncFP();syncModes();};
document.getElementById('vCity').onclick=()=>{driving=false;firstPerson=false;cityMode=true;syncFP();syncModes();closeCityCam();};
document.getElementById('vIso').onclick=()=>{driving=false;firstPerson=false;cityMode=false;syncFP();syncModes();const tx=P.x*S,tz=P.z*S,ty=surfaceY(P.x,P.z);controls.target.set(tx,ty,tz);camera.position.set(tx-.34,ty+.38,tz+.34);camera.lookAt(tx,ty,tz);};
document.getElementById('vTop').onclick=()=>{driving=false;firstPerson=false;cityMode=false;syncFP();syncModes();camera.position.set(0,55,.01);controls.target.set(0,0,0);};
let night=false;
document.getElementById('vNight').onclick=e=>{night=!night;e.target.classList.toggle('on',night);
 scene.background.set(night?0x14202e:0x9fd3e8);scene.fog.color.copy(scene.background);sun.intensity=night?.55:1.8;
 // Retrorreflexión: de noche la vertical devuelve la luz del faro y se
 // distingue mejor que de día; de día, realce suave anti-lavado.
 for(const m of signMats)m.color.copy(m.userData.base).multiplyScalar(night?1.55:1.18);};
const keymap={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'brake'};
addEventListener('keydown',e=>{const k=keymap[e.code];if(k){input[k]=1;if(driving)e.preventDefault();}});
addEventListener('keyup',e=>{const k=keymap[e.code];if(k)input[k]=0;});
for(const b of document.querySelectorAll('#prnd button'))b.onclick=()=>{gearSel=b.dataset.g;
 document.querySelectorAll('#prnd button').forEach(x=>x.classList.toggle('on',x===b));
 document.getElementById('gear').textContent=gearSel;};
{const wheel=document.getElementById('wheel');let drag=null;
 const ang=e=>{const r=wheel.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2));};
 wheel.addEventListener('pointerdown',e=>{drag=ang(e);wheel.setPointerCapture(e.pointerId);});
 wheel.addEventListener('pointermove',e=>{if(drag===null)return;let d=ang(e)-drag;
  while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  const deg=Math.max(-130,Math.min(130,d*180/Math.PI));
  wheel.style.transform=`rotate(${deg}deg)`;wheelSteer=-deg/130*.58;});
 const end=()=>{drag=null;wheelSteer=null;wheel.style.transform='rotate(0deg)';};
 wheel.addEventListener('pointerup',end);wheel.addEventListener('pointercancel',end);}
for(const b of document.querySelectorAll('#pedals button[data-k]')){
 const k=b.dataset.k;
 const on=e=>{e.preventDefault();input[k]=1;},off=e=>{e.preventDefault();input[k]=0;};
 b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);
 b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);}
function distSeg(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;
 let t=((px-a[0])*dx+(pz-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
 return Math.hypot(px-(a[0]+dx*t),pz-(a[1]+dz*t));}
function hitsBuilding(x,z){const gx=Math.floor(x/50),gz=Math.floor(z/50);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const pts of (bGrid.get((gx+i)+','+(gz+j))||[])){
  // dentro del polígono o a <0,9 m de una pared
  let inside=false;
  for(let a=0,b=pts.length-1;a<pts.length;b=a++){
   if(distSeg(x,z,pts[b],pts[a])<.9)return true;
   if(((pts[a][1]>z)!==(pts[b][1]>z))&&(x<(pts[b][0]-pts[a][0])*(z-pts[a][1])/(pts[b][1]-pts[a][1])+pts[a][0]))inside=!inside;}
  if(inside)return true;}
 return false;}
// v5.25 conducción menos errática (Samuel: «que no sea tan errático
// y se pueda leer la pantalla»): pedales analógicos con rampa
// (antes gas/freno binarios: tirón al pisar y al soltar), dirección
// con suavizado exponencial y física en subpasos fijos de 1/120 s
// para que el coche se comporte igual a 20 que a 60 fps. La parte
// visual (ruedas, cámara, HUD) se sigue haciendo una vez por frame.
const pedal={gas:0,brake:0};let physAcc=0;
function stepCarPhysics(dt){
 // Dirección hidráulica: gira progresivo, vuelve sola, menos ángulo a velocidad
 const maxSteer=.58/(1+Math.abs(P.v)*.055);
 const target=wheelSteer!==null?Math.max(-maxSteer,Math.min(maxSteer,wheelSteer)):((input.left?1:0)-(input.right?1:0))*maxSteer;
 const kSteer=1-Math.exp(-dt*(target===0?7.5:5.2)); // tacto asistido sin tirones ni rebote
 P.steer+=(target-P.steer)*kSteer;
 // Pedales con rampa: gas entra en ~0,45 s y suelta en ~0,25 s;
 // freno entra más rápido (~0,3 s) pero sin golpe seco.
 const ramp=(cur,on,up,down)=>Math.max(0,Math.min(1,cur+(on?up:-down)*dt));
 pedal.gas=ramp(pedal.gas,input.gas,2.2,4.0);
 pedal.brake=ramp(pedal.brake,input.brake,3.4,5.0);
 // Peso: motor con caída de empuje, freno fuerte, arrastre, inercia y
 // GRAVEDAD según la pendiente: en subida el peso frena (y puede hacer
 // retroceder sin gas), en bajada empuja. P y el freno pisado sujetan.
 const slope=roadSlope(P.x,P.z,P.yaw); P.grade=slope.grade;
 const aGrav=-9.81*slope.grade/Math.sqrt(1+slope.grade*slope.grade);
 let a=0;
 if(gearSel==='P'){P.v=0;}
 if(pedal.gas>0&&gearSel==='D')a+=pedal.gas*3.4*Math.max(0,1-P.v/39);
 if(pedal.gas>0&&gearSel==='R')a-=pedal.gas*2.0*Math.max(0,1+P.v/8.5);
 if(pedal.brake>0)a-=Math.sign(P.v)*6.8*pedal.brake;
 a-=0.011*P.v*Math.abs(P.v)+0.14*Math.sign(P.v);              // aire + rodadura
 const held=gearSel==='P'||(pedal.brake>.5&&Math.abs(P.v)<.6);
 if(!held)a+=aGrav;
 // Parado sin gas: solo se queda si el peso no vence la retención; en
 // pendiente de verdad empieza a rodar cuesta abajo (N, D o R).
 if(pedal.gas<.05&&Math.abs(P.v)<.25&&(held||Math.abs(aGrav)<.35))P.v=0;
 // Límite de tirón (jerk): la aceleración no salta de golpe aunque
 // el pedal o la pendiente cambien en un frame.
 a=P.acc+Math.max(-14*dt,Math.min(14*dt,a-P.acc));
 P.acc=a; const vPrev=P.v;
 P.v=Math.max(-8.5,Math.min(39,P.v+a*dt));
 if(pedal.brake>.3&&pedal.gas<.05&&vPrev!==0&&Math.sign(P.v)!==Math.sign(vPrev))P.v=0; // freno sujeta, no rebota
 // Modelo bicicleta con límite de agarre lateral
 const yawRate=P.v/2.7*Math.tan(P.steer);
 const lat=P.v*yawRate, grip=7.5;
 P.yaw+=yawRate*Math.min(1,grip/Math.max(1,Math.abs(lat)))*dt;
 const nx=P.x+Math.sin(P.yaw)*P.v*dt, nz=P.z+Math.cos(P.yaw)*P.v*dt;
 // Colisión básica: morro, centro y trasera contra edificios
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
 if(hitsBuilding(nx+fx*2,nz+fz*2)||hitsBuilding(nx,nz)||hitsBuilding(nx-fx*2,nz-fz*2)){
  P.v*=-.12; if(Math.abs(P.v)<.4)P.v=0; P.pitch+=.05;
 }else{P.x=nx;P.z=nz;}}
function stepCar(dt){
 // Física en subpasos fijos: mismo comportamiento con cualquier fps
 // y sin saltos cuando un frame tarda (ahí nacía lo errático).
 if(dt>0){physAcc=Math.min(physAcc+dt,.12);
  while(physAcc>=1/120){stepCarPhysics(1/120);physAcc-=1/120;}}
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
 const lat=P.v*(P.v/2.7*Math.tan(P.steer));
 // Inclinación de la carretera (suspensión: sigue la pendiente con un
 // pelín de retardo) + transferencia de peso al acelerar/frenar/girar.
 // Contacto en las 4 ruedas: cota de la calzada bajo cada neumático,
 // plano del coche de esos 4 puntos (inclinación visible en rampas y
 // crestas, sin el retardo que lo dejaba horizontal flotando).
 const rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);
 const wh=wheelPivots.map(w=>surfaceY(P.x+fx*w.sz+rx*w.sx,P.z+fz*w.sz+rz*w.sx,P.carY,P.yaw));
 const hF=(wh[0]+wh[1])/2,hR=(wh[2]+wh[3])/2,hRt=(wh[1]+wh[3])/2,hLt=(wh[0]+wh[2])/2;
 const pitchT=-Math.atan2(hF-hR,2.9*S),rollT=Math.atan2(hRt-hLt,1.64*S);
 const kSusp=1-Math.exp(-dt*30); // suspensión firme: sigue la rasante ya
 P.pitchRoad+=(pitchT-P.pitchRoad)*kSusp;
 P.rollRoad+=(rollT-P.rollRoad)*kSusp;
 P.pitch+=((-P.acc*.012)-P.pitch)*Math.min(1,dt*5);
 P.roll+=((lat*.010)-P.roll)*Math.min(1,dt*5);
 const pitchTot=P.pitchRoad+P.pitch,rollTot=P.rollRoad+P.roll;
 // Altura del cuerpo: ninguna rueda se hunde; la más exigente toca y las
 // demás bajan/suben con su recorrido de suspensión hasta tocar también.
 let carY=-1e9;const offs=wheelPivots.map(w=>S*(-w.sz*Math.sin(pitchTot)+w.sx*Math.sin(rollTot)));
 wheelPivots.forEach((w,i)=>{carY=Math.max(carY,wh[i]-offs[i]);});
 P.carY=carY; // nivel actual: la próxima muestra se queda en este nivel (tablero o calle de debajo)
 car.position.set(P.x*S,carY,P.z*S);
 car.rotation.set(pitchTot,P.yaw,rollTot,'YXZ');
 wheelPivots.forEach((w,i)=>{
  const gapM=(wh[i]-(carY+offs[i]))/S; // <=0: cuánto debe bajar la rueda
  w.pivot.position.y=M(.33+Math.max(-.50,Math.min(.12,gapM)));});
 for(const pv of frontPivots)pv.rotation.y=P.steer;
 for(const w of wheels)w.rotation.x+=P.v/.33*dt;
 document.getElementById('speed').textContent=Math.round(Math.abs(P.v)*3.6);
 document.getElementById('steerdot').style.left=(50-P.steer/.58*46)+'%';
 if(fpWheel)fpWheel.rotation.z=-P.steer*2.4; // giro visible desde el asiento izquierdo
 if(firstPerson){
  // Ojo dentro del coche inclinado: posición, mirada y horizonte salen de
  // la orientación real del coche (pendiente + balanceo), no del plano.
  car.updateMatrixWorld();
  // Sentado en el asiento izquierdo: ojos a 1,18 m sobre la calzada
  // (banqueta ~0,56 m + torso), cabeza sobre el respaldo delantero,
  // volante y tablero abajo en el encuadre y capó delante, como un
  // conductor real. Mirada casi horizontal, pelín hacia la calzada.
  viewAdj.yaw+=(viewAdj.yawTarget-viewAdj.yaw)*Math.min(1,dt*7);
  const eye=new THREE.Vector3(M(.42-viewAdj.seatX),M(viewAdj.eyeH),M(-.10));
  camera.position.copy(car.localToWorld(eye.clone()));
  camera.up.set(0,1,0).applyQuaternion(car.quaternion);
  const look=new THREE.Vector3(M(.10-viewAdj.seatX)+Math.sin(viewAdj.yaw)*M(20),
   M(viewAdj.eyeH-.14),M(-.10)+Math.cos(viewAdj.yaw)*M(20));
  camera.lookAt(car.localToWorld(look));
  if(camera.fov!==viewAdj.fov){camera.fov=viewAdj.fov;camera.updateProjectionMatrix();}
 } else if(driving){
  camera.up.set(0,1,0);
  const back=P.yaw+Math.PI, dist=10+Math.abs(P.v)*.22;
  const bx=P.x+Math.sin(back)*dist,bz=P.z+Math.cos(back)*dist;
  const want=new THREE.Vector3(bx*S,surfaceY(bx,bz)+M(4.2+Math.abs(P.v)*.03),bz*S);
  camPos.lerp(want,1-Math.exp(-dt*3.2)); camera.position.copy(camPos);
  const ax=P.x+fx*8,az=P.z+fz*8;
  camera.lookAt(ax*S,surfaceY(ax,az)+M(1.4),az*S); // mirada sigue la rasante
  const fov=58+Math.min(14,Math.abs(P.v)*.45);
  if(Math.abs(camera.fov-fov)>.1){camera.fov+=(fov-camera.fov)*dt*2;camera.updateProjectionMatrix();}
 } else { // modo ciudad: cámara sigue al coche (también en cota) sin perder panorama
  camera.up.set(0,1,0);
  if(camera.fov!==45){camera.fov=45;camera.updateProjectionMatrix();}
  if(cityMode&&Math.abs(P.v)>.1){const want=new THREE.Vector3(P.x*S,surfaceY(P.x,P.z),P.z*S);
   const delta=want.clone().sub(controls.target).multiplyScalar(1-Math.exp(-dt*2.5));
   controls.target.add(delta);camera.position.add(delta);}}
}

// ===== Simulacro Creu de Palau + tráfico antihorario + intermitentes =====
const SIM={on:false,entered:false,done:false,ceda:null,ind:false,indUsed:false,maxV:0,innerOK:0,innerN:0,outerOK:0,outerN:0,minApproach:99,prevTheta:0,progress:0};
let indicator=0; const indLamps=[];
for(const sx of[-1,1])for(const [zz,yy] of [[2.27,.745],[-2.26,.80]]){const l=new THREE.Mesh(new THREE.BoxGeometry(M(.13),M(.045),M(.04)),new THREE.MeshBasicMaterial({color:0x442200}));l.position.set(sx*M(.82),M(yy),M(zz));car.add(l);indLamps.push({l,sx});} // intermitentes integrados en faro/barra, sin flotar
for(const b of document.querySelectorAll('#indicators button'))b.onclick=()=>{const v=+b.dataset.i;indicator=(indicator===v?0:v);
 document.querySelectorAll('#indicators button').forEach(x=>x.classList.toggle('on',+x.dataset.i===indicator));};
const traffic=[];
{const cols=[0x2f6fd0,0xf2f2f2,0x888888,0x2e9e5b,0xff8c1a,0x7a4fd0];
 for(let i=0;i<6;i++){const g=new THREE.Group();
  const bd=new THREE.Mesh(new THREE.BoxGeometry(M(1.8),M(.6),M(4.4)),new THREE.MeshLambertMaterial({color:cols[i]}));bd.position.y=M(.58);g.add(bd);
  const cb=new THREE.Mesh(new THREE.BoxGeometry(M(1.6),M(.55),M(2)),new THREE.MeshLambertMaterial({color:0x22303a}));cb.position.y=M(1.1);g.add(cb);
  g.visible=false;scene.add(g);
  traffic.push({g,theta:i*1.05+.4,r:i%2?13.2:10.6,v:4.2+(i%3)*.8});}}
const CX=72,CZ=1197;
function startSim(){if(typeof stopMission==='function')stopMission();Object.assign(SIM,{on:true,entered:false,done:false,ceda:null,indUsed:false,maxV:0,innerOK:0,innerN:0,outerOK:0,outerN:0,minApproach:99,progress:0});
 P.x=150;P.z=1194;P.yaw=-Math.PI/2;P.v=0;P.steer=0;P.carY=null;P.pitchRoad=0;P.rollRoad=0;gearSel='D';
 document.querySelectorAll('#prnd button').forEach(x=>x.classList.toggle('on',x.dataset.g==='D'));document.getElementById('gear').textContent='D';
 traffic.forEach((t,i)=>{t.theta=.6+i*1.05;t.g.visible=true;});
 driving=false;firstPerson=false;cityMode=true;syncFP();syncModes();closeCityCam();
 const el=document.getElementById('sim');el.style.display='block';
 el.innerHTML='<b>🎯 Simulacro Creu de Palau</b><br>Entra por el este (Lluís Pericot) y sal por la <b>3ª salida sur</b> (Pujada de la Creu de Palau). Ceda, carril interior, intermitente derecho al salir y máx. 30 km/h.';}
document.getElementById('vSim').onclick=startSim;
function stepSim(dt){
 const blink=(performance.now()%900)<480;
 for(const {l,sx} of indLamps)l.material.color.set(indicator===sx&&blink?0xffa500:0x442200);
 if(!SIM.on)return;
 for(const t of traffic){t.theta-=t.v/t.r*dt;
  const x=CX+Math.cos(t.theta)*t.r,z=CZ+Math.sin(t.theta)*t.r;
  t.g.position.set(x*S,surfaceY(x,z),z*S);
  t.g.rotation.y=Math.atan2(Math.sin(t.theta),-Math.cos(t.theta));}
 if(SIM.done)return;
 const kmh=Math.abs(P.v)*3.6;SIM.maxV=Math.max(SIM.maxV,kmh);
 const dx=P.x-CX,dz=P.z-CZ,r=Math.hypot(dx,dz);
 if(!SIM.entered&&P.x>92&&P.x<140&&Math.abs(P.z-CZ)<12)SIM.minApproach=Math.min(SIM.minApproach,kmh);
 if(!SIM.entered&&r<17){SIM.entered=true;SIM.prevTheta=Math.atan2(dz,dx);
  const near=traffic.some(t=>Math.hypot(CX+Math.cos(t.theta)*t.r-89,CZ+Math.sin(t.theta)*t.r-CZ)<13);
  SIM.ceda=!near||SIM.minApproach<11||kmh<12;}
 if(SIM.entered&&r<22){const th=Math.atan2(dz,dx);let d=th-SIM.prevTheta;
  while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  SIM.progress+=-d;SIM.prevTheta=th;
  if(SIM.progress<Math.PI*.95){SIM.innerN++;if(r<12.6)SIM.innerOK++;}
  else if(SIM.progress<Math.PI*1.55){SIM.outerN++;if(r>11.2)SIM.outerOK++;}
  if(SIM.progress>Math.PI*.9&&indicator===1)SIM.indUsed=true;}
 if(SIM.entered&&P.z>1245&&Math.abs(P.x-CX)<16){SIM.done=true;
  const lane=(SIM.innerN?SIM.innerOK/SIM.innerN:0)>.55&&(SIM.outerN?SIM.outerOK/SIM.outerN:0)>.45;
  const rows=[['Ceda el paso al entrar',SIM.ceda],['Carril interior → exterior',lane],['Intermitente derecho al salir',SIM.indUsed],['Velocidad máx. 30 km/h ('+Math.round(SIM.maxV)+')',SIM.maxV<=33]];
  const pts=rows.filter(r=>r[1]).length;
  document.getElementById('sim').innerHTML='<b>'+(pts===4?'✅ APTO':'⚠️ NO APTO')+' · '+pts+'/4</b><br>'+rows.map(r=>(r[1]?'✅ ':'❌ ')+r[0]).join('<br>')+'<br><small>Toca 🎯 Simulacro para repetir.</small>';}
}


// ===== v5.26 marcas de misión + marca de cada coche conductor =====
// Idea de Samuel (2-ene-2027, vídeo de incorporación): las marcas del
// pavimento gestionan las misiones y cada coche lleva su marca viva.
// Tres capas que no se mezclan: (1) pavimento oficial DGT intocable,
// (2) marcas de misión translúcidas con chevron (cinta de ruta hasta
// la próxima puerta, banda de decisión, puerta-objetivo, hueco entre
// coches en verde/ámbar/rojo con su medida), (3) marca de cada coche
// conductor: halo de huella en el suelo, chevron de dirección, estela
// de trayectoria, cinta de frenado según velocidad, flecha de
// intención con el intermitente y etiqueta mínima solo en los coches
// relevantes. La carrocería no se tiñe. Ayudas por niveles: guiado →
// avisos → examen (sin marcas de misión). Definición como datos en
// data/misiones.json; lo inferido avisa, no suspende.
let MISIONES=null;
fetch('data/misiones.json').then(r=>r.ok?r.json():null).then(d=>{MISIONES=d;
 window.__citiMisiones=d?{misiones:d.misiones.length,
  activas:d.misiones.filter(m=>m.estado==='activa').length}:null;}).catch(()=>{});
const MARK_COLORS={player:0x18c8b9,npc:0x2f7fe0,traffic:0xffb300,
 safe:0x2ee66b,decide:0xffb300,conflict:0xff3b30,goal:0x8b5cf6};
const markMat=(color,opacity)=>new THREE.MeshBasicMaterial({color,
 transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide});
function flatPlane(w,l,color,opacity){
 const geo=new THREE.PlaneGeometry(M(w),M(l));geo.rotateX(-Math.PI/2);
 const m=new THREE.Mesh(geo,markMat(color,opacity));
 m.renderOrder=6;return m;}
function makeLabel(){
 const cv=document.createElement('canvas');cv.width=256;cv.height=64;
 const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
 sp.scale.set(M(3.4),M(.85),1);sp.renderOrder=20;
 return {sp,cv,tex,last:''};}
function setLabel(lb,text,color){
 if(!lb||text===lb.last)return;lb.last=text;
 const c=lb.cv.getContext('2d');c.clearRect(0,0,256,64);
 c.fillStyle='rgba(7,19,28,.82)';c.beginPath();c.roundRect(6,8,244,48,14);c.fill();
 c.strokeStyle=color;c.lineWidth=4;c.stroke();
 c.fillStyle='#fff';let fs=30;c.font='bold '+fs+'px system-ui';
 while(c.measureText(text).width>228&&fs>16){fs-=2;c.font='bold '+fs+'px system-ui';}
 c.textAlign='center';
 c.textBaseline='middle';c.fillText(text,128,34);lb.tex.needsUpdate=true;}
// Estela de trayectoria: cinta translúcida sobre el pavimento con los
// últimos puntos del coche (la cinta verde del vídeo de Samuel).
function makeTrail(color){
 const MAX=36,pos=new Float32Array(MAX*2*3),idx=[];
 for(let i=0;i<MAX-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 geo.setIndex(idx);geo.setDrawRange(0,0);
 const mesh=new THREE.Mesh(geo,markMat(color,.34));
 mesh.renderOrder=5;mesh.frustumCulled=false;scene.add(mesh);
 return {mesh,pos,pts:[],MAX,lastT:0};}
function trailPush(tr,x,z,yaw,now){
 if(now-tr.lastT<180)return;tr.lastT=now;
 const last=tr.pts[tr.pts.length-1];
 if(last&&Math.hypot(x-last[0],z-last[1])<.6)return;
 tr.pts.push([x,z,yaw]);if(tr.pts.length>tr.MAX)tr.pts.shift();
 const n=tr.pts.length;
 tr.pts.forEach(([px,pz,py],i)=>{
  const rx=Math.cos(py),rz=-Math.sin(py),w=.72;
  const y=surfaceY(px,pz)+M(.045);
  tr.pos.set([(px+rx*w)*S,y,(pz+rz*w)*S,(px-rx*w)*S,y,(pz-rz*w)*S],i*6);});
 tr.mesh.geometry.attributes.position.needsUpdate=true;
 tr.mesh.geometry.setDrawRange(0,n>1?(n-1)*6:0);}
function trailClear(tr){tr.pts.length=0;tr.mesh.geometry.setDrawRange(0,0);}
// Marca viva de un coche: halo + chevron + cinta de frenado + flecha
// de intención + etiqueta. Grupo plano que sigue posición y rumbo.
function makeCarMark(color,withLabel){
 const g=new THREE.Group();g.visible=false;scene.add(g);
 const halo=[];
 for(const [w,l,x,z] of [[2.15,.16,0,2.42],[2.15,.16,0,-2.42],
   [.16,4.7,1.0,0],[.16,4.7,-1.0,0]]){
  const s=flatPlane(w,l,color,.85);s.position.set(M(x),M(.055),M(z));g.add(s);halo.push(s);}
 const chev=flatPlane(1.15,1.15,color,.9); // rombo-chevrón delante
 chev.rotation.y=Math.PI/4;chev.position.set(0,M(.06),M(3.35));g.add(chev);
 const brake=flatPlane(1.25,1,0xffb300,.16);
 brake.position.set(0,M(.04),M(2.6));g.add(brake);
 const intent=flatPlane(.62,.62,0xffa500,.95);
 intent.rotation.y=Math.PI/4;intent.position.set(M(1.55),M(.07),M(1.4));
 intent.visible=false;g.add(intent);
 const label=withLabel?makeLabel():null;
 if(label){label.sp.position.set(0,M(2.05),0);g.add(label.sp);}
 return {g,halo,chev,brake,intent,label,color,
  trail:makeTrail(color)};}
function updateCarMark(mk,x,z,yaw,v,indicatorSide,labelText,labelColor,now){
 mk.g.visible=true;
 mk.g.position.set(x*S,surfaceY(x,z),z*S);mk.g.rotation.y=yaw;
 const stop=Math.min(28,Math.abs(v)+v*v/(2*6.8));
 mk.brake.visible=stop>1.2;
 mk.brake.scale.z=Math.max(.01,stop);
 mk.brake.position.z=M(2.45+stop/2);
 mk.brake.material.color.set(stop>16?0xff3b30:0xffb300);
 mk.intent.visible=indicatorSide!==0&&(now%900)<560;
 if(indicatorSide)mk.intent.position.x=M(indicatorSide*1.55);
 if(mk.label){mk.label.sp.visible=!!labelText;
  if(labelText)setLabel(mk.label,labelText,labelColor||'#18c8b9');}
 trailPush(mk.trail,x,z,yaw,now);}
function hideCarMark(mk){mk.g.visible=false;mk.trail.mesh.visible=false;}
const playerMark=makeCarMark(MARK_COLORS.player,true);
const npcMark=makeCarMark(MARK_COLORS.npc,true);
const trafficMarks=traffic.map(()=>makeCarMark(MARK_COLORS.traffic,false));
// Coche de la misión (azul, como el del vídeo): carrocería simple con
// intermitentes; su marca viva va en el suelo, no tiñe la carrocería.
const npcCar=new THREE.Group();npcCar.visible=false;scene.add(npcCar);
const npcLamps=[];
{const bd=new THREE.Mesh(new THREE.BoxGeometry(M(1.8),M(.62),M(4.5)),
  new THREE.MeshLambertMaterial({color:0x2f6fd0}));bd.position.y=M(.58);npcCar.add(bd);
 const cb=new THREE.Mesh(new THREE.BoxGeometry(M(1.6),M(.55),M(2.1)),
  new THREE.MeshLambertMaterial({color:0x22303a}));cb.position.set(0,M(1.12),M(-.15));npcCar.add(cb);
 for(const sx of[-1,1])for(const zz of[-1.45,1.45]){
  const w=new THREE.Mesh(new THREE.CylinderGeometry(M(.33),M(.33),M(.24),14),
   new THREE.MeshLambertMaterial({color:0x14181c}));
  w.rotation.z=Math.PI/2;w.position.set(sx*M(.82),M(.33),M(zz));npcCar.add(w);}
 for(const sx of[-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(M(.16),M(.09),M(.05)),
   new THREE.MeshBasicMaterial({color:0x442200}));
  l.position.set(sx*M(.72),M(.72),M(2.27));npcCar.add(l);npcLamps.push(l);}}
// Marcas de pavimento de la misión: cinta de chevrones hasta la
// próxima puerta, bandas-puerta y hueco entre coches.
const missionPaint=new THREE.Group();missionPaint.visible=false;scene.add(missionPaint);
const routeChevrons=[];
for(let i=0;i<16;i++){const c=flatPlane(1.5,1.5,MARK_COLORS.player,.55);
 missionPaint.add(c);routeChevrons.push(c);}
const gateBands=[];
for(let i=0;i<3;i++){const b=flatPlane(6.4,1.1,MARK_COLORS.decide,.4);
 missionPaint.add(b);gateBands.push(b);}
const gapPaint=flatPlane(2.6,1,MARK_COLORS.safe,.38);missionPaint.add(gapPaint);
const MISSION={on:false,state:'idle',help:0,def:null,t0:0,answered:null,
 indBefore:false,looked:false,merged:false,mergeGap:null,mergeSpeedDiff:null,
 forced:false,flashDone:false,maxV:0,done:false,result:null,
 npc:{s:35,v:0,braking:false},panelKey:'',lastPanel:0};
function missionAxis(){
 const d=MISSION.def,a=d.eje.a,b=d.eje.b;
 const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1],u[0]]; // n = derecha (sur)
 return {a,u,n,yaw:Math.atan2(u[0],u[1])};}
function missionPoint(s,off){const {a,u,n}=missionAxis();
 return [a[0]+u[0]*s+n[0]*off,a[1]+u[1]*s+n[1]*off];}
function missionProject(x,z){const {a,u,n}=missionAxis();
 const dx=x-a[0],dz=z-a[1];
 return {s:dx*u[0]+dz*u[1],off:dx*n[0]+dz*n[1]};}
function missionHelpName(){return ['Guiado','Avisos','Examen'][MISSION.help];}
function missionPanel(html,key){
 const el=document.getElementById('sim');el.style.display='block';
 if(key===MISSION.panelKey)return;MISSION.panelKey=key;
 el.innerHTML=html+'<br><button id="missionHelp" type="button">Ayudas: '+
  missionHelpName()+' (toca para cambiar)</button>';
 const b=document.getElementById('missionHelp');
 if(b)b.onclick=()=>{MISSION.help=(MISSION.help+1)%3;MISSION.panelKey='';
  profeSpeak('Ayudas de misión: '+missionHelpName()+
   (MISSION.help===2?'. Sin marcas: como el examen.':'.'),true);};}
function startMission(){
 if(!MISIONES){profeSpeak('Cargando el registro de misiones… toca otra vez en un momento.',true);return;}
 const def=MISIONES.misiones.find(m=>m.estado==='activa');
 if(!def)return;
 SIM.on=false;traffic.forEach(t=>t.g.visible=false);
 Object.assign(MISSION,{on:true,state:'briefing',def,t0:performance.now(),
  answered:null,indBefore:false,looked:false,merged:false,mergeGap:null,
  mergeSpeedDiff:null,forced:false,flashDone:false,maxV:0,done:false,
  result:null,panelKey:''});
 MISSION.npc={s:def.actor.s0,v:def.actor.v,braking:false}; // ya viene en marcha, como en el vídeo
 const [px,pz]=missionPoint(def.jugador.s0,def.jugador.off);
 P.x=px;P.z=pz;P.yaw=missionAxis().yaw;P.v=0;P.steer=0;P.carY=null;
 P.pitchRoad=0;P.rollRoad=0;gearSel='D';indicator=0;
 document.querySelectorAll('#prnd button').forEach(x=>x.classList.toggle('on',x.dataset.g==='D'));
 document.getElementById('gear').textContent='D';
 document.querySelectorAll('#indicators button').forEach(x=>x.classList.remove('on'));
 driving=false;firstPerson=false;cityMode=true;syncFP();syncModes();closeCityCam();
 npcCar.visible=true;missionPaint.visible=true;
 trailClear(playerMark.trail);trailClear(npcMark.trail);
 setPanelMin('profe',false);
 missionPanel('<b>🧭 Misión: '+def.titulo+'</b><br>'+def.briefing,'brief');
 profeSpeak('Misión de incorporación. '+def.pregunta.q,true);
 const box=document.getElementById('profeQuiz');box.innerHTML='';box.classList.add('on');
 def.pregunta.opciones.forEach((o,i)=>{const b=document.createElement('button');
  b.textContent='ABC'[i]+') '+o;
  b.onclick=()=>{MISSION.answered=i===def.pregunta.ok;box.classList.remove('on');
   if(MISSION.state==='briefing')MISSION.state='running';
   profeSpeak((MISSION.answered?'Correcto. ':'No. ')+def.pregunta.explica+
    ' Arranca: espejo, intermitente izquierdo, ángulo muerto y a incorporarte.',true);};
  box.appendChild(b);});
 window.__citiMissionState=MISSION;}
document.getElementById('vMission').onclick=startMission;
function stopMission(){MISSION.on=false;MISSION.state='idle';
 npcCar.visible=false;missionPaint.visible=false;
 hideCarMark(npcMark);document.getElementById('profeQuiz').classList.remove('on');}
function missionFinish(){
 const d=MISSION.def;MISSION.done=true;MISSION.state='done';
 const gapOK=MISSION.mergeGap!==null&&MISSION.mergeGap>=9;
 const rows=[
  ['¿Quién afloja? (cede el que se incorpora)',MISSION.answered===true],
  ['Intermitente izquierdo antes de cruzar',MISSION.indBefore],
  ['Espejo / ángulo muerto (mirada a la izquierda)',MISSION.looked||MISSION.indBefore],
  ['Hueco al incorporarte ≥ 9 m'+(MISSION.mergeGap!==null?
    ' ('+MISSION.mergeGap.toFixed(1).replace('.',',')+' m)':''),gapOK],
  ['Velocidad acorde y ≤ 40 km/h (máx. '+Math.round(MISSION.maxV)+')',
   MISSION.maxV<=43],
  ['Incorporado antes del fin del carril, sin forzar',
   MISSION.merged&&!MISSION.forced]];
 const pts=rows.filter(r=>r[1]).length;
 const apto=pts>=5&&!MISSION.forced;
 MISSION.result={pts,apto,rows};
 missionPanel('<b>'+(apto?'✅ APTO':'⚠️ NO APTO')+' · '+pts+'/6 · Misión incorporación</b><br>'+
  rows.map(r=>(r[1]?'✅ ':'❌ ')+r[0]).join('<br>')+
  '<br><small>Toca 🧭 Misión para repetir. El intermitente avisa, no da prioridad.</small>',
  'done'+pts);
 profeSpeak((apto?'Apto. ':'No apto. ')+pts+' de 6. '+
  (MISSION.forced?'Forzaste la incorporación: el que se incorpora cede.':
   gapOK?'Hueco bien leído.':'Lee el hueco pintado: verde es seguro, ámbar decisión, rojo no entres.'),true);}
function stepMission(dt){
 if(!MISSION.on)return;
 const d=MISSION.def,now=performance.now();
 const proj=missionProject(P.x,P.z);
 const kmh=Math.abs(P.v)*3.6;MISSION.maxV=Math.max(MISSION.maxV,kmh);
 if(indicator===-1&&!MISSION.merged)MISSION.indBefore=true;
 if(viewAdj.yaw>.3||viewAdj.yawTarget>.35)MISSION.looked=true;
 if(MISSION.state==='briefing'&&proj.s>d.jugador.s0+14){
  MISSION.state='running';document.getElementById('profeQuiz').classList.remove('on');
  profeSpeak('Sin responder: arranca igual. Cede tú, que te incorporas.',true);}
 // Actor: mantiene su carril y velocidad; solo frena si le fuerzas
 // (defensivo, como el azul del vídeo que te deja en paralelo).
 const npc=MISSION.npc;
 if(MISSION.state==='running'||MISSION.state==='done'){
  const ds=proj.s-npc.s,lat=Math.abs(proj.off-d.actor.off);
  npc.braking=ds>0&&ds<13&&lat<2.2;
  const target=npc.braking?2.2:d.actor.v;
  npc.v+=Math.max(-3.4*dt,Math.min(1.6*dt,target-npc.v));
  npc.s+=npc.v*dt;}
 const [nx,nz]=missionPoint(npc.s,d.actor.off);
 npcCar.position.set(nx*S,surfaceY(nx,nz),nz*S);
 npcCar.rotation.y=missionAxis().yaw;
 const blink=(now%900)<480;
 npcLamps.forEach(l=>l.material.color.set(npc.braking&&blink?0xff3b30:0x442200));
 if(npc.s>d.fin.s+45)npcCar.visible=false;
 if(MISSION.done)return;
 const ds=proj.s-npc.s,gap=Math.abs(ds)-4.5;
 // Cruce al carril de circulación = puerta de incorporación.
 if(!MISSION.merged&&proj.off<d.puertas.incorporacion.offMax&&proj.s>d.jugador.s0+8){
  MISSION.merged=true;MISSION.mergeGap=gap;
  MISSION.mergeSpeedDiff=Math.abs(kmh-npc.v*3.6);
  profeSpeak(gap>=9?'Incorporado con hueco de '+gap.toFixed(1).replace('.',',')+
    ' metros. Bien leído.':'Incorporado con solo '+gap.toFixed(1).replace('.',',')+
    ' metros de hueco: justo. El que se incorpora cede.',true, gap>=9?null:1);}
 // Forzar: solape real con el actor = pausa-flash «lo que no viste».
 if(!MISSION.forced&&Math.abs(ds)<4.8&&Math.abs(proj.off-d.actor.off)<1.7&&
    MISSION.state==='running'){
  MISSION.forced=true;
  if(!MISSION.flashDone){MISSION.flashDone=true;
   PROFE.paused=true;setPanelMin('profe',false);
   const pb=document.getElementById('profePause');
   if(pb){pb.textContent='▶ Seguir';pb.classList.add('on');}
   missionPanel('<b>⏸ Pausa-flash: lo que no viste</b><br>Quedaste en paralelo y forzaste. '+
    'El intermitente avisa, no da prioridad: cede el que se incorpora. '+
    'Mira las estelas y el hueco en rojo; toca ▶ Seguir en el Profe para continuar.','flash');
   profeSpeak('Pausa-flash. Forzaste en paralelo. El que se incorpora cede; '+
    'el intermitente no da prioridad.',true,2);}}
 if(proj.s>=d.fin.s||now-MISSION.t0>120000)missionFinish();
 else if(now-MISSION.lastPanel>500&&MISSION.state==='running'){
  MISSION.lastPanel=now;
  const parallel=Math.abs(ds)<10;
  missionPanel('<b>🧭 Incorporación · '+d.calle+'</b><br>'+
   (parallel?'⚠️ En paralelo a '+Math.round(npc.v*3.6)+' km/h: ¿quién afloja? Tú cedes.':
    'Hueco con el azul: <b>'+Math.max(0,gap).toFixed(1).replace('.',',')+' m</b> · '+
    (gap>=12?'verde, seguro':gap>=7?'ámbar, decisión':'rojo, no entres')+
    ' · fin del carril en '+Math.max(0,Math.round(d.puertas.finCarril.s-proj.s))+' m'),
   'run'+Math.round(gap)+parallel+(MISSION.merged?'m':''));}
 // Pintura de misión sobre el pavimento (capa translúcida).
 const showPaint=MISSION.help<2;
 missionPaint.visible=showPaint;
 if(showPaint){
  const {yaw}=missionAxis();
  const gates=[[d.puertas.decision.s,MARK_COLORS.decide],
   [d.puertas.finCarril.s,MARK_COLORS.conflict],
   [d.fin.s,MARK_COLORS.goal]];
  gateBands.forEach((b,i)=>{const [gx,gz]=missionPoint(gates[i][0],3);
   b.position.set(gx*S,surfaceY(gx,gz)+M(.05),gz*S);
   b.rotation.y=yaw;
   b.material.color.set(gates[i][1]);
   b.visible=proj.s<gates[i][0]+4;});
  // Cinta de ruta: chevrones solo hasta la próxima puerta.
  const nextGate=gates.find(g=>proj.s<g[0]-2);
  routeChevrons.forEach((c,i)=>{
   const s=proj.s+7+i*6.5;
   const off=s<d.puertas.decision.s?d.jugador.off:
     Math.max(d.actor.off,d.jugador.off-(s-d.puertas.decision.s)/22*3);
   const on=MISSION.help===0&&nextGate&&s<nextGate[0]&&!MISSION.merged;
   c.visible=!!on;if(!on)return;
   const [cx2,cz2]=missionPoint(s,off);
   c.position.set(cx2*S,surfaceY(cx2,cz2)+M(.06),cz2*S);
   c.rotation.y=yaw+Math.PI/4;});
  // Hueco entre coches, medido como en el vídeo.
  const midS=(proj.s+npc.s)/2,midOff=(proj.off+d.actor.off)/2;
  const [hx,hz]=missionPoint(midS,midOff);
  gapPaint.visible=gap>.4&&Math.abs(ds)<70;
  gapPaint.scale.z=Math.max(.01,gap);
  gapPaint.position.set(hx*S,surfaceY(hx,hz)+M(.048),hz*S);
  gapPaint.rotation.y=yaw;
  gapPaint.material.color.set(gap>=12?MARK_COLORS.safe:
   gap>=7?MARK_COLORS.decide:MARK_COLORS.conflict);}}
// Marcas vivas de cada coche conductor (jugador, actor y tráfico del
// simulacro). En examen no se pintan; en libre no saturan la ciudad.
function updateCarMarks(now){
 const show=MISSION.help<2;
 if((MISSION.on||SIM.on)&&show&&!firstPerson){
  updateCarMark(playerMark,P.x,P.z,P.yaw,P.v,
   indicator===-1?1:indicator===1?-1:0,
   'TÚ · '+Math.round(Math.abs(P.v)*3.6)+' km/h','#18c8b9',now);
  playerMark.trail.mesh.visible=true;
 }else if((MISSION.on||SIM.on)&&show&&firstPerson){
  // En primera persona tu halo no tapa el capó; la estela sí se ve
  // en espejos y planta. La etiqueta propia se apaga.
  updateCarMark(playerMark,P.x,P.z,P.yaw,P.v,0,null,null,now);
  playerMark.g.visible=false;playerMark.trail.mesh.visible=true;
 }else hideCarMark(playerMark);
 if(MISSION.on&&show&&npcCar.visible){
  const d=MISSION.def,[nx,nz]=missionPoint(MISSION.npc.s,d.actor.off);
  updateCarMark(npcMark,nx,nz,missionAxis().yaw,MISSION.npc.v,0,
   'AZUL · '+Math.round(MISSION.npc.v*3.6)+' km/h','#2f7fe0',now);
  npcMark.trail.mesh.visible=true;
 }else hideCarMark(npcMark);
 traffic.forEach((t,i)=>{
  const mk=trafficMarks[i];
  if(SIM.on&&t.g.visible){
   const x=CX+Math.cos(t.theta)*t.r,z=CZ+Math.sin(t.theta)*t.r;
   updateCarMark(mk,x,z,t.g.rotation.y,t.v,0,null,null,now);
   mk.trail.mesh.visible=true;
  }else hideCarMark(mk);});
 window.__citiMarks={player:playerMark.g.visible,npc:npcMark.g.visible,
  traffic:trafficMarks.filter(m=>m.g.visible).length,
  help:MISSION.help};}

// ===== v5.27 sensor de trayectoria de tu coche (chevrons verdes) =====
// Samuel (2-ene-2027, captura con chevrons verdes delante/detrás y
// girando en el cruce): el sensor acompaña SIEMPRE a su coche
// conduciendo —libre, ciudad, primera persona, misión y simulacro—
// para anticipar y saber el plan: por dónde va la calle, dónde está
// el próximo cruce y qué salidas tiene, y qué hay que decidir antes
// de llegar. Chevrons verdes sobre el pavimento siguiendo la calle
// REAL (camina la red por sentidos legales, no una recta): delante
// la trayectoria que viene, detrás de dónde vienes. Con intermitente
// la trayectoria gira hacia ese lado en el próximo cruce; sin
// intermitente sigue recto y las salidas laterales se anuncian en
// ámbar. Color = plan: verde sigue, ámbar decide (cruce, ceda, paso,
// ámbar), rojo para (rojo, STOP, sentido contrario). Solo se apaga
// en examen (ayudas) o desde Capas. Pavimento oficial intocable:
// capa translúcida encima, sin texturas (no toca la memoria GPU).
const SENSOR={on:localStorage.getItem('citiSensor')!=='0',adj:null,
 path:null,lastCalc:0,lastX:1e9,lastZ:1e9,lastInd:0,nodeDist:null,
 options:[],hazard:null,plan:''};
function chevronMesh(color,opacity){
 const sh=new THREE.Shape();
 sh.moveTo(-1.15,-.62);sh.lineTo(0,.72);sh.lineTo(1.15,-.62);
 sh.lineTo(1.15,-1.12);sh.lineTo(0,.18);sh.lineTo(-1.15,-1.12);
 sh.closePath();
 const geo=new THREE.ShapeGeometry(sh);geo.rotateX(Math.PI/2);
 geo.scale(S,S,S);
 const m=new THREE.Mesh(geo,markMat(color,opacity));
 m.renderOrder=7;m.frustumCulled=false;scene.add(m);return m;}
const sensorAhead=[],sensorBehind=[],sensorOpts=[];
for(let i=0;i<12;i++)sensorAhead.push(chevronMesh(0x2ee66b,.9));
for(let i=0;i<3;i++)sensorBehind.push(chevronMesh(0x2ee66b,.7));
for(let i=0;i<2;i++)sensorOpts.push(chevronMesh(0xffb300,.85));
{const row=document.createElement('label');
 row.innerHTML='<input type="checkbox" '+(SENSOR.on?'checked':'')+
  '> Sensor trayectoria (chevrons)';
 row.querySelector('input').onchange=e=>{SENSOR.on=e.target.checked;
  try{localStorage.setItem('citiSensor',SENSOR.on?'1':'0');}catch(_){}};
 layerList.appendChild(row);}
function sensorAdjacency(){
 if(SENSOR.adj||!roadSegs.length)return SENSOR.adj;
 const adj=new Map();
 for(const sg of roadSegs)for(const[pt,atA]of[[sg.a,true],[sg.b,false]]){
  const k=pt[0].toFixed(2)+','+pt[1].toFixed(2);if(!adj.has(k))adj.set(k,[]);
  adj.get(k).push({sg,atA,out:atA?[sg.ux,sg.uz]:[-sg.ux,-sg.uz]});}
 SENSOR.adj=adj;return adj;}
// Camina la red desde tu carril: trayectoria real que viene, con el
// próximo cruce y sus salidas. Lo inferido orienta, no suspende.
function sensorWalk(loc,targetLen){
 const adj=sensorAdjacency();if(!adj||!loc||!loc.sg)return null;
 let sg=loc.sg,fwd=loc.fwd;
 let dir=fwd?[sg.ux,sg.uz]:[-sg.ux,-sg.uz];
 let offset=loc.sideLat; // >0 = mi lado derecho de la marcha
 const pts=[{x:P.x,z:P.z,yaw:P.yaw,d:0}];
 let dist=0,nodeDist=null,options=[],guard=0;
 let remain=(fwd?1-loc.t:loc.t)*sg.L;
 let cx=loc.qx,cz=loc.qz; // centro de la vía bajo el coche
 while(dist<targetLen&&guard++<60){
  const step=Math.min(remain,targetLen-dist);
  const nSteps=Math.max(1,Math.round(step/3));
  for(let i=1;i<=nSteps;i++){
   const s=step*i/nSteps;
   const px=cx+dir[0]*s-dir[1]*offset,pz=cz+dir[1]*s+dir[0]*offset;
   pts.push({x:px,z:pz,yaw:Math.atan2(dir[0],dir[1]),d:dist+s});}
  dist+=step;cx+=dir[0]*remain;cz+=dir[1]*remain;
  if(dist>=targetLen)break;
  // Nodo: salidas legales (sin cambio de sentido salvo callejón).
  const arms=adj.get(cx.toFixed(2)+','+cz.toFixed(2))||[];
  const exits=[];
  for(const a of arms){
   if(a.sg===sg)continue;
   const travelFwd=a.atA;
   if(!legalDir(a.sg.r,travelFwd)&&!a.sg.r.roundabout)continue;
   if(a.sg.r.roundabout&&travelFwd!==((a.sg.r.lf||0)>0))continue;
   if(exits.some(e=>e.out[0]*a.out[0]+e.out[1]*a.out[1]>.985))continue;
   const ang=Math.atan2(dir[0]*a.out[1]-dir[1]*a.out[0],
    dir[0]*a.out[0]+dir[1]*a.out[1])*180/Math.PI;
   exits.push({...a,travelFwd,ang,kind:Math.abs(ang)<=32?'T':
    ang>32?'R':'L'});}
  const usable=exits.filter(e=>Math.abs(e.ang)<155);
  const pool=usable.length?usable:exits;
  if(!pool.length)break;
  const realCross=pool.length>1||Math.abs(pool[0].ang)>32;
  if(realCross&&nodeDist===null){nodeDist=dist;
   options=['L','T','R'].map(k=>pool.filter(e=>e.kind===k)
    .sort((a,b)=>Math.abs(Math.abs(a.ang)-(k==='T'?0:90))-
     Math.abs(Math.abs(b.ang)-(k==='T'?0:90)))[0]).filter(Boolean)
    .map(e=>({kind:e.kind,ang:e.ang,
    x:cx+e.out[0]*8-e.out[1]*offset,z:cz+e.out[1]*8+e.out[0]*offset,
    yaw:Math.atan2(e.out[0],e.out[1])}));}
  let next=null;
  if(indicator===-1)next=pool.filter(e=>e.kind==='L')
    .sort((a,b)=>Math.abs(a.ang+90)-Math.abs(b.ang+90))[0];
  if(indicator===1)next=pool.filter(e=>e.kind==='R')
    .sort((a,b)=>Math.abs(a.ang-90)-Math.abs(b.ang-90))[0];
  if(!next)next=[...pool].sort((a,b)=>
    (Math.abs(a.ang)+(a.sg.ri===sg.ri?-14:0))-
    (Math.abs(b.ang)+(b.sg.ri===sg.ri?-14:0)))[0];
  sg=next.sg;fwd=next.travelFwd;dir=next.out;remain=sg.L;
  // Carril destino: mismo lado, sin salir de la calzada nueva.
  const half=sg.r.w/2;
  offset=isSharedRoad(sg.r)?0:
   Math.max(.9,Math.min(Math.max(offset,.9),Math.max(.9,half-1.1)));
 }
 return {pts,nodeDist,options};}
function sensorPointAt(pts,s){
 if(s<=0)return pts[0];
 for(let i=1;i<pts.length;i++){if(pts[i].d>=s){
  const a=pts[i-1],b=pts[i],t=(s-a.d)/Math.max(.01,b.d-a.d);
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,
   yaw:a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*t};}}
 return pts[pts.length-1];}
function updateSensor(now){
 const exam=MISSION.on&&MISSION.help===2;
 const show=SENSOR.on&&!exam&&roadSegs.length>0;
 trailPush(playerMark.trail,P.x,P.z,P.yaw,now);
 if(!show){[...sensorAhead,...sensorBehind,...sensorOpts]
   .forEach(m=>m.visible=false);
  window.__citiSensor={on:false,exam};return;}
 const moved=Math.hypot(P.x-SENSOR.lastX,P.z-SENSOR.lastZ);
 if(now-SENSOR.lastCalc>140||moved>3||indicator!==SENSOR.lastInd){
  SENSOR.lastCalc=now;SENSOR.lastX=P.x;SENSOR.lastZ=P.z;
  SENSOR.lastInd=indicator;
  const loc=PROFE.loc&&PROFE.loc.sg?PROFE.loc:locateCar();
  const kmh=Math.abs(P.v)*3.6;
  const len=Math.max(30,Math.min(88,26+kmh*1.5));
  const walk=loc&&loc.onRoad?sensorWalk(loc,len):null;
  SENSOR.path=walk;SENSOR.nodeDist=walk?walk.nodeDist:null;
  SENSOR.options=walk?walk.options:[];
  // Plan/anticipación: lo primero que exige decidir.
  let hazard=null;
  if(loc&&loc.wrong&&loc.onRoad)
   hazard={d:6,color:0xff3b30,plan:'sentido contrario: sal de este carril'};
  const sig=PROFE.signal;
  if(!hazard&&sig&&sig.ahead>0&&sig.ahead<55&&sig.state!=='G')
   hazard={d:sig.ahead,color:sig.state==='R'?0xff3b30:0xffb300,
    plan:'semáforo '+(sig.state==='R'?'rojo':'ámbar')+' a '+
     Math.round(sig.ahead)+' m'};
  if(!hazard)for(const s of PROFE.near||[]){
   if(s.ahead>2&&s.ahead<42&&['R-2','R-1','S-13','P-20a'].includes(s.code)){
    hazard={d:s.ahead,color:s.code==='R-2'?0xff3b30:0xffb300,
     plan:s.name+' a '+Math.round(s.ahead)+' m'};break;}}
  SENSOR.hazard=hazard;
  SENSOR.plan=hazard?hazard.plan:
   SENSOR.nodeDist!==null?'cruce a '+Math.round(SENSOR.nodeDist)+' m'+
    (indicator===-1?' · giras a la izquierda':
     indicator===1?' · giras a la derecha':
     SENSOR.options.length>1?' · salidas '+
      SENSOR.options.map(o=>o.kind).join('/')+' (intermitente para elegir)':
      ' · sigue la calle'):
   'sigue la calle, sin cruce a la vista';}
 const walk=SENSOR.path;
 const flow=(now*.0035)%6.5; // pulso que avanza: se lee el sentido
 sensorAhead.forEach((m,i)=>{
  const s=5.5+flow+i*6.5;
  if(!walk||s>walk.pts[walk.pts.length-1].d-1){m.visible=false;return;}
  const p=sensorPointAt(walk.pts,s);
  m.visible=true;
  m.position.set(p.x*S,surfaceY(p.x,p.z)+M(.07),p.z*S);
  m.rotation.y=p.yaw;
  const near=1-i/sensorAhead.length;
  let color=0x2ee66b;
  if(SENSOR.hazard&&s>SENSOR.hazard.d-13)color=SENSOR.hazard.color;
  else if(SENSOR.nodeDist!==null&&!indicator&&
   SENSOR.options.length>1&&s>SENSOR.nodeDist-11&&s<SENSOR.nodeDist+4)
   color=0xffb300;
  m.material.color.set(color);
  m.material.opacity=.34+.6*near*(0.82+0.18*Math.sin(now*.006-i*.9));
  const sc=1+near*.25;m.scale.set(sc,1,sc);});
 // Detrás: de dónde vienes (estela real, no recta).
 const trail=playerMark.trail.pts;
 sensorBehind.forEach((m,i)=>{
  const back=6+i*5.5;let acc=0,placed=false;
  for(let j=trail.length-1;j>0;j--){
   const a=trail[j],b=trail[j-1];
   acc+=Math.hypot(a[0]-b[0],a[1]-b[1]);
   if(acc>=back){m.visible=true;placed=true;
    m.position.set(b[0]*S,surfaceY(b[0],b[1])+M(.07),b[1]*S);
    m.rotation.y=b[2];m.material.color.set(0x2ee66b);
    m.material.opacity=.75-i*.22;break;}}
  if(!placed){ // aún sin estela: recta detrás, como tu captura
   const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
   const bx=P.x-fx*back,bz=P.z-fz*back;
   m.visible=true;m.rotation.y=P.yaw;
   m.position.set(bx*S,surfaceY(bx,bz)+M(.07),bz*S);
   m.material.color.set(0x2ee66b);m.material.opacity=.75-i*.22;}});
 // Salidas laterales del próximo cruce, en ámbar, si no has elegido.
 const sideOpts=!indicator&&SENSOR.nodeDist!==null&&SENSOR.nodeDist<48?
  SENSOR.options.filter(o=>o.kind!=='T').slice(0,2):[];
 sensorOpts.forEach((m,i)=>{
  const o=sideOpts[i];
  m.visible=!!o;if(!o)return;
  m.position.set(o.x*S,surfaceY(o.x,o.z)+M(.075),o.z*S);
  m.rotation.y=o.yaw;
  m.material.opacity=.55+.35*Math.sin(now*.007);});
 window.__citiSensor={on:true,plan:SENSOR.plan,nodeDist:SENSOR.nodeDist,
  options:SENSOR.options.map(o=>o.kind),
  hazard:SENSOR.hazard?SENSOR.hazard.plan:null,
  ahead:sensorAhead.filter(m=>m.visible).length};}

// ===== Computadora Profe: localización, sensores, planta, voz =====
function signalStateAt(cl,phase,now){const t=(now/1000+cl.offset)%60;
 if(phase===0)return t<25?'G':t<28?'A':'R';
 return (t>=30&&t<55)?'G':(t>=55&&t<58)?'A':'R';}
function locateCar(){
 if(!roadSegs.length)return null;
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
 let best=null,bs=1e9;
 for(const sg of roadGrid.get(Math.floor(P.x/50)+','+Math.floor(P.z/50))||[]){
  const dx=sg.b[0]-sg.a[0],dz=sg.b[1]-sg.a[1],L2=dx*dx+dz*dz||1;
  let t=((P.x-sg.a[0])*dx+(P.z-sg.a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));
  const qx=sg.a[0]+dx*t,qz=sg.a[1]+dz*t,d=Math.hypot(P.x-qx,P.z-qz);
  const align=Math.abs(fx*sg.ux+fz*sg.uz);
  const score=d+(1-align)*5+(d>sg.r.w/2+2?8:0);
  if(score<bs){bs=score;best={sg,qx,qz,t,d,align};}}
 if(!best)return null;
 const r=best.sg.r,dot=fx*best.sg.ux+fz*best.sg.uz,fwd=dot>=0;
 const nx=-best.sg.uz,nz=best.sg.ux; // derecha del sentido de la vía
 const lat=(P.x-best.qx)*nx+(P.z-best.qz)*nz;
 const lanesTotal=Math.max(1,(r.lf||0)+(r.lb||0));
 const laneW=r.rbPaintW?r.rbPaintW/Math.max(1,r.rbLanes||1):Math.max(2.6,Math.min(3.6,r.w/lanesTotal));
 let legal=r.roundabout?(r.rbLanes||r.lf||1):legalLanes(r,fwd);
 const sideLat=fwd?lat:-lat; // >0 = lado derecho de mi marcha
 let lane=null,wrong=false;
 if(r.roundabout){lane=Math.max(1,Math.min(legal,Math.floor(Math.max(0,r.w/2-Math.abs(lat))/laneW)+1));}
 else if(r.shared){lane=1;wrong=Math.abs(lat)>laneW/2+1.2;}
 else if(!legal||sideLat<-0.4)wrong=true;
 else lane=Math.max(1,Math.min(legal,Math.floor(Math.max(0,sideLat)/laneW)+1));
 const limit=r.maxspeed||(r.c==='living_street'?20:['secondary','tertiary'].includes(r.c)?50:30);
 const zone=lifeZoneAt(P.x,P.z),nearPlace=lifeNearestPlace(P.x,P.z,90);
 return {road:r,sg:best.sg,t:best.t,qx:best.qx,qz:best.qz,name:r.n||'vía sin nombre',cls:r.c,dist:best.d,lat,sideLat,fwd,
  zone:zone?zone.name:'',zoneId:zone?zone.id:'',zoneKind:zone?zone.kind:'',
  place:nearPlace?nearPlace.place.name:'',placeType:nearPlace?nearPlace.place.type:'',
  placeDist:nearPlace?Math.round(nearPlace.dist):null,
  legal,lane,laneW,limit,limitSrc:r.maxspeed?'OSM':'inferido',conf:r.conf||'inferido',
  roundabout:!!r.roundabout,shared:!!r.shared,wrong,onRoad:best.d<=r.w/2+1.5,ux:best.sg.ux,uz:best.sg.uz};}
function nearbySigns(){
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),out=[],seen=new Set();
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
  for(const it of signGrid.get((Math.floor(P.x/50)+i)+','+(Math.floor(P.z/50)+j))||[]){
   if(seen.has(it))continue;seen.add(it);
   const dx=it.x-P.x,dz=it.z-P.z,ahead=dx*fx+dz*fz,d=Math.hypot(dx,dz);
   if(d>80||ahead<-6)continue;
   const facing=(it.fx||0)*fx+(it.fz||0)*fz; // cara hacia mí ≈ -1
   if(facing>-0.25&&ahead>8)continue;
   out.push({it,code:it.code||'—',name:SIGN_NAMES[it.code]||it.code||'Señal',d,ahead});}
 return out.sort((a,b)=>a.ahead-b.ahead).slice(0,8);}
function nearbySignal(now){
 if(!signalSys)return null;
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);let best=null;
 for(const it of signalSys.items){
  const dx=it.stopX-P.x,dz=it.stopZ-P.z,ahead=dx*fx+dz*fz,d=Math.hypot(dx,dz);
  const align=fx*it.hx+fz*it.hz;
  if(ahead<-3||d>90||align<0.65)continue;
  if(!best||ahead<best.ahead)best={it,ahead,d,state:signalStateAt(it.cl,it.phase,now)};}
 return best;}
function flashProfeSub(level){
 const sub=document.getElementById('profeSub');if(!sub)return;
 sub.classList.remove('flash-urgent','flash-action');void sub.offsetWidth;
 sub.classList.add(level===2?'flash-urgent':'flash-action');}
function profeSpeak(text,force=false,flashLevel=null){
 const sub=document.getElementById('profeSub');
 if(sub)sub.innerHTML='<b>🎓 Profe DGT:</b> '+text;
 if(flashLevel!==null)flashProfeSub(flashLevel);
 else if(force)flashProfeSub(1);
 if(!PROFE.voice||!('speechSynthesis' in window))return;
 const now=performance.now();
 if(!force&&(!PROFE.spokenOnce||now-PROFE.lastSpeak<6000))return;
 try{speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text.replace(/[🎓⏸❓🔊]/g,''));
  u.lang='es-ES';u.rate=1.02;u.pitch=1;
  const v=speechSynthesis.getVoices().find(v=>/^es([-_]|$)/i.test(v.lang));
  if(v)u.voice=v;
  speechSynthesis.speak(u);PROFE.lastSpeak=now;PROFE.spokenOnce=true;}catch(e){}}
function nearbyBusStop(){
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);let best=null;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
  for(const st of busStopGrid.get((Math.floor(P.x/50)+i)+','+(Math.floor(P.z/50)+j))||[]){
   if(st.cls==='C')continue;
   const dx=st.centerX-P.x,dz=st.centerZ-P.z,ahead=dx*fx+dz*fz;
   const align=fx*st.dir[0]+fz*st.dir[1];
   if(ahead<-4||ahead>70||align<.55)continue;
   if(!best||ahead<best.ahead)best={st,ahead};}
 return best;}
function profeMessage(now){
 const loc=PROFE.loc,kmh=Math.abs(P.v)*3.6,sig=PROFE.signal,near=PROFE.near;
 if(typeof MISSION!=='undefined'&&MISSION.on&&!MISSION.done){
  if(MISSION.state==='briefing')return['Misión incorporación: responde ¿quién afloja? y arranca con espejo e intermitente izquierdo.','mission-brief'];
  const proj=missionProject(P.x,P.z),gap=Math.abs(proj.s-MISSION.npc.s)-4.5;
  if(Math.abs(proj.s-MISSION.npc.s)<10)return['En paralelo con el azul: afloja tú, que te incorporas. El intermitente no da prioridad.','mission-parallel'];
  return['Incorporación: hueco '+Math.max(0,gap).toFixed(1).replace('.',',')+' m ('+(gap>=12?'verde, seguro':gap>=7?'ámbar, decisión':'rojo, no entres')+'). Fin del carril en '+Math.max(0,Math.round(MISSION.def.puertas.finCarril.s-proj.s))+' m.','mission-gap'+Math.round(gap)];}
 if(PROFE.paused)return['Pausa-flash: mira la planta. ¿Qué ves alrededor que no veías en primera persona?','pause'];
 if(!loc)return['Localizando vía y carril…','loc'];
 if(!loc.onRoad&&loc.dist>loc.road.w/2+2)return['Fuera de la calzada, cerca de '+loc.name+'. Vuelve a un carril para practicar.','offroad'];
 if(loc.wrong&&loc.onRoad&&kmh>3)return['Ojo: vas en sentido contrario o por el lado que no toca en '+loc.name+'.','wrong'];
 if(sig&&sig.ahead<38&&sig.state==='R')return['Semáforo en rojo delante. Detente antes de la línea.','red'];
 if(sig&&sig.ahead<30&&sig.state==='A')return['Ámbar delante: detente si puedes hacerlo con seguridad.','amber'];
 const urgent=near.find(s=>s.ahead>2&&s.ahead<38&&['R-2','R-1','R-101'].includes(s.code));
 if(urgent)return[urgent.name+' a '+Math.max(1,Math.round(urgent.ahead))+' metros. '+(urgent.code==='R-2'?'Detención obligatoria.':'Cede y comprueba ambos lados.'),'sign'+urgent.code];
 if(kmh>loc.limit+6)return['Vas a '+Math.round(kmh)+'. Aquí el límite es '+loc.limit+'. Suaviza.','speed'];
 if(loc.roundabout)return['En glorieta: exterior antes de salir e intermitente derecho. Salida pasada, otra vuelta.','rb'];
 const cw=near.find(s=>s.ahead>4&&s.ahead<32&&['S-13','P-20a'].includes(s.code));
 if(cw)return['Paso de peatones delante. Busca peatón oculto y reduce.','cross'];
 const busAhead=nearbyBusStop();
 if(busAhead&&busAhead.ahead<48)return['Parada de autobús'+
  (busAhead.st.name?' '+busAhead.st.name:'')+
  (busAhead.st.lines.length?' · líneas '+busAhead.st.lines.slice(0,4).join(', '):'')+
  ' a '+Math.max(1,Math.round(busAhead.ahead))+' m. No invadir la zona reservada; ceder al bus que sale en poblado.','busstop'];
 if(loc.shared)return['En '+loc.name+': un carril compartido en ambos sentidos. Reduce, arrímate a tu derecha y cede si no cabéis.','shared'];
 if(loc.place&&loc.placeDist!==null&&loc.placeDist<55)
  return['Zona '+(loc.zone||'de vida')+' · '+loc.place+' a '+loc.placeDist+' m. '+
   (loc.placeType==='school'?'Hora escolar: niños pueden salir entre coches; no parar en el zigzag.':
    loc.placeType==='health'?'Acceso sanitario: deja libre la entrada y espera peatones lentos.':
    loc.placeType==='station'?'Estación: taxis, buses y peatones con maletas cruzando.':
    loc.placeType==='market'?'Mercado: reparto, mayores y cruces inesperados.':
    loc.placeType==='university'?'Campus: bicis y patinetes por ambos lados.':
    'Vida de barrio: peatones y maniobras de aparcamiento.'),'life'+loc.placeType];
 const nxt=near.find(s=>s.ahead>6);
 if(nxt)return['En '+loc.name+', carril '+(loc.lane||'—')+' de '+(loc.legal||'—')+', límite '+loc.limit+'. Delante: '+nxt.code+' '+nxt.name+'.','next'+nxt.code];
 return['En '+loc.name+', carril '+(loc.lane||'—')+' de '+(loc.legal||'—')+', límite '+loc.limit+'. Rutina: espejos, intermitente, posición, velocidad.','cruise'];}
function wrapText(c,text,x,y,maxW,lh,maxLines=3){
 const words=String(text).split(/\s+/);let line='',lines=0;
 for(const w of words){const test=line?line+' '+w:w;
  if(c.measureText(test).width>maxW&&line){c.fillText(line,x,y);y+=lh;lines++;line=w;if(lines>=maxLines-1)break;}
  else line=test;}
 if(line&&lines<maxLines)c.fillText(line,x,y);return y+lh;}
// ===== Dos pantallas v5.0: cuadro del volante + computadora con datos =====
// Mensajes de acción que parpadean al aparecer/cambiar (v5.3): Samuel
// se perdía el «frena» porque el texto cambiaba sin llamar la vista.
// Parpadea el FONDO (pastilla), nunca el texto: el mensaje se lee en
// las dos fases. Urgente (frena/sentido contrario/levanta gas) rojo-
// ámbar 3,2 s y recordatorio breve cada 6 s mientras persista; acción
// normal ámbar 2,2 s; resto un pulso suave de 1,4 s. Cambios en ráfaga
// (<0,9 s, p. ej. gas progresivo/ritmo) no reinician el parpadeo salvo
// que suba la urgencia: así no molesta ni se vuelve estroboscopio.
function makeFlash(){return{text:'',since:-1e9,until:0,level:0};}
const ACTION_FLASH=makeFlash(),LESSON_FLASH=makeFlash();
function flashState(store,text,level,now=performance.now()){
 if(text!==store.text){
  if(now-store.since>=900||level>store.level){
   store.since=now;
   store.until=now+(level===2?3200:level===1?2200:1400);}
  store.text=text;store.level=level;}
 const elapsed=now-store.since;
 const active=now<store.until||
  (store.level===2&&elapsed>=3200&&(elapsed%6000)<900);
 return{level:store.level,active,phase:Math.floor(elapsed/300)%2===0};}
function actionLevel(text){
 if(/^Frena:/.test(text)||/Sentido contrario|Levanta gas/.test(text))return 2;
 if(/Reduce peatones|sujeta el freno|Bajada retén|Gas progresivo|R atrás|Glorieta exterior|N sin tracción/.test(text))return 1;
 return 0;}
function actionFlash(text){return flashState(ACTION_FLASH,text,actionLevel(text));}
// Colores de la pastilla según nivel/fase, con texto legible en ambas.
function flashColors(f){
 if(f.level===2)return f.phase?['rgba(227,6,19,.94)','#fff','#ffcc00']
  :['rgba(255,179,0,.94)','#201400','#ff3b30'];
 if(f.level===1)return f.phase?['rgba(255,179,0,.92)','#201400','#ffcc00']
  :['rgba(255,179,0,.22)','#ffcc00','rgba(255,204,0,.65)'];
 return f.phase?['rgba(24,200,185,.40)','#fff','rgba(24,200,185,.8)']
  :['rgba(24,200,185,.12)','#fff','rgba(24,200,185,.45)'];}
// Consejo de marcha/acción según estado real (pedales, pendiente, límite,
// semáforo/señal delante). D es automático: el consejo es de conducción,
// no de cambiar de marcha a mano.
function gearAdvice(gear){
 const loc=PROFE.loc,kmh=Math.abs(P.v)*3.6,sig=PROFE.signal,near=PROFE.near;
 if(gear==='P')return 'P aparcado · freno.';
 if(gear==='R')return 'R atrás, lento.';
 if(gear==='N')return 'N sin tracción · D.';
 if(loc&&loc.wrong&&kmh>3)return '⚠️ Sentido contrario';
 if(loc&&kmh>loc.limit+3)return 'Levanta gas ⚠️';
 if(kmh<1)return input.brake?'D listo · suelta freno':'D sujeta el freno.';
 if(sig&&sig.ahead<42&&sig.state!=='G')return 'Frena: semáforo.';
 const urg=near.find(x=>x.ahead>2&&x.ahead<42&&['R-2','R-1'].includes(x.code));
 if(urg)return 'Frena: '+urg.code+'.';
 const cw=near.find(x=>x.ahead>3&&x.ahead<34&&['S-13','P-20a'].includes(x.code));
 if(cw)return 'Reduce peatones.';
 if(input.gas&&P.acc>2.2)return 'Gas progresivo.';
 if(P.grade<-.05)return 'Bajada retén freno.';
 if(P.grade>.05)return 'Subida gas constante.';
 if(loc&&loc.roundabout)return 'Glorieta exterior.';
 return 'D ritmo constante.';}
// Lección DGT contextual (manuales Profesor Formación Vial + fichas
// computadora): lo que toca aprender en ESTA escena, no un dato genérico.
function profeLesson(){
 const loc=PROFE.loc,kmh=Math.abs(P.v)*3.6,sig=PROFE.signal,near=PROFE.near;
 if(typeof MISSION!=='undefined'&&MISSION.on)
  return['Incorporación · marcas de misión','Turquesa tú, azul prioritario. Hueco verde seguro, ámbar decisión, rojo no entres. Cede el que se incorpora.'];
 const has=codes=>near.find(x=>x.ahead>2&&x.ahead<55&&codes.includes(x.code));
 if(PROFE.paused)return['Pausa-flash','Compara la planta con primera persona: ¿qué no veías?'];
 if(loc&&loc.wrong)return['Sentido','Circular por la derecha; en sentido único, solo el sentido indicado.'];
 if(sig&&sig.ahead<55&&sig.state!=='G')return['Prioridad','Semáforo manda sobre vertical y marcas. Ámbar: parar si es seguro.'];
 if(has(['R-2']))return['STOP','Detención completa antes de la línea y ceder a ambos lados.'];
 if(has(['R-1']))return['Ceda el paso','No obligar a frenar al prioritario; comprobar ambos lados.'];
 if(has(['S-13','P-20a']))return['Peatones','No bloquear el paso; busca al peatón oculto tras coches.'];
 if(loc&&loc.roundabout)return['Glorieta','Prioridad dentro; salir exterior señalizando. Intermitente ≠ prioridad.'];
 if(loc&&kmh>loc.limit+3)return['Velocidad','La distancia de detención crece con el cuadrado de la velocidad.'];
 if(loc&&loc.shared)return['Carril compartido','Un carril para ambos sentidos: derecha, velocidad corta y ceder donde haya hueco.'];
 if(has(['S-19'])||nearbyBusStop())return['Autobús','No invadir la parada; ceder al bus que sale en poblado.'];
 if(has(['R-407a','S-51a']))return['Carriles reservados','Bici/bus: no invadir; al adelantar vulnerable, 1,5 m.'];
 if(has(['P-13','P-14']))return['Curva','Frena antes, no dentro; velocidad adecuada a la visibilidad.'];
 if(has(['P-16']))return['Pendiente','En bajada retén; en subida, gas constante sin tirones.'];
 if(has(['P-17']))return['Estrechamiento','Reduce y cede si el paso no da para dos.'];
 if(has(['R-305']))return['Adelantamiento','Prohibido aquí: no invadir el carril contrario.'];
 if(has(['R-307','R-308','R-309']))return['Parada/estacionamiento','Lee la señal: parar, estacionar o zona limitada no es lo mismo.'];
 if(has(['P-25']))return['Doble sentido','Mantén tu derecha; el de frente también tiene carril.'];
 if(has(['S-15a']))return['Sin salida','Prevé la maniobra de vuelta sin invadir aceras.'];
 if(loc&&loc.placeType==='school')return['Zona escolar','Niños imprevisibles: velocidad corta, no parar en el acceso y buscar el paso.'];
 if(loc&&loc.placeType==='health')return['Acceso sanitario','No bloquear urgencias/consultas; peatón mayor puede tardar en cruzar.'];
 if(loc&&loc.placeType==='station')return['Estación','Prevé taxi/bus que sale y peatón con maleta mirando el móvil.'];
 if(loc&&loc.placeType==='market')return['Mercado','Reparto y peatones cargados: deja hueco y no invadas carga/descarga.'];
 if(loc&&loc.zoneKind==='historic')return['Barri Vell','Prioridad peatonal en la práctica: 20, reparto por horario y turistas.'];
 // v5.25: señal que tienes delante -> su tarjeta de las fichas
 // Drive DGT (panel + tema t01-t11), para aprender el carnet en la
 // escena real y no con un dato genérico.
 if(FICHAS){const cardOf=code=>FICHAS.senales[code]||FICHAS.senales[code+'a']||
   FICHAS.senales[code.replace(/[a-z]$/,'')];
  const sNear=near.find(x=>x.ahead>2&&x.ahead<60&&cardOf(x.code));
  if(sNear){const t=cardOf(sNear.code);
   return[sNear.code+' · '+(t.panel||'')+' '+t.tema,t.texto];}
  // Sin señal protagonista: rotan tarjetas de estudio (normas,
  // auxilios A-01.., mecánica, medio) y tips, una cada 20 s, con
  // su referencia de ficha para repasarla en Drive DGT.
  const cards=FICHAS.tarjetas;
  if(cards.length&&Math.floor(performance.now()/20000)%3!==2){
   const c=cards[Math.floor(performance.now()/20000)%cards.length];
   return['Ficha '+(c.panel||c.cat)+' · '+c.tema+' '+c.titulo,c.texto];}
  if(FICHAS.tips.length)return['Tip carnet',
   FICHAS.tips[Math.floor(performance.now()/20000)%FICHAS.tips.length]];}
 const pool=[['Rutina','Espejos → intermitente → ángulo muerto → posición → velocidad.'],
  ['Distancia','Deja espacio para detenerte: unos 2 segundos con el de delante.'],
  ['Ángulo muerto','El espejo no lo ve todo: vistazo lateral antes de moverte.'],
  ['Marcas','Línea continua = muro, salvo excepciones muy concretas.'],
  ['Prioridad','Agente > circunstancial > semáforo > vertical > marcas.'],
  ['Velocidad adecuada','El límite es el máximo, no la velocidad obligada.']];
 return pool[Math.floor(performance.now()/15000)%pool.length];}
function fitText(c,text,maxW){
 text=String(text);if(c.measureText(text).width<=maxW)return text;
 while(text.length>3&&c.measureText(text+'…').width>maxW)text=text.slice(0,-1);
 return text+'…';}
// Cuadro del volante: velocímetro de turismo 0-240 km/h con aguja viva
// (P.v, conectado al gas/freno), marcas de prohibición 30/40/50/100 en
// ámbar/rojo, arco rojo desde el límite vigente, marcha P-R-N-D con
// consejo, pedales y rutina con el paso actual resaltado.
function drawClusterCanvas(c,W,H,kmh,gear){
 const v=Math.max(0,Math.min(240,Math.abs(kmh))),loc=PROFE.loc;
 const cx=185,cy=152,r=118,a0=Math.PI*.75,span=Math.PI*1.5;
 const ang=x=>a0+span*Math.max(0,Math.min(240,x))/240;
 c.fillStyle='#07131c';c.fillRect(0,0,W,H);
 c.strokeStyle='rgba(24,200,185,.25)';c.lineWidth=2;c.strokeRect(4,4,W-8,H-8);
 // arco base + zona sobre el límite vigente + arco recorrido
 c.lineCap='round';
 c.strokeStyle='#29424f';c.lineWidth=13;c.beginPath();c.arc(cx,cy,r,a0,a0+span);c.stroke();
 if(loc){c.strokeStyle='rgba(227,6,19,.45)';c.beginPath();
  c.arc(cx,cy,r,ang(loc.limit),a0+span);c.stroke();}
 c.strokeStyle=loc&&v>loc.limit+3?'#ff3b30':'#18c8b9';c.lineWidth=13;
 c.beginPath();c.arc(cx,cy,r,a0,Math.max(a0+.01,ang(v)));c.stroke();
 // marcas: cada 10, etiquetas de escala y límites 30/40/50/100 destacados
 c.textAlign='center';c.textBaseline='middle';
 for(let x=0;x<=240;x+=10){const a=ang(x),big=x%20===0;
  c.strokeStyle='#cfe8e2';c.lineWidth=big?4:2;c.beginPath();
  c.moveTo(cx+Math.cos(a)*(r-14),cy+Math.sin(a)*(r-14));
  c.lineTo(cx+Math.cos(a)*(r-(big?30:23)),cy+Math.sin(a)*(r-(big?30:23)));c.stroke();}
 c.fillStyle='#9fd8d2';c.font='bold 23px system-ui';
 for(const x of[0,80,120,160,200,240]){const a=ang(x);
  c.fillText(x,cx+Math.cos(a)*(r-52),cy+Math.sin(a)*(r-52));}
 for(const x of[30,40,50,100]){const a=ang(x),on=loc&&loc.limit===x;
  c.strokeStyle=on?'#ff3b30':'#ffb300';c.lineWidth=on?7:5;c.beginPath();
  c.moveTo(cx+Math.cos(a)*(r-10),cy+Math.sin(a)*(r-10));
  c.lineTo(cx+Math.cos(a)*(r-38),cy+Math.sin(a)*(r-38));c.stroke();
  c.fillStyle=on?'#ff6b60':'#ffcc00';c.font='bold 24px system-ui';
  c.fillText(x,cx+Math.cos(a)*(r-58),cy+Math.sin(a)*(r-58));}
 // aguja + velocidad digital
 const na=ang(v);c.strokeStyle='#fff';c.lineWidth=6;c.beginPath();
 c.moveTo(cx-Math.cos(na)*18,cy-Math.sin(na)*18);
 c.lineTo(cx+Math.cos(na)*(r-34),cy+Math.sin(na)*(r-34));c.stroke();
 c.fillStyle='#18c8b9';c.beginPath();c.arc(cx,cy,13,0,7);c.fill();
 c.fillStyle='#fff';c.font='bold 56px system-ui';c.fillText(Math.round(v),cx,cy+52);
 c.fillStyle='#9fd8d2';c.font='23px system-ui';c.fillText('km/h',cx,cy+86);
 // intermitentes parpadeantes
 const blink=Math.floor(performance.now()/450)%2===0;
 c.font='bold 34px system-ui';
 c.fillStyle=indicator===-1&&blink?'#ffa500':'#2c3e46';c.fillText('◀',52,42);
 c.fillStyle=indicator===1&&blink?'#ffa500':'#2c3e46';c.fillText('▶',322,42);
 // límite vigente en mini-señal
 if(loc){c.fillStyle='#fff';c.beginPath();c.arc(187,44,27,0,7);c.fill();
  c.strokeStyle='#e30613';c.lineWidth=8;c.beginPath();c.arc(187,44,22,0,7);c.stroke();
  c.fillStyle='#111';c.font='bold 25px system-ui';c.fillText(loc.limit,187,45);}
 // derecha: P-R-N-D, marcha grande, consejo y pedales
 const px=392,advice=gearAdvice(gear),aFlash=actionFlash(advice);
 ['P','R','N','D'].forEach((g,i)=>{const x=px+i*66;
  c.fillStyle=g===gear?'#b96a00':'#16303a';
  c.beginPath();c.roundRect(x,18,56,40,10);c.fill();
  c.fillStyle=g===gear?'#fff':'#7fa8a0';c.font='bold 27px system-ui';
  c.fillText(g,x+28,39);});
 c.strokeStyle=aFlash.active&&aFlash.level===2?(aFlash.phase?'#ff3b30':'#ffcc00'):'#ffcc00';
 c.lineWidth=aFlash.active&&aFlash.level===2?8:5;
 c.beginPath();c.arc(px+66,138,54,0,7);c.stroke();
 c.fillStyle='#ffcc00';c.font='bold 68px system-ui';c.fillText(gear,px+66,132);
 c.fillStyle='#9fd8d2';c.font='21px system-ui';c.fillText('marcha',px+66,172);
 c.textAlign='left';
 if(aFlash.active){const[bg,,bd]=flashColors(aFlash);
  c.fillStyle=bg;c.beginPath();
  c.roundRect(px+134,74,W-px-138,90,14);c.fill();
  c.strokeStyle=bd;c.lineWidth=3;c.stroke();}
 c.fillStyle=aFlash.active?flashColors(aFlash)[1]:'#fff';
 c.font='bold 27px system-ui';
 wrapText(c,advice,px+142,104,W-px-154,33,3);
 // barras de pedal: el cuadro responde al gas/freno que pisas
 const pedal=(y,label,on,col)=>{c.fillStyle='#9fd8d2';c.font='bold 20px system-ui';
  c.fillText(label,px+142,y+7);c.fillStyle='#16303a';
  c.beginPath();c.roundRect(px+142,y+14,150,13,6);c.fill();
  if(on){c.fillStyle=col;c.beginPath();c.roundRect(px+142,y+14,150,13,6);c.fill();}};
 pedal(178,'GAS',!!input.gas,'#2ee66b');pedal(222,'FRENO',!!input.brake,'#ff3b30');
 // rutina con paso actual: intermitente > posición (volante) > velocidad
 const step=indicator?1:Math.abs(P.steer)>.08?2:(input.gas||input.brake)?3:0;
 const steps=['👀 Espejos','➡ Intermitente','🧭 Posición','🎚 Velocidad'];
 let rx=px;c.font='bold 23px system-ui';
 steps.forEach((t,i)=>{c.fillStyle=i===step?'#ffcc00':'#7fa8a0';
  c.fillText(t,rx,266);rx+=c.measureText(t).width+16;
  if(i<3){c.fillStyle='#46636d';c.fillText('›',rx-13,266);}});
 c.textBaseline='alphabetic';}
function stepCluster(now){
 if(!firstPerson||!clusterDraw||now-clusterLast<120)return; // v5.16 subida de textura 12,5->8,3/s
 clusterLast=now;
 if(!PROFE.on&&now-clusterLocLast>500){clusterLocLast=now;PROFE.loc=locateCar();}
 clusterDraw(P.v*3.6,gearSel);}
// Combo de giro en planta: flecha de carril con ramas izquierda/derecha
// y punta recta según los movimientos permitidos, como la pintura de la
// avenida pero legible en el mapa de la computadora.
function drawTurnCombo(c,x,y,sx,sy,moves,size,color,alpha){
 const fx=sx,fy=sy,rx=-fy,ry=fx; // derecha del conductor en pantalla
 const P=(f,r)=>[x+fx*f+rx*r,y+fy*f+ry*r];
 const paths=[],heads=[];
 const shaftEnd=moves.includes('T')?size*.16:size*.02;
 paths.push([P(-size/2,0),P(shaftEnd,0)]);
 if(moves.includes('T'))heads.push({tip:P(size/2,0),dir:[fx,fy]});
 for(const side of[-1,1]){
  if(!moves.includes(side<0?'L':'R'))continue;
  const tip=P(size*.26,side*size*.38);
  let dx=fx*.30+rx*side*.95,dy=fy*.30+ry*side*.95;
  const dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
  paths.push([P(-size*.10,0),P(size*.02,side*size*.22),
   [tip[0]-dx*size*.24,tip[1]-dy*size*.24]]);
  heads.push({tip,dir:[dx,dy]});}
 c.save();c.globalAlpha=alpha;c.lineCap='round';c.lineJoin='round';
 for(const[style,width]of[['#07131c',size*.17],[color,size*.105]]){
  c.strokeStyle=style;c.lineWidth=width;
  for(const path of paths){c.beginPath();c.moveTo(path[0][0],path[0][1]);
   for(let i=1;i<path.length;i++)c.lineTo(path[i][0],path[i][1]);c.stroke();}}
 for(const h of heads){
  const px=-h.dir[1],py=h.dir[0],bx=h.tip[0]-h.dir[0]*size*.26,
   by=h.tip[1]-h.dir[1]*size*.26;
  c.beginPath();c.moveTo(h.tip[0],h.tip[1]);
  c.lineTo(bx+px*size*.145,by+py*size*.145);
  c.lineTo(bx-px*size*.145,by-py*size*.145);c.closePath();
  c.fillStyle=color;c.fill();
  c.strokeStyle='#07131c';c.lineWidth=1.4;c.stroke();}
 c.restore();}
function drawProfeCanvas(c,W,H,kmh,gear){
 const loc=PROFE.loc,fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),rx=-fz,rz=fx;
 const plantW=W*0.40, // v5.18 más ancho para los datos
cx=plantW*0.5,cy=H*0.68,scale=H/PROFE.range,k=H/384;
 const X=(x,z)=>{const dx=x-P.x,dz=z-P.z;return[cx+(dx*rx+dz*rz)*scale,cy-(dx*fx+dz*fz)*scale];};
 c.fillStyle='#07131c';c.fillRect(0,0,W,H);
 c.fillStyle='#0b2233';c.fillRect(0,0,plantW,H);
 // cono de visión + anillos de sensor
 c.fillStyle='rgba(24,200,185,.13)';c.beginPath();c.moveTo(cx,cy);
 c.lineTo(cx-plantW*0.42,cy-H*0.62);c.lineTo(cx+plantW*0.42,cy-H*0.62);c.closePath();c.fill();
 c.strokeStyle='rgba(24,200,185,.35)';c.lineWidth=2;
 for(const rr of[18,36,54]){c.beginPath();c.arc(cx,cy,rr*scale,0,7);c.stroke();}
 // calles cercanas en planta (verdad del mapa)
 const seen=new Set(),plantSegs=[];
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
  for(const sg of roadGrid.get((Math.floor(P.x/50)+i)+','+(Math.floor(P.z/50)+j))||[]){
   if(seen.has(sg))continue;seen.add(sg);plantSegs.push(sg);
   const[a,b]=[X(sg.a[0],sg.a[1]),X(sg.b[0],sg.b[1])];
   c.strokeStyle='#3d4a55';c.lineWidth=Math.max(3,sg.r.w*scale);c.lineCap='round';
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
   c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1.4;c.setLineDash([7,7]);
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();c.setLineDash([]);}
 // Combos de giro por carril (v5.2) antes de cada cruce visible, como
 // las flechas pintadas de la avenida: el carril derecho anuncia
 // recto+derecha, el izquierdo izquierda+recto y el central recto (o
 // lo que diga turn:lanes OSM). El próximo cruce en mi sentido va en
 // ámbar, con mi carril rodeado y la distancia arriba: así se sabe
 // cuándo girar y desde qué carril, sin salir de primera persona.
 const comboApproaches=[];let nextCombo=null,rbAhead=null;
 for(const sg of plantSegs){const r=sg.r;
  if(r.roundabout||r.c==='service')continue;
  const total=(r.lf||0)+(r.lb||0);if(!total)continue;
  const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),carW=total*laneW,
   nx=-sg.uz,nz=sg.ux;
  for(const endB of[true,false]){
   const info=endB?sg.turnB:sg.turnA;
   const hx=endB?sg.ux:-sg.ux,hz=endB?sg.uz:-sg.uz;
   const node=endB?sg.b:sg.a;
   const ndx=node[0]-P.x,ndz=node[1]-P.z;
   const nodeAhead=ndx*fx+ndz*fz,align=hx*fx+hz*fz;
   const latToLine=Math.abs(ndx*hz-ndz*hx);
   const mine=align>.72&&nodeAhead>4&&nodeAhead<115&&
    latToLine<Math.max(7,r.w/2+3);
   if(!info){
    if((endB?sg.rbB:sg.rbA)&&legalDir(r,endB)&&mine&&
     (!rbAhead||nodeAhead<rbAhead.ahead))rbAhead={ahead:nodeAhead,node};
    continue;}
   const center=[node[0]-hx*info.back,node[1]-hz*info.back];
   const glyphs=info.lanes.map((moves,j)=>{
    // Carriles de izquierda a derecha en el sentido del acceso:
    // lf crece hacia la derecha de la vía; lb, al revés.
    const kk=r.shared?0:endB?(r.lb||0)+j:(r.lb||0)-1-j;
    const off=-carW/2+(kk+.5)*laneW;
    const wx=center[0]+nx*off,wz=center[1]+nz*off;
    const[x,y]=X(wx,wz);
    return {x,y,wx,wz,moves,j,sx:hx*rx+hz*rz,sy:-(hx*fx+hz*fz),
     d2:(wx-P.x)**2+(wz-P.z)**2,
     visible:x>10&&x<plantW-10&&y>12&&y<H-12&&
      Math.hypot(x-cx,y-cy)>=30};});
   if(!glyphs.some(g=>g.visible)&&!mine)continue;
   const ap={info,node,heading:[hx,hz],glyphs,align,nodeAhead,mine,
    major:['secondary','tertiary'].includes(r.c),
    d2:Math.min(...glyphs.map(g=>g.d2))};
   comboApproaches.push(ap);
   if(mine&&(!nextCombo||nodeAhead<nextCombo.nodeAhead))nextCombo=ap;}}
 if(rbAhead&&nextCombo&&rbAhead.ahead<nextCombo.nodeAhead-2)nextCombo=null;
 let driverGlyph=null;
 if(nextCombo){const[hx,hz]=nextCombo.heading,hrx=-hz,hrz=hx;let bd=1e9;
  for(const g of nextCombo.glyphs){
   const d=Math.abs((g.wx-P.x)*hrx+(g.wz-P.z)*hrz);
   if(d<bd){bd=d;driverGlyph=g;}}}
 comboApproaches.sort((a,b)=>(b===nextCombo)-(a===nextCombo)||
  (Math.abs(b.align)>.55)-(Math.abs(a.align)>.55)||a.d2-b.d2);
 const comboGlyphs=[];
 for(const ap of comboApproaches){
  if(comboGlyphs.length>=42&&ap!==nextCombo)break;
  for(const g of ap.glyphs)if(g.visible)
   comboGlyphs.push({...g,ap,driver:g===driverGlyph});}
 window.__citiPlantCombos={approaches:comboApproaches.length,
  glyphs:comboGlyphs.length,
  next:nextCombo?{dist:Math.round(nextCombo.nodeAhead),
   moves:driverGlyph?driverGlyph.moves:nextCombo.info.moves,
   src:nextCombo.info.src}:null,
  roundabout:rbAhead?Math.round(rbAhead.ahead):null};
 // Flechitas de orientación por carril (v5.1), como las pintadas en el
 // mapa: cada carril con su sentido (lf avanza, lb vuelve; en glorieta
 // todo el anillo antihorario). Espaciado según alcance y tope de flechas
 // cercanas para orientarse en primera persona sin saturar la planta.
 {const spacing=Math.max(22,Math.min(42,PROFE.range*.32)),cands=[];
  for(const sg of plantSegs){const r=sg.r;if(sg.L<12)continue;
   const total=(r.lf||0)+(r.lb||0);if(!total&&!r.roundabout)continue;
   const nx=-sg.uz,nz=sg.ux;let lanes;
   if(r.roundabout){const offs=r.rbLanes===2?[-r.rbPaintW/4,r.rbPaintW/4]:[0];
    lanes=offs.map(off=>({off,dir:1}));}
   else{const laneW=Math.min(Math.max(r.lane_w||3,3),r.w/total),carW=total*laneW;
    lanes=r.shared?[{off:-.62,dir:-1},{off:.62,dir:1}]
     :Array.from({length:total},(_,k)=>({off:-carW/2+(k+.5)*laneW,
     dir:k>=(r.lb||0)?1:-1}));}
   const alpha=r.c==='service'?.4:r.c==='living_street'?.62:.92;
   for(let d=sg.L<spacing?sg.L/2:spacing/2;d<sg.L-3;d+=spacing){
    if(sg.L>20&&(d<6||d>sg.L-6))continue;
    for(const ln of lanes){
     const wx=sg.a[0]+sg.ux*d+nx*ln.off,wz=sg.a[1]+sg.uz*d+nz*ln.off;
     const[x,y]=X(wx,wz);
     if(x<8||x>plantW-8||y<10||y>H-10)continue;
     if(Math.hypot(x-cx,y-cy)<36)continue; // no tapar el coche
     // El combo de giro manda sobre la flechita de sentido: sin solape.
     if(comboGlyphs.some(g=>Math.hypot(g.x-x,g.y-y)<25))continue;
     const dx=sg.ux*ln.dir,dz=sg.uz*ln.dir;
     cands.push({x,y,alpha,d2:(wx-P.x)**2+(wz-P.z)**2,
      sx:dx*rx+dz*rz,sy:-(dx*fx+dz*fz)});}}}
  cands.sort((a,b)=>a.d2-b.d2);
  const len=Math.max(10,Math.min(15,3.4*scale)),wid=len*.62;
  for(const a of cands.slice(0,110)){
   const px=-a.sy,py=a.sx;
   c.beginPath();
   c.moveTo(a.x+a.sx*len/2,a.y+a.sy*len/2);
   c.lineTo(a.x-a.sx*len/2+px*wid/2,a.y-a.sy*len/2+py*wid/2);
   c.lineTo(a.x-a.sx*len/6,a.y-a.sy*len/6);
   c.lineTo(a.x-a.sx*len/2-px*wid/2,a.y-a.sy*len/2-py*wid/2);
   c.closePath();
   c.fillStyle='rgba(255,255,255,'+a.alpha+')';c.fill();
   c.strokeStyle='rgba(7,19,28,.75)';c.lineWidth=1.2;c.stroke();}
  window.__citiPlantArrows=Math.min(110,cands.length);
  c.fillStyle='rgba(191,232,216,.85)';c.font='bold 14px system-ui';c.textAlign='left';
  c.fillText('➤ sentido · giro por carril',10,H-10);}
 // Combos de giro sobre las flechitas: mi sentido a tamaño completo,
 // sentido contrario y calles transversales más tenues para orientarse
 // sin saturar. Próximo cruce en ámbar y mi carril rodeado.
 for(const g of comboGlyphs){const ap=g.ap,own=ap===nextCombo;
  const size=g.driver?26:own?24:ap.align>.55?22:ap.align<-.55?20:18;
  const alpha=own?1:ap.align>.55?.95:ap.align<-.55?.62:.5;
  if(g.driver){c.strokeStyle='rgba(255,204,0,.9)';c.lineWidth=2.5;
   c.beginPath();c.arc(g.x,g.y,16,0,7);c.stroke();}
  drawTurnCombo(c,g.x,g.y,g.sx,g.sy,g.moves,size,
   own?'#ffcc00':'#ffffff',alpha);}
 if(nextCombo){const[nx2,ny2]=X(nextCombo.node[0],nextCombo.node[1]);
  if(nx2>0&&nx2<plantW&&ny2>0&&ny2<H){
   c.strokeStyle='rgba(255,204,0,.85)';c.lineWidth=3;
   c.beginPath();c.arc(nx2,ny2,11,0,7);c.stroke();}}
 // paradas de autobús cercanas en planta: punto azul BUS (A/B)
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
  for(const st of busStopGrid.get((Math.floor(P.x/50)+i)+','+(Math.floor(P.z/50)+j))||[]){
   if(st.cls==='C')continue;
   const[x,y]=X(st.centerX,st.centerZ);
   if(x<8||x>plantW-8||y<10||y>H-10)continue;
   c.fillStyle='#004b9b';c.beginPath();c.arc(x,y,7,0,7);c.fill();
   c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();
   c.fillStyle='#fff';c.font='bold 8px system-ui';c.textAlign='center';
   c.fillText('BUS',x,y+3);c.textAlign='left';}
 // lugares de vida cercanos en planta: punto de color por tipo
 for(const pl of lifePlaces){if(!pl.access)continue;
  const[x,y]=X(pl.access.x,pl.access.z);
  if(x<8||x>plantW-8||y<10||y>H-10)continue;
  c.fillStyle='#'+(LIFE_COLORS[pl.type]||0xffffff).toString(16).padStart(6,'0');
  c.beginPath();c.arc(x,y,6,0,7);c.fill();
  c.strokeStyle='#07131c';c.lineWidth=1.4;c.stroke();
  c.fillStyle='#07131c';c.font='bold 8px system-ui';c.textAlign='center';
  c.fillText((pl.type||'?')[0].toUpperCase(),x,y+3);c.textAlign='left';}
 // tráfico del simulacro si está activo
 if(typeof traffic!=='undefined')for(const t of traffic){if(!t.g.visible)continue;
  const[x,y]=X(CX+Math.cos(t.theta)*t.r,CZ+Math.sin(t.theta)*t.r);
  if(x<0||x>plantW||y<0||y>H)continue;
  c.fillStyle='#ffb300';c.beginPath();c.arc(x,y,7,0,7);c.fill();}
 // misión incorporación en planta: actor, puertas y hueco medido
 if(typeof MISSION!=='undefined'&&MISSION.on){
  const d=MISSION.def,[ax,az]=missionPoint(MISSION.npc.s,d.actor.off);
  const[x,y]=X(ax,az);
  if(x>0&&x<plantW&&y>0&&y<H){c.fillStyle='#2f7fe0';c.beginPath();
   c.roundRect(x-9,y-15,18,30,6);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
   c.fillStyle='#fff';c.font='bold 13px system-ui';c.textAlign='center';
   c.fillText(Math.round(MISSION.npc.v*3.6),x,y+5);c.textAlign='left';}
  for(const [gs,col] of [[d.puertas.decision.s,'#ffb300'],[d.puertas.finCarril.s,'#ff3b30'],[d.fin.s,'#8b5cf6']]){
   const[g1x,g1z]=missionPoint(gs,0),[g2x,g2z]=missionPoint(gs,6);
   const[a1,b1]=X(g1x,g1z),[a2,b2]=X(g2x,g2z);
   c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.moveTo(a1,b1);c.lineTo(a2,b2);c.stroke();}
  const proj=missionProject(P.x,P.z),gap=Math.abs(proj.s-MISSION.npc.s)-4.5;
  c.font='bold 15px system-ui';c.textAlign='left';
  const txt='🧭 Hueco '+Math.max(0,gap).toFixed(1).replace('.',',')+' m';
  const tw=c.measureText(txt).width;
  c.fillStyle='rgba(7,19,28,.85)';c.beginPath();c.roundRect(8,42,tw+18,28,9);c.fill();
  c.strokeStyle=gap>=12?'#2ee66b':gap>=7?'#ffb300':'#ff3b30';c.lineWidth=1.6;c.stroke();
  c.fillStyle='#fff';c.fillText(txt,17,61);}
 // señales próximas
 c.font='bold 17px system-ui';c.textAlign='left';
 for(const s of PROFE.near.slice(0,5)){const[x,y]=X(s.it.x,s.it.z);
  if(x<4||x>plantW-8||y<14||y>H-6)continue;
  c.fillStyle='#e30613';c.beginPath();c.arc(x,y,8,0,7);c.fill();
  c.fillStyle='#fff';c.fillText(s.code,x+11,y+6);}
 // semáforo próximo
 if(PROFE.signal){const[x,y]=X(PROFE.signal.it.stopX,PROFE.signal.it.stopZ);
  if(x>0&&x<plantW&&y>0&&y<H){c.fillStyle=PROFE.signal.state==='R'?'#ff3b30':PROFE.signal.state==='A'?'#ffb300':'#2ee66b';
   c.beginPath();c.arc(x,y,10,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}}
 // coche centrado, morro arriba
 c.save();c.translate(cx,cy);
 c.fillStyle='#d92323';c.beginPath();c.roundRect(-13,-30,26,60,9);c.fill();
 c.fillStyle='#22303a';c.beginPath();c.roundRect(-10,-16,20,28,6);c.fill();
 c.fillStyle='#ffcc00';c.fillRect(-11,-33,6,5);c.fillRect(5,-33,6,5);c.restore();
 // Aviso de giro: distancia al próximo cruce/glorieta y movimientos de
 // mi carril, para preparar intermitente y posición con tiempo.
 const pill=nextCombo?('Cruce '+Math.round(nextCombo.nodeAhead)+
   ' m · tu carril '+(driverGlyph?driverGlyph.moves:nextCombo.info.moves)
    .map(m=>({L:'←',T:'↑',R:'→'})[m]).join(''))
  :rbAhead?('⟳ Glorieta '+Math.round(rbAhead.ahead)+' m · cede'):null;
 if(pill){c.font='bold 15px system-ui';c.textAlign='left';
  const tw=c.measureText(pill).width;
  c.fillStyle='rgba(7,19,28,.85)';
  c.beginPath();c.roundRect(8,8,tw+18,28,9);c.fill();
  c.strokeStyle='#ffcc00';c.lineWidth=1.6;c.stroke();
  c.fillStyle='#ffcc00';c.fillText(pill,17,27);}
 // ===== Panel de datos (mitad derecha): aprender conduciendo =====
 const px=plantW+14,pw=W-px-12,v=Math.round(Math.abs(kmh));
 c.fillStyle='#0d4d3f';c.fillRect(px-8,0,W-px+8,52*k);
 c.fillStyle='#ffcc00';c.font='bold '+Math.round(28*k)+'px system-ui';
 c.fillText('🎓 PROFE DGT',px,36*k);
 if(PROFE.asked){c.fillStyle='#bfe8d8';c.font=Math.round(21*k)+'px system-ui';
  c.textAlign='right';c.fillText('Test '+PROFE.score+'/'+PROFE.asked,W-12,36*k);c.textAlign='left';}
 if(loc){const ly=104*k;
  c.fillStyle='#fff';c.beginPath();c.arc(px+36*k,ly,36*k,0,7);c.fill();
  c.strokeStyle='#e30613';c.lineWidth=10*k;c.beginPath();c.arc(px+36*k,ly,30*k,0,7);c.stroke();
  c.fillStyle='#111';c.font='bold '+Math.round(34*k)+'px system-ui';c.textAlign='center';
  c.fillText(loc.limit,px+36*k,ly+12*k);c.textAlign='left';
  c.fillStyle='#fff';c.font='bold '+Math.round(24*k)+'px system-ui';
  wrapText(c,loc.name,px+86*k,ly-16*k,pw-86*k,28*k,2);
  c.font=Math.round(21*k)+'px system-ui';c.fillStyle=loc.wrong?'#ff8a80':'#bfe8d8';
  c.fillText(fitText(c,'Carril '+(loc.lane||'—')+'/'+(loc.legal||'—')+
   (loc.roundabout?' · glorieta':loc.wrong?' · ⚠️ sentido':' · ok')+
   (W<700?' · ':' · lím. ')+(loc.limitSrc==='OSM'?'OSM':'inferido'),pw-86*k),px+86*k,ly+34*k);}
 // filas de datos vivos
 const sig=PROFE.signal,nxt=PROFE.near.find(x=>x.ahead>2);
 const stopM=Math.abs(P.v)+P.v*P.v/(2*6.8); // reacción 1 s + frenada
 const narrow=W<700,advice=gearAdvice(gear),aFlash=actionFlash(advice),rows=[
  ['Velocidad',v+'/'+(loc?loc.limit:'—')+' km/h'+
   (loc&&v>loc.limit?' · ⚠️ +'+(v-loc.limit):loc&&!narrow?' · margen '+(loc.limit-v):''),
   loc&&v>loc.limit+3?'#ff8a80':'#fff'],
  ['Acción',advice,'#ffcc00'],
  ['Delante',sig?((sig.state==='R'?'🔴':sig.state==='A'?'🟠':'🟢')+' Semáforo '+
    Math.max(1,Math.round(sig.ahead))+' m')
   :nxt?(nxt.code+' '+nxt.name+' · '+Math.max(1,Math.round(nxt.ahead))+' m'):'Sin señal próxima','#fff'],
  ['Zona',(loc&&loc.zone?loc.zone:'—')+(loc&&loc.place?' · '+loc.place+' '+loc.placeDist+'m':'')+
   (PROFE.near.length>1?' · +'+PROFE.near.slice(1,3).map(x=>x.code).join(' '):''),'#9fd8d2'],
  ['Detención','≈'+Math.round(stopM)+'m · pend. '+
   (P.grade>=0?'+':'')+Math.round(P.grade*100)+'%'+(narrow?'':' · '+(input.gas?'gas':input.brake?'freno':'sin pedal')),'#fff']];
 let ry=H*0.415;
 for(const[label,val,col]of rows){
  const isAction=label==='Acción',flashing=isAction&&aFlash.active;
  if(flashing){const[bg,,bd]=flashColors(aFlash);
   c.fillStyle=bg;c.beginPath();
   c.roundRect(px+104*k,ry-21*k,pw-104*k,29*k,8*k);c.fill();
   c.strokeStyle=bd;c.lineWidth=2;c.stroke();}
  c.fillStyle=flashing?'#ffcc00':'#7fa8a0';
  c.font='bold '+Math.round(19*k)+'px system-ui';
  c.fillText(label.toUpperCase(),px,ry);
  c.fillStyle=flashing?flashColors(aFlash)[1]:col;
  c.font=(isAction?'bold ':'')+Math.round(24*Math.min(k,1.25))+'px system-ui'; // v5.25 letra mayor, menos filas
  c.fillText(fitText(c,val,pw-112*k),px+112*k,ry);ry+=H*0.062;}
 // lección contextual de manual
 const[ltitle,ltext]=profeLesson(),ly2=H*0.72;
 const lFlash=flashState(LESSON_FLASH,ltitle+'|'+ltext,1);
 c.fillStyle=lFlash.active&&lFlash.phase?'rgba(185,106,0,.55)':'rgba(185,106,0,.28)';
 c.beginPath();c.roundRect(px-6,ly2,pw+10,H*0.265,10);c.fill();
 if(lFlash.active){c.strokeStyle=lFlash.phase?'#ffcc00':'rgba(255,204,0,.45)';
  c.lineWidth=2.5;c.stroke();}
 c.fillStyle='#ffcc00';c.font='bold '+Math.round(23*k)+'px system-ui';
 c.fillText(fitText(c,'📖 '+ltitle,pw),px,ly2+26*k);
 c.fillStyle='#fff';c.font=Math.round(21.5*Math.min(k,1.25))+'px system-ui';
 wrapText(c,ltext,px,ly2+53*k,pw,25*Math.min(k,1.25),3);}
function stepProfe(now){
 if(!PROFE.on||now-PROFE.lastUpdate<200)return;PROFE.lastUpdate=now;
 PROFE.loc=locateCar();PROFE.near=nearbySigns();PROFE.signal=nearbySignal(now);
 const[msg,key]=profeMessage(now);
 if(msg!==PROFE.msg){PROFE.msg=msg;
  const important=['wrong','red','amber','speed','cross'].includes(key)||key.startsWith('sign');
  const flashLevel=(key==='wrong'||key==='red'||key==='signR-2')?2
   :(important||key==='offroad'||key==='rb')?1:null;
  profeSpeak(msg,important&&key!==PROFE.key,flashLevel);}
 PROFE.key=key;
 const cv=document.getElementById('profeCanvas');
 // v5.16: no repintar la planta si el panel está minimizado ni la
 // pantalla del coche fuera de primera persona (no se ve y la subida
 // de textura 800x384 competía con el render en el móvil).
 if(cv&&!panelMinState.profe)drawProfeCanvas(cv.getContext('2d'),cv.width,cv.height,P.v*3.6,gearSel);
 if(firstPerson&&teacherDraw&&now-teacherLast>300){teacherLast=now;teacherDraw(P.v*3.6,gearSel);}}
function profeQuestion(){setPanelMin('profe',false);
 const loc=PROFE.loc,near=PROFE.near.find(s=>SIGN_NAMES[s.code]);
 // v5.25: pregunta real del banco Drive DGT (842): si hay señal
 // delante, una de esa señal; si no, de normas/general/situaciones.
 if(FICHAS&&FICHAS.preguntas.length){
  let pool=near?FICHAS.preguntas.filter(x=>x.codi===near.code):[];
  if(!pool.length)pool=FICHAS.preguntas.filter(x=>['normas','general'].includes(x.cat)||x.cat.startsWith('situacion'));
  const item=pool[Math.floor(Math.random()*pool.length)];
  if(item){const order=item.a.map((t,i)=>[t,i]).sort(()=>Math.random()-0.5);
   PROFE.question={q:item.q,ok:item.a[item.ok]};
   const box=document.getElementById('profeQuiz');box.innerHTML='';box.classList.add('on');
   profeSpeak('Pregunta de ficha '+(item.panel||item.cat)+'. '+item.q,true);
   order.forEach(([o,oi],i)=>{const b=document.createElement('button');
    b.textContent='ABC'[i]+') '+o;
    b.onclick=()=>{PROFE.asked++;const good=oi===item.ok;if(good)PROFE.score++;
     box.classList.remove('on');
     profeSpeak(good?'Correcto. '+(item.tip||item.a[item.ok]):'No. Era: '+item.a[item.ok]+'. '+(item.tip||''),true);};
    box.appendChild(b);});
   return;}}
 let q,opts,ok;
 if(near&&Math.random()<0.6){q='¿Qué significa '+near.code+'?';ok=near.name;
  const pool=Object.values(SIGN_NAMES).filter(v=>v!==ok);
  opts=[ok,pool[Math.floor(Math.random()*pool.length)],pool[Math.floor(Math.random()*pool.length)]];}
 else{const lim=loc?loc.limit:30;q='¿Cuál es el límite aquí?';ok=lim+' km/h';
  opts=[ok,(lim===30?50:30)+' km/h',(lim===20?30:20)+' km/h'];}
 opts=[...new Set(opts)];while(opts.length<3)opts.push('Sin límite');
 opts.sort(()=>Math.random()-0.5);
 PROFE.question={q,ok};
 const box=document.getElementById('profeQuiz');box.innerHTML='';box.classList.add('on');
 profeSpeak('Pregunta. '+q,true);
 opts.forEach((o,i)=>{const b=document.createElement('button');
  b.textContent='ABC'[i]+') '+o;
  b.onclick=()=>{PROFE.asked++;const good=o===ok;if(good)PROFE.score++;
   box.classList.remove('on');
   profeSpeak(good?'Correcto. '+ok+'.':'No. Era: '+ok+'.',true);};
  box.appendChild(b);});}

// Paneles Profe/Vista: transparentes (CSS) y minimizables a una cabecera
// pequeña para no quitar visibilidad; el estado se guarda en el móvil.
const panelMinState={profe:false,viewAdjust:false};
try{Object.assign(panelMinState,JSON.parse(localStorage.getItem('citiPanelMin')||'{}'));}catch(e){}
function setPanelMin(id,min){
 const panel=document.getElementById(id);if(!panel)return;
 panelMinState[id]=!!min;panel.classList.toggle('min',!!min);
 const btn=document.getElementById(id==='profe'?'profeMin':'viewMin');
 if(btn){btn.textContent=min?'+':'−';btn.title=min?'Expandir':'Minimizar';
  btn.setAttribute('aria-expanded',String(!min));
  btn.setAttribute('aria-label',(min?'Expandir':'Minimizar')+' panel '+(id==='profe'?'Profe':'Vista'));}
 try{localStorage.setItem('citiPanelMin',JSON.stringify(panelMinState));}catch(e){}}
for(const id of['profe','viewAdjust']){
 const btn=document.getElementById(id==='profe'?'profeMin':'viewMin');
 if(btn)btn.onclick=()=>setPanelMin(id,!panelMinState[id]);
 setPanelMin(id,!!panelMinState[id]);}
{const panel=document.getElementById('profe'),btn=document.getElementById('vProfe');
 btn.onclick=()=>{PROFE.on=!PROFE.on;panel.classList.toggle('on',PROFE.on);
  btn.classList.toggle('on',PROFE.on);
  if(PROFE.on)profeSpeak(PROFE.msg,true);else if('speechSynthesis' in window)speechSynthesis.cancel();};
 const vb=document.getElementById('profeVoice');
 vb.onclick=()=>{PROFE.voice=!PROFE.voice;vb.textContent=PROFE.voice?'🔊 Voz':'🔇 Voz';
  vb.classList.toggle('on',PROFE.voice);
  if(PROFE.voice)profeSpeak('Voz activada. '+PROFE.msg,true);
  else if('speechSynthesis' in window)speechSynthesis.cancel();};
 vb.classList.add('on');
 document.getElementById('profeRepeat').onclick=()=>profeSpeak(PROFE.msg,true);
 document.getElementById('profeAsk').onclick=profeQuestion;
 const pb=document.getElementById('profePause');
 pb.onclick=()=>{PROFE.paused=!PROFE.paused;if(PROFE.paused)setPanelMin('profe',false);
  pb.textContent=PROFE.paused?'▶ Seguir':'⏸ Pausa-flash';
  pb.classList.toggle('on',PROFE.paused);
  const[msg]=profeMessage(performance.now());PROFE.msg=msg;profeSpeak(msg,true);};
 document.getElementById('profeCanvas').onclick=()=>{
  PROFE.range=PROFE.range===90?60:PROFE.range===60?130:90;
  profeSpeak('Alcance de sensores: '+Math.round(PROFE.range*0.75)+' metros.',true);};}
PROFE.ready=true;
window.__citiProfeState=PROFE;


// Ciclo 60 s: verde 25 + ámbar 3 + todo rojo 2 por fase, desfase ola verde
function stepSignals(now){
 if(!signalSys)return;const tick=Math.floor(now/200);
 if(tick===signalSys.last)return;signalSys.last=tick;
 const state=(cl,phase)=>signalStateAt(cl,phase,now);
 // v5.16: colores preasignados y solo se reescribe/suben las lámparas
 // cuyo estado cambia (antes ~1.000 setColorAt + subida completa del
 // buffer cada 200 ms, con asignaciones nuevas en cada tick).
 if(!signalSys._on){signalSys._on={R:new THREE.Color(0xff3b30),A:new THREE.Color(0xffb300),G:new THREE.Color(0x2ee66b)};
  signalSys._off=[new THREE.Color(0x331111),new THREE.Color(0x332211),new THREE.Color(0x113311)];}
 const ON=signalSys._on,OFF=signalSys._off;let dirty=false,dirtyPed=false;
 signalSys.items.forEach((it,i)=>{const st=state(it.cl,it.phase);
  if(it._st===st)return;it._st=st;dirty=true;
  ['R','A','G'].forEach((k,j)=>signalSys.lamp.setColorAt(i*3+j,st===k?ON[k]:OFF[j]));});
 signalSys.pedItems.forEach((pd,i)=>{const green=state(pd.cl,pd.phase)==='G';
  if(pd._g===green)return;pd._g=green;dirtyPed=true;
  signalSys.pedLamp.setColorAt(i*2,green?OFF[0]:ON.R);
  signalSys.pedLamp.setColorAt(i*2+1,green?ON.G:OFF[2]);});
 if(dirty&&signalSys.lamp.instanceColor)signalSys.lamp.instanceColor.needsUpdate=true;
 if(dirtyPed&&signalSys.pedLamp.instanceColor)signalSys.pedLamp.instanceColor.needsUpdate=true;}
// v5.22 encuadre inicial tras la intro (Samuel: al cargar el coche
// aparecía abajo/descentrado y tenía que alejar/minimizar a mano
// hasta encontrarlo). Causa: closeCityCam() se llamaba ANTES de
// init(), con relief=null, así que surfaceY() devolvía cota ~0 y el
// objetivo de la cámara quedaba varios metros bajo la calzada real;
// al estar el coche parado, el seguimiento de modo ciudad (solo con
// |v|>.1) nunca lo corregía. Ahora, al terminar init() y antes de
// desbloquear la intro, se reencuadra con la cota real y ya alejado
// (escala 2,2 ≈ 36 m, como el encuadre que Samuel buscaba a mano),
// coche centrado. El botón Modo ciudad y el simulacro conservan la
// distancia cercana de siempre (escala 1).
function closeCityCam(scale=1){ // cámara ciudad pegada al coche (~17 m × escala), panorama visible
 const tx=P.x*S,tz=P.z*S,ty=surfaceY(P.x,P.z);
 controls.target.set(tx,ty,tz);
 camera.position.set(tx-.09*scale,ty+.105*scale,tz+.09*scale);
 camera.lookAt(tx,ty,tz);
 if(controls.update)controls.update();}
closeCityCam();
init().then(async()=>{
 closeCityCam(2.2); // encuadre inicial: alejado y centrado en el coche, cota real ya cargada
 // v5.20: no desbloquear al terminar de construir, sino cuando el
 // render ya va estable (la primera subida de texturas/geometrías a
 // GPU es el tirón que Samuel notaba al tocar). 18 frames seguidos
 // por debajo de 50 ms o 4 s de tope, lo que llegue antes.
 await bootStage(98,'Estabilizando la ciudad…');
 await new Promise(res=>{
  let good=0,last=performance.now();const t0=last;
  const tick=now=>{const dt=now-last;last=now;
   good=dt<50?good+1:0;
   if(good>=18||now-t0>4000)res();else requestAnimationFrame(tick);};
  requestAnimationFrame(tick);});
 if(window.__bootDone)window.__bootDone();
}).catch(e=>{const b=document.getElementById('err');b.style.display='block';b.textContent='Error: '+e.message+' (sirve por http/GitHub Pages)';
 if(window.__bootError)window.__bootError('Error al montar la ciudad: '+e.message);});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(dprCur);renderer.setSize(innerWidth,innerHeight);});
let lastT=performance.now();
let mirrorFrame=0;
function renderMirrors(){
 if(!firstPerson)return;
 if(mirrorFrame++%3)return; // v5.21: espejo cada 3 frames, compensa DPR 2 sin tocar la imagen principal
 const m=mirrorSys[Math.floor(mirrorFrame/3)%mirrorSys.length];
 car.updateMatrixWorld();
 const aC=viewAdj.mirrorC*Math.PI/180,aS=viewAdj.mirrorS*Math.PI/180;
 const cfg=m.id==='center'?{p:[0,1.38,.46],d:[Math.sin(aC)*2,0,-Math.cos(aC)*2]}
  :m.id==='left'?{p:[.99,1.02,.78],d:[.55+Math.sin(aS),0,-1]}
  :{p:[-.99,1.02,.78],d:[-.55-Math.sin(aS),0,-1]}; // cámaras en la carcasa, altura v5.15
 const pos=new THREE.Vector3(M(cfg.p[0]),M(cfg.p[1]),M(cfg.p[2]));
 const tgt=new THREE.Vector3(M(cfg.p[0]+cfg.d[0]*10),M(cfg.p[1]-.05),M(cfg.p[2]+cfg.d[2]*10));
 m.cam.position.copy(car.localToWorld(pos));
 m.cam.up.set(0,1,0).applyQuaternion(car.quaternion);
 m.cam.lookAt(car.localToWorld(tgt));
 car.visible=false; // el propio coche no tapa el reflejo; tráfico sí se ve
 renderer.setRenderTarget(m.rt); renderer.render(scene,m.cam);
 renderer.setRenderTarget(null); car.visible=true;}
renderer.setAnimationLoop(()=>{const now=performance.now(),rawDt=(now-lastT)/1000,dt=Math.min(.05,rawDt);lastT=now;
 // v5.23 calidad genial y estable: DPR 2 fijo toda la sesión, sin
 // bajada de emergencia (era lo que pixelaba la primera persona a
 // los pocos segundos en las capturas de las 22:28 frente a las
 // anteriores nítidas). Sin reasignar framebuffer nunca: ni oscila
 // ni se degrada; la memoria sigue capada por distancia (v5.17).
 updateCull(false);const dtDrive=PROFE.paused?0:dt;stepCar(dtDrive);stepSim(dtDrive);stepMission(dtDrive);updateCarMarks(now);updateSensor(now);stepSignals(now);stepProfe(now);stepCluster(now);if(!driving&&!firstPerson)controls.update();updatePilotHead();renderMirrors();renderer.render(scene,camera);
 if(firstPerson){renderer.autoClear=false;renderer.clearDepth();renderer.render(mirrorOverlay,mirrorOverlayCam);renderer.autoClear=true;}});
