// Datos del juego: edificios, investigación y eventos. Tiempos en segundos, producción por minuto.
var DATOS = {
  recursos: {
    comida: { nombre: "Comida", icono: "🥫" },
    agua: { nombre: "Agua", icono: "💧" },
    materiales: { nombre: "Monedas", icono: "🪙" },
    medicinas: { nombre: "Medicinas", icono: "💊" }
  },

  inicio: {
    recursos: { comida: 200, agua: 200, materiales: 300, medicinas: 40 },
    sanos: 10,
    edificios: { mando: 1, huerto: 1, depurador: 1, barracones: 1 }
  },

  consumoPorPersona: { comida: 0.5, agua: 0.5 },

  edificios: {
    mando: {
      nombre: "Puesto de mando", icono: "📡",
      texto: "El corazón del refugio. Ningún edificio puede superar su nivel.",
      coste: { materiales: 120, comida: 40 }, tiempo: 20, max: 10
    },
    huerto: {
      nombre: "Huerto hidropónico", icono: "🌱",
      texto: "Produce comida.", produce: { comida: 6 },
      coste: { materiales: 60, agua: 20 }, tiempo: 10, max: 10
    },
    depurador: {
      nombre: "Depurador de agua", icono: "🚰",
      texto: "Produce agua potable.", produce: { agua: 6 },
      coste: { materiales: 60 }, tiempo: 10, max: 10
    },
    taller: {
      nombre: "Taller de reparaciones", icono: "🛠️",
      texto: "Arregla cosas y las vende: da monedas.", produce: { materiales: 8 },
      coste: { materiales: 50, comida: 20 }, tiempo: 12, max: 10
    },
    almacen: {
      nombre: "Almacén", icono: "📦",
      texto: "Aumenta el límite de cada recurso.",
      coste: { materiales: 80 }, tiempo: 15, max: 10
    },
    barracones: {
      nombre: "Barracones", icono: "🛏️",
      texto: "Más camas: más supervivientes caben en el refugio.",
      coste: { materiales: 90, comida: 30 }, tiempo: 15, max: 10
    },
    laboratorio: {
      nombre: "Laboratorio", icono: "🧪",
      texto: "Fabrica medicinas y acelera la investigación.", produce: { medicinas: 1 },
      coste: { materiales: 150, agua: 50 }, tiempo: 25, max: 10
    },
    enfermeria: {
      nombre: "Enfermería", icono: "🏥",
      texto: "Cura infectados gastando medicinas.",
      coste: { materiales: 120, medicinas: 10 }, tiempo: 20, max: 10
    },
    cuarentena: {
      nombre: "Zona de cuarentena", icono: "🚧",
      texto: "Aísla a los infectados para que no contagien.",
      coste: { materiales: 100 }, tiempo: 18, max: 10
    },
    radio: {
      nombre: "Antena de radio", icono: "📻",
      texto: "Atrae supervivientes. Algunos llegan infectados.",
      coste: { materiales: 110, agua: 30 }, tiempo: 20, max: 10
    }
  },

  // Crecimiento por nivel
  subidaCoste: 1.6,
  subidaTiempo: 1.4,

  investigacion: {
    mascarillas: { nombre: "Mascarillas caseras", icono: "😷", texto: "Los contagios bajan un 30 %.",
      coste: { materiales: 150, medicinas: 20 }, tiempo: 120, requiere: [] },
    filtros: { nombre: "Filtros de agua", icono: "🫗", texto: "+30 % de agua.",
      coste: { materiales: 200 }, tiempo: 180, requiere: [] },
    reciclaje: { nombre: "Reciclaje", icono: "♻️", texto: "+30 % de monedas del taller.",
      coste: { materiales: 300 }, tiempo: 240, requiere: [] },
    cultivo: { nombre: "Cultivo vertical", icono: "🥬", texto: "+30 % de comida.",
      coste: { materiales: 200, agua: 100 }, tiempo: 180, requiere: ["filtros"] },
    test_rapido: { nombre: "Test rápido", icono: "🧫", texto: "Detecta infectados el doble de rápido y los manda a cuarentena.",
      coste: { materiales: 250, medicinas: 60 }, tiempo: 240, requiere: ["mascarillas"] },
    obras_rapidas: { nombre: "Obras rápidas", icono: "🏗️", texto: "Las construcciones tardan un 25 % menos.",
      coste: { materiales: 400 }, tiempo: 360, requiere: ["reciclaje"] },
    radio_larga: { nombre: "Radio de largo alcance", icono: "📶", texto: "+50 % de supervivientes nuevos.",
      coste: { materiales: 350, agua: 100 }, tiempo: 300, requiere: [] },
    antivirales: { nombre: "Antivirales", icono: "💉", texto: "La enfermería cura un 50 % más rápido y gasta menos medicinas.",
      coste: { materiales: 300, medicinas: 120 }, tiempo: 360, requiere: ["test_rapido"] },
    aislamiento: { nombre: "Aislamiento avanzado", icono: "🛡️", texto: "Contagios -30 % y la cuarentena admite un 50 % más.",
      coste: { materiales: 400, medicinas: 150 }, tiempo: 480, requiere: ["antivirales"] },
    vacuna: { nombre: "VACUNA", icono: "🏆", texto: "Acaba con la plaga. Requiere el laboratorio a nivel 5.",
      coste: { materiales: 1500, medicinas: 400 }, tiempo: 900, requiere: ["antivirales", "aislamiento"], laboratorio: 5 }
  },

  eventos: [
    { id: "lluvia", texto: "🌧️ Lluvia intensa: los depósitos se llenan (+60 de agua).", efecto: { agua: 60 } },
    { id: "saqueo", texto: "🏴 Unos saqueadores roban parte de las monedas (-15 %).", efecto: { materialesPct: -0.15 } },
    { id: "caravana", texto: "🚚 Una caravana comercia con vosotros (+50 de comida, +40 monedas).", efecto: { comida: 50, materiales: 40 } },
    { id: "botiquin", texto: "🎒 Una patrulla encuentra un botiquín (+15 medicinas).", efecto: { medicinas: 15 } },
    { id: "contaminacion", texto: "☣️ Agua contaminada: se infectan algunos supervivientes.", efecto: { infectar: 2 } },
    { id: "herido", texto: "🩹 Llega un superviviente herido pidiendo refugio.", efecto: { llegan: 1 } }
  ]
};

if (typeof module !== "undefined") module.exports = DATOS;
