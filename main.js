// Ruls-dgt — piloto Girona real 3 km. Datos © OpenStreetMap (ODbL), relieve SRTM/OpenTopoData.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const S=0.01, EXAG=0.45; // 1 unidad=100m; relieve exagerado x0.45 sobre cota mínima
const app=document.getElementById('app');
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight);
app.appendChild(renderer.domElement);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x9fd3e8);
scene.fog=new THREE.Fog(0x9fd3e8,45,110);
const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.1,300);
camera.position.set(0,30,34);
const controls=new OrbitControls(camera,renderer.domElement);
controls.maxPolarAngle=Math.PI*.49; controls.minDistance=3; controls.maxDistance=80;
scene.add(new THREE.AmbientLight(0xffffff,.85));
const sun=new THREE.DirectionalLight(0xffffff,1.8); sun.position.set(18,30,12); scene.add(sun);
const layers={}; for(const id of ['terreno','agua','verde','calles','senalizacion','vertical','edificios','semaforos']){layers[id]=new THREE.Group();scene.add(layers[id]);}
const layerList=document.getElementById('layerList');
for(const [id,label] of [['terreno','Terreno/relieve'],['agua','Ríos'],['verde','Verde'],['calles','Calles'],['senalizacion','Señalización horizontal'],['vertical','Señalización vertical'],['edificios','Edificios'],['semaforos','Semáforos']]){
 const row=document.createElement('label'); row.innerHTML=`<input type="checkbox" checked> ${label}`;
 row.querySelector('input').onchange=e=>layers[id].visible=e.target.checked; layerList.appendChild(row);}
let relief=null;
function groundY(x,z){ // metros locales -> altura visual en unidades
 if(!relief) return 0; const {grid,elev_m}=relief; const min=Math.min(...elev_m);
 const u=(x+1660)/3320*(grid-1), v=(1555-z)/3110*(grid-1); // x oeste->este, z sur(+)
 const i=Math.max(0,Math.min(grid-2,Math.floor(u))), j=Math.max(0,Math.min(grid-2,Math.floor(v)));
 const fu=u-i, fv=v-j, g=(jj,ii)=>elev_m[jj*grid+ii];
 const e=g(j,i)*(1-fu)*(1-fv)+g(j,i+1)*fu*(1-fv)+g(j+1,i)*(1-fu)*fv+g(j+1,i+1)*fu*fv;
 return (e-min)*EXAG*S;
}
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
async function init(){
 const [data,rel]=await Promise.all(['data/girona.json','data/relieve.json'].map(u=>fetch(u).then(r=>r.json())));
 relief={grid:rel.meta.grid,elev_m:rel.elev_m};
 // Terreno
 {const N=relief.grid,pos=[],col=[],idx=[],c1=new THREE.Color(0x8fbf6f),c2=new THREE.Color(0x5d8a4a);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=-1660+3320*i/(N-1),z=1555-3110*j/(N-1),y=groundY(x,z);
   pos.push(x*S,y,z*S);const c=c1.clone().lerp(c2,Math.min(1,y*2.2));col.push(c.r,c.g,c.b);}
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i;idx.push(a,a+1,a+N,a+1,a+N+1,a+N);}
  const g=merged(pos,col);g.setIndex(idx);
  layers.terreno.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})));}
 // Agua y verde
 for(const [items,layer,color,y] of [[data.water,'agua',0x2f7fc4,.03],[data.green,'verde',0x4e9a51,.02]]){
  const pos=[],col=[];
  for(const it of items){ if(it.line){ // río como cinta ancha
     for(let i=0;i<it.pts.length-1;i++){const a=it.pts[i],b=it.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*14,nz=dx/L*14;
      flatPoly([[a[0]+nx,a[1]+nz],[a[0]-nx,a[1]-nz],[b[0]-nx,b[1]-nz],[b[0]+nx,b[1]+nz]],y,color,pos,col);}
    } else flatPoly(it.pts,y,color,pos,col);}
  layers[layer].add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));}
 // Calles: cintas fusionadas por clase
 {const pos=[],col=[],cAsf=new THREE.Color(0x33383d),cMain=new THREE.Color(0x2b2f36);
  for(const r of data.roads){const w=r.w/2,c=['secondary','tertiary'].includes(r.c)?cMain:cAsf;
   for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*w,nz=dx/L*w;
    const q=[[a[0]+nx,a[1]+nz],[a[0]-nx,a[1]-nz],[b[0]-nx,b[1]-nz],[b[0]+nx,b[1]+nz]]
      .map(p=>[p[0]*S,groundY(p[0],p[1])+.045+(r.bridge?.12:0),p[1]*S]);
    tri(pos,q[0],q[1],q[2]);tri(pos,q[0],q[2],q[3]);
    for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);}}
  layers.calles.add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));}
 // Edificios extruidos fusionados (1 draw call)
 {const pos=[],col=[],pal=[0xe8e0d0,0xded2bd,0xf0e7d6,0xd8c9ae,0xe2c9b8].map(h=>new THREE.Color(h));
  data.buildings.forEach((b,bi)=>{const c=pal[bi%pal.length],pts=b.pts;
   const base=pts.map(p=>[p[0]*S,groundY(p[0],p[1]),p[1]*S]);
   const top=base.map(p=>[p[0],p[1]+b.h*S,p[2]]);
   const v=pts.map(p=>new THREE.Vector2(p[0]*S,p[1]*S));let faces=[];try{faces=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){}
   for(const f of faces)for(const i of f){pos.push(...top[i]);col.push(c.r,c.g,c.b);}
   for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length;
    tri(pos,base[i],base[j],top[j]);tri(pos,base[i],top[j],top[i]);
    for(let k=0;k<6;k++)col.push(c.r*.92,c.g*.92,c.b*.92);}});
  layers.edificios.add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true})));}

 // Señalización horizontal procedural: bordes, separadores y centro según lf/lb
 {const pos=[],col=[],white=new THREE.Color(0xf4f4ee),yellow=new THREE.Color(0xffc928);
  const quad=(a,b,off,half,c,y)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L;
   const q=[[a[0]+nx*(off-half),a[1]+nz*(off-half)],[a[0]+nx*(off+half),a[1]+nz*(off+half)],[b[0]+nx*(off+half),b[1]+nz*(off+half)],[b[0]+nx*(off-half),b[1]+nz*(off-half)]]
    .map(pt=>[pt[0]*S,groundY(pt[0],pt[1])+y,pt[1]*S]);
   tri(pos,q[0],q[1],q[2]);tri(pos,q[0],q[2],q[3]);for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);};
  for(const r of data.roads){const total=(r.lf||0)+(r.lb||0); if(!total||r.c==='service')continue;
   const lane=r.w/total, y=.058+(r.bridge?.12:0);
   for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<4)continue;
    quad(a,b,-r.w/2+.25,.09,white,y); quad(a,b,r.w/2-.25,.09,white,y);
    for(let k=1;k<total;k++){const off=-r.w/2+k*lane, center=(k===r.lb&&r.lb>0&&r.lf>0);
     if(center){ // línea central continua amarilla suave en 2+2, discontinua blanca en 1+1
       if(total>=4)quad(a,b,off,.10,yellow,y);
       else for(let d=0;d<L;d+=6){const t0=d/L,t1=Math.min(1,(d+3)/L);
         quad([a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1],off,.09,white,y);}
     } else for(let d=0;d<L;d+=6){const t0=d/L,t1=Math.min(1,(d+3)/L);
       quad([a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1],off,.08,white,y);}
    }
   }}
  // Cebras en pasos OSM (muestreo visual: franjas cortas)
  for(const sg of (data.signs||[]).filter(x=>x.k==='crossing')){
   for(let k=-2;k<=2;k++)quad([sg.x+k*1.4-0.5,sg.z-2],[sg.x+k*1.4+0.5,sg.z+2],0,.45,white,.06);}
  layers.senalizacion.add(new THREE.Mesh(merged(pos,col),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));}
 // Vertical básica + semáforos por acceso: postes instanciados, discos stop/ceda, cabezales
 {const signs=(data.signs||[]).filter(x=>['stop','give_way'].includes(x.k));
  const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.035,.035,.55,5),new THREE.MeshLambertMaterial({color:0x777777}),Math.max(1,signs.length+data.signals.length));
  const disc=new THREE.InstancedMesh(new THREE.CylinderGeometry(.22,.22,.04,8),new THREE.MeshBasicMaterial({color:0xd92323}),Math.max(1,signs.length));
  const head=new THREE.InstancedMesh(new THREE.BoxGeometry(.22,.55,.18),new THREE.MeshLambertMaterial({color:0x222222}),Math.max(1,data.signals.length));
  const lamp=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xff3b30}),Math.max(1,data.signals.length));
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(Math.PI/2,0,0);q.setFromEuler(e);
  signs.forEach((sg,i)=>{const y=groundY(sg.x,sg.z);
   m.compose(new THREE.Vector3(sg.x*S,y+.27,sg.z*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));pole.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(sg.x*S,y+.62,sg.z*S),q,new THREE.Vector3(1,1,1));disc.setMatrixAt(i,m);});
  data.signals.forEach((pt,i)=>{const y=groundY(pt[0],pt[1]),idx=signs.length+i;
   m.compose(new THREE.Vector3(pt[0]*S,y+.27,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));pole.setMatrixAt(idx,m);
   m.compose(new THREE.Vector3(pt[0]*S,y+.72,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));head.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(pt[0]*S,y+.88,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));lamp.setMatrixAt(i,m);});
  layers.vertical.add(pole,disc); layers.semaforos.add(head,lamp);}
 // Semáforos (marcador heredado sustituido por cabezales)
 if(false)
 {const inst=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xffc928}),data.signals.length);
  const m=new THREE.Matrix4();
  data.signals.forEach((p,i)=>{m.setPosition(p[0]*S,groundY(p[0],p[1])+.35,p[1]*S);inst.setMatrixAt(i,m);});
  layers.semaforos.add(inst);}
 document.getElementById('stats').textContent=
  `${data.buildings.length} edificios · ${data.roads.length} tramos · carriles por sentido · ${data.signals.length} semáforos · coche 4,5×1,8 m`;
}
init().catch(e=>{const b=document.getElementById('err');b.style.display='block';b.textContent='Error: '+e.message+' (sirve por http/GitHub Pages)';});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
