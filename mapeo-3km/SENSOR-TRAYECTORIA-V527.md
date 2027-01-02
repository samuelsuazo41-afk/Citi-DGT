# Citi-DGT v5.27 — Sensor de trayectoria siempre con tu coche

Petición de Samuel (2-ene-2027, captura 17:29 con chevrons verdes
delante/detrás y girando en el cruce): aplicar el sensor/marcas de
pavimento a su coche para indicar las misiones más fácil, dirigirse
por la ciudad, ver toda la trayectoria y anticipar todo. Aclaración:
que todo acompañe siempre al coche conduciendo, anticipar y saber
el plan.

## Qué se montó

- **Siempre con tu coche**: libre, Modo ciudad, Conducir, Primera
  persona, Misión y Simulacro. Solo se apaga en ayudas=Examen o
  desde Capas («Sensor trayectoria (chevrons)», guardado).
- **Delante, trayectoria real**: 12 chevrons verdes grandes (como la
  captura) sobre el pavimento siguiendo la calle de verdad —camina
  la red de Girona por sentidos legales desde tu carril, no una
  recta—, con pulso que avanza y alcance según velocidad (30-88 m).
- **Detrás, de dónde vienes**: 3 chevrons sobre tu estela real.
- **Anticipar el plan**: próximo cruce detectado con sus salidas;
  sin intermitente sigue recto y las salidas laterales se anuncian
  con chevrons ámbar en cada salida; con intermitente la trayectoria
  entera gira hacia ese lado en el cruce. Plan en texto en
  `window.__citiSensor.plan` (cruce a X m, salidas L/T/R…).
- **Color = decisión**: verde sigue; ámbar decide (cruce sin elegir,
  ceda, paso de peatones, semáforo ámbar); rojo para (semáforo rojo,
  STOP, sentido contrario). Los chevrons cercanos al punto de
  decisión cambian de color antes de llegar.
- Capa translúcida sobre pavimento oficial intocable, sin texturas
  nuevas (memoria GPU intacta), DPR 2 fijo, coche perfecto, intro,
  mundo estable v5.24, fichas v5.25 y misión v5.26 intactos.

## Auditoría

- `node --check` OK; diff limitado a bloque sensor, gancho en el
  bucle, segmento en `locateCar`, texto de versión y caché.
- Simulación del caminado sobre `data/girona.json` real: arranque en
  Carrer d'Emili Grahit anticipa cruce a 27,4 m con salidas L/T/R y
  la trayectoria gira con intermitente; 228 caminados aleatorios por
  sentidos legales, 122 con cruce anticipado dentro del alcance.
- HTTP local 200 en index/main/sw; caché `citi-dgt-v5.27`.
- Sin captura visual aquí: que los chevrons se lean como en su
  captura y el giro se anticipe bien lo confirma Samuel en el móvil
  recargando dos veces. Si los quiere más grandes/largos, son dos
  números (tamaño en `chevronMesh`, alcance en `updateSensor`).
