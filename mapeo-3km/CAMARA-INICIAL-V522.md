# Citi-DGT v5.22 — Encuadre inicial tras la intro

Samuel (1-ene-2027, capturas tras cargar): al cargar, el coche
aparece abajo/descentrado y tiene que ir alejando/minimizando a
mano hasta quedar donde está el coche. Ahora que hay pantalla de
carga/intro (v5.20), pide que al cargar ya esté en esa posición,
sin tener que minimizar un poco.

## Causa

`closeCityCam()` se llamaba **antes** de `init()`, con
`relief = null`. En ese momento `surfaceY()` devuelve cota ~0,
así que el objetivo de la cámara quedaba bajo la calzada real:
en el punto de arranque P=(-64, 211) la cota real es 80,5 m
(mínimo del relieve 62,0 m), es decir 8,32 m visuales sobre cero
con la exageración x0,45 — el objetivo nacía ~7,9 m bajo la
calle. Como el coche está parado, el seguimiento de modo ciudad
(solo actúa con |v| > 0,1) nunca corregía el encuadre: de ahí
las capturas con solo cielo, la calle arriba o el coche fuera
de cuadro hasta alejar a mano.

## Qué cambia (solo encuadre inicial)

1. `closeCityCam(scale = 1)`: mismo encuadre de siempre,
   parametrizado por escala. Botón Modo ciudad y simulacro
   Creu de Palau conservan la distancia cercana (~17 m).
2. Al terminar `init()`, antes de los frames de estabilización
   y de desbloquear la intro, `closeCityCam(2.2)`: reencuadre
   con la cota real ya cargada, ya alejado (~36 m, cámara a
   ~23 m sobre la calzada, mismo ángulo diagonal) y centrado
   en el coche — el encuadre que Samuel buscaba a mano.
3. Caché `citi-dgt-v5.22` y nota v5.22 en el texto info.

Sin tocar: coche perfecto, intro v5.20, calidad v5.21 (DPR 2),
ciudad, señalización, Profe, mandos ni barras.

## Auditoría

- `node --check main.js` y `sw.js` OK; JSON de `data/` parsean.
- Geometría con datos reales: cota de arranque 80,5 m,
  objetivo anterior ~7,9 m bajo la calzada; nuevo objetivo =
  `surfaceY(P)` real, distancia cámara-coche 36,3 m.
- Diff limitado a `closeCityCam`, la llamada tras `init()`,
  texto info y caché. HTTP local 200 sirviendo index/main/sw
  con la caché v5.22.
- Sin captura visual aquí: que al desbloquear la intro el coche
  ya salga centrado y alejado lo confirma Samuel en el móvil
  (recargar dos veces). Si lo quiere más cerca o más lejos, es
  un solo número (escala 2,2).
