# v5.18 — Aleta uniforme, calidad sin crash y pantalla legible — 31-dic-2026

Samuel (capturas v5.17): «solo falta esta partecita de aquí y queda
listo todo uniforme, la carrocería, lo que tengo señalado con verde»
(marca pequeña en la aleta frontal derecha sobre la rueda delantera),
«trabajar mejor un poco la calidad con este deploy» y «pantalla
computadora más legible cuando voy en primera persona».
Caché `citi-dgt-v5.18`. Archivos: `main.js`, `sw.js`.

## Partecita verde: aleta frontal sobre la rueda

- Causa: tres superficies solapadas sobre el paso de rueda con
  distinto x/y — corona de aleta (banda hasta ey-0,16), aleta
  extrudida con borde superior recto 0,905->0,795 y cara plana
  x=0,90, y flanco duplicado desde z=1,65 —: escalón visible.
- Ahora la corona baja en una sola superficie continua hasta el
  arco de la rueda (muestras extra sobre el arco, borde inferior
  siguiendo el torus del paso) y hasta el faldón tras él. La aleta
  extrudida queda retranqueada (cara a 0,88) con el borde superior
  en polilínea siguiendo la corona, y el flanco duplicado se retira.
  Sin tocar capó, ojo/techo, ruedas, espejos ni colisión.
  Perfil: `aleta-frontal-v518.png`.

## Calidad recuperada sin volver al crash

La v5.17 bajó DPR a 1,25 fijo, lienzos de panel y mipmaps fuera:
seguro, pero se notaba pixelado (captura de la señal de zona).
La causa del «¡Vaya!» era memoria acumulada, ya recortada por
distancia; se recupera calidad con red de seguridad:

- DPR adaptativo: arranca a 1,25 y sube a 1,5 solo si el frame va
  sobrado (<13,5 ms sostenido, tras ~4,5 s y con enfriamiento);
  si el frame se alarga (>26 ms) baja a 1,25/1,0 antes de arriesgar.
  Sin antialias en táctil (sigue fuera el framebuffer MSAA).
- Paneles grandes de dirección/zona: lienzo 512->640 (isleta
  512x352->640x440) y mipmaps de vuelta en paneles grandes, para
  letras que no tiemblen a distancia ni en ángulo. Genéricos como
  v5.17. Anisotropía 4->8.
- Texturas vivas medidas: 73, **36,7 MB** (objetivo <40 MB del
  análisis de crash; v5.17: 30,3 MB, antes del recorte >200 MB).

## Pantalla computadora más legible (primera persona)

- Lienzo 800x384 -> 960x461 y pantalla física 48x23 -> 50x23,5 cm
  (display 44,5x21 -> 46,5x21,8 cm), misma posición/inclinación:
  no tapa parabrisas ni retrovisores.
- Letra de filas de datos y lección sin el tope anterior
  (22/20 px a k=1 -> a k=1,2) y planta 42 % -> 40 % del ancho para
  dar aire a los datos. Mismos datos, mismos avisos parpadeantes.

## Auditoría antes de subir

- `node --check` OK. La auditoría cazó y se corrigió un corchete
  mal puesto en el ribbon nuevo antes de subir.
- Arranque completo simulado con datos reales (stubs THREE/DOM,
  táctil DPR 2,75): sin errores; vertical 4.608 señales / 108
  códigos / 3.111 postes, 0 postes y 0 caras en calzada; paradas
  A55/B94/C36; zonas 61/61; recorte 2.074/22.543 instancias y
  73 texturas vivas = 36,7 MB; DPR inicial 1,25.
- 180 frames en primera persona (450 renders con espejos/overlay)
  y vuelta a ciudad sin errores.
- Sin captura visual aquí: la aleta uniforme, la calidad y que la
  pantalla se lea lo confirma Samuel en el móvil recargando dos
  veces. Si volviera el «¡Vaya!», el siguiente paso es bajar el
  techo DPR a 1,25 fijo y medir FPS en su móvil.
