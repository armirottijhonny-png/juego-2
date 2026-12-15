# Juego 2 · Refugio Cero

Responder siempre en español, con explicaciones sencillas.

Juego de navegador, un jugador, de construir un refugio contra una plaga moderna. Inspirado en el género de
Last Asylum: Plague (base + contagios + investigación) pero ORIGINAL: no copiar nombres, personajes ni dibujos de ese juego.
Decisiones del usuario (2026-12-15): navegador web; un jugador primero (online quizá después); plaga moderna;
versión 1 = construir y mejorar + contagios + investigación (sin héroes ni combate todavía).

- Sin compilación: HTML + CSS + JS normal. Vista 3D con three.js copiado en `vendor/three` (módulo ES + importmap).
  Necesita servidor local: `./jugar.sh` (python http.server en el puerto 8765). Con doble clic NO carga los modelos.
- Reglas en `js/juego.js` (sin DOM), datos y equilibrio en `js/datos.js`, cabecera y paneles en `js/ui.js`
  (expone `window.Refugio`). Mundo 3D jugable en `js/mundo3d.js` (decisión del usuario 2026-12-15: "como los primeros 19 s"
  de un vídeo del género): personaje con joystick/flechas/tocar suelo, recoge chatarra en las ruinas (mochila),
  la deja en el 📦 Depósito y construye/mejora pisando el círculo de cada edificio. Supervivientes animados según el estado.
- Modelos solo con licencia libre CC0, en `assets/` con su LICENSE: Quaternius (personajes y animaciones UAL),
  KayKit (objetos), Kenney (edificios y carreteras). NUNCA usar Hunyuan3D (excluye la UE).
- `window.Mundo.prueba()` da acceso al jugador y montones para las pruebas con Playwright (scratchpad/pw/tres2.js).
- Tras cambiar números, comprobar con `node pruebas/simular.js 1..5` (gana en ~12-13 h) y que un refugio sin tocar 8 h no muere.
- La plaga entra con la radio (gente nueva) y eventos: un refugio nuevo sin tocar debe sobrevivir.
- El otro juego (MMO, /home/jmar/proyectos/mmo) está en pausa: no mezclar archivos.
