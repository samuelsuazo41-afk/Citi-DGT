# v5.26 — Marcas de misión y de cada coche conductor + primera misión de incorporación

Petición de Samuel (2-ene-2027): implementar el análisis de marcas —
usar las marcas del pavimento para gestionar las misiones del mundo y
aplicar marcas a cada coche conductor, como en su vídeo de
incorporación (paralelo, «¿quién afloja?», hueco medido). Decisiones
que quedaron sin respuesta se resolvieron con el voto del análisis:
marcas de misión solo en misión guiada (no saturan el libre), etiqueta
solo en coches relevantes y cinta de ruta hasta la próxima puerta;
todo apagable por niveles de ayuda hasta examen sin marcas.

## Sistema (tres capas, nunca mezcladas)

1. **Pavimento oficial DGT intocable**: blanca, amarilla, azul, verde
   bici, ceda/STOP, cebras. No se recolorea ni se tapa.
2. **Marcas de misión translúcidas con chevron**: cinta de ruta solo
   hasta la próxima puerta, banda ámbar de decisión, banda roja de
   fin de carril, puerta-objetivo morada y hueco entre coches pintado
   en verde (≥12 m) / ámbar (7–12) / rojo (<7) con su medida en
   metros en panel y planta, como el 18,8 m del vídeo.
3. **Marca de cada coche conductor**: halo de huella en el suelo,
   chevron de dirección, estela de trayectoria, cinta de frenado que
   crece con la velocidad, flecha de intención parpadeante con el
   intermitente y etiqueta mínima (tú / azul, con km/h) solo en los
   relevantes. La carrocería no se tiñe. Vale para tu coche, el actor
   de la misión y los 6 coches del simulacro de Creu de Palau; en
   primera persona tu halo/etiqueta se apagan para no tapar el capó
   (la estela se sigue viendo en espejos y planta).

Ayudas por niveles con botón en el panel: **Guiado** (todo) →
**Avisos** (sin cinta de ruta) → **Examen** (sin marcas de misión).

## Primera misión: «Incorporación: ¿quién afloja?»

Botón nuevo **🧭 Misión** en la barra. Escena real en Carrer d'Emili
Grahit (2+2 carriles, límite 40): sales del carril de incorporación
derecho y el coche azul viene ya en marcha por tu izquierda a
35 km/h, prioritario. Briefing con pregunta A/B/C antes de arrancar
(cede el que se incorpora; el intermitente avisa, no da prioridad),
puertas de decisión (s=128), incorporación (cruce de carril) y fin
de carril (s=160), meta s=168 antes del cruce con Migdia. El actor
mantiene carril y velocidad y solo frena defensivo si le fuerzas;
si quedas en paralelo y solapas, **pausa-flash** «lo que no viste»
con las estelas y el hueco en rojo. Veredicto APTO/NO APTO sobre 6
criterios: pregunta, intermitente izquierdo antes de cruzar,
espejo/ángulo muerto, hueco ≥9 m al incorporarte, velocidad ≤40 y
incorporado antes del fin del carril sin forzar. Profe y planta
espejan la misión (actor, puertas, hueco medido, lección de marcas).

Definición como datos en `data/misiones.json`: la misión activa más
8 planificadas ancladas a marcas existentes (ceda/STOP, cuadro
amarillo, zona BUS, zigzag escolar, umbral de lugar, puerta de zona,
zona azul, carril bici), listas para construir una a una.

## Auditoría

- `node --check main.js` OK; `data/misiones.json` parsea (9 misiones,
  1 activa); HTTP local 200 en index, main.js, sw.js, misiones y
  fichas; ids referenciados existen; diff limitado a botón Misión,
  bloque de marcas/misión, ganchos Profe/planta/bucle, stats y caché.
- Simulación de perfiles sobre el eje real: acelerar normal deja
  hueco ámbar (~8 m, decisión), acelerar fuerte entra delante seguro,
  esperar entra detrás seguro, ir lento deja pasar al azul; forzar en
  paralelo dispara pausa-flash. Actor ajustado a venir en marcha
  (s0=46, 35 km/h) tras la primera simulación, donde llegaba tarde.
- Caché `citi-dgt-v5.26` con `data/misiones.json` en el service worker.
- Intactos: coche perfecto, intro, cámara inicial, DPR 2 fijo, mundo
  estable v5.24, carteles sin negro, fichas Drive DGT y conducción
  suave v5.25. Sin texturas nuevas grandes: solo 2 etiquetas canvas
  pequeñas y geometría plana sin textura (memoria GPU a salvo).
- Sin captura visual aquí: que las marcas se lean bien en su móvil y
  el tacto de la misión los confirma Samuel; si el azul llega pronto
  o tarde, es un número en `data/misiones.json` (actor.s0 / actor.v).
