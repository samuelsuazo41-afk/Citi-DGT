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
let relief=null; const buildingPolys=[]; const bGrid=new Map();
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
 {const N=relief.grid*4-3,pos=[],col=[],idx=[],c1=new THREE.Color(0x8fbf6f),c2=new THREE.Color(0x5d8a4a);
  const segGrid=new Map();
  for(const r of data.roads)for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1];
   for(let gx=Math.floor((Math.min(a[0],b[0])-40)/80);gx<=Math.floor((Math.max(a[0],b[0])+40)/80);gx++)
    for(let gz=Math.floor((Math.min(a[1],b[1])-40)/80);gz<=Math.floor((Math.max(a[1],b[1])+40)/80);gz++){
     const k=gx+','+gz;if(!segGrid.has(k))segGrid.set(k,[]);segGrid.get(k).push([a,b,r.w]);}}
  const roadClear=(x,z)=>{let best=1e9,bw=7;
   for(const seg of (segGrid.get(Math.floor(x/80)+','+Math.floor(z/80))||[])){
    const d=distSeg(x,z,seg[0],seg[1]);if(d<best){best=d;bw=seg[2];}}
   return best<bw/2+9;};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=-1660+3320*i/(N-1),z=1555-3110*j/(N-1);
   let y=groundY(x,z); if(roadClear(x,z))y-=.018; // corredor nivelado bajo la calzada
   pos.push(x*S,y,z*S);const c=c1.clone().lerp(c2,Math.min(1,y*2.2));col.push(c.r,c.g,c.b);}
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i;idx.push(a,a+1,a+N,a+1,a+N+1,a+N);}
  const g=merged(pos,col);g.setIndex(idx);
  layers.terreno.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})));}
 // Agua y verde
 for(const [items,layer,color,y] of [[data.water,'agua',0x2f7fc4,.03],[data.green,'verde',0x4e9a51,.02]]){
  const pos=[],col=[];
  for(const it of items){ if(layer==='agua'){const xs=it.pts.map(q=>q[0]),zs=it.pts.map(q=>q[1]); if(Math.min(...xs)>340&&Math.max(...xs)<530&&Math.min(...zs)>580&&Math.max(...zs)<1200)continue;} if(it.line){ // río como cinta ancha
     for(let i=0;i<it.pts.length-1;i++){const a=it.pts[i],b=it.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*14,nz=dx/L*14;
      flatPoly([[a[0]+nx,a[1]+nz],[a[0]-nx,a[1]-nz],[b[0]-nx,b[1]-nz],[b[0]+nx,b[1]+nz]],y,color,pos,col);}
    } else flatPoly(it.pts,y,color,pos,col);}
  layers[layer].add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));}
 // Calles: cintas fusionadas por clase
 {const pos=[],col=[],cAsf=new THREE.Color(0x33383d),cMain=new THREE.Color(0x2b2f36);
  for(const r of data.roads){const w=r.w/2,c=['secondary','tertiary'].includes(r.c)?cMain:cAsf;
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1],steps=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/15));
    for(let st=0;st<steps;st++){const a=[A[0]+(B[0]-A[0])*st/steps,A[1]+(B[1]-A[1])*st/steps],b=[A[0]+(B[0]-A[0])*(st+1)/steps,A[1]+(B[1]-A[1])*(st+1)/steps],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*w,nz=dx/L*w;
    const q=[[a[0]+nx,a[1]+nz],[a[0]-nx,a[1]-nz],[b[0]-nx,b[1]-nz],[b[0]+nx,b[1]+nz]]
      .map(p=>[p[0]*S,groundY(p[0],p[1])+.004+(r.bridge?.06:0),p[1]*S]);
    tri(pos,q[0],q[1],q[2]);tri(pos,q[0],q[2],q[3]);
    for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);}}
   // Uniones limpias: disco de asfalto en cada vértice (sin huecos en curvas/rotondas)
   for(const p of r.pts){const cy=groundY(p[0],p[1])+.0022+(r.bridge?.06:0),SEG=10;
    for(let k=0;k<SEG;k++){const a1=k/SEG*6.283,a2=(k+1)/SEG*6.283;
     tri(pos,[p[0]*S,cy,p[1]*S],[(p[0]+Math.cos(a1)*w)*S,cy,(p[1]+Math.sin(a1)*w)*S],[(p[0]+Math.cos(a2)*w)*S,cy,(p[1]+Math.sin(a2)*w)*S]);
     for(let j=0;j<3;j++)col.push(c.r,c.g,c.b);}}}
  layers.calles.add(new THREE.Mesh(merged(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));}

 // Aceras peatonales: banda elevada + bordillo a ambos lados, fuera de la calzada
 // (borde interior exactamente en w/2: no estrecha carriles ni tapa la pintura).
 // Rebaje a nivel de calzada en pasos de cebra y corte en cruces (esquinas).
 {const pos=[],col=[],idx=[];let vc=0;
  const cTop=new THREE.Color(0xcfc8b8),cTop2=new THREE.Color(0xc4bda9),cCurb=new THREE.Color(0x8f8a7d),cSide=new THREE.Color(0xa79f8d);
  const SW={secondary:2.3,tertiary:2.1,residential:1.8,unclassified:1.8,living_street:1.4};
  // Cruces: punto compartido por >1 vía -> radio de corte según la vía transversal
  const nodeRoads=new Map();
  data.roads.forEach((r,ri)=>{for(const pt of r.pts){const k=pt[0]+','+pt[1];
   if(!nodeRoads.has(k))nodeRoads.set(k,[]);const a=nodeRoads.get(k);
   if(!a.some(e=>e.ri===ri))a.push({ri,w:r.w});}});
  const trimAt=(pt,ri)=>{const a=nodeRoads.get(pt[0]+','+pt[1])||[];
   const others=a.filter(e=>e.ri!==ri);if(!others.length)return 0;
   return Math.max(...others.map(e=>e.w))/2+.25;};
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
   const half=r.w/2,deck=r.bridge?.06:0;
   for(let i=0;i<r.pts.length-1;i++){const A=r.pts[i],B=r.pts[i+1];
    const segL=Math.hypot(B[0]-A[0],B[1]-A[1]);if(segL<2)continue;
    const ux=(B[0]-A[0])/segL,uz=(B[1]-A[1])/segL,nx=-uz,nz=ux;
    const t0=trimAt(A,ri),t1=segL-trimAt(B,ri);if(t1-t0<1.2)continue;
    const steps=Math.max(1,Math.ceil((t1-t0)/18));
    for(let st=0;st<steps;st++){
     const d0=t0+(t1-t0)*st/steps,d1=t0+(t1-t0)*(st+1)/steps;
     const p0=[A[0]+ux*d0,A[1]+uz*d0],p1=[A[0]+ux*d1,A[1]+uz*d1];
     const f0=curbFactor(p0[0],p0[1],ux,uz,half),f1=curbFactor(p1[0],p1[1],ux,uz,half);
     for(const side of[-1,1]){
      const topC=(st+i)%2?cTop:cTop2;
      const corner=(p,f,off)=>{const x=p[0]+nx*side*off,z=p[1]+nz*side*off;
       return [x,z,groundY(x,z)+deck+.0042+f*.0011];}; // 12 cm sobre calzada, 1 cm en rebaje
      const i0=corner(p0,f0,half),i1=corner(p1,f1,half),o0=corner(p0,f0,half+sw),o1=corner(p1,f1,half+sw);
      const vTi0=vert(i0[0],i0[2],i0[1],topC),vTi1=vert(i1[0],i1[2],i1[1],topC);
      const vTo0=vert(o0[0],o0[2],o0[1],topC),vTo1=vert(o1[0],o1[2],o1[1],topC);
      const vCi0=vert(i0[0],i0[2],i0[1],cCurb),vCi1=vert(i1[0],i1[2],i1[1],cCurb);
      const vBi0=vert(i0[0],groundY(i0[0],i0[1])+deck+.0038,i0[1],cCurb);
      const vBi1=vert(i1[0],groundY(i1[0],i1[1])+deck+.0038,i1[1],cCurb);
      const vSo0=vert(o0[0],o0[2],o0[1],cSide),vSo1=vert(o1[0],o1[2],o1[1],cSide);
      const vBo0=vert(o0[0],groundY(o0[0],o0[1])+deck-.004,o0[1],cSide);
      const vBo1=vert(o1[0],groundY(o1[0],o1[1])+deck-.004,o1[1],cSide);
      if(side>0)idx.push(vTi0,vTo0,vTi1,vTi1,vTo0,vTo1, vCi0,vBi0,vCi1,vCi1,vBi0,vBi1, vSo0,vSo1,vBo0,vSo1,vBo1,vBo0);
      else idx.push(vTi0,vTi1,vTo0,vTi1,vTo1,vTo0, vCi0,vCi1,vBi0,vCi1,vBi1,vBi0, vSo0,vBo0,vSo1,vSo1,vBo0,vBo1);
     }}}});
  const g=merged(pos,col);g.setIndex(idx);
  layers.aceras.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true})));}
 // Edificios extruidos fusionados (1 draw call)
 {const pos=[],col=[],pal=[0xe8e0d0,0xded2bd,0xf0e7d6,0xd8c9ae,0xe2c9b8].map(h=>new THREE.Color(h));
  data.buildings.forEach((b,bi)=>{const c=pal[bi%pal.length],pts=b.pts;
   buildingPolys.push(pts); {const xs=pts.map(q=>q[0]),zs=pts.map(q=>q[1]);
    for(let gx=Math.floor(Math.min(...xs)/50);gx<=Math.floor(Math.max(...xs)/50);gx++)
     for(let gz=Math.floor(Math.min(...zs)/50);gz<=Math.floor(Math.max(...zs)/50);gz++){
      const k=gx+','+gz; if(!bGrid.has(k))bGrid.set(k,[]); bGrid.get(k).push(pts);}}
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
   const lane=r.w/total, y=.0032+(r.bridge?.06:0);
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
   let best=null,bd=1e9;for(const r of data.roads)for(let i=0;i<r.pts.length-1;i++){const a=r.pts[i],b=r.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;let t=((sg.x-a[0])*dx+(sg.z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));const d=Math.hypot(sg.x-(a[0]+dx*t),sg.z-(a[1]+dz*t));if(d<bd){bd=d;best={a,b,w:r.w};}}
   if(!best||bd>18)continue;const dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
   for(let off=-best.w/2+.7;off<best.w/2-.4;off+=1.35)
    quad([sg.x-ux*1.6,sg.z-uz*1.6],[sg.x+ux*1.6,sg.z+uz*1.6],off,.32,white,.0034);}
  layers.senalizacion.add(new THREE.Mesh(merged(pos,col),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})));}
 // Vertical básica + semáforos por acceso: postes instanciados, discos stop/ceda, cabezales
 {const signs=(data.signs||[]).filter(x=>['stop','give_way'].includes(x.k));
  const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0006,.0006,.028,5),new THREE.MeshLambertMaterial({color:0x777777}),Math.max(1,signs.length+data.signals.length));
  const disc=new THREE.InstancedMesh(new THREE.CylinderGeometry(.003,.003,.0004,8),new THREE.MeshBasicMaterial({color:0xd92323}),Math.max(1,signs.length));
  const head=new THREE.InstancedMesh(new THREE.BoxGeometry(.003,.009,.0025),new THREE.MeshLambertMaterial({color:0x222222}),Math.max(1,data.signals.length));
  const lamp=new THREE.InstancedMesh(new THREE.SphereGeometry(.0011,8,6),new THREE.MeshBasicMaterial({color:0xff3b30}),Math.max(1,data.signals.length));
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(Math.PI/2,0,0);q.setFromEuler(e);
  signs.forEach((sg,i)=>{const y=groundY(sg.x,sg.z);
   m.compose(new THREE.Vector3(sg.x*S,y+.014,sg.z*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));pole.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(sg.x*S,y+.026,sg.z*S),q,new THREE.Vector3(1,1,1));disc.setMatrixAt(i,m);});
  data.signals.forEach((pt,i)=>{const y=groundY(pt[0],pt[1]),idx=signs.length+i;
   m.compose(new THREE.Vector3(pt[0]*S,y+.016,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));pole.setMatrixAt(idx,m);
   m.compose(new THREE.Vector3(pt[0]*S,y+.036,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));head.setMatrixAt(i,m);
   m.compose(new THREE.Vector3(pt[0]*S,y+.039,pt[1]*S),new THREE.Quaternion(),new THREE.Vector3(1,1,1));lamp.setMatrixAt(i,m);});
  layers.vertical.add(pole,disc); layers.semaforos.add(head,lamp);}
 // Semáforos (marcador heredado sustituido por cabezales)
 if(false)
 {const inst=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xffc928}),data.signals.length);
  const m=new THREE.Matrix4();
  data.signals.forEach((p,i)=>{m.setPosition(p[0]*S,groundY(p[0],p[1])+.35,p[1]*S);inst.setMatrixAt(i,m);});
  layers.semaforos.add(inst);}
 document.getElementById('stats').textContent=
  `${data.buildings.length} edificios · ${data.roads.length} tramos · carriles por sentido · aceras con bordillo · ${data.signals.length} semáforos · coche 4,5×1,8 m`;
}

// ===== Coche jugador 4,5×1,8 m: dirección hidráulica, peso e inercia =====
const car=new THREE.Group(); scene.add(car); let cabinMesh=null;
const M=m=>m*S;
{const body=new THREE.Mesh(new THREE.BoxGeometry(M(1.8),M(.55),M(4.5)),new THREE.MeshLambertMaterial({color:0xd92323}));
 body.position.y=M(.55); car.add(body);
 const nose=new THREE.Mesh(new THREE.BoxGeometry(M(1.7),M(.34),M(1.1)),new THREE.MeshLambertMaterial({color:0xb81c1c}));
 nose.position.set(0,M(.45),M(1.85)); car.add(nose);
 cabinMesh=new THREE.Mesh(new THREE.BoxGeometry(M(1.6),M(.52),M(2.1)),new THREE.MeshLambertMaterial({color:0x22303a}));
 cabinMesh.position.set(0,M(1.05),M(-.15)); car.add(cabinMesh);
 const lightG=new THREE.BoxGeometry(M(.34),M(.14),M(.06));
 for(const sx of[-1,1]){const hl=new THREE.Mesh(lightG,new THREE.MeshBasicMaterial({color:0xfff2b0}));
  hl.position.set(sx*M(.58),M(.58),M(2.42));car.add(hl);
  const tl=new THREE.Mesh(lightG,new THREE.MeshBasicMaterial({color:0xff2222}));
  tl.position.set(sx*M(.58),M(.62),M(-2.27));car.add(tl);}}
const wheels=[],frontPivots=[];
{const wg=new THREE.CylinderGeometry(M(.33),M(.33),M(.24),14);
 const wm=new THREE.MeshLambertMaterial({color:0x151515});
 const hub=new THREE.CylinderGeometry(M(.16),M(.16),M(.26),8);
 const hm=new THREE.MeshLambertMaterial({color:0xcccccc});
 for(const [sx,sz,front] of [[-1,1.45,1],[1,1.45,1],[-1,-1.45,0],[1,-1.45,0]]){
  const pivot=new THREE.Group(); pivot.position.set(sx*M(.82),M(.33),M(sz)); car.add(pivot);
  const spin=new THREE.Group(); pivot.add(spin);
  const w=new THREE.Mesh(wg,wm); w.rotation.z=Math.PI/2; spin.add(w);
  const h=new THREE.Mesh(hub,hm); h.rotation.z=Math.PI/2; spin.add(h);
  wheels.push(spin); if(front)frontPivots.push(pivot);}}

// Interior primera persona: asientos delanteros, salpicadero, volante, pilares, espejo
const interior=new THREE.Group(); interior.visible=false; car.add(interior); let fpWheel=null;
{const dark=new THREE.MeshLambertMaterial({color:0x252a2e}),seatM=new THREE.MeshLambertMaterial({color:0x3a4148}),trim=new THREE.MeshLambertMaterial({color:0x171b1e});
 const dash=new THREE.Mesh(new THREE.BoxGeometry(M(1.66),M(.28),M(.42)),dark);dash.position.set(0,M(.92),M(.78));interior.add(dash);
 const dashTop=new THREE.Mesh(new THREE.BoxGeometry(M(1.66),M(.06),M(.55)),trim);dashTop.position.set(0,M(1.08),M(.72));interior.add(dashTop);
 const screen=new THREE.Mesh(new THREE.BoxGeometry(M(.34),M(.22),M(.03)),new THREE.MeshBasicMaterial({color:0x9fd3e8}));screen.position.set(M(.08),M(1.02),M(.55));screen.rotation.x=-.18;interior.add(screen);
 for(const sx of[-1,1]){const base=new THREE.Mesh(new THREE.BoxGeometry(M(.56),M(.16),M(.55)),seatM);base.position.set(sx*M(.42),M(.48),M(-.18));interior.add(base);
  const back=new THREE.Mesh(new THREE.BoxGeometry(M(.56),M(.72),M(.15)),seatM);back.position.set(sx*M(.42),M(.86),M(-.48));back.rotation.x=.12;interior.add(back);
  const head=new THREE.Mesh(new THREE.BoxGeometry(M(.30),M(.20),M(.12)),seatM);head.position.set(sx*M(.42),M(1.34),M(-.55));interior.add(head);
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(M(.09),M(.78),M(.09)),trim);pillar.position.set(sx*M(.80),M(1.22),M(.62));pillar.rotation.x=.42;interior.add(pillar);
  const door=new THREE.Mesh(new THREE.BoxGeometry(M(.08),M(.55),M(1.5)),dark);door.position.set(sx*M(.84),M(.78),M(.05));interior.add(door);}
 const roof=new THREE.Mesh(new THREE.BoxGeometry(M(1.66),M(.07),M(1.35)),trim);roof.position.set(0,M(1.52),M(-.12));interior.add(roof);
 fpWheel=new THREE.Group();fpWheel.position.set(M(-.42),M(.94),M(.48));fpWheel.rotation.x=-.35;interior.add(fpWheel);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(M(.19),M(.025),8,24),trim);fpWheel.add(rim);
 const spoke=new THREE.Mesh(new THREE.BoxGeometry(M(.36),M(.045),M(.03)),trim);fpWheel.add(spoke);
 const spoke2=new THREE.Mesh(new THREE.BoxGeometry(M(.045),M(.20),M(.03)),trim);spoke2.position.y=M(-.09);fpWheel.add(spoke2);
 const mirror=new THREE.Group();mirror.position.set(0,M(1.38),M(.58));interior.add(mirror);
 const mFrame=new THREE.Mesh(new THREE.BoxGeometry(M(.42),M(.13),M(.025)),trim);mirror.add(mFrame);
 const mGlass=new THREE.Mesh(new THREE.PlaneGeometry(M(.38),M(.10)),new THREE.MeshBasicMaterial({color:0xbfe3f2,side:THREE.DoubleSide}));mGlass.position.z=M(-.016);mGlass.rotation.y=Math.PI;mirror.add(mGlass);}
const P={x:-64,z:211,yaw:Math.atan2(53,14),v:0,steer:0,pitch:0,roll:0,acc:0};
const input={gas:0,brake:0,left:0,right:0};
let driving=false, firstPerson=false, camPos=new THREE.Vector3(0,30,34);
const hud=document.getElementById('hud');let gearSel='D',wheelSteer=null;
function setDrive(on){driving=on;if(on)firstPerson=false;syncFP();controls.enabled=!on&&!firstPerson;
 document.getElementById('vDrive').classList.toggle('on',on);
 document.getElementById('vDrive').textContent=on?'🗺 Ciudad':'🚗 Conducir';
 if(on){const b=P.yaw+Math.PI;camPos.set((P.x+Math.sin(b)*10)*S,groundY(P.x,P.z)+M(4),(P.z+Math.cos(b)*10)*S);}}
function syncFP(){interior.visible=firstPerson;if(cabinMesh)cabinMesh.visible=!firstPerson;controls.enabled=!driving&&!firstPerson;document.getElementById('vFirst').classList.toggle('on',firstPerson);}
document.getElementById('vDrive').onclick=()=>setDrive(!driving);
document.getElementById('vFirst').onclick=()=>{firstPerson=!firstPerson;if(firstPerson)driving=false;document.getElementById('vDrive').classList.remove('on');document.getElementById('vDrive').textContent='🚗 Conducir';syncFP();};
document.getElementById('vIso').onclick=()=>{setDrive(false);closeCityCam();};
document.getElementById('vTop').onclick=()=>{setDrive(false);camera.position.set(0,55,.01);controls.target.set(0,0,0);};
let night=false;
document.getElementById('vNight').onclick=e=>{night=!night;e.target.classList.toggle('on',night);
 scene.background.set(night?0x14202e:0x9fd3e8);scene.fog.color.copy(scene.background);sun.intensity=night?.55:1.8;};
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
function stepCar(dt){
 // Dirección hidráulica: gira progresivo, vuelve sola, menos ángulo a velocidad
 const maxSteer=.58/(1+Math.abs(P.v)*.055);
 const target=wheelSteer!==null?Math.max(-maxSteer,Math.min(maxSteer,wheelSteer)):((input.left?1:0)-(input.right?1:0))*maxSteer;
 const rate=(target===0?3.2:2.1); // rad/s, tacto asistido sin tirones
 P.steer+=Math.max(-rate*dt,Math.min(rate*dt,target-P.steer));
 // Peso: motor con caída de empuje, freno fuerte, arrastre e inercia
 let a=0;
 if(gearSel==='P'){P.v=0;}
 if(input.gas&&gearSel==='D')a+=3.4*Math.max(0,1-P.v/39);
 if(input.gas&&gearSel==='R')a-=2.0*Math.max(0,1+P.v/8.5);
 if(input.brake)a-=Math.sign(P.v)*6.8;
 a-=0.011*P.v*Math.abs(P.v)+0.14*Math.sign(P.v);              // aire + rodadura
 if((!input.gas||gearSel==='N'||gearSel==='P')&&Math.abs(P.v)<.25)P.v=0;
 P.acc=a; P.v=Math.max(-8.5,Math.min(39,P.v+a*dt));
 // Modelo bicicleta con límite de agarre lateral
 const yawRate=P.v/2.7*Math.tan(P.steer);
 const lat=P.v*yawRate, grip=7.5;
 P.yaw+=yawRate*Math.min(1,grip/Math.max(1,Math.abs(lat)))*dt;
 const nx=P.x+Math.sin(P.yaw)*P.v*dt, nz=P.z+Math.cos(P.yaw)*P.v*dt;
 // Colisión básica: morro, centro y trasera contra edificios
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
 if(hitsBuilding(nx+fx*2,nz+fz*2)||hitsBuilding(nx,nz)||hitsBuilding(nx-fx*2,nz-fz*2)){
  P.v*=-.12; if(Math.abs(P.v)<.4)P.v=0; P.pitch+=.05;
 }else{P.x=nx;P.z=nz;}
 // Transferencia de peso visual: cabecea al acelerar/frenar, balancea al girar
 P.pitch+=((-P.acc*.012)-P.pitch)*Math.min(1,dt*5);
 P.roll+=((lat*.010)-P.roll)*Math.min(1,dt*5);
 car.position.set(P.x*S,groundY(P.x,P.z)+.004,P.z*S);
 car.rotation.set(P.pitch,P.yaw,P.roll,'YXZ');
 for(const pv of frontPivots)pv.rotation.y=P.steer;
 for(const w of wheels)w.rotation.x+=P.v/.33*dt;
 document.getElementById('speed').textContent=Math.round(Math.abs(P.v)*3.6);
 document.getElementById('steerdot').style.left=(50-P.steer/.58*46)+'%';
 if(fpWheel)fpWheel.rotation.z=P.steer*2.4;
 if(firstPerson){
  const gy=groundY(P.x,P.z),lx=-.42,lz=.05;
  const wx=P.x+Math.cos(P.yaw)*lx+Math.sin(P.yaw)*lz, wz=P.z-Math.sin(P.yaw)*lx+Math.cos(P.yaw)*lz;
  camera.position.set(wx*S,gy+M(1.22),wz*S);
  camera.lookAt((P.x+fx*30)*S,gy+M(1.05),(P.z+fz*30)*S);
  if(camera.fov!==68){camera.fov=68;camera.updateProjectionMatrix();}
 } else if(driving){
  const back=P.yaw+Math.PI, dist=10+Math.abs(P.v)*.22;
  const want=new THREE.Vector3((P.x+Math.sin(back)*dist)*S,groundY(P.x,P.z)+M(4.2+Math.abs(P.v)*.03),(P.z+Math.cos(back)*dist)*S);
  camPos.lerp(want,1-Math.exp(-dt*3.2)); camera.position.copy(camPos);
  camera.lookAt((P.x+fx*8)*S,groundY(P.x,P.z)+M(1.4),(P.z+fz*8)*S);
  const fov=58+Math.min(14,Math.abs(P.v)*.45);
  if(Math.abs(camera.fov-fov)>.1){camera.fov+=(fov-camera.fov)*dt*2;camera.updateProjectionMatrix();}
 } else { // modo ciudad: cámara sigue al coche sin perder panorama
  if(camera.fov!==45){camera.fov=45;camera.updateProjectionMatrix();}
  if(Math.abs(P.v)>.1){const want=new THREE.Vector3(P.x*S,groundY(P.x,P.z),P.z*S);
   const delta=want.clone().sub(controls.target).multiplyScalar(1-Math.exp(-dt*2.5));
   controls.target.add(delta);camera.position.add(delta);}}
}

// ===== Simulacro Creu de Palau + tráfico antihorario + intermitentes =====
const SIM={on:false,entered:false,done:false,ceda:null,ind:false,indUsed:false,maxV:0,innerOK:0,innerN:0,outerOK:0,outerN:0,minApproach:99,prevTheta:0,progress:0};
let indicator=0; const indLamps=[];
for(const sx of[-1,1])for(const zz of[2.45,-2.3]){const l=new THREE.Mesh(new THREE.BoxGeometry(M(.22),M(.16),M(.07)),new THREE.MeshBasicMaterial({color:0x442200}));l.position.set(sx*M(.82),M(.62),M(zz));car.add(l);indLamps.push({l,sx});}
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
function startSim(){Object.assign(SIM,{on:true,entered:false,done:false,ceda:null,indUsed:false,maxV:0,innerOK:0,innerN:0,outerOK:0,outerN:0,minApproach:99,progress:0});
 P.x=150;P.z=1194;P.yaw=-Math.PI/2;P.v=0;P.steer=0;gearSel='D';
 document.querySelectorAll('#prnd button').forEach(x=>x.classList.toggle('on',x.dataset.g==='D'));document.getElementById('gear').textContent='D';
 traffic.forEach((t,i)=>{t.theta=.6+i*1.05;t.g.visible=true;});
 setDrive(false);closeCityCam();
 const el=document.getElementById('sim');el.style.display='block';
 el.innerHTML='<b>🎯 Simulacro Creu de Palau</b><br>Entra por el este (Lluís Pericot) y sal por la <b>3ª salida sur</b> (Pujada de la Creu de Palau). Ceda, carril interior, intermitente derecho al salir y máx. 30 km/h.';}
document.getElementById('vSim').onclick=startSim;
function stepSim(dt){
 const blink=(performance.now()%900)<480;
 for(const {l,sx} of indLamps)l.material.color.set(indicator===sx&&blink?0xffa500:0x442200);
 if(!SIM.on)return;
 for(const t of traffic){t.theta-=t.v/t.r*dt;
  const x=CX+Math.cos(t.theta)*t.r,z=CZ+Math.sin(t.theta)*t.r;
  t.g.position.set(x*S,groundY(x,z)+.004,z*S);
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

function closeCityCam(){ // cámara ciudad pegada al coche (~17 m), panorama visible
 const tx=P.x*S,tz=P.z*S,ty=groundY(P.x,P.z);
 controls.target.set(tx,ty,tz);
 camera.position.set(tx-.09,ty+.105,tz+.09);
 camera.lookAt(tx,ty,tz);}
closeCityCam();
init().catch(e=>{const b=document.getElementById('err');b.style.display='block';b.textContent='Error: '+e.message+' (sirve por http/GitHub Pages)';});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
let lastT=performance.now();
renderer.setAnimationLoop(()=>{const now=performance.now(),dt=Math.min(.05,(now-lastT)/1000);lastT=now;stepCar(dt);stepSim(dt);if(!driving&&!firstPerson)controls.update();renderer.render(scene,camera);});
