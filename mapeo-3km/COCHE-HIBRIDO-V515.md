# Coche híbrido visibilidad v5.15 — 31-dic-2026

Samuel aprobó el voto del análisis (`ANALISIS-COCHE-VISIBILIDAD-CAPO-2026-12-31.md`):
híbrido cabina alta + morro curvo, manteniendo la carrocería genial
estilo Ferrari de la línea actual. Caché `citi-dgt-v5.15`.
Archivos: `main.js`, `index.html` (slider), `sw.js`. Sin tocar datos,
zonas, paradas, señalización, mandos ni barras.

## Qué cambió

- **Cabina más alta:** ojo por defecto 1,30 → **1,37 m** (lo guardado
  sube 7 cm una sola vez, `eyeV=3`, conservando el ajuste relativo;
  slider Vista 1,12-1,44 m). Asientos +8 cm (banqueta alta ~0,64 m,
  reposacabezas 1,34 m, sobre el ojo), techo 1,355 → **~1,47 m**
  (quita la banda negra superior), cristales/pilares A-B-C a la nueva
  altura, cintura de puertas 0,88 → **0,92 m** (solo +4 cm para no
  tapar de lado).
- **Interior acompaña menos (+4,5 cm):** salpicadero, hornacina,
  cuadro (1,06 m), pantalla Profe (centro 1,005 m, cota superior
  ~1,12 m), volante, consola, paneles de puerta y retrovisor interior
  (1,38 m), siempre bajo la nueva visual. Cabeza 3D sincronizada con
  el ojo como antes.
- **Capó curvo estilo Ferrari, no meseta cuadrada:** superficie nueva
  en rejilla con perfil 0,94 m junto al parabrisas → 0,895 m medio →
  **0,74 m en el borde del morro**, estrechándose 1,66 → ~1,40 m con
  esquinas achaflanadas, cúpula central (power dome) con nervios y
  rejillas junto al parabrisas. Hombros de aleta en caída en 3 tramos
  y borde superior del paso de rueda delantero en caída 0,92 → 0,80 m.
- **Frontal reacomodado a la caída:** frontal más bajo, parrilla y
  filete bajados, faros rasgados más finos y bajos con ceja DRL,
  matrícula bajada. Splitter/intake/difusor/escapes/pilotos intactos.
- **Espejos:** misma planta que marcó Samuel (z=0,68, x=±0,99),
  altura a la cintura nueva (centro 1,02 m) en cabina y marco de
  primera persona, ajuste ±20° intacto; cámaras de reflejo a la
  misma altura (centro 1,38 m, laterales 1,02 m).
- Sin tocar largo/ancho, batalla, ruedas, pasos de rueda (arco/labio),
  colisión, física ni mandos.

## Resultado geométrico

Visual ojo (1,37 m) → borde del capó (0,758 m con cúpula): el suelo
se empieza a ver a **~2,9 m por delante del parachoques** (antes
~4,1 m). Las líneas pegadas al parachoques siguen sin verse, como en
un coche real, pero el tramo para colocarse en el carril ya se lee.
Perfil comparativo: `perfil-coche-v515.png`.

## Auditoría antes de subir

- `node --check` OK.
- Arranque completo simulado con datos reales (stubs THREE/DOM):
  init entero (zonas 12, lugares 61/61, paradas A55/B94/C36) y
  120 frames en ciudad / conducir / primera persona / vuelta a
  ciudad sin errores. Migración de ojo verificada: guardado 1,30 →
  1,37 m. Espejos verificados a 1,02 m en z=0,68 (4 grupos).
- Diff revisado: solo coche/interior/slider/caché/texto de estado.
- Sin captura visual aquí: la colocación final (capó, pantallas,
  espejos, banda superior) la confirma Samuel en el móvil recargando
  dos veces.
