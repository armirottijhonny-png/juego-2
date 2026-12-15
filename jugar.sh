#!/bin/sh
# Abre Refugio Cero en el navegador. Los modelos 3D necesitan un servidor local (no funciona con doble clic).
cd "$(dirname "$0")"
PUERTO=8765
if ! curl -s -o /dev/null "http://127.0.0.1:$PUERTO/index.html"; then
  python3 -m http.server $PUERTO --bind 127.0.0.1 >/dev/null 2>&1 &
  sleep 1
fi
xdg-open "http://127.0.0.1:$PUERTO/index.html" >/dev/null 2>&1 &
echo "Refugio Cero abierto en http://127.0.0.1:$PUERTO/index.html"
