// Lógica de Refugio Cero, sin nada de pantalla (se puede probar con Node).
// El tiempo del juego va en segundos (e.t). Las personas son números con decimales; la pantalla los redondea.
var D = typeof DATOS !== "undefined" ? DATOS : require("./datos.js");

var Juego = {
  nuevoEstado: function () {
    var e = {
      version: 1, t: 0,
      recursos: Object.assign({}, D.inicio.recursos),
      sanos: D.inicio.sanos, infectados: 0, aislados: 0,
      muertos: 0, curados: 0,
      edificios: {}, investigado: {},
      obra: null, estudio: null,
      proximoEvento: 600, registro: [],
      victoria: false, derrota: false, brote: false, hambre: false
    };
    for (var id in D.edificios) e.edificios[id] = D.inicio.edificios[id] || 0;
    Juego.anotar(e, "Llegáis a un búnker abandonado. Diez supervivientes, un generador y poco más. Empieza la reconstrucción.");
    return e;
  },

  anotar: function (e, texto) {
    e.registro.unshift({ t: e.t, texto: texto });
    if (e.registro.length > 60) e.registro.length = 60;
  },

  total: function (e) { return e.sanos + e.infectados + e.aislados; },
  capacidad: function (e) { return 10 + 6 * e.edificios.barracones; },
  limite: function (e) { return 500 + 400 * e.edificios.almacen; },
  plazasCuarentena: function (e) { return 2 * e.edificios.cuarentena * (e.investigado.aislamiento ? 1.5 : 1); },

  coste: function (id, nivel) {
    var c = {}, base = D.edificios[id].coste;
    for (var r in base) c[r] = Math.round(base[r] * Math.pow(D.subidaCoste, nivel));
    return c;
  },
  tiempoObra: function (e, id) {
    var t = D.edificios[id].tiempo * Math.pow(D.subidaTiempo, e.edificios[id]);
    return Math.round(t * (e.investigado.obras_rapidas ? 0.75 : 1));
  },
  tiempoEstudio: function (e, id) {
    return Math.round(D.investigacion[id].tiempo / (1 + 0.1 * e.edificios.laboratorio));
  },

  alcanza: function (e, coste) {
    for (var r in coste) if (e.recursos[r] < coste[r]) return false;
    return true;
  },
  pagar: function (e, coste) { for (var r in coste) e.recursos[r] -= coste[r]; },

  // ¿Se puede mejorar? Devuelve null si sí, o el motivo si no.
  motivoNoMejorar: function (e, id) {
    var n = e.edificios[id], b = D.edificios[id];
    if (e.victoria || e.derrota) return "Partida terminada";
    if (n >= b.max) return "Nivel máximo";
    if (id !== "mando" && n >= e.edificios.mando) return "Mejora antes el Puesto de mando";
    if (e.obra) return "Ya hay una obra en marcha";
    if (!Juego.alcanza(e, Juego.coste(id, n))) return "Faltan recursos";
    return null;
  },
  mejorar: function (e, id) {
    if (Juego.motivoNoMejorar(e, id)) return false;
    Juego.pagar(e, Juego.coste(id, e.edificios[id]));
    var dur = Juego.tiempoObra(e, id);
    e.obra = { id: id, inicio: e.t, fin: e.t + dur };
    return true;
  },

  motivoNoInvestigar: function (e, id) {
    var x = D.investigacion[id];
    if (e.victoria || e.derrota) return "Partida terminada";
    if (e.investigado[id]) return "Ya investigado";
    if (e.edificios.laboratorio < 1) return "Construye el Laboratorio";
    for (var i = 0; i < x.requiere.length; i++)
      if (!e.investigado[x.requiere[i]]) return "Requiere: " + D.investigacion[x.requiere[i]].nombre;
    if (x.laboratorio && e.edificios.laboratorio < x.laboratorio) return "Laboratorio a nivel " + x.laboratorio;
    if (e.estudio) return "Ya hay una investigación en marcha";
    if (!Juego.alcanza(e, x.coste)) return "Faltan recursos";
    return null;
  },
  investigar: function (e, id) {
    if (Juego.motivoNoInvestigar(e, id)) return false;
    Juego.pagar(e, D.investigacion[id].coste);
    e.estudio = { id: id, inicio: e.t, fin: e.t + Juego.tiempoEstudio(e, id) };
    return true;
  },

  // Producción por minuto de cada recurso (ya con eficiencia y bonos), y consumo.
  balance: function (e) {
    var tot = Juego.total(e) || 1;
    var efic = (e.sanos / tot) * (e.brote ? 0.6 : 1);
    var bono = {
      comida: e.investigado.cultivo ? 1.3 : 1, agua: e.investigado.filtros ? 1.3 : 1,
      materiales: e.investigado.reciclaje ? 1.3 : 1, medicinas: 1
    };
    var prod = { comida: 0, agua: 0, materiales: 0, medicinas: 0 };
    for (var id in D.edificios) {
      var p = D.edificios[id].produce;
      if (!p) continue;
      for (var r in p) prod[r] += p[r] * e.edificios[id] * bono[r] * efic;
    }
    var gasto = { comida: tot * D.consumoPorPersona.comida, agua: tot * D.consumoPorPersona.agua, materiales: 0, medicinas: 0 };
    return { prod: prod, gasto: gasto, eficiencia: efic };
  },

  contagioPorMinuto: function (e) {
    var tot = Juego.total(e) || 1, inv = e.investigado;
    var beta = 0.09 * (inv.mascarillas ? 0.7 : 1) * (inv.aislamiento ? 0.7 : 1) * (e.hambre ? 2 : 1) * (inv.vacuna ? 0.1 : 1);
    var exterior = inv.vacuna ? 0 : 0.0003 * e.sanos * e.edificios.radio;  // la plaga entra con las salidas y la gente nueva
    return beta * e.infectados * e.sanos / tot + exterior;
  },

  // Avanza el juego. seg: segundos de juego. azar: función como Math.random. conEventos: false sin conexión.
  avanzar: function (e, seg, azar, conEventos) {
    azar = azar || Math.random;
    for (var i = 0; i < seg && !e.derrota; i++) Juego.paso(e, azar, conEventos !== false);
  },

  paso: function (e, azar, conEventos) {
    var dt = 1 / 60, inv = e.investigado, lim = Juego.limite(e);
    e.t += 1;

    // Recursos
    var b = Juego.balance(e);
    for (var r in e.recursos) {
      e.recursos[r] = Math.min(lim, Math.max(0, e.recursos[r] + (b.prod[r] - b.gasto[r]) * dt));
    }
    var hambre = e.recursos.comida <= 0 || e.recursos.agua <= 0;
    if (hambre && !e.hambre) Juego.anotar(e, "⚠️ Se acaban la comida o el agua: la gente enferma y muere más.");
    e.hambre = hambre;

    // Contagios: nuevos infectados entre los sanos
    var nuevos = Math.min(e.sanos, Juego.contagioPorMinuto(e) * dt);
    e.sanos -= nuevos; e.infectados += nuevos;

    // Detección: los infectados pasan a cuarentena si hay plazas
    var plazas = Math.max(0, Juego.plazasCuarentena(e) - e.aislados);
    var detectar = Math.min(plazas, e.infectados * 0.3 * (inv.test_rapido ? 2 : 1) * dt);
    e.infectados -= detectar; e.aislados += detectar;

    // Enfermería: cura primero a los aislados, gastando medicinas
    var lv = e.edificios.enfermeria;
    if (lv > 0) {
      var precio = inv.antivirales ? 2 : 3;
      var curar = Math.min(0.3 * lv * (inv.antivirales ? 1.5 : 1) * dt, e.aislados + e.infectados, e.recursos.medicinas / precio);
      var deAislados = Math.min(curar, e.aislados);
      e.aislados -= deAislados; e.infectados -= curar - deAislados;
      e.sanos += curar; e.curados += curar; e.recursos.medicinas -= curar * precio;
    }

    // Sin tratamiento: unos se recuperan solos y otros mueren
    var muerte = 0.008 * dt, cura = 0.015 * dt;
    var mi = e.infectados * muerte, ma = e.aislados * muerte;
    var ci = e.infectados * cura, ca = e.aislados * cura;
    e.infectados -= mi + ci; e.aislados -= ma + ca; e.sanos += ci + ca; e.muertos += mi + ma;
    if (e.hambre) {
      var mh = e.sanos * 0.02 * dt;
      e.sanos -= mh; e.muertos += mh;
    }

    // Radio: llegan supervivientes si hay camas
    if (e.edificios.radio > 0 && Juego.total(e) < Juego.capacidad(e)) {
      var llegan = Math.min(Juego.capacidad(e) - Juego.total(e), e.edificios.radio / 8 * (inv.radio_larga ? 1.5 : 1) * dt);
      e.sanos += llegan * 0.8; e.infectados += llegan * (inv.vacuna ? 0 : 0.2);
      if (inv.vacuna) e.sanos += llegan * 0.2;
    }

    // Brote
    var tot = Juego.total(e);
    var brote = tot > 0 && (e.infectados + e.aislados) / tot > 0.25;
    if (brote && !e.brote) Juego.anotar(e, "🚨 ¡BROTE! Más de un 25 % está infectado: la producción baja un 40 %.");
    if (!brote && e.brote) Juego.anotar(e, "✅ El brote está controlado.");
    e.brote = brote;

    // Obras e investigación
    if (e.obra && e.t >= e.obra.fin) {
      var id = e.obra.id;
      e.edificios[id] += 1; e.obra = null;
      Juego.anotar(e, "🏗️ " + D.edificios[id].nombre + " sube a nivel " + e.edificios[id] + ".");
    }
    if (e.estudio && e.t >= e.estudio.fin) {
      var x = e.estudio.id;
      e.investigado[x] = true; e.estudio = null;
      Juego.anotar(e, "🔬 Investigación terminada: " + D.investigacion[x].nombre + ".");
      if (x === "vacuna") {
        e.victoria = true;
        e.sanos += e.infectados + e.aislados; e.curados += e.infectados + e.aislados; e.infectados = 0; e.aislados = 0;
        Juego.anotar(e, "🏆 ¡Habéis creado la VACUNA! El refugio es libre de la plaga.");
      }
    }

    // Eventos al azar
    if (conEventos && !e.victoria && e.t >= e.proximoEvento) {
      Juego.evento(e, D.eventos[Math.floor(azar() * D.eventos.length)]);
      e.proximoEvento = e.t + 180 + Math.floor(azar() * 180);
    }

    if (Juego.total(e) < 0.5) {
      e.derrota = true;
      Juego.anotar(e, "💀 No queda nadie en el refugio. La plaga ha ganado.");
    }
  },

  evento: function (e, ev) {
    var f = ev.efecto, lim = Juego.limite(e);
    for (var r in D.recursos) if (f[r]) e.recursos[r] = Math.min(lim, e.recursos[r] + f[r]);
    if (f.materialesPct) e.recursos.materiales *= 1 + f.materialesPct;
    if (f.infectar) { var n = Math.min(f.infectar, e.sanos); e.sanos -= n; e.infectados += n; }
    if (f.llegan && Juego.total(e) < Juego.capacidad(e)) e.sanos += f.llegan;
    Juego.anotar(e, ev.texto);
  }
};

if (typeof module !== "undefined") module.exports = Juego;
