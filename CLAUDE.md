# Juego 2 · Refugio Cero

Responder siempre en español, con explicaciones sencillas.

Juego de navegador, un jugador, de construir un refugio contra una plaga moderna. Inspirado en el género de
Last Asylum: Plague (base + contagios + investigación) pero ORIGINAL: no copiar nombres, personajes ni dibujos de ese juego.
Decisiones del usuario (2026-12-15): navegador web; un jugador primero (online quizá después); plaga moderna;
versión 1 = construir y mejorar + contagios + investigación (sin héroes ni combate todavía).

- Sin compilación: HTML + CSS + JS normal. Vista 3D con three.js copiado en `vendor/three` (módulo ES + importmap).
  Necesita servidor local: `./jugar.sh` (python http.server en el puerto 8765). Con doble clic NO carga los modelos.
- Reglas en `js/juego.js` (sin DOM), datos y equilibrio en `js/datos.js`, cabecera y paneles en `js/ui.js`
  (expone `window.Refugio`). Mundo 3D jugable en `js/mundo3d.js`, al estilo de 3 vídeos cortos del género que pasó el usuario
  (2026-12-15): protagonista con traje antiplagas que lleva una PILA de cosas a la espalda; corta el 🌿 monte → caldero → 💊;
  cura pacientes en camas → sueltan 🪙; caza ratas gigantes, lobos, zombis, setas, babas, esqueletos y fantasmas (dispara solo
  al más cercano) → 🥩 y 🪙; la 🥩 se cocina en la hoguera (+comida). Los edificios se pagan quedándose quieto en su cuadro
  (las monedas van entrando "34/120"). El recurso interno `materiales` se muestra como "Monedas 🪙" (no renombrar el id).
- Modelos solo CC0, en `assets/` con su LICENSE: Quaternius vía poly.pizza (personajes y enemigos animados), KayKit (objetos),
  Kenney (edificios y carreteras). El usuario NO quiere los personajes del MMO. NUNCA usar Hunyuan3D (excluye la UE).
  Google Drive de Quaternius suele dar "cuota superada": bajar de poly.pizza (página /m/ID tiene el .glb y la licencia).
- `window.Mundo.prueba()` da acceso al jugador y montones para las pruebas con Playwright (scratchpad/pw/tres2.js).
- Tras cambiar números, comprobar con `node pruebas/simular.js 1..5` (gana en ~12-13 h) y que un refugio sin tocar 8 h no muere.
- La plaga entra con la radio (gente nueva) y eventos: un refugio nuevo sin tocar debe sobrevivir.
- El otro juego (MMO, /home/jmar/proyectos/mmo) está en pausa: no mezclar archivos.
