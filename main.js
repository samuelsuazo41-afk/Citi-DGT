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
const layers={}; for(const id of ['terreno','agua','verde','calles','edificios','semaforos']){layers[id]=new THREE.Group();scene.add(layers[id]);}
const layerList=document.getElementById('layerList');
for(const [id,label] of [['terreno','Terreno/relieve'],['agua','Ríos'],['verde','Verde'],['calles','Calles'],['edificios','Edificios'],['semaforos','Semáforos']]){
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
 // Semáforos instanciados
 {const inst=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xffc928}),data.signals.length);
  const m=new THREE.Matrix4();
  data.signals.forEach((p,i)=>{m.setPosition(p[0]*S,groundY(p[0],p[1])+.35,p[1]*S);inst.setMatrixAt(i,m);});
  layers.semaforos.add(inst);}
 document.getElementById('stats').textContent=
  `${data.buildings.length} edificios · ${data.roads.length} tramos de calle · ${data.signals.length} semáforos · relieve 62–178 m`;
}
init().catch(e=>{const b=document.getElementById('err');b.style.display='block';b.textContent='Error: '+e.message+' (sirve por http/GitHub Pages)';});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
