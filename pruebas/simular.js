// Jugador automático: comprueba que la partida se puede ganar y que no hay valores imposibles.
// Uso: node pruebas/simular.js [semilla]
const D = require("../js/datos.js"), J = require("../js/juego.js");
let s = Number(process.argv[2] || 1);
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;

const e = J.nuevoEstado();
const orden = ["taller", "huerto", "depurador", "laboratorio", "cuarentena", "enfermeria", "almacen", "mando", "barracones", "radio"];
const invOrden = Object.keys(D.investigacion);
let horas = 0;
for (let min = 0; min < 60 * 48 && !e.victoria && !e.derrota; min++) {
  // construye el edificio más bajo de la lista que pueda
  const cand = orden.filter(id => !J.motivoNoMejorar(e, id)).sort((a, b) => e.edificios[a] - e.edificios[b]);
  if (cand.length) J.mejorar(e, cand[0]);
  for (const id of invOrden) if (!J.motivoNoInvestigar(e, id)) { J.investigar(e, id); break; }
  J.avanzar(e, 60, azar, true);
  for (const k of ["sanos", "infectados", "aislados"]) if (!(e[k] >= 0) || isNaN(e[k])) throw new Error("valor imposible " + k + "=" + e[k]);
  for (const r in e.recursos) if (!(e.recursos[r] >= 0)) throw new Error("recurso imposible " + r);
  if (min % 60 === 59) {
    horas++;
    console.log(`h${horas} pob ${J.total(e).toFixed(1)} (inf ${(e.infectados + e.aislados).toFixed(1)}) muertos ${e.muertos.toFixed(1)} brote ${e.brote} ` +
      `mando ${e.edificios.mando} lab ${e.edificios.laboratorio} inv ${Object.keys(e.investigado).length} ` +
      Object.entries(e.recursos).map(([k, v]) => k[0] + Math.round(v)).join(" "));
  }
}
console.log(e.victoria ? `VICTORIA a los ${(e.t / 3600).toFixed(1)} h` : e.derrota ? "DERROTA" : "sin terminar");
