# Laterales frontales + anti-bloqueo v5.16 — 31-dic-2026

Samuel: «está genial, repara los laterales de la parte frontal para que
quede toda la carrocería uniforme o bien guapa» (marca verde sobre el
hombro de aleta) y «ese mensaje [La pestaña se ha bloqueado] me sale
mucho en los últimos deploy». Caché `citi-dgt-v5.16`.
Archivos: `main.js`, `index.html`, `sw.js`. Sin tocar datos, zonas,
paradas, señalización, mandos ni barras.

## Laterales frontales uniformes

- Causa del escalón: hombro de aleta en 3 cajas (0,94/0,88/0,80 m)
  contra el capó curvo de v5.15 y aleta baja plana a 0,80 m.
- Ahora una sola superficie continua por lado que sigue el perfil
  exacto del capó (mismos z/y/ancho): corona de aleta tipo Ferrari
  que nace a ras del junquillo de la puerta (x 0,905 m, cresta
  +4 cm sobre el borde del capó) y muere en el morro estrechándose
  (x 0,862 m), nervio oscuro continuo en línea con el de la puerta y
  flanco tras el paso de rueda con el borde superior en la misma
  caída hasta el frontal. Borde superior del paso de rueda delantero
  ajustado a la corona (0,905→0,795 m). Perfil: `lateral-frontal-v516.png`.
- Sin tocar capó, ojo/techo v5.15, ruedas, espejos ni colisión.

## Pestaña bloqueada: causa y optimización sin perder

Causa probable (presión GPU/memoria en Android): DPR 2 con
profundidad logarítmica + antialias (~4× píxeles, shader de fragmento
caro, sin early-z), `backdrop-filter: blur` sobre el WebGL a pantalla
completa en cada frame, render de escena completa para un espejo por
frame en primera persona y subidas de textura de canvas frecuentes
(cuadro 12,5/s, pantalla Profe 4/s incluso fuera de primera persona,
planta repintada aunque el panel estuviera minimizado, buffer de
lámparas de semáforo re-subido entero cada 200 ms).

- Resolución: techo DPR 1,5 en táctil (−44 % fragmentos vs 2, sigue
  nítido) y escalón adaptativo 1,5→1,25→1,0 si el frame medio pasa
  de 26 ms, con vuelta a subir si baja de 13 ms. Escritorio: 2.
- Blur CSS fuera en móvil (paneles translúcidos sin desenfoque, texto
  con sombra; en escritorio se queda).
- Espejos: escena para espejo cada 2 frames (cada espejo ~10 Hz a
  60 fps, siguen funcionales y movibles).
- Repintados: cuadro 80→120 ms; pantalla del coche solo en primera
  persona; planta solo si el panel Profe no está minimizado.
- Semáforos: colores preasignados, solo se reescriben/suben las
  lámparas que cambian de estado.
- Anisotropía de texturas 16→8 (señales igual de legibles).
- `data/grafo.json` (851 KB, no lo carga el runtime) fuera de la
  caché del service worker.
- Si el navegador pierde el contexto WebGL, mensaje claro en vez de
  pantalla muerta y recarga automática al restaurarse.
- La profundidad logarítmica se queda: la pintura la necesita.

## Auditoría antes de subir

- `node --check` OK (cazado y corregido un comentario que se comía
  `clusterLast=now` en el primer diff).
- Arranque completo simulado con datos reales (stubs THREE/DOM,
  móvil táctil DPR 2,75): init entero sin errores, zonas 12 con
  61/61 lugares, paradas A55/B94/C36, vertical 4.608 señales /
  108 códigos / 0 postes en calzada. DPR inicial 1,5 y escalón
  verificado con frames lentos simulados: 1,5→1,25→1,0.
  180 frames en primera persona = 450 renders (principal + overlay
  de espejos + espejo cada 2 frames; antes 540) y vuelta a ciudad OK.
- Diff revisado: solo carrocería frontal, rendimiento y caché.
- Sin captura visual aquí: el lateral y que ya no se bloquee la
  pestaña lo confirma Samuel en el móvil recargando dos veces. Si
  aun así se bloquea, el siguiente paso sería medir FPS en su móvil
  y bajar el techo a 1,25 o recortar espejos a demanda.
