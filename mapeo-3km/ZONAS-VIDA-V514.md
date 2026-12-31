# Zonas de vida v5.14 — todo el mapa estructurado

Pedido de Samuel (31-12-2026): estructurar todo el mapa con los lugares
donde estarán las zonas de vida, con señales verticales y horizontales
específicas de cada zona/lugar, y dejarlo listo para los actores.

## Qué quedó montado

- `data/zonas.json`: 12 zonas (9 territoriales que cubren el mapa +
  3 capas temáticas: salud dispersa, escuelas de barrio, parques/ríos),
  61 lugares reales de Girona, 5 portales externos (Hospital Trueta,
  Estadi de Montilivi, Salt/Santa Caterina/Espai Gironès, carretera de
  Sant Feliu, Santa Coloma), horarios por zona, perfiles de actor con
  presupuesto móvil, 7 escenarios (escolar, punta 08:30, mercado,
  comercio/deporte, ocio Barri Vell, partido, sábado Devesa) y reglas
  de señalización vertical/horizontal por tipo de lugar.
- Cobertura total: 3.294/3.294 segmentos de la red asignados a una
  zona territorial (Eixample 16,1 km, Santa Eugènia–Can Gibert–Sant
  Narcís 49,2 km, Montilivi–Palau 39,5 km, Pedret–Montjuïc 13,0 km,
  Vila-roja 11,4 km, Barri Vell 10,3 km, Devesa–Fontajau 7,3 km,
  Germans Sàbat 3,9 km, estación 1,5 km).
- Cada lugar se ajusta a un acceso sobre vía legal (no a su centroide),
  eligiendo por cercanía **y conectividad dirigida**: se puede llegar
  y salir en sentido legal. 61/61 lugares listos, ajuste máximo 137 m,
  49 con paso de peatones a ≤80 m y 48 con parada A/B a ≤180 m.
- 44 puertas de zona en transiciones reales de la red (preferencia por
  vías principales, separación ≥150 m): panel S-700 con el nombre de
  la zona + R-301/S-47 según velocidad de zona + P-20c, y banda de
  color con chevron en el suelo al entrar.
- Vertical por lugar (combo de hasta 3 en el poste existente, con la
  auditoría de despeje de siempre): escuela P-21 niños + R-307 + panel;
  salud/estación P-20c + R-307 + panel; mercado P-20c + R-308 carga +
  panel; universidad P-22a ciclistas + P-20c + panel; deporte/parque/
  histórico/comercio/barrio según regla. 165 señales de lugar + 132 de
  puerta = 297 nuevas; total 4.608 señales / 108 códigos / 3.111
  postes, 0 postes y 0 caras invadiendo calzada o edificio.
- Horizontal por lugar: umbral de acceso de color por tipo (63),
  zigzag amarillo de no parar en escuela/salud/estación/mercado (28)
  y chevrons de entrada; bandas de puerta de zona (44). Todo sobre el
  pavimento, en la malla de pintura existente.
- Grafo listo para actores: lugares y portales como nodos del grafo
  dirigido (4.000 nodos, 6.738 aristas), matriz origen-destino
  4.290/4.290 pares alcanzables (100 %) y viajes por escenario con
  semilla fija (65–70 viajes generados por escenario) para que ningún
  actor nazca al azar: nace en un lugar/portal y desaparece al llegar.
- Profe: localización con zona y lugar cercano, mensaje y lección
  contextuales (escuela/salud/estación/mercado/Barri Vell) sin tapar
  avisos urgentes; fila «Zona» en el panel de datos y puntos de lugar
  por color en la planta.
- Conversor OSM: futuras re-extracciones traen POI (amenity/shop/
  leisure/tourism/healthcare/estación) y el runtime los fusiona con
  la capa curada sin duplicar; la capa curada no se pierde.

## Auditoría de arranque (datos reales, Node con stubs THREE/DOM)

- Arranque completo sin errores; frames en ciudad, conducir, primera
  persona y vuelta a ciudad sin fallos.
- Regresiones: zona BUS 149 pintadas como en v5.13, grafo y paradas
  intactos, 0 postes/caras en calzada o edificio.

## Límites honestos

- Lugares curados sobre calles/paradas OSM con confianza por lugar
  (road-anchor / bus-stop-anchor / curado-aprox / portal-externo): no
  es inventario oficial de accesos ni de señalización real de Girona.
  Lo inferido avisa y genera vida; no puntúa como norma.
- Aún no circulan actores: este deploy deja la ciudad estructurada.
  Siguiente capa según ritmo de Samuel: peatones por zona, coches
  origen-destino con colas simples, buses por rutas parando en A/B,
  bici/VMP/moto/reparto, emergencia y eventos, misiones puntuadas.
- Colocación visual de paneles/zigzags pendiente de la prueba de
  Samuel en el móvil recargando dos veces (caché `citi-dgt-v5.14`).
