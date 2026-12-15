# Juego 2 · Refugio Cero

Juego de navegador para un jugador: construyes un refugio en una ciudad arrasada por una plaga moderna,
gestionas recursos, controlas los contagios e investigas hasta crear la vacuna.

## Cómo jugar
Abre `index.html` en el navegador (doble clic). No necesita internet ni instalar nada.
La partida se guarda sola en el navegador y el refugio sigue produciendo hasta 8 horas mientras no juegas.

- `index.html?vel=10` acelera el tiempo ×10 (para probar).

## Cómo está hecho
- `js/datos.js`: edificios, investigación, eventos y números del equilibrio.
- `js/juego.js`: reglas del juego (sin pantalla; se puede probar con Node).
- `js/mapa.js`: mapa animado (solo visual): supervivientes que trabajan, exploradores que salen a las ruinas, día y noche.
- `js/ui.js`: pantalla, botones, guardado y progreso sin conexión.
- `css/estilo.css`: aspecto (pensado primero para móvil).
- `pruebas/simular.js`: un jugador automático juega una partida entera; `node pruebas/simular.js 1`.
