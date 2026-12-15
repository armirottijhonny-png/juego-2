// Mapa animado del refugio: edificios, supervivientes que trabajan y exploradores que salen a las ruinas.
// Es solo visual: lee el estado del juego pero nunca lo cambia.
var Mapa = (function () {
  var W = 400, H = 560, BW = 90, BH = 70;
  var SITIO = {
    almacen: [20, 165], mando: [155, 165], taller: [290, 165],
    huerto: [20, 265], laboratorio: [155, 265], depurador: [290, 265],
    barracones: [20, 365], enfermeria: [155, 365], cuarentena: [290, 365],
    radio: [20, 465]
  };
  var COLOR = {
    mando: "#55657a", almacen: "#7d5a37", taller: "#6a6a6a", huerto: "#3d7a3a", depurador: "#3a6c8c",
    laboratorio: "#8d8fa3", barracones: "#7b6a48", enfermeria: "#b9bcc0", cuarentena: "#9c8424", radio: "#4b4b5e"
  };
  var CALLES = [152, 254, 354, 454, 548];   // calles horizontales
  var VERTICALES = [132, 267];              // pasillos verticales entre columnas
  var HOGUERA = { x: 268, y: 500 };
  var PUERTA = { x: 200, y: 152 }, FUERA = { x: 200, y: 118 };
  var CAMISAS = ["#c0553b", "#3b7fc0", "#d9a13b", "#6a9c4a", "#8a5cb0", "#c07a9a", "#4aa3a3", "#b0b0b0"];

  var lienzo, ctx, leerEstado, alTocar, animacion = null, antes = 0;
  var gente = [], textos = [], emisores = {}, ruinas = null, sigId = 1, primeraVez = true, sincro = 0;

  // ---------- utilidades ----------
  function azar(a, b) { return a + Math.random() * (b - a); }
  function elegir(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
  function frente(id) { var s = SITIO[id]; return { x: s[0] + BW / 2 + azar(-25, 25), y: s[1] + BH + 9 }; }
  function calleMasCerca(y) {
    var m = CALLES[0];
    CALLES.forEach(function (c) { if (Math.abs(c - y) < Math.abs(m - y)) m = c; });
    return m;
  }
  function ruta(a, b) {   // por calles: baja a la calle, cruza por un pasillo vertical y llega
    var sa = calleMasCerca(a.y), sb = calleMasCerca(b.y), p = [{ x: a.x, y: sa }];
    if (sa !== sb) {
      var vx = Math.abs(VERTICALES[0] - (a.x + b.x) / 2) < Math.abs(VERTICALES[1] - (a.x + b.x) / 2) ? VERTICALES[0] : VERTICALES[1];
      p.push({ x: vx, y: sa }, { x: vx, y: sb });
    }
    p.push({ x: b.x, y: sb }, { x: b.x, y: b.y });
    return p;
  }
  function puntoCalle() {
    var y = elegir(CALLES.slice(1)), x = azar(20, 380);
    return { x: x, y: y + azar(-3, 3) };
  }
  function puntoRuinas() { return { x: azar(25, 375), y: azar(35, 105) }; }
  function puntoCuarentena() { var s = SITIO.cuarentena; return { x: s[0] + azar(14, BW - 14), y: s[1] + azar(22, BH - 10) }; }
  function flotar(x, y, texto) { if (textos.length < 40) textos.push({ x: x, y: y, texto: texto, vida: 1.6 }); }

  // ---------- supervivientes ----------
  function nuevo(tipo, x, y) {
    return { id: sigId++, tipo: tipo, x: x, y: y, ruta: [], espera: azar(0, 2), tarea: null,
      camisa: elegir(CAMISAS), fase: Math.random() * 6 };
  }
  function cambiar(p, tipo) { p.tipo = tipo; p.tarea = null; p.ruta = []; p.espera = 0; p.carga = false; }

  function sincronizar(e) {
    var meta = { sano: Math.round(e.sanos), inf: Math.round(e.infectados), ais: Math.round(e.aislados) };
    var tope = 60, tot = meta.sano + meta.inf + meta.ais;
    if (tot > tope) { var k = tope / tot; meta.sano = Math.round(meta.sano * k); meta.inf = Math.round(meta.inf * k); meta.ais = Math.round(meta.ais * k); }
    var cuenta = function (t) { return gente.filter(function (p) { return p.tipo === t; }).length; };
    [["inf", "ais"], ["inf", "sano"], ["ais", "sano"], ["sano", "inf"], ["sano", "ais"]].forEach(function (par) {
      while (cuenta(par[0]) > meta[par[0]] && cuenta(par[1]) < meta[par[1]]) {
        var p = elegir(gente.filter(function (q) { return q.tipo === par[0]; }));
        cambiar(p, par[1]);
        if (par[1] === "sano") flotar(p.x, p.y - 12, "💚");
        if (par[1] === "inf") flotar(p.x, p.y - 12, "🤒");
      }
    });
    ["sano", "inf", "ais"].forEach(function (t) {
      while (cuenta(t) > meta[t]) {
        var p = elegir(gente.filter(function (q) { return q.tipo === t; }));
        gente.splice(gente.indexOf(p), 1);
        if (!primeraVez) flotar(p.x, p.y - 12, "✝️");
      }
      while (cuenta(t) < meta[t]) {
        var pos = t === "ais" ? puntoCuarentena() : primeraVez ? puntoCalle() : { x: FUERA.x, y: FUERA.y - 30 };
        var n = nuevo(t, pos.x, pos.y);
        if (!primeraVez && t !== "ais") { n.ruta = [{ x: FUERA.x, y: FUERA.y }, PUERTA].concat(ruta(PUERTA, puntoCalle())); flotar(n.x, n.y - 12, "👋"); }
        gente.push(n);
      }
    });
    primeraVez = false;
  }

  function nuevaTarea(p, e) {
    var b = e.edificios;
    if (p.tipo === "ais") {
      var dentro = p.x > SITIO.cuarentena[0] && p.x < SITIO.cuarentena[0] + BW && p.y > SITIO.cuarentena[1] && p.y < SITIO.cuarentena[1] + BH;
      p.ruta = !b.cuarentena ? ruta(p, puntoCalle()) : dentro ? [puntoCuarentena()] : ruta(p, frente("cuarentena")).concat([puntoCuarentena()]);
      p.espera = azar(2, 5); return;
    }
    if (p.tipo === "inf") {
      p.ruta = ruta(p, puntoCalle()); p.espera = azar(2, 6); return;
    }
    var exploradores = gente.filter(function (q) { return q.tarea && q.tarea.tipo === "explorar"; }).length;
    var sanos = gente.filter(function (q) { return q.tipo === "sano"; }).length;
    var quiero = Math.min(Math.floor(sanos / 3), 1 + b.taller);
    if (exploradores < quiero && Math.random() < 0.6) {
      p.tarea = { tipo: "explorar", fase: "ida" };
      p.ruta = ruta(p, PUERTA).concat([FUERA, puntoRuinas()]);
      return;
    }
    var lugares = [];
    for (var id in SITIO) if (b[id] > 0 && id !== "cuarentena") for (var i = 0; i < b[id]; i++) lugares.push(id);
    if (lugares.length && Math.random() < 0.75) {
      var id2 = elegir(lugares);
      p.tarea = { tipo: "trabajar", donde: id2 };
      p.ruta = ruta(p, frente(id2));
      return;
    }
    if (Math.random() < 0.5) {
      var ang = azar(0, 6.28), rad = azar(16, 26);
      p.ruta = ruta(p, { x: HOGUERA.x, y: 454 }).concat([{ x: HOGUERA.x + Math.cos(ang) * rad, y: HOGUERA.y + Math.sin(ang) * rad * 0.6 }]);
      p.espera = azar(4, 9); return;
    }
    p.ruta = ruta(p, puntoCalle()); p.espera = azar(1, 4);
  }

  function llegar(p, e) {
    var t = p.tarea;
    if (!t) return;
    if (t.tipo === "explorar") {
      if (t.fase === "ida") { t.fase = "buscar"; p.espera = azar(3, 5); return; }
      if (t.fase === "buscar") {
        t.fase = "vuelta"; p.carga = true;
        var dest = frente(e.edificios.almacen ? "almacen" : "taller");
        p.ruta = [FUERA, PUERTA].concat(ruta(PUERTA, dest));
        return;
      }
      if (t.fase === "vuelta") { p.carga = false; flotar(p.x, p.y - 14, "+🔩"); p.tarea = null; p.espera = azar(0.5, 1.5); return; }
    }
    if (t.tipo === "trabajar") {
      if (!t.trabajando) { t.trabajando = true; p.espera = azar(6, 14); return; }
      p.tarea = null;
    }
  }

  function mover(p, dt, e) {
    p.fase += dt * 8;
    if (p.ruta.length) {
      var vel = p.tipo === "sano" ? 34 : 16, d = p.ruta[0];
      var dx = d.x - p.x, dy = d.y - p.y, dist = Math.hypot(dx, dy);
      if (dist < 1.5) { p.x = d.x; p.y = d.y; p.ruta.shift(); p.anda = false; if (!p.ruta.length) llegar(p, e); return; }
      var paso = Math.min(dist, vel * dt);
      p.x += dx / dist * paso; p.y += dy / dist * paso; p.anda = true; p.mira = dx < 0 ? -1 : 1;
      return;
    }
    p.anda = false;
    if (p.espera > 0) { p.espera -= dt; return; }
    if (p.tarea) llegar(p, e); else nuevaTarea(p, e);
    if (!p.ruta.length && p.espera <= 0) nuevaTarea(p, e);
  }

  // ---------- dibujo ----------
  function dibujarFondo() {
    // ciudad en ruinas
    ctx.fillStyle = "#24262a"; ctx.fillRect(0, 0, W, 140);
    if (!ruinas) {
      ruinas = [];
      for (var i = 0; i < 9; i++) ruinas.push({ x: i * 46 + azar(-6, 6), w: azar(26, 40), h: azar(18, 34), c: elegir(["#3a3c41", "#34363b", "#40403f"]) });
      ruinas.coches = [{ x: 60, y: 92 }, { x: 300, y: 70 }, { x: 210, y: 100 }];
      ruinas.grietas = [];
      for (var j = 0; j < 14; j++) ruinas.grietas.push([azar(0, W), azar(40, 135), azar(-14, 14), azar(-6, 6)]);
    }
    ruinas.forEach(function (r) {
      ctx.fillStyle = r.c; ctx.beginPath();
      ctx.moveTo(r.x, 30); ctx.lineTo(r.x, 30 - r.h); ctx.lineTo(r.x + r.w * 0.4, 30 - r.h * 0.7);
      ctx.lineTo(r.x + r.w * 0.7, 30 - r.h); ctx.lineTo(r.x + r.w, 30 - r.h * 0.5); ctx.lineTo(r.x + r.w, 30); ctx.fill();
      ctx.fillStyle = "#1c1d20";
      for (var k = 0; k < 3; k++) ctx.fillRect(r.x + 5 + k * 9, 30 - r.h * 0.45, 4, 5);
    });
    ctx.fillStyle = "#2e3034"; ctx.fillRect(0, 30, W, 110);
    ctx.strokeStyle = "#1a1b1e"; ctx.lineWidth = 1;
    ruinas.grietas.forEach(function (g) { ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(g[0] + g[2], g[1] + g[3]); ctx.stroke(); });
    ruinas.coches.forEach(function (c) {
      ctx.fillStyle = "#5a3b2e"; ctx.fillRect(c.x, c.y, 26, 13); ctx.fillStyle = "#2a2020"; ctx.fillRect(c.x + 5, c.y + 2, 14, 9);
    });
    ctx.font = "11px sans-serif"; ctx.fillStyle = "#8a8f96"; ctx.textAlign = "left";
    ctx.fillText("RUINAS DE LA CIUDAD", 8, 132);

    // patio del refugio
    ctx.fillStyle = "#3b3a33"; ctx.fillRect(0, 140, W, H - 140);
    ctx.fillStyle = "#45443b";
    CALLES.forEach(function (y) { ctx.fillRect(0, y - 6, W, 12); });
    VERTICALES.forEach(function (x) { ctx.fillRect(x - 6, 146, 12, H - 146); });
    ctx.fillRect(PUERTA.x - 6, 140, 12, 14);

    // muro con puerta
    ctx.fillStyle = "#6d6e6a"; ctx.fillRect(0, 138, PUERTA.x - 16, 8); ctx.fillRect(PUERTA.x + 16, 138, W, 8);
    ctx.strokeStyle = "#9a9a90"; ctx.lineWidth = 1;
    for (var x = 2; x < W; x += 8) { if (Math.abs(x - PUERTA.x) < 18) continue; ctx.beginPath(); ctx.moveTo(x, 136); ctx.lineTo(x + 4, 133); ctx.lineTo(x + 8, 136); ctx.stroke(); }
    ctx.fillStyle = "#c8d64a"; ctx.fillRect(PUERTA.x - 18, 136, 4, 12); ctx.fillRect(PUERTA.x + 14, 136, 4, 12);
  }

  function dibujarHoguera(t) {
    var x = HOGUERA.x, y = HOGUERA.y;
    ctx.fillStyle = "#4a3a2a"; ctx.fillRect(x - 60, y - 28, 6, 18); ctx.fillRect(x + 56, y - 28, 6, 18);   // bancos
    ctx.fillStyle = "#5a5a55";
    for (var i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 0.785) * 9, y + Math.sin(i * 0.785) * 6, 2.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#6b4a2a"; ctx.fillRect(x - 7, y - 2, 14, 3);
    for (var k = 0; k < 3; k++) {
      var h = 9 + Math.sin(t * 9 + k * 2) * 3;
      ctx.fillStyle = k === 1 ? "#ffd24a" : "#ff7a2a";
      ctx.beginPath(); ctx.moveTo(x - 5 + k * 4, y); ctx.quadraticCurveTo(x - 4 + k * 4, y - h, x - 1 + k * 4 + Math.sin(t * 7 + k) , y - h - 3);
      ctx.quadraticCurveTo(x + 1 + k * 4, y - h / 2, x + 2 + k * 4, y); ctx.fill();
    }
    var g = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 40);
    g.addColorStop(0, "rgba(255,150,60,0.25)"); g.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = g; ctx.fillRect(x - 40, y - 44, 80, 80);
  }

  function dibujarEdificio(id, e, t) {
    var s = SITIO[id], x = s[0], y = s[1], n = e.edificios[id], d = DATOS.edificios[id];
    var obra = e.obra && e.obra.id === id;
    ctx.save();
    if (!n && !obra) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = "#6b6a60"; ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, BW - 4, BH - 4); ctx.setLineDash([]);
      ctx.globalAlpha = 0.55; ctx.font = "20px sans-serif"; ctx.textAlign = "center"; ctx.fillText(d.icono, x + BW / 2, y + 36);
      ctx.font = "10px sans-serif"; ctx.fillStyle = "#c9c6b8"; ctx.fillText("＋ " + d.nombre.split(" ")[0], x + BW / 2, y + 56);
      ctx.restore(); return;
    }
    if (id === "cuarentena") {
      ctx.fillStyle = "#3f3d30"; ctx.fillRect(x, y, BW, BH);
      ctx.lineWidth = 4;
      for (var i = 0; i < 2 * (BW + BH); i += 10) {
        ctx.strokeStyle = (i / 10) % 2 ? "#1d1d1d" : "#e0c12a";
        var p1 = perimetro(x, y, i), p2 = perimetro(x, y, i + 10);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      ctx.fillStyle = "#d8d3c0"; ctx.beginPath(); ctx.moveTo(x + 8, y + 26); ctx.lineTo(x + 24, y + 8); ctx.lineTo(x + 40, y + 26); ctx.fill();
    } else if (id === "huerto") {
      ctx.fillStyle = "#5a4630"; ctx.fillRect(x, y, BW, BH);
      for (var f = 0; f < 4; f++) {
        ctx.fillStyle = "#4f9a3f";
        for (var c = 0; c < 7; c++) { ctx.beginPath(); ctx.arc(x + 9 + c * 12, y + 12 + f * 16 + Math.sin(t * 2 + c) * 0.8, 4, 0, 7); ctx.fill(); }
      }
    } else if (id === "radio") {
      ctx.fillStyle = "#3f3f4c"; ctx.fillRect(x + 10, y + 34, 70, 34);
      ctx.strokeStyle = "#9aa0aa"; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(x + 45, y + 34); ctx.lineTo(x + 45, y - 2); ctx.moveTo(x + 35, y + 34); ctx.lineTo(x + 45, y + 4); ctx.lineTo(x + 55, y + 34); ctx.stroke();
      ctx.fillStyle = Math.sin(t * 4) > 0 ? "#ff4a3a" : "#5a1a16"; ctx.beginPath(); ctx.arc(x + 45, y - 3, 3, 0, 7); ctx.fill();
      if (n) { ctx.strokeStyle = "rgba(200,214,74," + (0.6 - (t % 1.5) / 2.5) + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + 45, y - 3, 6 + (t % 1.5) * 14, -2.6, -0.5); ctx.stroke(); }
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x + 4, y + 6, BW, BH);
      ctx.fillStyle = COLOR[id]; ctx.fillRect(x, y, BW, BH);
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x, y, BW, 12);
      ctx.fillStyle = "rgba(255,240,180,0.18)";
      for (var v = 0; v < 3; v++) ctx.fillRect(x + 10 + v * 26, y + 46, 14, 10);
      ctx.fillStyle = "#2a241c"; ctx.fillRect(x + BW / 2 - 7, y + BH - 14, 14, 14);
      if (id === "enfermeria") { ctx.fillStyle = "#d33"; ctx.fillRect(x + BW - 22, y + 16, 12, 4); ctx.fillRect(x + BW - 18, y + 12, 4, 12); }
      if (id === "laboratorio") { ctx.fillStyle = "rgba(120,255,170," + (0.3 + 0.2 * Math.sin(t * 3)) + ")"; ctx.fillRect(x + 62, y + 46, 14, 10); }
      ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.fillText(d.icono, x + BW / 2, y + 38);
    }
    if (n) {
      ctx.fillStyle = "#14171a"; ctx.beginPath(); ctx.arc(x + BW - 6, y + 6, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "#c8d64a"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.fillText(n, x + BW - 6, y + 9.5);
    }
    if (obra) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, BW, BH); ctx.clip();
      ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 2;
      for (var a = -BH; a < BW; a += 14) { ctx.beginPath(); ctx.moveTo(x + a, y + BH); ctx.lineTo(x + a + BH, y); ctx.stroke(); }
      ctx.restore();
      var prog = Math.min(1, (e.t - e.obra.inicio) / (e.obra.fin - e.obra.inicio));
      ctx.fillStyle = "#111"; ctx.fillRect(x + 6, y + BH - 8, BW - 12, 5);
      ctx.fillStyle = "#c8d64a"; ctx.fillRect(x + 6, y + BH - 8, (BW - 12) * prog, 5);
      ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🔨", x + BW / 2 + Math.sin(t * 10) * 3, y + 20 + Math.abs(Math.sin(t * 10)) * 3);
    }
    ctx.restore();
  }
  function perimetro(x, y, i) {
    i = i % (2 * (BW + BH));
    if (i < BW) return { x: x + i, y: y };
    if (i < BW + BH) return { x: x + BW, y: y + i - BW };
    if (i < 2 * BW + BH) return { x: x + BW - (i - BW - BH), y: y + BH };
    return { x: x, y: y + BH - (i - 2 * BW - BH) };
  }

  function dibujarPersona(p, e) {
    var bote = p.anda ? Math.abs(Math.sin(p.fase)) * 2 : 0;
    var x = p.x, y = p.y - bote, piel = p.tipo === "sano" ? "#e2b48c" : "#9cc27a";
    ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 5, 2, 0, 0, 7); ctx.fill();
    if (p.anda) {   // piernas
      ctx.strokeStyle = "#2b2b33"; ctx.lineWidth = 2; var pz = Math.sin(p.fase) * 3;
      ctx.beginPath(); ctx.moveTo(x - 1.5, y - 4); ctx.lineTo(x - 1.5 + pz, y); ctx.moveTo(x + 1.5, y - 4); ctx.lineTo(x + 1.5 - pz, y); ctx.stroke();
    }
    ctx.fillStyle = p.tipo === "sano" ? p.camisa : "#6b7d4f";
    ctx.fillRect(x - 3.5, y - 11, 7, 8);
    ctx.fillStyle = piel; ctx.beginPath(); ctx.arc(x, y - 14, 3.6, 0, 7); ctx.fill();
    if (e.investigado.mascarillas) { ctx.fillStyle = "#eef2f4"; ctx.fillRect(x - 2.6, y - 13.6, 5.2, 2.4); }
    if (p.carga) { ctx.fillStyle = "#a67a3c"; ctx.fillRect(x - 5, y - 23, 10, 7); ctx.strokeStyle = "#6e4f22"; ctx.lineWidth = 1; ctx.strokeRect(x - 5, y - 23, 10, 7); }
    if (p.tarea && p.tarea.tipo === "explorar" && p.tarea.fase === "buscar" && !p.ruta.length) {
      ctx.font = "10px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🔍", x + Math.sin(p.fase) * 3, y - 20);
    }
    if (p.tarea && p.tarea.trabajando && !p.ruta.length) {
      ctx.font = "9px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🔧", x + 5, y - 10 - Math.abs(Math.sin(p.fase * 1.5)) * 3);
    }
    if (p.tipo !== "sano" && Math.sin(p.fase * 0.5) > 0.6) { ctx.font = "8px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🦠", x + 6, y - 18); }
  }

  function dibujarNoche(e, t) {
    var f = (e.t % 1200) / 1200;   // un día de juego dura 20 minutos
    var oscuro = f < 0.65 ? 0 : f < 0.72 ? (f - 0.65) / 0.07 : f < 0.95 ? 1 : (1 - f) / 0.05;
    if (oscuro <= 0) return;
    ctx.fillStyle = "rgba(6,10,32," + (0.55 * oscuro) + ")"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (var id in SITIO) {
      if (!e.edificios[id] || id === "huerto" || id === "cuarentena") continue;
      var s = SITIO[id], g = ctx.createRadialGradient(s[0] + BW / 2, s[1] + BH - 10, 2, s[0] + BW / 2, s[1] + BH - 10, 46);
      g.addColorStop(0, "rgba(255,190,90," + (0.35 * oscuro) + ")"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.fillRect(s[0] - 20, s[1] - 10, BW + 40, BH + 50);
    }
    var h = ctx.createRadialGradient(HOGUERA.x, HOGUERA.y, 2, HOGUERA.x, HOGUERA.y, 60);
    h.addColorStop(0, "rgba(255,140,50," + (0.5 * oscuro) + ")"); h.addColorStop(1, "rgba(255,140,50,0)");
    ctx.fillStyle = h; ctx.fillRect(HOGUERA.x - 60, HOGUERA.y - 60, 120, 120);
    ctx.restore();
  }

  function dibujarBrote(t) {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, "rgba(200,30,30,0)"); g.addColorStop(1, "rgba(200,30,30," + (0.35 + 0.15 * Math.sin(t * 3)) + ")");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // ---------- bucle ----------
  function emitir(e, dt) {   // iconos que salen de los edificios según lo que producen
    var b = Juego.balance(e);
    for (var id in DATOS.edificios) {
      var pr = DATOS.edificios[id].produce;
      if (!pr || !e.edificios[id]) continue;
      var r = Object.keys(pr)[0], porMin = b.prod[r] * pr[r] * e.edificios[id] / Math.max(0.01, sumaProd(e, r));
      if (porMin <= 0) continue;
      emisores[id] = (emisores[id] || azar(0, 3)) - dt;
      if (emisores[id] <= 0) {
        emisores[id] = Math.max(2.5, Math.min(9, 60 / porMin * 2));
        var s = SITIO[id];
        flotar(s[0] + BW / 2 + azar(-15, 15), s[1] + 4, "+" + DATOS.recursos[r].icono);
      }
    }
  }
  function sumaProd(e, r) {
    var s = 0;
    for (var id in DATOS.edificios) { var pr = DATOS.edificios[id].produce; if (pr && pr[r]) s += pr[r] * e.edificios[id]; }
    return s;
  }

  function cuadro(ahora) {
    var dt = Math.min(0.1, (ahora - antes) / 1000 || 0); antes = ahora;
    var e = leerEstado(), t = ahora / 1000;
    sincro -= dt;
    if (sincro <= 0) { sincronizar(e); sincro = 0.5; }
    gente.forEach(function (p) { mover(p, dt, e); });
    emitir(e, dt);

    ctx.setTransform(lienzo.width / W, 0, 0, lienzo.height / H, 0, 0);
    dibujarFondo();
    for (var id in SITIO) dibujarEdificio(id, e, t);
    dibujarHoguera(t);
    gente.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (p) { dibujarPersona(p, e); });
    textos.forEach(function (f) {
      f.vida -= dt; f.y -= dt * 14;
      ctx.globalAlpha = Math.max(0, Math.min(1, f.vida)); ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#fff"; ctx.fillText(f.texto, f.x, f.y);
    });
    ctx.globalAlpha = 1;
    textos = textos.filter(function (f) { return f.vida > 0; });
    dibujarNoche(e, t);
    if (e.brote) dibujarBrote(t);
    animacion = requestAnimationFrame(cuadro);
  }

  function tocar(ev) {
    var r = lienzo.getBoundingClientRect();
    var x = (ev.clientX - r.left) * W / r.width, y = (ev.clientY - r.top) * H / r.height;
    for (var id in SITIO) {
      var s = SITIO[id];
      if (x >= s[0] && x <= s[0] + BW && y >= s[1] - 6 && y <= s[1] + BH) { alTocar(id); return; }
    }
  }

  return {
    iniciar: function (elemento, estado, tocarEdificio) {
      lienzo = elemento; ctx = lienzo.getContext("2d"); leerEstado = estado; alTocar = tocarEdificio;
      var esc = Math.min(3, window.devicePixelRatio || 1);
      lienzo.width = W * esc; lienzo.height = H * esc;
      lienzo.addEventListener("click", tocar);
      if (animacion) cancelAnimationFrame(animacion);
      antes = performance.now();
      animacion = requestAnimationFrame(cuadro);
    },
    parar: function () { if (animacion) cancelAnimationFrame(animacion); animacion = null; },
    reiniciar: function () { gente = []; textos = []; primeraVez = true; }
  };
})();
