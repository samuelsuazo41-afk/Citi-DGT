# v5.25 — Fichas Drive DGT en la computadora + conducción menos errática

Petición de Samuel (2-ene-2027): aprovechar lo que tiene en la repo
**DGT-GASDRIVE** —fichas t01 a t11 y paneles A-01…— pasando esos datos
de aprendizaje del carnet a la pantalla computadora de Citi-DGT, legible,
mientras la conducción deja de ser tan errática para poder leerla.

## Qué había en DGT-GASDRIVE (verificado en la repo)

- 22 fichas largas JPG `ficha-t01a … ficha-t11b` (temas t01–t11).
- 87 paneles JPG: A auxilios 9, E medio/ZBE 6, M mecánica 11,
  N normas 15, P peligro 8, R reglamentación 12, S indicación 26.
- `app.js` con el banco en texto: 682 preguntas (general 104, señales
  292, normas 130, mecánica 66, auxilios 54, medio 36), 160 situaciones
  (clima/urbano/carretera/emergencia) y 101 tips, casi todo con
  explicación/tip, código de señal y panel de origen.

Las JPG pesan 0,5–4 MB cada una: no se copian a Citi-DGT (memoria GPU,
crash «¡Vaya!»). Se pasa el **dato de aprendizaje en texto**, que es lo
que la pantalla puede enseñar conduciendo.

## Qué se pasó: `data/fichas.json` (343 KB)

- `fichas`: las 22 t01–t11 con tema, título y archivo de origen.
- `paneles`: los 87 paneles A/E/M/N/P/R/S.
- `senales`: 237 tarjetas por código de señal (236 del banco + S-19
  parada de bus, que faltaba), con panel y tema.
- `tarjetas`: 286 tarjetas de estudio (normas, auxilios A-01…,
  mecánica, medio ambiente) con referencia de ficha.
- `preguntas`: 842 preguntas compactas con opciones, correcta y tip.
- `tips`: los 101 tips.

## Cómo lo usa la pantalla Profe

- **Lección contextual por señal**: si delante hay una señal con
  tarjeta (44 de los 53 códigos de la ciudad, contando variantes
  P-13→P-13a), la caja de lección muestra su tarjeta Drive DGT con
  referencia, p. ej. «R-2 · R-01 t03 — TRAMPA: STOP = parada
  obligatoria aunque vayas solo…». Las urgencias (sentido contrario,
  semáforo, STOP/ceda próximos, velocidad, glorieta, peatones) siguen
  mandando antes.
- **Sin señal protagonista**: rotan tarjetas de estudio y tips cada
  20 s con su referencia («Ficha A-01 · t07 …», «Tip carnet …»).
- **Test del Profe**: pregunta real del banco (de la señal que tienes
  delante si la hay; si no, normas/general/situaciones) y al responder
  explica con el tip de la ficha, en voz y subtítulo.
- Carga aparte y sin bloquear ciudad ni intro; si `fichas.json`
  fallara, queda la lección contextual anterior.
- **Más legible**: una fila de datos menos (señales secundarias van en
  la fila Zona), letra de filas 22→24, caja de lección más alta y
  título con recorte a ancho (antes podía desbordar).

## Conducción menos errática

- Pedales analógicos con rampa: gas entra en ~0,45 s y suelta en
  ~0,25 s; freno entra en ~0,3 s sin golpe seco (antes binarios:
  tirón al pisar y al soltar).
- Dirección con suavizado exponencial en vez de rampa lineal con
  esquina.
- Límite de tirón (jerk) sobre la aceleración.
- Física en subpasos fijos de 1/120 s: mismo comportamiento a 20 que
  a 60 fps; un frame lento ya no da un salto. Lo visual (ruedas,
  cámara, HUD) sigue una vez por frame.
- Simulación: tirón máximo al pisar gas a 20 fps baja de 68 a
  7,5 m/s³; a los 3 s de gas, 30,2 km/h frente a 32,4 (llega casi
  igual, sin el golpe inicial).

## Auditoría

- `node --check main.js` OK; `fichas.json` parsea; 0 preguntas
  inválidas; temas t01–t11 completos; HTTP local 200 en index,
  main.js y data/fichas.json.
- Caché `citi-dgt-v5.25` con `data/fichas.json` en el service worker.
- Intactos: coche perfecto, intro, DPR 2 fijo, ciudad, señalización,
  mundo estable v5.24 y colores de carteles.
- Sin captura visual aquí: legibilidad real y tacto de pedales los
  confirma Samuel en el móvil. Si el gas se le hace lento al salir,
  es un número (rampa 2,2/s).
