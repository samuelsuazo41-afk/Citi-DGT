# Citi-DGT — Girona real 3 km

Simulador de conducción DGT sobre la ciudad real de Girona. Piloto de 3 km:
centro, Eixample, Montilivi y Palau al sur, Montjuïc al noroeste, ríos Onyar/Ter/Güell.
Repo separada de Ruls-dgt (Diamond City), que queda como estaba.

## Probar
GitHub Pages (rama `main`, raíz): https://samuelsuazo41-afk.github.io/Citi-DGT/
(activar Pages en Settings → Pages si aún no está activado).

Visor low poly por capas: terreno/relieve, ríos, verde, calles, edificios y semáforos.
Se prueba por http(s); `fetch` no funciona abriendo el archivo local.

## Estructura
- `index.html` + `main.js` — visor Three.js (1 unidad = 100 m, X este, Z sur).
- `data/girona.json` — 2.210 tramos de calle conducible, 1.948 edificios con altura,
  178 zonas verdes, 72 de agua, 128 semáforos (≈117 KB gzip).
- `data/grafo.json` — grafo limpio: 2.426 nodos y 3.144 aristas con sentido único
  (1.591), carriles, velocidad máxima, glorietas y longitud.
- `data/relieve.json` — rejilla de cotas SRTM 25×25 (62–178 m).
- `manifest.json` + `sw.js` — PWA básica, caché `citi-dgt-v1.0` (sin iconos todavía).
- `convertir_osm.py` — regenera los datos desde el extracto OSM (consulta en el script).

## Fuentes y licencia
- Calles, edificios, agua, verde y semáforos: **© OpenStreetMap contributors, ODbL 1.0**,
  vía Overpass API (extraído 2026-12-26). Atribución visible en el visor; si se publica
  el simulador hay que mantenerla y compartir derivados de la base de datos bajo ODbL.
- Relieve: SRTM 30 m vía OpenTopoData, rejilla 25×25, exageración visual ×0,45.

## Límites honestos
- Es maqueta visual + grafo base, **no simulador jugable todavía**: sin coche, tráfico
  ni puntuación DGT.
- Alturas de edificio: solo 35 llevan dato ≥15 m en OSM; el resto usa 10 m por defecto.
- Sentidos/carriles/velocidades vienen de OSM y pueden tener errores: validar por zona
  antes de puntuar un simulacro.
- Relieve grueso (paso ~130 m); faltan aceras, cebras y señalización vertical.

## Siguiente paso
Probar en el móvil (rendimiento y parecido) y limpiar a mano una zona-simulacro pequeña
(glorieta de Montilivi o cruce del Eixample) sobre el grafo con veredicto DGT,
antes de ampliar por teselas hacia los 8 km.
