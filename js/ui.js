// Pantalla de Refugio Cero: dibuja el estado, atiende los botones y guarda la partida.
(function () {
  var CLAVE = "refugio-cero";
  var MAX_AUSENCIA = 8 * 3600;   // segundos que el refugio avanza sin jugar
  var VEL = Math.max(1, Number(new URLSearchParams(location.search).get("vel")) || 1);  // ?vel=10 para probar

  var e = cargar();
  var pestana = null;   // panel abierto (null = solo el mundo 3D)
  var TITULOS = { refugio: "🏚️ Edificios", poblacion: "👥 Población", investigacion: "🔬 Investigación", diario: "📓 Diario" };
  var $ = function (id) { return document.getElementById(id); };

  // ---------- formato ----------
  function num(x) { return x >= 10000 ? (x / 1000).toFixed(1) + "k" : String(Math.floor(x)); }
  function personas(x) { return String(Math.round(x)); }
  function tiempo(s) {
    s = Math.max(0, Math.ceil(s));
    if (s < 60) return s + " s";
    if (s < 3600) return Math.floor(s / 60) + " min" + (s % 60 ? " " + (s % 60) + " s" : "");
    return Math.floor(s / 3600) + " h " + Math.floor((s % 3600) / 60) + " min";
  }
  function costeHtml(c) {
    return Object.keys(c).map(function (r) {
      var falta = e.recursos[r] < c[r];
      return '<span class="' + (falta ? "falta" : "") + '">' + DATOS.recursos[r].icono + " " + c[r] + "</span>";
    }).join(" &nbsp;");
  }
  function progreso(tarea) { return Math.min(100, 100 * (e.t - tarea.inicio) / (tarea.fin - tarea.inicio)); }

  // ---------- cabecera ----------
  function dibujarCabecera() {
    $("dia").textContent = "Día " + (Math.floor(e.t / 1200) + 1);
    var b = Juego.balance(e), lim = Juego.limite(e);
    $("recursos").innerHTML = Object.keys(DATOS.recursos).map(function (r) {
      var neto = b.prod[r] - b.gasto[r];
      return '<div class="recurso' + (e.recursos[r] >= lim - 1 ? " lleno" : "") + '" title="' + DATOS.recursos[r].nombre + " (máx. " + lim + ')">' +
        DATOS.recursos[r].icono + "<b>" + num(e.recursos[r]) + "</b>" +
        '<small class="' + (neto < 0 ? "menos" : "") + '">' + (neto >= 0 ? "+" : "") + neto.toFixed(1) + "/min</small></div>";
    }).join("");

    var inf = e.infectados + e.aislados, tot = Juego.total(e);
    var marcas = "";
    if (e.brote) marcas += '<span class="etiqueta peligro">BROTE</span>';
    if (e.hambre) marcas += '<span class="etiqueta peligro">SIN COMIDA O AGUA</span>';
    if (!e.brote && inf >= 0.5) marcas += '<span class="etiqueta aviso">Contagios</span>';
    if (inf < 0.5 && !e.hambre) marcas += '<span class="etiqueta bien">Refugio sano</span>';
    $("poblacion").innerHTML =
      "<span>👥 " + personas(tot) + " / " + Juego.capacidad(e) + "</span>" +
      "<span>🙂 " + personas(e.sanos) + " sanos</span>" +
      "<span>🤒 " + personas(e.infectados) + " sueltos</span>" +
      "<span>🚧 " + personas(e.aislados) + " aislados</span>" + marcas;
  }

  // ---------- pestañas ----------
  function vistaRefugio() {
    var h = "";
    if (e.obra) {
      var b = DATOS.edificios[e.obra.id];
      h += '<div class="en-marcha">🏗️ Construyendo <b>' + b.nombre + " nivel " + (e.edificios[e.obra.id] + 1) + "</b> · faltan " +
        tiempo(e.obra.fin - e.t) + '<div class="barra"><i style="width:' + progreso(e.obra) + '%"></i></div></div>';
    } else {
      h += '<div class="en-marcha vacio">Ninguna obra en marcha. Elige un edificio para construir o mejorar.</div>';
    }
    h += '<div class="rejilla">';
    for (var id in DATOS.edificios) h += tarjetaEdificio(id);
    return h + "</div>";
  }

  function tarjetaEdificio(id) {
    var d = DATOS.edificios[id], n = e.edificios[id];
    var motivo = Juego.motivoNoMejorar(e, id);
    var efecto = efectoEdificio(id, n);
    var h = '<div class="tarjeta' + (n === 0 ? " bloqueada" : "") + '">' +
      '<div class="cabeza"><strong>' + d.icono + " " + d.nombre + '</strong><span class="nivel">' + (n ? "Nivel " + n : "Sin construir") + "</span></div>" +
      '<div class="texto">' + d.texto + "</div>" +
      (efecto ? '<div class="efecto">' + efecto + "</div>" : "");
    if (e.obra && e.obra.id === id) {
      h += '<div class="efecto">🏗️ En obras · faltan ' + tiempo(e.obra.fin - e.t) + "</div>";
    } else if (n < d.max) {
      h += '<div class="coste">' + costeHtml(Juego.coste(id, n)) + " &nbsp;⏱️ " + tiempo(Juego.tiempoObra(e, id)) + "</div>" +
        '<button class="accion" data-mejorar="' + id + '"' + (motivo ? " disabled" : "") + ">" +
        (motivo || (n ? "Mejorar a nivel " + (n + 1) : "Construir")) + "</button>";
    } else {
      h += '<div class="efecto">Nivel máximo</div>';
    }
    return h + "</div>";
  }

  function estadoTareas() {
    var h = "";
    if (e.obra) {
      h += '<div class="en-marcha">🏗️ ' + DATOS.edificios[e.obra.id].nombre + " nivel " + (e.edificios[e.obra.id] + 1) + " · faltan " +
        tiempo(e.obra.fin - e.t) + '<div class="barra"><i style="width:' + progreso(e.obra) + '%"></i></div></div>';
    }
    if (e.estudio) {
      h += '<div class="en-marcha">🔬 ' + DATOS.investigacion[e.estudio.id].nombre + " · faltan " + tiempo(e.estudio.fin - e.t) +
        '<div class="barra"><i style="width:' + progreso(e.estudio) + '%"></i></div></div>';
    }
    return h;
  }

  function tocarEdificio(id) {
    aviso("", tarjetaEdificio(id), "Cerrar");
  }

  function efectoEdificio(id, n) {
    if (!n) return "";
    var d = DATOS.edificios[id];
    if (d.produce) {
      var r = Object.keys(d.produce)[0];
      return "Produce " + (d.produce[r] * n).toFixed(1) + " " + DATOS.recursos[r].icono + "/min (con todos sanos)";
    }
    switch (id) {
      case "mando": return "Permite edificios hasta nivel " + n;
      case "almacen": return "Límite de cada recurso: " + Juego.limite(e);
      case "barracones": return "Camas: " + Juego.capacidad(e);
      case "enfermeria": return "Cura " + (0.3 * n * (e.investigado.antivirales ? 1.5 : 1)).toFixed(1) + " personas/min";
      case "cuarentena": return "Plazas de aislamiento: " + Juego.plazasCuarentena(e).toFixed(0);
      case "radio": return "Llegan unos " + (n / 8 * (e.investigado.radio_larga ? 1.5 : 1) * 60).toFixed(1) + " supervivientes/hora si hay camas";
    }
    return "";
  }

  function vistaPoblacion() {
    var tot = Juego.total(e), inf = e.infectados + e.aislados;
    var b = Juego.balance(e);
    var h = '<div class="datos">' +
      dato(personas(tot) + " / " + Juego.capacidad(e), "personas en el refugio / camas") +
      dato(Math.round(100 * b.eficiencia) + " %", "eficiencia de trabajo (solo trabajan los sanos" + (e.brote ? ", y el brote resta un 40 %" : "") + ")") +
      dato(personas(inf) + (tot ? " (" + Math.round(100 * inf / tot) + " %)" : ""), "infectados en total; con más del 25 % hay brote") +
      dato(Juego.contagioPorMinuto(e).toFixed(2), "contagios nuevos por minuto") +
      dato(personas(e.aislados) + " / " + Juego.plazasCuarentena(e).toFixed(0), "aislados / plazas de cuarentena") +
      dato(personas(e.curados), "curados") +
      dato(personas(e.muertos), "fallecidos") +
      "</div>";
    var consejos = [];
    if (e.edificios.cuarentena === 0) consejos.push("Construye la <b>Zona de cuarentena</b>: los infectados aislados ya no contagian.");
    if (e.edificios.enfermeria === 0) consejos.push("Construye la <b>Enfermería</b> para curar infectados con medicinas.");
    if (e.edificios.laboratorio === 0) consejos.push("Sin <b>Laboratorio</b> no hay medicinas ni investigación.");
    if (e.infectados >= 1 && e.aislados >= Juego.plazasCuarentena(e) - 0.5 && e.edificios.cuarentena > 0) consejos.push("La cuarentena está llena: mejórala o los infectados seguirán contagiando.");
    if (e.recursos.medicinas < 5 && inf >= 1 && e.edificios.enfermeria > 0) consejos.push("La enfermería no tiene medicinas.");
    var bal = Juego.balance(e);
    if (bal.prod.comida < bal.gasto.comida) consejos.push("Se consume más <b>comida</b> de la que se produce: mejora el Huerto.");
    if (bal.prod.agua < bal.gasto.agua) consejos.push("Se consume más <b>agua</b> de la que se produce: mejora el Depurador.");
    if (Juego.total(e) >= Juego.capacidad(e) - 0.5) consejos.push("No quedan camas: mejora los <b>Barracones</b> para que llegue más gente.");
    h += consejos.map(function (c) { return '<div class="consejo">💡 ' + c + "</div>"; }).join("");
    return h;
  }
  function dato(valor, texto) { return '<div class="dato"><b>' + valor + "</b><span>" + texto + "</span></div>"; }

  function vistaInvestigacion() {
    var h = "";
    if (e.estudio) {
      var x = DATOS.investigacion[e.estudio.id];
      h += '<div class="en-marcha">🔬 Investigando <b>' + x.nombre + "</b> · faltan " + tiempo(e.estudio.fin - e.t) +
        '<div class="barra"><i style="width:' + progreso(e.estudio) + '%"></i></div></div>';
    } else {
      h += '<div class="en-marcha vacio">' + (e.edificios.laboratorio ? "El laboratorio está libre. Elige qué investigar." : "Construye el Laboratorio para poder investigar.") + "</div>";
    }
    h += '<div class="rejilla">';
    for (var id in DATOS.investigacion) {
      var d = DATOS.investigacion[id], hecho = !!e.investigado[id];
      var motivo = Juego.motivoNoInvestigar(e, id);
      var bloq = !hecho && motivo && (motivo.indexOf("Requiere") === 0 || motivo.indexOf("Laboratorio") === 0 || motivo.indexOf("Construye") === 0);
      h += '<div class="tarjeta' + (hecho ? " hecha" : bloq ? " bloqueada" : "") + '">' +
        '<div class="cabeza"><strong>' + d.icono + " " + d.nombre + "</strong>" + (hecho ? '<span class="nivel">✔ Hecho</span>' : "") + "</div>" +
        '<div class="texto">' + d.texto + "</div>";
      if (!hecho) {
        h += '<div class="coste">' + costeHtml(d.coste) + " &nbsp;⏱️ " + tiempo(Juego.tiempoEstudio(e, id)) + "</div>" +
          '<button class="accion" data-investigar="' + id + '"' + (motivo ? " disabled" : "") + ">" + (motivo || "Investigar") + "</button>";
      }
      h += "</div>";
    }
    return h + "</div>";
  }

  function vistaDiario() {
    return '<ul class="diario">' + e.registro.map(function (r) {
      return "<li><time>Día " + (Math.floor(r.t / 1200) + 1) + "</time>" + r.texto + "</li>";
    }).join("") + "</ul>";
  }

  var VISTAS = { refugio: vistaRefugio, poblacion: vistaPoblacion, investigacion: vistaInvestigacion, diario: vistaDiario };

  function dibujar() {
    dibujarCabecera();
    $("tareas").innerHTML = estadoTareas();
    if (pestana) {
      var desplazado = $("contenido").scrollTop;
      $("contenido").innerHTML = VISTAS[pestana]();
      $("contenido").scrollTop = desplazado;
    }
    if ((e.victoria || e.derrota) && !e.finVisto) finDePartida();
  }

  // ---------- avisos ----------
  function aviso(titulo, cuerpo, boton) {
    $("aviso").innerHTML = '<div class="caja">' + (titulo ? "<h2>" + titulo + "</h2>" : "") + cuerpo +
      '<p><button class="accion" id="cerrar-aviso">' + (boton || "Seguir") + "</button></p></div>";
    $("aviso").classList.remove("oculto");
  }
  function finDePartida() {
    e.finVisto = true;
    if (e.victoria) {
      aviso("🏆 ¡Vacuna lista!", "<p>Has salvado el refugio en " + tiempo(e.t) + " de juego.</p><ul><li>Supervivientes: " +
        personas(Juego.total(e)) + "</li><li>Curados: " + personas(e.curados) + "</li><li>Fallecidos: " + personas(e.muertos) +
        "</li></ul><p>Puedes seguir jugando o empezar de nuevo.</p>");
    } else {
      aviso("💀 El refugio ha caído", "<p>No queda nadie. La próxima vez construye pronto la cuarentena y la enfermería.</p>", "Empezar de nuevo");
      $("cerrar-aviso").dataset.reiniciar = "1";
    }
  }

  // ---------- guardar y cargar ----------
  function guardar() {
    e.guardado = Date.now();
    try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch (err) { /* sin espacio: se sigue jugando */ }
  }
  function cargar() {
    var params = new URLSearchParams(location.search);
    if (params.has("nueva")) {   // index.html?nueva=1 empieza una partida desde cero
      try { localStorage.removeItem(CLAVE); } catch (err) { /* navegador sin almacenamiento */ }
      params.delete("nueva");
      history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : ""));
    }
    var txt = null;
    try { txt = localStorage.getItem(CLAVE); } catch (err) { /* navegador sin almacenamiento */ }
    if (!txt) return Juego.nuevoEstado();
    var s = JSON.parse(txt);
    var fuera = Math.min(MAX_AUSENCIA, Math.floor((Date.now() - (s.guardado || Date.now())) / 1000));
    if (fuera > 60 && !s.victoria && !s.derrota) {
      var antes = { pob: Juego.total(s), muertos: s.muertos, rec: Object.assign({}, s.recursos) };
      Juego.avanzar(s, fuera, Math.random, false);
      setTimeout(function () { resumenAusencia(s, fuera, antes); }, 0);
    }
    return s;
  }
  function resumenAusencia(s, fuera, antes) {
    var lineas = Object.keys(DATOS.recursos).map(function (r) {
      var d = s.recursos[r] - antes.rec[r];
      return "<li>" + DATOS.recursos[r].icono + " " + (d >= 0 ? "+" : "") + Math.round(d) + "</li>";
    }).join("");
    var dm = s.muertos - antes.muertos;
    aviso("Mientras no estabas (" + tiempo(fuera) + ")", "<ul>" + lineas +
      "<li>👥 " + personas(antes.pob) + " → " + personas(Juego.total(s)) + " personas</li>" +
      (dm >= 0.5 ? "<li>💀 " + personas(dm) + " fallecidos</li>" : "") + "</ul>");
  }

  // ---------- botones ----------
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.panel) {
      pestana = b.dataset.panel;
      $("panel-titulo").textContent = TITULOS[pestana];
      $("panel").classList.remove("oculto");
      $("contenido").scrollTop = 0;
    } else if (b.id === "cerrar-panel") {
      pestana = null;
      $("panel").classList.add("oculto");
    } else if (b.dataset.mejorar) {
      Juego.mejorar(e, b.dataset.mejorar);
      if (b.closest("#aviso")) $("aviso").classList.add("oculto");
    } else if (b.dataset.investigar) {
      Juego.investigar(e, b.dataset.investigar);
    } else if (b.id === "cerrar-aviso") {
      $("aviso").classList.add("oculto");
      if (b.dataset.reiniciar) nuevaPartida();
    } else if (b.id === "reiniciar") {
      if (confirm("¿Seguro? Se borrará la partida actual.")) nuevaPartida();
      return;
    } else {
      return;
    }
    guardar();
    dibujar();
  });

  function nuevaPartida() {
    e = Juego.nuevoEstado();
    if (window.Mundo) window.Mundo.reiniciar();
    guardar();
    dibujar();
  }

  // ---------- bucle ----------
  var ultimo = Date.now();
  setInterval(function () {
    var ahora = Date.now();
    var seg = Math.round((ahora - ultimo) / 1000 * VEL);
    if (seg < 1) return;
    ultimo = ahora;
    if (!e.derrota) Juego.avanzar(e, Math.min(seg, MAX_AUSENCIA), Math.random, true);
    dibujar();
  }, 1000);
  setInterval(guardar, 5000);
  window.addEventListener("beforeunload", guardar);
  document.addEventListener("visibilitychange", function () { if (document.hidden) guardar(); });

  // El mundo 3D (js/mundo3d.js) usa esto para leer el estado y avisar de cambios.
  window.Refugio = {
    estado: function () { return e; },
    guardar: guardar,
    dibujar: dibujar,
    ficha: tocarEdificio,
    abrirPanel: function (id) { var b = document.querySelector('[data-panel="' + id + '"]'); if (b) b.click(); },
    tiempo: tiempo, costeHtml: costeHtml
  };

  dibujar();
})();
