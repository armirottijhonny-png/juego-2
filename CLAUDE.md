# Juego 2 · Refugio Cero

Responder siempre en español, con explicaciones sencillas.

Juego de navegador, un jugador, de construir un refugio contra una plaga moderna. Inspirado en el género de
Last Asylum: Plague (base + contagios + investigación) pero ORIGINAL: no copiar nombres, personajes ni dibujos de ese juego.
Decisiones del usuario (2026-12-15): navegador web; un jugador primero (online quizá después); plaga moderna;
versión 1 = construir y mejorar + contagios + investigación (sin héroes ni combate todavía).

- Sin dependencias ni compilación: HTML + CSS + JS normal (`<script>`), funciona abriendo `index.html`.
- Reglas en `js/juego.js` (sin DOM), datos y equilibrio en `js/datos.js`, pantalla en `js/ui.js`. Mapa animado en `js/mapa.js` (canvas, solo lee el estado; nunca cambia las reglas).
- Tras cambiar números, comprobar con `node pruebas/simular.js 1..5` (gana en ~12-13 h) y que un refugio sin tocar 8 h no muere.
- La plaga entra con la radio (gente nueva) y eventos: un refugio nuevo sin tocar debe sobrevivir.
- El otro juego (MMO, /home/jmar/proyectos/mmo) está en pausa: no mezclar archivos.
