# Juego 2 · Refugio Cero

Juego de navegador para un jugador: construyes un refugio en una ciudad arrasada por una plaga moderna,
gestionas recursos, controlas los contagios e investigas hasta crear la vacuna.

## Cómo jugar
Ejecuta `./jugar.sh`: arranca un servidor local y abre el juego en el navegador (los modelos 3D no cargan con doble clic). No necesita internet.

Mueve a tu superviviente con el joystick (móvil), las flechas/WASD o tocando el suelo. Corta hierba en el monte y llévala al caldero para hacer medicinas, cura a los enfermos en las camas, sal a cazar ratas gigantes, lobos, zombis y bichos raros (disparas solo), lleva la carne a la cocina y recoge las monedas. Quédate quieto en el cuadro de un edificio para pagarlo con monedas.
La partida se guarda sola en el navegador y el refugio sigue produciendo hasta 8 horas mientras no juegas.

- `index.html?vel=10` acelera el tiempo ×10 (para probar).

## Cómo está hecho
- `js/datos.js`: edificios, investigación, eventos y números del equilibrio.
- `js/juego.js`: reglas del juego (sin pantalla; se puede probar con Node).
- `js/mundo3d.js`: mundo 3D jugable (three.js): tu personaje, ruinas con chatarra, depósito, zonas de obra, supervivientes animados, día y noche.
- `assets/`: modelos 3D CC0 de Quaternius (poly.pizza), KayKit y Kenney (cada carpeta con su licencia). `vendor/three`: three.js (MIT).
- `js/ui.js`: pantalla, botones, guardado y progreso sin conexión.
- `css/estilo.css`: aspecto (pensado primero para móvil).
- `pruebas/simular.js`: un jugador automático juega una partida entera; `node pruebas/simular.js 1`.
