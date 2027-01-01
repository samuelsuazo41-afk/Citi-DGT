# Citi-DGT v5.20 — Pantalla de espera / intro de carga

Samuel (1-ene-2027): al cargar la app, la ciudad tarda ~15 s en
estabilizarse; tocar la pantalla en ese momento bloquea un poco.
Pide una pantalla extra de espera/cargando, tipo intro, para que no
se haga el touch mientras carga.

## Qué se hizo

- **Overlay en `index.html`, no en `main.js`**: opaco, a pantalla
  completa, z-index 50, visible desde el primer pintado del HTML,
  antes de que bajen three.js (CDN) y `main.js`. Tapa mandos,
  paneles y canvas.
- **Bloqueo táctil total mientras carga**: el overlay se traga
  `touchstart/move/end`, `pointerdown/move`, `mousedown`, `click`,
  `wheel`, `contextmenu` (capture + `preventDefault`) y el teclado,
  con `touch-action:none`. Ningún toque llega a volante, pedales,
  botones ni cámara hasta el desbloqueo.
- **Intro**: 🚗 con balanceo suave (respetando
  `prefers-reduced-motion`), «Citi-DGT · Girona real · 3 km», barra
  de progreso con % grande, fase en curso y aviso «Espera un
  momento, tete: estamos montando la ciudad. La pantalla se
  desbloquea sola cuando todo esté estable.»
- **Progreso real, no decorativo**: `init()` empuja fases reales —
  motor 3D 10 %, descargar Girona 16 %, datos recibidos 26 %,
  unir calles/cruces 34 %, paradas de autobús 42 %, terreno/ríos
  50 %, calles/aceras 60 %, edificios 68 %, pintura vial 74 %,
  señales verticales 82 %, semáforos 92 %, estabilizando 96-98 %,
  lista 100 %. El % nunca retrocede. Entre fase y fase se cede el
  hilo con doble `requestAnimationFrame` para que la barra pinte:
  sin ceder, `init()` es un bloque síncrono largo y la barra no se
  movería hasta el final.
- **Desbloqueo solo estable**: no al terminar de construir, sino
  tras 18 frames seguidos por debajo de 50 ms (la primera subida de
  geometrías/texturas a GPU es el tirón que notaba Samuel), con
  tope de 4 s para no retener de más en un móvil lento. Fundido de
  salida de 0,38 s y el overlay se elimina del DOM.
- **Si algo falla, no hay intro eterna**: error de `init()`, script
  que no descarga (CDN/red) o más de 60 s de carga → mensaje en la
  propia intro con botón «🔄 Volver a cargar». Los mandos no se
  desbloquean a medias.
- Accesibilidad: `role=status`, barra con `role=progressbar` y
  `aria-valuenow` actualizado; safe areas respetadas.

## Qué no se tocó

Ciudad, datos, coche (perfecto según Samuel), señalización, zonas,
paradas, Profe, mandos, barras, calidad v5.19 (antialias + DPR fijo
1,75) ni memoria GPU. Solo `index.html`, `main.js` (helper
`bootStage`, 12 checkpoints `await`, puerta de estabilidad y nota
en stats), `sw.js` (caché `citi-dgt-v5.20`) y este informe.

## Auditoría

- `node --check main.js` OK.
- Lógica de la intro probada en Node (DOM simulado, script real
  extraído de `index.html`): toque bloqueado con
  `preventDefault`+`stopPropagation`, progreso monótono sin
  retroceso, fin al 100 % con fundido y eliminación del overlay,
  toque ya libre tras el fin, y camino de error con botón que
  recarga. OK.
- Checkpoints en `main.js`: 16,26,34,42,50,60,68,74,82,92,96,98
  estrictamente crecientes, todos con `await`.
- JSON de datos y manifest parsean; HTTP local 200 en `/`,
  `index.html`, `main.js`, `sw.js` y `data/girona.json`, con el
  overlay presente en el HTML servido.
- Sin captura visual aquí: que la intro se vea bien y desbloquee
  suave lo confirma Samuel en el móvil recargando dos veces
  (caché `citi-dgt-v5.20`).
