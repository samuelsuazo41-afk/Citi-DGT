# Citi-DGT v5.24 — mundo estable al acercar/alejar y carteles sin negro

Samuel (2-ene-2027): «cuando me acerco mucho, me alejo mucho, desaparecen los postes de las señales y los semáforos, solo para que estabilices también las otras partes de todo el mundo. Y las señales… el negro en las señales, en los carteles no queda bien».

## Causa de las desapariciones

El recorte por distancia de v5.17 (contra el crash «¡Vaya!» por memoria de texturas) compactaba **todos** los InstancedMesh de vertical/semáforos/señalización a un radio alrededor del **coche**, y solo recalculaba el radio cuando el zoom variaba más de un 25 %:

- Al desplazar la vista lejos del coche, lo mirado quedaba fuera del radio: postes y semáforos se esfumaban aunque estuvieran en pantalla.
- Al acercar/alejar, el radio cambiaba de golpe tras ese 25 %: todo aparecía/desaparecía en bloque.

## Arreglo

- **Fuera del recorte todo lo que no lleva textura grande**: postes de señal, postes/cabezales/patas de semáforo (vehículo y peatonal), caras, dorsos y halos de señal, pictogramas compartidos (lienzo 256 px), números de límite, coches aparcados y marquesinas. Es geometría instanciada barata, una llamada de dibujo por tipo: ya no puede desaparecer nunca, a ningún zoom ni desplazamiento. `frustumCulled=false` en todo lo instanciado de esas capas.
- **Solo se recortan los paneles de orientación con lienzo propio ≥320 px** (la memoria que causaba el crash), con foco en lo que se está mirando (objetivo de la cámara en órbita; el coche en conducción/primera persona), radio mínimo 420 m, crecimiento inmediato al alejar y encogido solo con cambio grande: el borde queda fuera de la vista, sin saltos.
- DPR 2 fijo con antialias de v5.23 intacto; coche perfecto, intro, ciudad, señalización y Profe sin tocar.

## Colores sin negro dominante

- Paneles de orientación: halo **blanco** tras el panel (antes silueta negra `0x14181c`), franja inferior de código **azul oficial** `#004b9b` (antes negra), bordes azules y texto azul marino `#0b2a4a`.
- Pictogramas: borde azul en obligación/indicación y solo rojo oficial en peligro (antes contorno negro `#0a0d10`).
- Postes de señal y patas de isleta galvanizados claros `0x8a949c`; postes de semáforo `0x7d8891`; cabezales verde oscuro `0x1e5631` (antes casi negros), lámparas intactas.
- El pictograma oficial negro (peatón, flechas de prohibición, símbolos de peligro) se queda: es el del catálogo DGT y aprenderlo así es el objetivo.

## Auditoría

- `node --check main.js` y `sw.js` OK; JSON de `data/` parsean; HTTP local 200 en index y main.
- Sin `0x1c1e20` ni `#0a0d10` en el código (solo queda `0x14181c` citado en un comentario histórico).
- Diff limitado a colores, recorte, texto de stats y caché `citi-dgt-v5.24`.
- Sin captura visual aquí: que al acercar/alejar y desplazar la vista ya no desaparezca nada, y que los colores queden bien, lo confirma Samuel en el móvil recargando dos veces. Si volviera el «¡Vaya!» (no debería: la memoria de paneles sigue capada), el siguiente paso sería techo DPR 1,75 con antialias, no volver al recorte que hacía desaparecer postes.
