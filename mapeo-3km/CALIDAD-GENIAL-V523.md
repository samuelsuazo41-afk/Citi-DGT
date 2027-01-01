# Citi-DGT v5.23 — calidad genial y estable

Comparación de Samuel (1-ene-2027): capturas anteriores de primera persona nítidas, sin pixelado; capturas actuales de las 22:28 con bordes dentados (capó, espejo, pilar) y letra blanda en pantalla Profe y señales.

## Causa

La bajada de emergencia de v5.21: si el frame medio se sostenía >42 ms en 4 ventanas seguidas (~180 frames), el DPR caía un escalón (2→1,75→1,5, suelo 1,5) y no volvía a subir en la sesión. En primera persona —panorámica 120°, espejos, pantalla viva— ese umbral se sostiene con facilidad, así que a los pocos segundos de conducir la imagen se degradaba sola. Eso encaja con las capturas de las 22:28 frente a las anteriores, de los deploy con DPR 2 fijo sin bajada.

El crash «¡Vaya!» era memoria de texturas acumulada, ya capada por distancia desde v5.17 (~37 MB medidos). Bajar píxeles no lo arregla; solo arruina la calidad que Samuel caza.

## Cambio

- DPR 2 fijo con antialias toda la sesión, como en los deploy nítidos de antes. Sin bajada de emergencia, sin reasignar framebuffer, sin oscilar.
- Compensación sin tocar la imagen principal: recorte de instancias en conducción 360→340 m (a esa distancia una señal son unos pocos píxeles). Espejos cada 3 frames como en v5.21.
- Caché `citi-dgt-v5.23`. Coche perfecto, intro, ciudad, señalización y Profe intactos.

## Auditoría

- `node --check main.js` OK; JSON de `data/` parsean; HTTP local 200.
- `dprCur` solo se asigna al arrancar (min(devicePixelRatio, 2)); ningún camino lo baja ya.
- Sin captura visual aquí: nitidez sostenida y que no vuelva el «¡Vaya!» los confirma Samuel en el móvil (~10 min primera persona + ciudad). Si volviera el crash, el siguiente paso sería techo fijo 1,75 con antialias, no volver a la bajada automática ni a lo pixelado.
