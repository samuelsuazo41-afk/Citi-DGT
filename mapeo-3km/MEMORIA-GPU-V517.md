# v5.17 — Memoria GPU / crash «¡Vaya!» — 31-dic-2026

Samuel preguntó cómo solucionar la memoria GPU tras el análisis
`ANALISIS-CRASH-VAYA-2026-12-31.md`. Deploy de rendimiento sin
perder ciudad, señales ni espejos.

## Qué cambió (main.js + sw.js, caché `citi-dgt-v5.17`)

1. **Modo seguro móvil**: sin antialias en táctil (framebuffer MSAA
   fuera), techo DPR 1,25 que solo baja (1,25→1,0) y nunca vuelve a
   subir reasignando framebuffer; escalón evaluado cada 45 frames.
   Anisotropía 4 en táctil. Profundidad logarítmica conservada (la
   pintura la necesita); far por modo: 900 m en primera persona,
   máx. 7 km en planta (antes 30 km), espejos 600 m (antes 6 km),
   niebla 2,5–6,5 km.
2. **Paneles con nombre más ligeros**: lienzo grande 800→512 px,
   genérico 480→320, isleta 800×550→512×352, pictogramas 384→256,
   límite 288→192; paneles extra sin mipmaps. Mismo tamaño físico y
   mismas letras, menos memoria por textura (~-60 %).
3. **Recorte por distancia**: los InstancedMesh de vertical,
   semáforos (salvo lámparas, cuyo índice usa stepSignals) y
   señalización/aparcados se compactan a ~420 m del coche en
   ciudad/conducir/primera persona y según zoom en planta/isométrica
   (al alejar vuelve toda la ciudad). Se actualiza al moverse >35 m.
4. **Texturas solo en radio útil**: la textura de un panel fuera de
   radio se libera de GPU (`dispose`) y se resube al entrar; el
   lienzo CPU se conserva. Así no se acumulan cientos de MB al
   recorrer Girona.

## Auditoría (arranque completo simulado, datos reales, táctil)

- Sin errores; 4.608 señales / 108 códigos / 3.111 postes,
  0 postes y 0 caras en calzada; paradas A55/B94/C36 y zonas
  61/61 intactas.
- Recorte medido en el arranque: **2.074 de 22.543 instancias**
  procesadas (992 mallas instanciadas, radio 420 m).
- Texturas vivas estimadas: **73 texturas, 30,3 MB** (objetivo del
  análisis: <40 MB; antes, cientos de MB potenciales).
- Renderer táctil: antialias off, DPR 1,25.
- 120 frames extra sin errores.

Sin captura visual aquí: que ya no salga el «¡Vaya!» y que las
letras se sigan leyendo lo confirma Samuel en el móvil (recargar
dos veces, prueba de ~10 min primera persona + ciudad). Si aún
cayera, siguiente paso: contador FPS/DPR en pantalla y prueba
instalada como PWA / cerrar otras pestañas.
