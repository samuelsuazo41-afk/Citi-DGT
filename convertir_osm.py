#!/usr/bin/env python3
"""Convierte extracto OSM (Overpass, out geom) a capas compactas para Ruls-dgt.
Origen local: centro de Girona. X este, Z sur, metros. Datos © OpenStreetMap, ODbL."""
import json, math, collections, sys
SRC=sys.argv[1] if len(sys.argv)>1 else '/tmp/girona-osm.json'
LAT0,LON0=41.9770,2.8200
KX=111320*math.cos(math.radians(LAT0)); KZ=110540
def P(g): return [round((g['lon']-LON0)*KX), round((LAT0-g['lat'])*KZ)]
def simp(pts,eps=3):
    if len(pts)<=2: return pts
    a,b=pts[0],pts[-1]; dx,dz=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dz) or 1
    d=[abs((p[0]-a[0])*dz-(p[1]-a[1])*dx)/L for p in pts]; i=max(range(len(pts)),key=lambda j:d[j])
    if d[i]<=eps: return [a,b]
    return simp(pts[:i+1],eps)[:-1]+simp(pts[i:],eps)
def dedup(pts):
    o=[]
    for p in pts:
        if not o or p!=o[-1]: o.append(p)
    return o
DRIVE={'motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'}
WIDTH={'motorway':22,'trunk':18,'primary':14,'secondary':12,'tertiary':10,'residential':7,'living_street':6,'service':5,'unclassified':7}
d=json.load(open(SRC)); roads=[]; buildings=[]; green=[]; water=[]; signals=[]
nodeways=collections.Counter(); waynodes={}
for e in d['elements']:
    t=e.get('tags',{})
    if e['type']=='node' and t.get('highway')=='traffic_signals': signals.append(P(e))
    if e['type']!='way' or 'geometry' not in e: continue
    pts=dedup([P(g) for g in e['geometry']])
    if t.get('highway') in DRIVE and len(pts)>1:
        ids=e.get('nodes',[]); waynodes[e['id']]=ids
        for n in ids: nodeways[n]+=1
        lanes=t.get('lanes'); 
        try: lanes=int(lanes)
        except: lanes=None
        ms=t.get('maxspeed','')
        try: ms=int(''.join(c for c in ms if c.isdigit()))
        except: ms=None
        roads.append({'id':e['id'],'c':t['highway'],'n':t.get('name',''),'w':WIDTH.get(t['highway'].replace('_link',''),8),
          'oneway':1 if t.get('oneway') in ('yes','1','true') else (-1 if t.get('oneway')=='-1' else 0),
          'lanes':lanes,'maxspeed':ms,'roundabout':1 if t.get('junction')=='roundabout' else 0,
          'bridge':1 if t.get('bridge') not in (None,'no') else 0,'pts':simp(pts,2.5),'nodes':ids})
    elif 'building' in t and len(pts)>3:
        if pts[0]==pts[-1]: pts=pts[:-1]
        s=simp(pts,1.5)
        if len(s)>=3: pts=s
        if len(pts)>=3:
            lv=t.get('building:levels'); h=t.get('height')
            try: h=float(str(h).split()[0])
            except:
                try: h=float(lv)*3.1
                except: h=10
            buildings.append({'pts':pts,'h':round(max(4,min(h,45)))})
    elif t.get('natural')=='water' or t.get('waterway') in ('river','canal','stream'):
        if len(pts)>2: water.append({'pts':simp(pts,4),'line':0 if pts[0]==pts[-1] else 1})
    elif t.get('natural') in ('wood','scrub') or t.get('leisure') in ('park','pitch','stadium','dog_park'):
        if len(pts)>3: green.append({'pts':simp(pts,4),'k':t.get('leisure') or t.get('natural')})
# Grafo: nodos = extremos y cruces (nodo OSM compartido por >1 vía o repetido); aristas entre cruces
junction={n for n,c in nodeways.items() if c>1}
coords={}
for r in roads:
    for nid,pt in zip(r['nodes'],[P(g) for g in []]): pass
# coordenadas desde geometría original por id de nodo
for e in d['elements']:
    if e['type']=='way' and 'geometry' in e and 'nodes' in e:
        for nid,g in zip(e['nodes'],e['geometry']): coords[nid]=P(g)
edges=[]; used=set()
for r in roads:
    ids=r['nodes']; start=0
    for i in range(1,len(ids)):
        if ids[i] in junction or i==len(ids)-1:
            seg=ids[start:i+1]
            if len(seg)>1:
                pts=[coords[n] for n in seg]; length=sum(math.hypot(pts[j+1][0]-pts[j][0],pts[j+1][1]-pts[j][1]) for j in range(len(pts)-1))
                edges.append({'from':seg[0],'to':seg[-1],'way':r['id'],'name':r['n'],'class':r['c'],'oneway':r['oneway'],
                  'lanes':r['lanes'],'maxspeed':r['maxspeed'],'roundabout':r['roundabout'],'length_m':round(length),'pts':simp(pts,2.5)})
                used.update((seg[0],seg[-1]))
            start=i
for r in roads: r.pop('nodes')
nodes=[{'id':n,'x':coords[n][0],'z':coords[n][1]} for n in used if n in coords]
out={'meta':{'nombre':'Girona piloto 3 km','bbox_lat_lon':[41.963,2.800,41.991,2.840],'origen':[LAT0,LON0],
 'fuente':'© OpenStreetMap contributors, ODbL 1.0, vía Overpass API','extraido':d.get('osm3s',{}).get('timestamp_osm_base')},
 'roads':roads,'buildings':buildings,'green':green,'water':water,'signals':signals}
graph={'meta':out['meta'],'nodes':nodes,'edges':edges}
import os
base=os.path.join(os.path.dirname(__file__),'data'); os.makedirs(base,exist_ok=True)
json.dump(out,open(base+'/girona.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(graph,open(base+'/grafo.json','w'),ensure_ascii=False,separators=(',',':'))
print({k:len(v) for k,v in out.items() if isinstance(v,list)},'nodes',len(nodes),'edges',len(edges))
print('oneway',sum(1 for e in edges if e['oneway']),'roundabout edges',sum(1 for e in edges if e['roundabout']),'maxspeed',sum(1 for e in edges if e['maxspeed']))
