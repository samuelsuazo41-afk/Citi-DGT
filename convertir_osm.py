#!/usr/bin/env python3
"""Convierte un extracto OSM (Overpass, `out geom`) a las capas de Citi-DGT.

Reproducible y sin pérdida de capas: regenera `data/girona.json` y
`data/grafo.json` con el mismo esquema que consume `main.js`
(roads con lf/lb/lane_w/w_old/conf/turn, signs, green con huella,
water, signals, buildings) y añade, sin romper compatibilidad,
anchos/aceras/carril bici-bus/parking/restricciones de giro cuando
OSM los trae. Lo no etiquetado se infiere y queda marcado `inferido`;
nunca se presenta como dato real.

Uso:
  python3 convertir_osm.py --query          # consulta Overpass exacta
  python3 convertir_osm.py extracto.json    # escribe data/*.json
  python3 convertir_osm.py extracto.json --out-dir /tmp/salida
  python3 convertir_osm.py --check data/girona.json data/grafo.json

Origen local: centro de Girona. X este, Z sur, metros.
Datos © OpenStreetMap contributors, ODbL 1.0.
"""
import argparse, collections, json, math, os, sys

LAT0, LON0 = 41.9770, 2.8200
BBOX = [41.963, 2.800, 41.991, 2.840]  # sur, oeste, norte, este
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110540

QUERY = """[out:json][timeout:180];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]({s},{w},{n},{e});
  way["building"]({s},{w},{n},{e});
  way["natural"~"^(water|wood|scrub)$"]({s},{w},{n},{e});
  way["waterway"~"^(river|canal|stream)$"]({s},{w},{n},{e});
  way["leisure"~"^(park|pitch|stadium|dog_park)$"]({s},{w},{n},{e});
  relation["type"="multipolygon"]["natural"~"^(water|wood|scrub)$"]({s},{w},{n},{e});
  relation["type"="multipolygon"]["leisure"~"^(park|pitch|stadium|dog_park)$"]({s},{w},{n},{e});
  relation["type"="restriction"]({s},{w},{n},{e});
  node["highway"~"^(traffic_signals|stop|give_way|crossing|bus_stop)$"]({s},{w},{n},{e});
  node["traffic_sign"]({s},{w},{n},{e});
  node["public_transport"~"^(platform|stop_position|station)$"]({s},{w},{n},{e});
  way["public_transport"="platform"]({s},{w},{n},{e});
  relation["type"="route"]["route"~"^(bus|trolleybus)$"]({s},{w},{n},{e});
  relation["type"="public_transport"]["public_transport"="stop_area"]({s},{w},{n},{e});
  nwr["amenity"~"^(school|kindergarten|college|university|hospital|clinic|doctors|pharmacy|marketplace|bus_station|townhall|library|theatre|cinema|place_of_worship)$"]({s},{w},{n},{e});
  nwr["shop"]({s},{w},{n},{e});
  nwr["leisure"~"^(sports_centre|stadium|park)$"]({s},{w},{n},{e});
  nwr["tourism"~"^(museum|attraction|hotel)$"]({s},{w},{n},{e});
  nwr["healthcare"]({s},{w},{n},{e});
  node["railway"="station"]({s},{w},{n},{e});
);
out geom;""".format(s=BBOX[0], w=BBOX[1], n=BBOX[2], e=BBOX[3])

DRIVE = {'motorway','trunk','primary','secondary','tertiary','unclassified',
         'residential','living_street','service','motorway_link','trunk_link',
         'primary_link','secondary_link','tertiary_link'}
WIDTH = {'motorway':22,'trunk':18,'primary':14,'secondary':12,'tertiary':10,
         'residential':7,'living_street':6,'service':5,'unclassified':7}
LANE_W = {'motorway':3.5,'trunk':3.5,'primary':3.25,'secondary':3.25,
          'tertiary':3.0,'residential':3.0,'living_street':2.8,
          'service':2.8,'unclassified':3.0}
SIGN_KINDS = {'traffic_signals','stop','give_way','crossing','bus_stop'}


def P(g):
    return [round((g['lon'] - LON0) * KX), round((LAT0 - g['lat']) * KZ)]


def simp(pts, eps=3):
    if len(pts) <= 2:
        return pts
    a, b = pts[0], pts[-1]
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dz) or 1
    d = [abs((p[0]-a[0])*dz - (p[1]-a[1])*dx) / L for p in pts]
    i = max(range(len(pts)), key=lambda j: d[j])
    if d[i] <= eps:
        return [a, b]
    return simp(pts[:i+1], eps)[:-1] + simp(pts[i:], eps)


def dedup(pts):
    out = []
    for p in pts:
        if not out or p != out[-1]:
            out.append(p)
    return out


def to_int(v):
    try:
        return int(float(str(v).split(';')[0]))
    except Exception:
        return None


def to_float(v):
    try:
        return float(str(v).split()[0].replace(',', '.'))
    except Exception:
        return None


def maxspeed(t):
    raw = t.get('maxspeed') or t.get('maxspeed:forward') or t.get('maxspeed:backward')
    if not raw:
        return None
    digits = ''.join(c for c in str(raw) if c.isdigit())
    return int(digits) if digits else None


def lane_split(t):
    """(lf, lb, conf): carriles por sentido. OSM manda; si falta, inferido.

    Reglas de inferencia (marcadas, nunca dato real): sentido único = 1
    carril en su sentido (2 en secundaria/terciaria ancha se deja en 1
    salvo etiqueta); doble sentido = 1+1. `lanes` total sin reparto:
    mitad y mitad, el impar al sentido de la vía.
    """
    oneway = 1 if t.get('oneway') in ('yes','1','true') else (-1 if t.get('oneway') == '-1' else 0)
    if t.get('junction') == 'roundabout':
        oneway = 1  # circulación antihoraria impuesta en glorieta
    lf = to_int(t.get('lanes:forward'))
    lb = to_int(t.get('lanes:backward'))
    total = to_int(t.get('lanes'))
    if lf is not None or lb is not None:
        lf = lf or 0; lb = lb or 0
        return lf, lb, 'osm', oneway
    if total:
        if oneway == 1:
            return total, 0, 'osm', oneway
        if oneway == -1:
            return 0, total, 'osm', oneway
        return (total + 1) // 2, total // 2, 'osm', oneway
    if oneway == 1:
        return 1, 0, 'inferido', oneway
    if oneway == -1:
        return 0, 1, 'inferido', oneway
    return 1, 1, 'inferido', oneway


def is_shared(oneway, lf, lb):
    """Un carril, doble sentido (lanes=1 sin oneway): legal en ambos
    sentidos compartiendo carril. No es 1+1 ni sentido único."""
    return 1 if (not oneway and lf + lb == 1) else 0


def legal_lanes(road, forward):
    if road.get('shared'):
        return 1
    return road.get('lf', 0) if forward else road.get('lb', 0)


def stop_meta(e):
    t = e.get('tags', {})
    keep = {}
    for src, dst in [('name','name'),('ref','ref'),('route_ref','route_ref'),
                     ('shelter','shelter'),('bench','bench'),
                     ('operator','operator'),('network','network'),
                     ('wheelchair','wheelchair'),('covered','covered'),
                     ('lit','lit')]:
        if t.get(src):
            keep[dst] = t[src]
    return keep


def extra_tags(t):
    """Capas que antes se perdían al re-extraer; solo si OSM las trae."""
    keep = {}
    for src, dst in [('width','width_m'), ('sidewalk','sidewalk'),
                     ('sidewalk:both','sidewalk'), ('cycleway','cycleway'),
                     ('cycleway:both','cycleway'), ('busway','busway'),
                     ('lanes:bus','lanes_bus'), ('parking:lane:both','parking'),
                     ('parking:lane:right','parking'), ('surface','surface'),
                     ('access','access'), ('maxspeed:conditional','maxspeed_cond'),
                     ('traffic_sign','traffic_sign')]:
        if src in t and dst not in keep:
            keep[dst] = to_float(t[src]) if dst == 'width_m' else t[src]
    return keep


def convert(src):
    d = json.load(open(src))
    roads, buildings, green, water, signals, signs, restrictions = [], [], [], [], [], [], []
    paradas, rutas_bus, platform_ways, pois = [], [], [], []
    nodeways = collections.Counter(); coords = {}

    for e in d['elements']:
        t = e.get('tags', {})
        if e['type'] == 'node':
            kind = t.get('highway')
            if kind in SIGN_KINDS:
                x, z = P(e)
                sg = {'k': kind, 'x': x, 'z': z}
                if kind == 'bus_stop':
                    sg.update(stop_meta(e)); sg['osm_id'] = e['id']
                    paradas.append({'osm_id': e['id'], 'x': x, 'z': z,
                                    'kind': 'bus_stop', **stop_meta(e)})
                signs.append(sg)
                if kind == 'traffic_signals':
                    signals.append([x, z])
            elif t.get('public_transport') in ('platform', 'stop_position', 'station'):
                x, z = P(e)
                paradas.append({'osm_id': e['id'], 'x': x, 'z': z,
                                'kind': t['public_transport'],
                                **stop_meta(e)})
                if t.get('public_transport') == 'stop_position' and t.get('bus') == 'yes':
                    signs.append({'k': 'bus_stop', 'x': x, 'z': z,
                                  'osm_id': e['id'], **stop_meta(e)})
            elif t.get('traffic_sign'):
                x, z = P(e)
                signs.append({'k': 'traffic_sign', 'x': x, 'z': z,
                              'sign': t['traffic_sign']})
            # POI de vida (v5.14): escuelas/salud/comercio/ocio para
            # fusionar con la capa curada data/zonas.json en runtime.
            poi_k = (t.get('amenity') or t.get('healthcare') or
                     t.get('leisure') or t.get('tourism') or
                     ('station' if t.get('railway') == 'station' else None) or
                     ('shop' if t.get('shop') else None))
            if poi_k and t.get('name'):
                x, z = P(e)
                pois.append({'osm_id': e['id'], 'x': x, 'z': z, 'k': poi_k,
                             'name': t['name']})
            continue
        if e['type'] == 'relation':
            if t.get('type') == 'route' and t.get('route') in ('bus', 'trolleybus'):
                stops = []
                for m in e.get('members', []):
                    if m.get('role') in ('platform', 'stop', 'stop_entry_only',
                                         'stop_exit_only', 'platform_entry_only',
                                         'platform_exit_only'):
                        stops.append({'type': m.get('type'), 'ref': m.get('ref'),
                                      'role': m.get('role')})
                rutas_bus.append({'osm_id': e['id'], 'ref': t.get('ref', ''),
                                  'name': t.get('name', ''),
                                  'operator': t.get('operator', ''),
                                  'network': t.get('network', ''),
                                  'from': t.get('from', ''), 'to': t.get('to', ''),
                                  'colour': t.get('colour', ''), 'stops': stops})
                continue
            if t.get('type') == 'restriction':
                restrictions.append({
                    'restriction': t.get('restriction') or t.get('restriction:conditional'),
                    'members': [{'type': m.get('type'), 'ref': m.get('ref'),
                                 'role': m.get('role')} for m in e.get('members', [])]})
            # Multipolígonos verde/agua: huella exterior de cada miembro way.
            for m in e.get('members', []):
                if m.get('type') != 'way' or 'geometry' not in m:
                    continue
                pts = dedup([P(g) for g in m['geometry']])
                if len(pts) < 3:
                    continue
                if t.get('natural') == 'water':
                    water.append({'pts': simp(pts, 4), 'line': 0})
                elif t.get('natural') in ('wood','scrub') or t.get('leisure'):
                    green.append({'pts': simp(pts, 4),
                                  'k': t.get('leisure') or t.get('natural')})
            continue
        if e['type'] != 'way' or 'geometry' not in e:
            continue
        pts = dedup([P(g) for g in e['geometry']])
        poi_k = (t.get('amenity') or t.get('healthcare') or
                 t.get('leisure') or t.get('tourism') or
                 ('shop' if t.get('shop') else None))
        if poi_k and t.get('name') and pts:
            pois.append({'osm_id': e['id'],
                         'x': round(sum(q[0] for q in pts) / len(pts)),
                         'z': round(sum(q[1] for q in pts) / len(pts)),
                         'k': poi_k, 'name': t['name']})
        if t.get('public_transport') == 'platform':
            platform_ways.append({'osm_id': e['id'], 'pts': pts,
                                  **stop_meta(e)})
        elif t.get('highway') in DRIVE and len(pts) > 1:
            ids = e.get('nodes', [])
            for n in ids:
                nodeways[n] += 1
            for nid, g in zip(ids, e['geometry']):
                coords[nid] = P(g)
            cls = t['highway']
            lf, lb, conf, oneway = lane_split(t)
            lane_w = LANE_W.get(cls.replace('_link', ''), 3.0)
            if (lf + lb) >= 3 and lane_w < 3.25 and cls.replace('_link','') in ('secondary','tertiary','residential'):
                lane_w = 3.25
            w_old = WIDTH.get(cls.replace('_link', ''), 8)
            # Ensanchar solo donde los carriles no caben (estándar v1.1).
            w = max(w_old, round((lf + lb) * lane_w + 0.5, 1)) if (lf + lb) * lane_w > w_old else w_old
            road = {'id': e['id'], 'c': cls, 'n': t.get('name', ''), 'w': w,
                    'oneway': oneway, 'lanes': to_int(t.get('lanes')),
                    'maxspeed': maxspeed(t),
                    'roundabout': 1 if t.get('junction') == 'roundabout' else 0,
                    'bridge': 1 if t.get('bridge') not in (None, 'no') else 0,
                    'pts': simp(pts, 2.5), 'lf': lf, 'lb': lb,
                    'lane_w': lane_w, 'w_old': w_old, 'conf': conf,
                    'shared': is_shared(oneway, lf, lb),
                    'turn': t.get('turn:lanes') or t.get('turn:lanes:forward')}
            road.update(extra_tags(t))
            road['_nodes'] = ids
            roads.append(road)
        elif 'building' in t and len(pts) > 3:
            if pts[0] == pts[-1]:
                pts = pts[:-1]
            s = simp(pts, 1.5)
            if len(s) >= 3:
                pts = s
            if len(pts) >= 3:
                h = to_float(t.get('height'))
                if h is None:
                    lv = to_float(t.get('building:levels'))
                    h = lv * 3.1 if lv else 10
                buildings.append({'pts': pts, 'h': round(max(4, min(h, 45)))})
        elif t.get('natural') == 'water' or t.get('waterway') in ('river','canal','stream'):
            if len(pts) > 2:
                water.append({'pts': simp(pts, 4),
                              'line': 0 if pts[0] == pts[-1] else 1})
        elif t.get('natural') in ('wood','scrub') or t.get('leisure') in ('park','pitch','stadium','dog_park'):
            # Huella completa: antes el verde quedaba como punto duplicado.
            if len(pts) > 3:
                if pts[0] == pts[-1]:
                    pts = pts[:-1]
                green.append({'pts': simp(pts, 4),
                              'k': t.get('leisure') or t.get('natural')})

    # Señales pegadas a nodos de vía (stop/ceda/paso dentro de la way):
    # Overpass las trae como nodos sueltos y ya entraron arriba; se
    # deduplican por tipo y posición para no duplicar postes.
    seen = set(); signs_dedup = []
    for sg in signs:
        k = (sg['k'], sg['x'], sg['z'])
        if k not in seen:
            seen.add(k); signs_dedup.append(sg)
    signs = signs_dedup
    # Líneas por parada desde las relaciones route=bus (dato OSM, no
    # inferido): miembro platform/stop -> ref de la ruta.
    lines_by_stop = collections.defaultdict(list)
    for ruta in rutas_bus:
        label = ruta['ref'] or ruta['name']
        if not label:
            continue
        for m in ruta['stops']:
            if label not in lines_by_stop[m['ref']]:
                lines_by_stop[m['ref']].append(label)
    for par in paradas:
        lines = list(lines_by_stop.get(par['osm_id'], []))
        for ref in str(par.get('route_ref', '')).replace(';', ',').split(','):
            ref = ref.strip()
            if ref and ref not in lines:
                lines.append(ref)
        par['lines'] = sorted(lines, key=lambda v: (len(v), v))
    # La misma parada física suele ser bus_stop + platform/stop_position:
    # se fusionan nombre/líneas/marquesina del gemelo cercano (<=35 m,
    # mismo ref o nombre) sin crear una parada nueva.
    for par in paradas:
        if par['kind'] != 'bus_stop':
            continue
        for other in paradas:
            if other is par or other['kind'] == 'bus_stop':
                continue
            if math.hypot(other['x']-par['x'], other['z']-par['z']) > 35:
                continue
            if not ((par.get('ref') and par.get('ref') == other.get('ref')) or
                    (par.get('name') and par.get('name') == other.get('name'))):
                continue
            for field in ('name', 'shelter', 'bench', 'operator', 'network'):
                if not par.get(field) and other.get(field):
                    par[field] = other[field]
            for line in other.get('lines', []):
                if line not in par['lines']:
                    par['lines'].append(line)
        par['lines'] = sorted(par['lines'], key=lambda v: (len(v), v))
    signals = sorted({tuple(s) for s in signals})
    signals = [list(s) for s in signals]

    # Grafo: nodos = extremos y cruces (nodo OSM compartido por >1 vía).
    junction = {n for n, c in nodeways.items() if c > 1}
    edges, used = [], set()
    for r in roads:
        ids = r.pop('_nodes'); start = 0
        for i in range(1, len(ids)):
            if ids[i] in junction or i == len(ids) - 1:
                seg = ids[start:i+1]
                if len(seg) > 1 and all(n in coords for n in seg):
                    pts = [coords[n] for n in seg]
                    length = sum(math.hypot(pts[j+1][0]-pts[j][0],
                                            pts[j+1][1]-pts[j][1])
                                 for j in range(len(pts)-1))
                    edges.append({'from': seg[0], 'to': seg[-1], 'way': r['id'],
                                  'name': r['n'], 'class': r['c'],
                                  'oneway': r['oneway'], 'lanes': r['lanes'],
                                  'maxspeed': r['maxspeed'],
                                  'roundabout': r['roundabout'],
                                  'length_m': round(length),
                                  'pts': simp(pts, 2.5),
                                  'lf': r['lf'], 'lb': r['lb'],
                                  'lane_w': r['lane_w'], 'w': r['w'],
                                  'conf': r['conf'], 'turn': r['turn'],
                                  'shared': r.get('shared', 0),
                                  'legal_forward': legal_lanes(r, True),
                                  'legal_backward': legal_lanes(r, False)})
                    used.update((seg[0], seg[-1]))
                start = i
    nodes = [{'id': n, 'x': coords[n][0], 'z': coords[n][1]}
             for n in used if n in coords]

    meta = {'nombre': 'Girona piloto 3 km', 'bbox_lat_lon': BBOX,
            'origen': [LAT0, LON0],
            'fuente': '© OpenStreetMap contributors, ODbL 1.0, vía Overpass API',
            'extraido': d.get('osm3s', {}).get('timestamp_osm_base'),
            'estandar': {'coche_m': [4.5, 1.8], 'carril_m': '2.8-3.25',
                         'ensanchado_km': None},
            'conversor': 'convertir_osm.py v3 (lf/lb/conf/turn/signs/huella verde/POI vida)'}
    ensanchado = 0.0
    for r in roads:
        if r['w'] > r['w_old']:
            ensanchado += sum(math.hypot(b[0]-a[0], b[1]-a[1])
                              for a, b in zip(r['pts'], r['pts'][1:]))
    meta['estandar']['ensanchado_km'] = round(ensanchado / 1000, 2)
    out = {'meta': meta, 'roads': roads, 'buildings': buildings,
           'green': green, 'water': water, 'signals': signals, 'signs': signs, 'pois': pois,
           'paradas': {'meta': meta, 'paradas': paradas,
                       'platform_ways': platform_ways, 'rutas': rutas_bus}}
    graph = {'meta': meta, 'nodes': nodes, 'edges': edges,
             'restrictions': restrictions}
    return out, graph


def check(girona_path, grafo_path):
    """Paridad de esquema: lo que main.js necesita, capa a capa."""
    g = json.load(open(girona_path)); gr = json.load(open(grafo_path))
    problems = []
    for key in ('meta','roads','buildings','green','water','signals','signs'):
        if key not in g:
            problems.append(f'girona.json sin {key}')
    for key in ('meta','nodes','edges'):
        if key not in gr:
            problems.append(f'grafo.json sin {key}')
    if problems:
        return problems
    for i, r in enumerate(g['roads']):
        for f in ('id','c','n','w','oneway','lanes','maxspeed','roundabout',
                  'bridge','pts','lf','lb','lane_w','w_old','conf','turn'):
            if f not in r:
                problems.append(f'roads[{i}] sin {f}'); break
        if r.get('conf') not in ('osm','inferido'):
            problems.append(f'roads[{i}] conf inválida'); break
    kinds = collections.Counter(s['k'] for s in g['signs'])
    for k in ('crossing','bus_stop','traffic_signals','give_way','stop'):
        if not kinds.get(k):
            problems.append(f'signs sin {k}')
    huella = sum(1 for x in g['green'] if len(x['pts']) >= 3)
    print({'roads': len(g['roads']), 'buildings': len(g['buildings']),
           'green': len(g['green']), 'green_con_huella': huella,
           'water': len(g['water']), 'signals': len(g['signals']),
           'signs': dict(kinds),
           'conf': dict(collections.Counter(r['conf'] for r in g['roads'])),
           'turn': sum(1 for r in g['roads'] if r.get('turn')),
           'nodes': len(gr['nodes']), 'edges': len(gr['edges']),
           'restrictions': len(gr.get('restrictions', [])),
           'shared': sum(1 for r in g['roads'] if r.get('shared') or (not r.get('oneway') and r.get('lf',0)+r.get('lb',0)==1)),
           'paradas': len(g.get('paradas', {}).get('paradas', [])),
           'rutas_bus': len(g.get('paradas', {}).get('rutas', [])),
           'pois': len(g.get('pois', []))})
    return problems


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('src', nargs='?', help='extracto Overpass JSON')
    ap.add_argument('--out-dir', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'))
    ap.add_argument('--query', action='store_true', help='imprime la consulta Overpass y sale')
    ap.add_argument('--check', nargs=2, metavar=('GIRONA', 'GRAFO'),
                    help='verifica paridad de esquema y sale')
    a = ap.parse_args()
    if a.query:
        print(QUERY); return
    if a.check:
        problems = check(a.check[0], a.check[1])
        if problems:
            print('PROBLEMAS:', problems); sys.exit(1)
        print('OK: esquema completo, ninguna capa perdida'); return
    if not a.src:
        ap.error('falta el extracto OSM (o usa --query / --check)')
    out, graph = convert(a.src)
    os.makedirs(a.out_dir, exist_ok=True)
    json.dump(out, open(os.path.join(a.out_dir, 'girona.json'), 'w'),
              ensure_ascii=False, separators=(',', ':'))
    json.dump(graph, open(os.path.join(a.out_dir, 'grafo.json'), 'w'),
              ensure_ascii=False, separators=(',', ':'))
    json.dump(out.get('paradas', {}),
              open(os.path.join(a.out_dir, 'paradas.json'), 'w'),
              ensure_ascii=False, separators=(',', ':'))
    print({k: len(v) for k, v in out.items() if isinstance(v, list)},
          'nodes', len(graph['nodes']), 'edges', len(graph['edges']),
          'restrictions', len(graph['restrictions']))
    problems = check(os.path.join(a.out_dir, 'girona.json'),
                     os.path.join(a.out_dir, 'grafo.json'))
    if problems:
        print('PROBLEMAS:', problems); sys.exit(1)


if __name__ == '__main__':
    main()
