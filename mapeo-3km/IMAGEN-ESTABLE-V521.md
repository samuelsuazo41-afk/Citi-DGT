# Citi-DGT v5.21 — Imagen más estable

Samuel (1-ene-2027, tras probar v5.20): «perfecto. Ahora seguir
estabilizando un poco más el mundo. Necesito una mejor imagen más
estable. Trabaja en esto» (capturas: intro 74 % y primera persona).

## Diagnóstico

La intro v5.20 funciona. En primera persona a DPR 1,75 (v5.19) la
imagen aún se ve dentada en su captura: bordes de calle, líneas y
edificios lejanos. La «calidad increíble» anterior era DPR 2 +
antialias; lo que la rompió no fue el DPR sino la memoria de
texturas acumulada (crash «¡Vaya!»), ya capada por distancia desde
v5.17 (~37 MB de texturas vivas medidos). Además el escalón de
emergencia v5.19 bajaba a 1,25 si el frame se sostenía >34 ms:
ir a ~30 fps estables podía acabar en imagen pixelada.

## Qué cambia (solo calidad; coche/ciudad/Profe intactos)

1. **DPR 2 fijo también en móvil**, con antialias, desde el arranque:
   la calidad original, sin dentado de 1,75 en primera persona.
   Framebuffer MSAA estimado ~40 MB (384×854 CSS), con texturas
   capadas ~37 MB.
2. **Emergencia menos nerviosa y sin suelo pixelado**: solo baja si
   el frame medio se sostiene >42 ms en 4 ventanas de 45 frames
   (~180 frames); baja un escalón con **suelo 1,5** y no vuelve a
   subir en la sesión. Imagen estable, sin oscilar ni reasignar
   framebuffer en bucle.
3. **Compensación del coste** (+31 % píxeles vs 1,75): recorte de
   instancias a **360 m** en conducción/primera persona (antes
   420 m; en planta/isométrica sigue según zoom) y espejos cada
   **3 frames** (antes 2), sin tocar la imagen principal.

Sin tocar: coche perfecto, interior, pantallas, datos, zonas,
paradas, señalización, mandos, barras ni intro v5.20.

## Auditoría

- `node --check main.js` OK; JSON de `data/` parsean.
- Simulación del escalón: 16/33/40 ms sostenidos → se queda en
  DPR 2; 50/80 ms sostenidos → baja hasta suelo 1,5, nunca 1,25
  ni oscila.
- Diff limitado a DPR/escalón/recorte/espejos + texto info + caché
  `citi-dgt-v5.21`.
- Sin captura visual aquí: nitidez y que no vuelva el «¡Vaya!» los
  confirma Samuel en el móvil (recargar dos veces, ~10 min primera
  persona + ciudad). Si volviera el crash, siguiente paso techo
  fijo 1,75 con antialias, no volver a lo pixelado.
