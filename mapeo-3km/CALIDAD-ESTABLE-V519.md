# Citi-DGT v5.19 — Calidad estabilizada (mundo pixelado)

Samuel (31-dic-2026): «quedó genial, el coche está perfecto. Ahora
estabiliza todo el mundo porque está muy pixelado y antes teníamos
una calidad increíble. Realmente solo es estabilizarlo bien».

## Causa (no era el mundo, era el escalón de calidad)

- v5.17 (anti-crash «¡Vaya!»): sin antialias en táctil, DPR ≤1,25.
- v5.18: arrancaba a DPR 1,25 sin antialias y solo subía a 1,5 si el
  frame medio bajaba de 13,5 ms sostenido; si pasaba de 26 ms bajaba
  a 1,0. En el móvil de Samuel ese permiso no llegaba: mundo dentado
  a 1,25 (capturas 18:00-18:02, bordes de coche/calles/pintura
  pixelados en ciudad y primera persona).
- El crash era memoria de texturas acumulada, ya resuelta en v5.17
  con recorte por distancia (73 texturas vivas, ~37 MB medidos en
  v5.18). Con eso capado, el antialias puede volver sin reabrir el
  crash: el framebuffer MSAA a DPR 1,75 en pantalla tipo 384×854 CSS
  ronda ~38 MB (1,00 Mpx), frente a ~50 MB a DPR 2.

## Qué cambia (solo calidad; coche intacto)

1. **Antialias de vuelta** también en táctil (MSAA): bordes suaves
   como en la «calidad increíble» anterior (DPR 2 + AA pre-v5.16).
2. **DPR fijo 1,75 en móvil desde el arranque** (2 en escritorio):
   calidad plena inmediata, sin esperar permiso ni oscilar.
3. **Solo bajada de emergencia**: si el frame medio se sostiene
   >34 ms en 3 ventanas seguidas de 45 frames (~4 s a ese ritmo),
   baja un escalón (1,75→1,5→1,25 suelo) y no vuelve a subir en la
   sesión. Nada de reasignar framebuffer en bucle ni de caer a 1,0
   por un pico puntual.
4. **Anisotropía 16** (antes 8): líneas/pintura en oblicuo nítidas.
5. **Mipmaps en todos los paneles** de señal (antes solo grandes):
   sin temblor/pixel a distancia; memoria sigue capada por radio.

Sin tocar: coche (perfecto según Samuel), interior, espejos, datos,
zonas, paradas, señalización, mandos ni barras. Diff limitado a
renderer/DPR/anisotropía/mipmaps/escalón + texto info + caché.

## Auditoría

- `node --check main.js` OK.
- Simulación del escalón: 16 ms sostenido → se queda en 1,75;
  picos puntuales de 40 ms → no baja; 40 ms sostenido → 1,5 y
  luego 1,25; 60 ms sostenido → suelo 1,25, nunca 1,0 ni oscila.
- Estimación framebuffer MSAA: DPR 1,25 ~20 MB / 1,5 ~28 MB /
  1,75 ~38 MB / 2 ~50 MB, con texturas vivas capadas ~37 MB.
- Caché `citi-dgt-v5.19`. Sin captura visual aquí: la nitidez y que
  no vuelva el «¡Vaya!» los confirma Samuel en el móvil (recargar
  dos veces, ~10 min primera persona + ciudad). Si volviera el
  crash, siguiente paso: techo fijo 1,5 con AA (no volver a 1,25
  sin AA, que es lo pixelado).
