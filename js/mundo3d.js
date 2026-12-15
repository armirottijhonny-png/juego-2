// Mundo 3D de Refugio Cero: tu personaje recoge chatarra en las ruinas, la deja en el depósito
// y construye pisando las zonas de obra. Las reglas (recursos, contagios, investigación) siguen en juego.js.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const R = window.Refugio, D = window.DATOS, J = window.Juego;
const est = () => R.estado();

// ---------- distribución del mundo (metros; el norte es -z) ----------
const SITIO = {
  almacen: [-11, 3], mando: [-5.5, 3], taller: [5.5, 3], laboratorio: [11, 3],
  huerto: [-12, 12.5], depurador: [12, 12.5],
  radio: [-12, 22], barracones: [-5.5, 22], enfermeria: [5.5, 22], cuarentena: [12, 22]
};
const PLAZA = new THREE.Vector3(0, 0, 12.5);
const PUERTA_DENTRO = new THREE.Vector3(0, 0, 1), PUERTA_FUERA = new THREE.Vector3(0, 0, -4);
const DEPOSITO = new THREE.Vector3(0, 0, 4.2);
const REF = { x0: -15.5, x1: 15.5, z0: -1, z1: 27 };          // valla del refugio (puerta en x -2..2 al norte)
const MUNDO = { x0: -30, x1: 30, z0: -42, z1: 29.5 };
const ANIM_TRABAJO = { huerto: "Farm_Harvest", depurador: "Fixing_Kneeling", taller: "TreeChopping_Loop", laboratorio: "Interact",
  enfermeria: "Interact", mando: "Idle_Talking_Loop", radio: "Idle_TalkingPhone_Loop", almacen: "PickUp_Table", barracones: "Idle_FoldArms_Loop" };
const MAX_PERSONAS = 20;

function padDe(id) {   // zona de obra: delante del edificio, mirando a la plaza
  const s = SITIO[id], v = new THREE.Vector3(PLAZA.x - s[0], 0, PLAZA.z - s[1]).normalize().multiplyScalar(4.2);
  return new THREE.Vector3(s[0] + v.x, 0, s[1] + v.z);
}
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = l => l[Math.floor(Math.random() * l.length)];
const dentroRefugio = p => p.x > REF.x0 && p.x < REF.x1 && p.z > REF.z0 && p.z < REF.z1;

// ---------- escena ----------
const cont = document.getElementById("mundo");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
cont.prepend(renderer.domElement);

const escena = new THREE.Scene();
const DIA = new THREE.Color(0x6f6c63), NOCHE = new THREE.Color(0x0b0f1a), ROJO = new THREE.Color(0x4a1010);
escena.background = DIA.clone();
escena.fog = new THREE.Fog(DIA.clone(), 28, 62);
const camara = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
const OFFSET_CAM = new THREE.Vector3(0, 17, 12.5);

const cielo = new THREE.HemisphereLight(0xc8d2dc, 0x4a4236, 1.7);
escena.add(cielo);
const sol = new THREE.DirectionalLight(0xffe2b8, 2.2);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
escena.add(sol, sol.target);
const fuego = new THREE.PointLight(0xff8a3a, 6, 14, 1.6);
fuego.position.set(PLAZA.x, 1.2, PLAZA.z);
escena.add(fuego);

function redimensionar() {
  const w = cont.clientWidth, h = cont.clientHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.fov = w < h ? 62 : 50;
  camara.updateProjectionMatrix();
}
window.addEventListener("resize", redimensionar);

// ---------- carga de modelos ----------
const gestor = new THREE.LoadingManager();
gestor.onProgress = (url, hechos, total) => { document.getElementById("carga-pct").textContent = Math.round(100 * hechos / total) + " %"; };
const cargador = new GLTFLoader(gestor);
const cargar = url => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
const M = {};          // modelos estáticos
const ANIM = {};       // animaciones por nombre
let HEROE, ALDEANOS;

async function cargarTodo() {
  const kenney = ["building-small-a", "building-small-b", "building-small-c", "building-small-d", "building-garage",
    "road-straight", "road-straight-lightposts", "road-intersection", "grass-trees", "grass-trees-tall"];
  const kaykit = ["barrel", "crate_A_big", "sack", "tent", "wheelbarrow", "fence_wood_straight", "rock_single_A", "rock_single_C",
    "rock_single_E", "building_destroyed", "resource_stone", "resource_lumber"];
  const tareas = [
    ...kenney.map(n => cargar("assets/kenney/" + n + ".glb").then(g => { M[n] = g.scene; })),
    ...kaykit.map(n => cargar("assets/kaykit/" + n + ".gltf").then(g => { M[n] = g.scene; })),
    cargar("assets/personajes/Male_Ranger.gltf").then(g => { HEROE = g; }),
    cargar("assets/personajes/Male_Peasant.gltf").then(g => { ALDEANOS = [g]; return cargar("assets/personajes/Female_Peasant.gltf"); }).then(g => ALDEANOS.push(g)),
    cargar("assets/personajes/UAL1_Standard.glb").then(g => g.animations.forEach(guardarAnim)),
    cargar("assets/personajes/UAL2_Standard.glb").then(g => g.animations.forEach(guardarAnim))
  ];
  await Promise.all(tareas);
}
function guardarAnim(clip) {   // sin desplazamiento de la raíz: el personaje lo movemos nosotros
  clip.tracks = clip.tracks.filter(t => !(t.name.startsWith("root.") && t.name.endsWith(".position")));
  ANIM[clip.name] = clip;
}

function copia(nombre, escala, tinte) {
  const o = M[nombre].clone(true);
  o.scale.setScalar(escala);
  o.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true;
    if (tinte !== undefined) { m.material = m.material.clone(); m.material.color.multiply(new THREE.Color(tinte)); }
  });
  return o;
}
function caja(w, h, d, color, emisivo) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: emisivo || 0 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cilindro(r1, r2, h, color, lados) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, lados || 12), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- personajes ----------
function crearPersonaje(gltf, tinte) {
  const obj = SkeletonUtils.clone(gltf.scene);
  obj.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = true; m.frustumCulled = false;
    if (tinte) { m.material = m.material.clone(); m.material.color.multiply(new THREE.Color(tinte)); }
  });
  const mixer = new THREE.AnimationMixer(obj);
  let actual = null, nombreActual = "";
  return {
    obj, mixer,
    poner(nombre, fundido = 0.25) {
      if (nombre === nombreActual || !ANIM[nombre]) return;
      const a = mixer.clipAction(ANIM[nombre]);
      a.reset().setEffectiveWeight(1).play();
      if (actual) actual.crossFadeTo(a, fundido, false);
      actual = a; nombreActual = nombre;
    }
  };
}

// ---------- terreno, ruinas y valla ----------
const colisiones = [];   // círculos {x, z, r}

function construirMundo() {
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(90, 100), new THREE.MeshStandardMaterial({ color: 0x2c2d2e, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.set(0, 0, -6); suelo.receiveShadow = true;
  escena.add(suelo);
  const patio = new THREE.Mesh(new THREE.PlaneGeometry(REF.x1 - REF.x0, REF.z1 - REF.z0), new THREE.MeshStandardMaterial({ color: 0x4a4335, roughness: 1 }));
  patio.rotation.x = -Math.PI / 2; patio.position.set(0, 0.01, (REF.z0 + REF.z1) / 2); patio.receiveShadow = true;
  escena.add(patio);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshStandardMaterial({ color: 0x5a554b, roughness: 1 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(PLAZA.x, 0.02, PLAZA.z); plaza.receiveShadow = true;
  escena.add(plaza);

  // carretera desde la puerta hacia la ciudad
  for (let z = -6; z >= -40; z -= 6) {
    const t = copia(z === -18 ? "road-intersection" : (z % 12 === 0 ? "road-straight-lightposts" : "road-straight"), 6, 0x8a8a8a);
    t.rotation.y = Math.PI / 2; t.position.set(0, 0, z); escena.add(t);
  }
  for (let x = -36; x <= 36; x += 6) {
    if (x === 0) continue;
    const t = copia("road-straight", 6, 0x8a8a8a); t.position.set(x, 0, -18); escena.add(t);
  }

  // edificios en ruinas (tintados de gris, algunos inclinados)
  const ruinas = [[-12, -10, "building-small-c"], [-22, -12, "building-small-b"], [12, -10, "building-small-d"], [22, -11, "building-garage"],
    [-10, -27, "building-small-a"], [-21, -30, "building-small-c"], [11, -28, "building-small-b"], [23, -31, "building-small-c"],
    [-27, -22, "building-small-d"], [27, -22, "building-small-a"], [-14, -38, "building-small-b"], [15, -38, "building-small-d"]];
  ruinas.forEach(([x, z, n], i) => {
    const r = copia(n, 5.5, i % 2 ? 0x7d7f84 : 0x6b6d70);
    r.position.set(x, -0.2 - (i % 3) * 0.35, z);
    r.rotation.set(i % 3 === 0 ? 0.06 : 0, (i % 4) * Math.PI / 2, i % 4 === 1 ? -0.07 : 0);
    escena.add(r);
    colisiones.push({ x, z, r: 3.4 });
  });
  [[-5, -33], [6, -14], [-18, -20], [19, -20]].forEach(([x, z], i) => {
    const d = copia("building_destroyed", 4, 0x9a9a9a); d.position.set(x, 0, z); d.rotation.y = i; escena.add(d);
    colisiones.push({ x, z, r: 2.6 });
  });
  for (let i = 0; i < 40; i++) {
    const p = new THREE.Vector3(azar(MUNDO.x0, MUNDO.x1), 0, azar(MUNDO.z0, -6));
    if (Math.abs(p.x) < 3) continue;
    const r = copia(elegir(["rock_single_A", "rock_single_C", "rock_single_E"]), azar(3, 6), 0x8d8a84);
    r.position.copy(p); r.rotation.y = azar(0, 6); escena.add(r);
  }
  [[-26, -4], [26, -5], [-29, -36], [29, -38], [-6, -24], [7, -40]].forEach(([x, z]) => {
    const a = copia(elegir(["grass-trees", "grass-trees-tall"]), 5, 0x6e6a55); a.position.set(x, -0.1, z); escena.add(a);
  });

  // valla del refugio con puerta al norte
  const valla = (x, z, rotY) => { const f = copia("fence_wood_straight", 3.6, 0x9a8c74); f.position.set(x, 0, z); f.rotation.y = rotY; escena.add(f); };
  for (let x = REF.x0 + 2; x < REF.x1; x += 4) { if (Math.abs(x) > 3) valla(x, REF.z0, Math.PI / 2); valla(x, REF.z1, Math.PI / 2); }
  for (let z = REF.z0 + 2; z < REF.z1; z += 4) { valla(REF.x0, z, 0); valla(REF.x1, z, 0); }
  [-2.6, 2.6].forEach(x => { const p = caja(0.5, 3, 0.5, 0xc8d64a); p.position.set(x, 1.5, REF.z0); escena.add(p); });
  const cartel = caja(6, 0.6, 0.2, 0x2a2a2a); cartel.position.set(0, 3.1, REF.z0); escena.add(cartel);

  // depósito de materiales
  const marca = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), new THREE.MeshBasicMaterial({ color: 0xc8d64a, transparent: true, opacity: 0.7 }));
  marca.rotation.x = -Math.PI / 2; marca.position.set(DEPOSITO.x, 0.04, DEPOSITO.z); escena.add(marca);
  [[2.6, -0.6], [3.1, 0.3], [-2.7, -0.4], [-3.1, 0.5]].forEach(([dx, dz], i) => {
    const c = copia(i === 3 ? "barrel" : "crate_A_big", 4.2); c.position.set(DEPOSITO.x + dx, 0, DEPOSITO.z + dz); c.rotation.y = i; escena.add(c);
  });

  // hoguera de la plaza
  const piedras = new THREE.Group();
  for (let i = 0; i < 9; i++) { const p = copia("rock_single_A", 2.2, 0x777777); p.position.set(Math.cos(i * 0.7) * 0.9, 0, Math.sin(i * 0.7) * 0.9); piedras.add(p); }
  piedras.position.copy(PLAZA); escena.add(piedras);
  const llama = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  llama.position.set(PLAZA.x, 0.6, PLAZA.z); escena.add(llama);
  construirMundo.llama = llama;
  [[-3.2, 0], [3.2, 0]].forEach(([dx]) => { const b = caja(0.6, 0.45, 2.4, 0x5a4330); b.position.set(PLAZA.x + dx, 0.22, PLAZA.z); escena.add(b); });
}

// ---------- edificios ----------
const edificios = {};   // id -> {grupo, nivel, enObra, pad, etiqueta}

function modeloEdificio(id) {
  const g = new THREE.Group();
  const add = (o, x, y, z, ry) => { o.position.set(x || 0, y || 0, z || 0); if (ry) o.rotation.y = ry; g.add(o); return o; };
  switch (id) {
    case "mando":
      add(copia("building-small-c", 3.6, 0xc4ccd6));
      add(cilindro(0.06, 0.06, 4, 0x999999), 1.4, 9, 1.2);
      add(caja(1.2, 0.7, 0.05, 0xc8d64a), 1.95, 10.4, 1.2);
      break;
    case "almacen":
      add(copia("building-garage", 4, 0xd2b48c));
      add(copia("crate_A_big", 4), -1.8, 0, 2.8); add(copia("crate_A_big", 4), -1, 0, 3.1, 0.5); add(copia("sack", 5), 1.6, 0, 2.9);
      break;
    case "taller":
      add(copia("building-small-d", 3.8, 0xa0a0a0));
      add(copia("resource_lumber", 3.5), -1.6, 0, 3); add(copia("resource_stone", 3.5), 1.5, 0, 3); add(copia("wheelbarrow", 4), 2.6, 0, 1.5, 1);
      break;
    case "laboratorio":
      add(copia("building-small-b", 3.6, 0xeef3f6));
      add(caja(1.2, 0.8, 0.1, 0x113322, 0x33ff88), 0, 1.6, 2.3);
      break;
    case "huerto":
      for (let i = -1; i <= 1; i++) {
        add(caja(1.1, 0.35, 4.2, 0x5a3e26), i * 1.6, 0.17, 0);
        for (let k = -1.6; k <= 1.6; k += 0.8) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x4f9a3f })); h.castShadow = true; add(h, i * 1.6, 0.6, k); }
      }
      add(copia("barrel", 4, 0x6a8aa0), 2.6, 0, -1.8);
      break;
    case "depurador":
      add(cilindro(0.9, 0.9, 2.4, 0x6f8fa6), -1, 1.2, -0.6); add(cilindro(0.9, 0.9, 2.4, 0x6f8fa6), 1, 1.2, -0.6);
      add(cilindro(0.12, 0.12, 2.2, 0x888888), 0, 2.2, -0.6).rotation.z = Math.PI / 2;
      add(caja(2.6, 1.2, 1.2, 0x55606a), 0, 0.6, 1.2);
      break;
    case "radio": {
      for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const p = add(cilindro(0.05, 0.05, 7.2, 0xaaaaaa, 6), x * 0.55, 3.6, z * 0.55); p.rotation.set(z * 0.08, 0, -x * 0.08); }
      for (let y = 1; y < 7; y += 1.2) add(caja(1.1 - y * 0.1, 0.06, 0.06, 0xaaaaaa), 0, y, 0);
      const luz = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3322 })), 0, 7.3, 0);
      g.userData.luz = luz;
      add(caja(2, 1.4, 1.6, 0x4a4a58), 1.8, 0.7, 1.4);
      break;
    }
    case "barracones":
      add(copia("tent", 5.2, 0x8a9a70), -1.6, 0, -0.6, 0.3); add(copia("tent", 5.2, 0x9a8a70), 1.7, 0, -0.4, -0.2); add(copia("sack", 5), 0, 0, 2);
      break;
    case "enfermeria":
      add(copia("building-small-a", 3.8, 0xf4f4f4));
      add(caja(1, 0.3, 0.08, 0xdd2222), 0, 3.6, 2.35); add(caja(0.3, 1, 0.08, 0xdd2222), 0, 3.6, 2.35);
      break;
    case "cuarentena":
      for (let i = 0; i < 20; i++) {
        const lado = Math.floor(i / 5), t = (i % 5) / 5 * 5 - 2.5;
        const pos = [[t, -2.5], [2.5, t], [-t, 2.5], [-2.5, -t]][lado];
        add(caja(0.18, 1.1, 0.18, i % 2 ? 0x1d1d1d : 0xe0c12a), pos[0], 0.55, pos[1]);
      }
      [[-2.5, 0, 5, 0.06], [2.5, 0, 5, 0.06], [0, -2.5, 0.06, 5], [0, 2.5, 0.06, 5]].forEach(([x, z, w, d]) => add(caja(w, 0.08, d, 0xe0c12a), x, 0.9, z));
      add(copia("tent", 4.2, 0xdedad0), 0, 0, -1, 0);
      break;
  }
  return g;
}

function andamio() {
  const g = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0xe0b62a });
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5, 4, 5, 2, 3, 2)), mat);
  l.position.y = 2; g.add(l);
  return g;
}

function crearEdificios() {
  for (const id in SITIO) {
    const pad = padDe(id);
    const anillo = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 36), new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.8 }));
    anillo.rotation.x = -Math.PI / 2; anillo.position.set(pad.x, 0.05, pad.z); escena.add(anillo);
    const relleno = new THREE.Mesh(new THREE.CircleGeometry(1.0, 36), new THREE.MeshBasicMaterial({ color: 0xc8d64a, transparent: true, opacity: 0.45 }));
    relleno.rotation.x = -Math.PI / 2; relleno.position.set(pad.x, 0.06, pad.z); relleno.scale.setScalar(0.001); escena.add(relleno);
    const etiqueta = document.createElement("div"); etiqueta.className = "etiq"; document.getElementById("etiquetas").appendChild(etiqueta);
    edificios[id] = { grupo: null, nivel: -1, enObra: null, pad, anillo, relleno, etiqueta, carga: 0, html: "" };
  }
  sincronizarEdificios(true);
}

function sincronizarEdificios(forzar) {
  const e = est();
  for (const id in edificios) {
    const b = edificios[id], n = e.edificios[id], obra = e.obra && e.obra.id === id;
    if (!forzar && b.nivel === n && b.enObra === obra) continue;
    if (b.grupo) escena.remove(b.grupo);
    const g = new THREE.Group();
    const s = SITIO[id];
    g.position.set(s[0], 0, s[1]);
    g.rotation.y = Math.atan2(PLAZA.x - s[0], PLAZA.z - s[1]);   // la fachada mira a la plaza
    if (n > 0) { const m = modeloEdificio(id); m.scale.setScalar(0.88 + 0.03 * n); g.add(m); }
    else if (!obra) {
      const fantasma = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 4.5), new THREE.MeshBasicMaterial({ color: 0xc8d64a, transparent: true, opacity: 0.12 }));
      fantasma.position.y = 0.05; g.add(fantasma);
    }
    if (obra) g.add(andamio());
    if (!forzar && b.nivel >= 0 && n > b.nivel) flotar(new THREE.Vector3(s[0], 5, s[1]), "⬆️ " + D.edificios[id].nombre + " " + n);
    if (id !== "huerto" && id !== "cuarentena" && n > 0) colisionEdificio(id, true);
    escena.add(g);
    b.grupo = g; b.nivel = n; b.enObra = obra;
  }
}
function colisionEdificio(id) {
  const s = SITIO[id];
  if (!colisiones.some(c => c.id === id)) colisiones.push({ x: s[0], z: s[1], r: 2.6, id });
}

// ---------- montones de chatarra y provisiones ----------
const montones = [];
const TIPOS = {
  chatarra: { peso: 7, cant: [6, 10], icono: "🔩" },
  provisiones: { peso: 2, cant: [3, 4], icono: "🥫" },
  botiquin: { peso: 1, cant: [2, 3], icono: "💊" }
};
function puntoLibreRuinas() {
  for (let i = 0; i < 60; i++) {
    const p = new THREE.Vector3(azar(-27, 27), 0, azar(-39, -7));
    if (colisiones.some(c => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 1.5)) continue;
    if (montones.some(m => m.pos.distanceTo(p) < 5)) continue;
    return p;
  }
  return new THREE.Vector3(azar(-20, 20), 0, azar(-35, -8));
}
function nuevoMonton(cerca) {
  const total = Object.values(TIPOS).reduce((a, t) => a + t.peso, 0);
  let r = Math.random() * total, tipo = "chatarra";
  for (const k in TIPOS) { r -= TIPOS[k].peso; if (r <= 0) { tipo = k; break; } }
  const pos = cerca || puntoLibreRuinas();
  const g = new THREE.Group(); g.position.copy(pos);
  if (tipo === "chatarra") {
    const a = copia("resource_stone", 3.2, 0x9a9590); g.add(a);
    const b = copia("resource_lumber", 3, 0x7a6a5a); b.position.set(0.5, 0, 0.6); b.rotation.y = 1; g.add(b);
    const c = copia("barrel", 3.6, 0x7a5a40); c.position.set(-0.7, 0.3, 0.3); c.rotation.z = 1.4; g.add(c);
  } else {
    const c = copia("crate_A_big", 4.4, tipo === "botiquin" ? 0xeeeeee : 0xb08a5a); g.add(c);
    if (tipo === "botiquin") { const x = caja(0.5, 0.15, 0.04, 0xdd2222); x.position.set(0, 0.5, 0.45); g.add(x); const y = caja(0.15, 0.5, 0.04, 0xdd2222); y.position.set(0, 0.5, 0.45); g.add(y); }
    else { const s = copia("sack", 5); s.position.set(0.8, 0, 0.3); g.add(s); }
  }
  escena.add(g);
  const brillo = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.5, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
  brillo.rotation.x = -Math.PI / 2; brillo.position.set(pos.x, 0.05, pos.z); escena.add(brillo);
  const etiqueta = document.createElement("div"); etiqueta.className = "etiq lejos"; etiqueta.textContent = TIPOS[tipo].icono;
  document.getElementById("etiquetas").appendChild(etiqueta);
  montones.push({ tipo, pos, grupo: g, brillo, etiqueta, cant: Math.round(azar(...TIPOS[tipo].cant)) });
}
function quitarMonton(m) {
  escena.remove(m.grupo, m.brillo); m.etiqueta.remove();
  montones.splice(montones.indexOf(m), 1);
  setTimeout(() => nuevoMonton(), 25000);
}

// ---------- jugador ----------
let jug, mochilaVisual;
const entrada = { x: 0, z: 0 }, teclas = {};
let destino = null, recogiendo = 0, depositando = 0, enPad = null, burbujaHasta = 0;

function datosJugador() {
  const e = est();
  if (!e.jugador) e.jugador = { x: PLAZA.x, z: 8.5, mochila: 0, recogido: 0, depositado: 0, objetivo: 0 };
  return e.jugador;
}
const capacidad = () => 10 + 5 * est().edificios.almacen;

function crearJugador() {
  jug = crearPersonaje(HEROE);
  const d = datosJugador();
  jug.obj.position.set(d.x, 0, d.z);
  escena.add(jug.obj);
  jug.poner("Idle_Loop");
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 32), new THREE.MeshBasicMaterial({ color: 0xc8d64a, transparent: true, opacity: 0.9 }));
  aro.rotation.x = -Math.PI / 2; aro.position.y = 0.04; jug.obj.add(aro);
  mochilaVisual = new THREE.Group(); mochilaVisual.position.set(0, 0.95, -0.32); jug.obj.add(mochilaVisual);
}
function actualizarMochila() {
  const n = Math.ceil(datosJugador().mochila / 2);
  while (mochilaVisual.children.length < n) {
    const k = mochilaVisual.children.length, c = caja(0.42, 0.26, 0.3, k % 2 ? 0x8a6a3a : 0x9a7a4a);
    c.position.set((k % 2) * 0.06 - 0.03, k * 0.27, -0.05); mochilaVisual.add(c);
  }
  while (mochilaVisual.children.length > n) mochilaVisual.remove(mochilaVisual.children[mochilaVisual.children.length - 1]);
  const d = datosJugador(), m = document.getElementById("mochila");
  m.textContent = "🎒 " + d.mochila + " / " + capacidad() + " 🔩";
  m.classList.toggle("llena", d.mochila >= capacidad());
}

function moverConColision(p, dx, dz) {
  const nx = p.x + dx, nz = p.z + dz;
  const cruzaValla = (x, z) => {   // pasar de dentro a fuera (o al revés) fuera de la puerta
    const a = dentroRefugio(p), b = dentroRefugio({ x, z });
    if (a === b) return false;
    return !(Math.abs(x) < 2 && Math.abs(z - REF.z0) < 1.5);
  };
  if (!cruzaValla(nx, p.z)) p.x = nx;
  if (!cruzaValla(p.x, nz)) p.z = nz;
  p.x = THREE.MathUtils.clamp(p.x, MUNDO.x0, MUNDO.x1);
  p.z = THREE.MathUtils.clamp(p.z, MUNDO.z0, MUNDO.z1);
  for (const c of colisiones) {
    const vx = p.x - c.x, vz = p.z - c.z, d = Math.hypot(vx, vz);
    if (d < c.r && d > 0.001) { p.x = c.x + vx / d * c.r; p.z = c.z + vz / d * c.r; }
  }
}

function actualizarJugador(dt, e) {
  const d = datosJugador(), p = jug.obj.position;
  let ix = entrada.x + (teclas.ArrowRight || teclas.d ? 1 : 0) - (teclas.ArrowLeft || teclas.a ? 1 : 0);
  let iz = entrada.z + (teclas.ArrowDown || teclas.s ? 1 : 0) - (teclas.ArrowUp || teclas.w ? 1 : 0);
  if (ix || iz) destino = null;
  else if (destino) {
    const vx = destino.x - p.x, vz = destino.z - p.z, dist = Math.hypot(vx, vz);
    if (dist < 0.3) destino = null; else { ix = vx / dist; iz = vz / dist; }
  }
  const fuerza = Math.min(1, Math.hypot(ix, iz));
  const moviendo = fuerza > 0.1;
  if (moviendo) {
    const vel = 5.2 * fuerza * (d.mochila >= capacidad() ? 0.85 : 1);
    const n = Math.hypot(ix, iz);
    moverConColision(p, ix / n * vel * dt, iz / n * vel * dt);
    const ang = Math.atan2(ix, iz);
    let dif = ang - jug.obj.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    jug.obj.rotation.y += dif * Math.min(1, dt * 12);
    recogiendo = 0;
    jug.poner(d.mochila > 0 ? "Walk_Carry_Loop" : (fuerza > 0.6 ? "Jog_Fwd_Loop" : "Walk_Loop"));
  }
  d.x = p.x; d.z = p.z;

  // recoger de un montón cercano
  let trabajando = false;
  if (!moviendo) {
    const m = montones.find(m => m.pos.distanceTo(p) < 2.2);
    if (m) {
      const lleno = m.tipo === "chatarra" && d.mochila >= capacidad();
      if (lleno) { burbuja(p, "🎒 Mochila llena: llévala al depósito"); }
      else {
        trabajando = true;
        jug.obj.rotation.y = Math.atan2(m.pos.x - p.x, m.pos.z - p.z);
        jug.poner(m.tipo === "chatarra" ? "Fixing_Kneeling" : "PickUp_Table");
        recogiendo += dt;
        if (recogiendo > 0.5) {
          recogiendo = 0; m.cant--;
          if (m.tipo === "chatarra") { d.mochila++; d.recogido++; flotar(new THREE.Vector3(p.x, 2.2, p.z), "+1 🔩"); }
          else if (m.tipo === "provisiones") { sumar(e, { comida: 8, agua: 8 }); flotar(new THREE.Vector3(p.x, 2.2, p.z), "+8 🥫 +8 💧"); }
          else { sumar(e, { medicinas: 4 }); flotar(new THREE.Vector3(p.x, 2.2, p.z), "+4 💊"); }
          actualizarMochila();
          if (m.cant <= 0) quitarMonton(m);
        }
      }
    }
  }

  // dejar la mochila en el depósito
  if (d.mochila > 0 && p.distanceTo(DEPOSITO) < 2.4) {
    const lim = J.limite(e);
    if (e.recursos.materiales >= lim - 0.5) burbuja(p, "📦 Almacén lleno: mejora el Almacén");
    else {
      depositando += dt;
      while (depositando > 0.07 && d.mochila > 0 && e.recursos.materiales < lim) {
        depositando -= 0.07; d.mochila--; d.depositado++;
        e.recursos.materiales = Math.min(lim, e.recursos.materiales + 1);
        if (d.depositado % 5 === 0) flotar(new THREE.Vector3(DEPOSITO.x + azar(-1, 1), 1.8, DEPOSITO.z), "+5 🔩");
      }
      actualizarMochila();
    }
  }

  // zonas de obra: quedarse encima construye o mejora
  enPad = null;
  for (const id in edificios) {
    const b = edificios[id];
    if (b.pad.distanceTo(p) < 1.3) {
      enPad = id;
      const motivo = J.motivoNoMejorar(e, id);
      if (motivo) { b.carga = 0; if (!(e.obra && e.obra.id === id)) burbuja(p, motivo === "Faltan recursos" ? "Faltan recursos: " + faltan(e, id) : motivo); }
      else if (b.salir) { b.carga = 0; burbuja(p, "Sal del círculo y vuelve a pisarlo para mejorar otra vez"); }
      else if (!moviendo) {
        b.carga += dt;
        if (b.carga >= 1.2) { b.carga = 0; b.salir = true; J.mejorar(e, id); R.guardar(); R.dibujar(); }
      }
    } else { b.carga = Math.max(0, b.carga - dt * 2); b.salir = false; }
    b.relleno.scale.setScalar(Math.max(0.001, b.carga / 1.2));
  }

  if (!moviendo && !trabajando) jug.poner("Idle_Loop");
}
function sumar(e, rec) { const lim = J.limite(e); for (const r in rec) e.recursos[r] = Math.min(lim, e.recursos[r] + rec[r]); }
function faltan(e, id) {
  const c = J.coste(id, e.edificios[id]);
  return Object.keys(c).filter(r => e.recursos[r] < c[r]).map(r => D.recursos[r].icono + " " + Math.ceil(c[r] - e.recursos[r])).join(" ");
}

// ---------- supervivientes ----------
const gente = [];
function nuevaPersona(tipo, pos) {
  const base = elegir(ALDEANOS);
  const tinte = tipo === "sano" ? elegir([0xffffff, 0xd8e0ff, 0xffe0d0, 0xe0ffe0, 0xdddddd]) : 0x9fcf8a;
  const p = crearPersonaje(base, tinte);
  p.tipo = tipo; p.ruta = []; p.espera = azar(0, 2); p.tarea = null;
  p.obj.position.copy(pos);
  escena.add(p.obj);
  p.poner("Idle_Loop");
  gente.push(p);
  return p;
}
function quitarPersona(p) { escena.remove(p.obj); p.mixer.stopAllAction(); gente.splice(gente.indexOf(p), 1); }
function cambiarTipo(p, tipo) {
  quitarPersona(p);
  const n = nuevaPersona(tipo, p.obj.position.clone());
  n.obj.rotation.y = p.obj.rotation.y;
  return n;
}
let primeraVez = true;
function sincronizarGente(e) {
  const meta = { sano: Math.round(e.sanos), inf: Math.round(e.infectados), ais: Math.round(e.aislados) };
  const tot = meta.sano + meta.inf + meta.ais;
  if (tot > MAX_PERSONAS) { const k = MAX_PERSONAS / tot; for (const t in meta) meta[t] = Math.round(meta[t] * k); }
  const cuenta = t => gente.filter(p => p.tipo === t).length;
  for (const [a, b] of [["inf", "ais"], ["inf", "sano"], ["ais", "sano"], ["sano", "inf"], ["sano", "ais"]]) {
    while (cuenta(a) > meta[a] && cuenta(b) < meta[b]) {
      const p = cambiarTipo(elegir(gente.filter(q => q.tipo === a)), b);
      flotar(p.obj.position.clone().setY(2.3), b === "sano" ? "💚" : b === "inf" ? "🤒" : "🚧");
    }
  }
  for (const t of ["sano", "inf", "ais"]) {
    while (cuenta(t) > meta[t]) { const p = elegir(gente.filter(q => q.tipo === t)); if (!primeraVez) flotar(p.obj.position.clone().setY(2.3), "✝️"); quitarPersona(p); }
    while (cuenta(t) < meta[t]) {
      const pos = t === "ais" && e.edificios.cuarentena ? puntoCuarentena() : primeraVez ? puntoPatio() : PUERTA_FUERA.clone().add(new THREE.Vector3(0, 0, -6));
      const p = nuevaPersona(t, pos);
      if (!primeraVez && t !== "ais") { p.ruta = [PUERTA_FUERA.clone(), PUERTA_DENTRO.clone(), PLAZA.clone().add(new THREE.Vector3(azar(-3, 3), 0, azar(-3, 3)))]; flotar(pos.clone().setY(2.3), "👋"); }
    }
  }
  primeraVez = false;
}
function puntoPatio() { return new THREE.Vector3(azar(-8, 8), 0, azar(8, 17)); }
function puntoCuarentena() { const s = SITIO.cuarentena; return new THREE.Vector3(s[0] + azar(-1.8, 1.8), 0, s[1] + azar(-0.5, 1.8)); }
function rutaA(p, destinoV) {   // dentro del refugio todo pasa por la plaza; fuera, por la puerta
  const ruta = [], dentroP = dentroRefugio(p.obj.position), dentroD = dentroRefugio(destinoV);
  if (dentroP && !dentroD) ruta.push(PLAZA.clone(), PUERTA_DENTRO.clone(), PUERTA_FUERA.clone());
  else if (!dentroP && dentroD) ruta.push(PUERTA_FUERA.clone(), PUERTA_DENTRO.clone(), PLAZA.clone());
  else if (dentroP) ruta.push(PLAZA.clone().add(new THREE.Vector3(azar(-1.5, 1.5), 0, azar(-1.5, 1.5))));
  ruta.push(destinoV);
  return ruta;
}
function tareaPersona(p, e) {
  const b = e.edificios;
  if (p.tipo === "ais") { p.ruta = b.cuarentena ? rutaA(p, puntoCuarentena()) : rutaA(p, puntoPatio()); p.espera = azar(4, 9); p.anim = "Zombie_Idle_Loop"; return; }
  if (p.tipo === "inf") { p.ruta = rutaA(p, puntoPatio()); p.espera = azar(3, 7); p.anim = "Zombie_Idle_Loop"; return; }
  const sanos = gente.filter(q => q.tipo === "sano").length;
  const exploran = gente.filter(q => q.tarea === "explorar").length;
  if (exploran < Math.min(Math.floor(sanos / 3), 1 + b.taller) && Math.random() < 0.5) {
    p.tarea = "explorar"; p.fase = "ida";
    p.ruta = rutaA(p, new THREE.Vector3(azar(-22, 22), 0, azar(-32, -9)));
    return;
  }
  const lugares = [];
  for (const id in SITIO) if (b[id] > 0 && id !== "cuarentena") for (let i = 0; i < b[id]; i++) lugares.push(id);
  if (lugares.length && Math.random() < 0.7) {
    const id = elegir(lugares), pad = edificios[id].pad;
    p.tarea = "trabajar"; p.donde = id;
    p.ruta = rutaA(p, pad.clone().add(new THREE.Vector3(azar(-1.5, 1.5), 0, azar(-1.5, 1.5))));
    return;
  }
  const ang = azar(0, 6.28);
  p.tarea = "descansar";
  p.ruta = rutaA(p, PLAZA.clone().add(new THREE.Vector3(Math.cos(ang) * 2.4, 0, Math.sin(ang) * 2.4)));
}
function llegada(p) {
  if (p.tarea === "explorar") {
    if (p.fase === "ida") { p.fase = "buscar"; p.espera = azar(4, 7); p.anim = "TreeChopping_Loop"; return; }
    if (p.fase === "buscar") { p.fase = "vuelta"; p.carga = true; p.ruta = rutaA(p, DEPOSITO.clone().add(new THREE.Vector3(azar(-1, 1), 0, azar(-1, 1)))); return; }
    if (p.fase === "vuelta") { p.carga = false; flotar(p.obj.position.clone().setY(2.2), "+🔩"); p.tarea = null; p.espera = 1; p.anim = "PickUp_Table"; return; }
  }
  if (p.tarea === "trabajar") { if (!p.trabajando) { p.trabajando = true; p.espera = azar(7, 14); p.anim = ANIM_TRABAJO[p.donde] || "Interact"; p.obj.rotation.y = Math.atan2(SITIO[p.donde][0] - p.obj.position.x, SITIO[p.donde][1] - p.obj.position.z); return; } p.trabajando = false; p.tarea = null; return; }
  if (p.tarea === "descansar") { p.espera = azar(6, 12); p.anim = "Sitting_Idle_Loop"; p.obj.rotation.y = Math.atan2(PLAZA.x - p.obj.position.x, PLAZA.z - p.obj.position.z); p.tarea = null; return; }
  p.anim = p.tipo === "sano" ? "Idle_Loop" : "Zombie_Idle_Loop";
}
function actualizarPersona(p, dt, e) {
  if (p.ruta.length) {
    const d = p.ruta[0], pos = p.obj.position, vx = d.x - pos.x, vz = d.z - pos.z, dist = Math.hypot(vx, vz);
    const vel = p.tipo === "sano" ? 2.3 : 1.1;
    if (dist < 0.15) { p.ruta.shift(); if (!p.ruta.length) llegada(p); }
    else {
      const paso = Math.min(dist, vel * dt);
      pos.x += vx / dist * paso; pos.z += vz / dist * paso;
      p.obj.rotation.y = Math.atan2(vx, vz);
      p.poner(p.tipo === "sano" ? (p.carga ? "Walk_Carry_Loop" : "Walk_Loop") : "Zombie_Walk_Fwd_Loop");
    }
  } else if (p.espera > 0) { p.espera -= dt; p.poner(p.anim || (p.tipo === "sano" ? "Idle_Loop" : "Zombie_Idle_Loop")); }
  else { if (p.tarea) llegada(p); else tareaPersona(p, e); }
  p.mixer.update(dt);
}

// ---------- textos sobre el mundo ----------
const flotantes = [];
const v3 = new THREE.Vector3();
function flotar(pos, texto) {
  const el = document.createElement("div"); el.className = "flotante"; el.textContent = texto;
  document.getElementById("etiquetas").appendChild(el);
  flotantes.push({ pos: pos.clone(), el, vida: 1.6 });
}
function aPantalla(pos, el, dy, ajustar) {
  v3.copy(pos).project(camara);
  if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { el.style.display = "none"; return false; }
  el.style.display = "";
  let x = (v3.x + 1) / 2 * cont.clientWidth;
  if (ajustar) { const medio = el.offsetWidth / 2 + 4; x = Math.max(medio, Math.min(cont.clientWidth - medio, x)); }
  el.style.left = x + "px";
  el.style.top = ((1 - v3.y) / 2 * cont.clientHeight + (dy || 0)) + "px";
  return true;
}
const burbujaEl = document.createElement("div"); burbujaEl.className = "etiq burbuja";
document.getElementById("etiquetas").appendChild(burbujaEl);
let burbujaTexto = "";
function burbuja(p, texto) { burbujaTexto = texto; burbujaHasta = performance.now() + 1500; }
const depositoEl = document.createElement("div"); depositoEl.className = "etiq deposito";
depositoEl.innerHTML = "<b>📦 Depósito</b><div class='sub'>Deja aquí la chatarra</div>";
document.getElementById("etiquetas").appendChild(depositoEl);

let refrescoEtiquetas = 0;
function actualizarEtiquetas(dt, e) {
  const p = jug.obj.position;
  refrescoEtiquetas -= dt;
  const refrescar = refrescoEtiquetas <= 0;
  if (refrescar) refrescoEtiquetas = 0.3;
  for (const id in edificios) {
    const b = edificios[id], d = D.edificios[id], n = e.edificios[id], cerca = b.pad.distanceTo(p) < 9;
    const s = SITIO[id];
    if (refrescar) {
      const motivo = J.motivoNoMejorar(e, id), obra = e.obra && e.obra.id === id;
      let sub = "";
      if (obra) sub = "<div class='sub ok'>🏗️ " + R.tiempo(e.obra.fin - e.t) + "</div>";
      else if (cerca && n < d.max) sub = "<div class='sub " + (motivo ? "no" : "ok") + "'>" + (motivo ? motivo : "Pisa el círculo: " + (n ? "mejorar" : "construir")) + "</div><div class='sub'>" + R.costeHtml(J.coste(id, n)) + "</div>";
      const html = "<b>" + d.icono + " " + (cerca ? d.nombre : "") + "</b> <span class='nv'>" + (n ? "Nv " + n : "＋") + "</span>" + sub;
      if (html !== b.html) { b.etiqueta.innerHTML = html; b.html = html; }
      b.etiqueta.classList.toggle("lejos", !cerca);
      b.anillo.material.color.set(obra ? 0xe0b62a : motivo ? 0x777777 : 0x5cbf7a);
    }
    aPantalla(v3.set(s[0], n > 0 ? 4.8 : 1.8, s[1]).clone(), b.etiqueta, 0, true);
  }
  for (const m of montones) aPantalla(m.pos.clone().setY(1.7), m.etiqueta);
  aPantalla(DEPOSITO.clone().setY(1.6), depositoEl);
  if (performance.now() < burbujaHasta) { burbujaEl.textContent = burbujaTexto; aPantalla(p.clone().setY(2.6), burbujaEl); }
  else burbujaEl.style.display = "none";
  for (let i = flotantes.length - 1; i >= 0; i--) {
    const f = flotantes[i]; f.vida -= dt; f.pos.y += dt * 1.1;
    if (f.vida <= 0) { f.el.remove(); flotantes.splice(i, 1); continue; }
    aPantalla(f.pos, f.el); f.el.style.opacity = Math.min(1, f.vida);
  }
}

// ---------- objetivos guiados ----------
const OBJETIVOS = [
  { texto: () => "Ve a las <b>ruinas</b> (sal por la puerta) y recoge chatarra: " + Math.min(10, datosJugador().recogido) + " / 10", hecho: (e, d) => d.recogido >= 10, donde: () => montonCercano() },
  { texto: () => "Lleva la chatarra al <b>📦 Depósito</b>", hecho: (e, d) => d.depositado >= 10, donde: () => DEPOSITO },
  { texto: () => "Construye el <b>🛠️ Taller</b>: pisa su círculo", hecho: e => e.edificios.taller > 0 || (e.obra && e.obra.id === "taller"), donde: () => edificios.taller.pad },
  { texto: () => "Mejora el <b>📡 Puesto de mando</b> a nivel 2", hecho: e => e.edificios.mando >= 2 || (e.obra && e.obra.id === "mando"), donde: () => edificios.mando.pad },
  { texto: () => "Construye el <b>🧪 Laboratorio</b>", hecho: e => e.edificios.laboratorio > 0 || (e.obra && e.obra.id === "laboratorio"), donde: () => edificios.laboratorio.pad },
  { texto: () => "Investiga las <b>😷 Mascarillas</b> (botón 🔬 Investigar)", hecho: e => e.investigado.mascarillas || (e.estudio && e.estudio.id === "mascarillas"), donde: () => null },
  { texto: () => "Construye la <b>🚧 Zona de cuarentena</b>", hecho: e => e.edificios.cuarentena > 0 || (e.obra && e.obra.id === "cuarentena"), donde: () => edificios.cuarentena.pad },
  { texto: () => "Construye la <b>🏥 Enfermería</b>", hecho: e => e.edificios.enfermeria > 0 || (e.obra && e.obra.id === "enfermeria"), donde: () => edificios.enfermeria.pad },
  { texto: () => "Construye la <b>📻 Antena de radio</b> para que llegue más gente", hecho: e => e.edificios.radio > 0 || (e.obra && e.obra.id === "radio"), donde: () => edificios.radio.pad },
  { texto: () => "Investiga hasta conseguir la <b>🏆 VACUNA</b>", hecho: e => e.investigado.vacuna, donde: () => null }
];
function montonCercano() {
  const p = jug.obj.position;
  let mejor = null;
  for (const m of montones) if (m.tipo === "chatarra" && (!mejor || m.pos.distanceTo(p) < mejor.distanceTo(p))) mejor = m.pos;
  return mejor;
}
let flecha;
function crearFlecha() {
  flecha = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1, 4), new THREE.MeshBasicMaterial({ color: 0xc8d64a }));
  flecha.rotation.x = Math.PI; escena.add(flecha);
}
let revisarObj = 0;
function actualizarObjetivo(dt, e, t) {
  const d = datosJugador();
  revisarObj -= dt;
  if (revisarObj <= 0) {
    revisarObj = 0.4;
    while (d.objetivo < OBJETIVOS.length && OBJETIVOS[d.objetivo].hecho(e, d)) { d.objetivo++; if (d.objetivo < OBJETIVOS.length) flotar(jug.obj.position.clone().setY(3), "✅ ¡Hecho!"); }
    document.getElementById("objetivo").innerHTML = d.objetivo < OBJETIVOS.length ? "🎯 " + OBJETIVOS[d.objetivo].texto() : "";
  }
  const donde = d.objetivo < OBJETIVOS.length ? OBJETIVOS[d.objetivo].donde() : null;
  flecha.visible = !!donde;
  if (donde) flecha.position.set(donde.x, 3 + Math.sin(t * 4) * 0.35, donde.z);
}

// ---------- controles ----------
const joy = document.getElementById("joystick"), pomo = joy.querySelector(".mando-joy");
let joyId = null;
joy.addEventListener("pointerdown", ev => { joyId = ev.pointerId; joy.setPointerCapture(joyId); moverJoy(ev); });
joy.addEventListener("pointermove", ev => { if (ev.pointerId === joyId) moverJoy(ev); });
const soltarJoy = ev => { if (ev.pointerId !== joyId) return; joyId = null; entrada.x = entrada.z = 0; pomo.style.transform = ""; };
joy.addEventListener("pointerup", soltarJoy); joy.addEventListener("pointercancel", soltarJoy);
function moverJoy(ev) {
  const r = joy.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dz = ev.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 10, d = Math.min(max, Math.hypot(dx, dz)), a = Math.atan2(dz, dx);
  entrada.x = Math.cos(a) * d / max; entrada.z = Math.sin(a) * d / max;
  pomo.style.transform = "translate(" + Math.cos(a) * d + "px," + Math.sin(a) * d + "px)";
}
window.addEventListener("keydown", ev => { teclas[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key] = true; });
window.addEventListener("keyup", ev => { teclas[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key] = false; });
const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
renderer.domElement.addEventListener("pointerdown", ev => {   // tocar el suelo: ir allí
  const r = renderer.domElement.getBoundingClientRect();
  rayo.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1), camara);
  const punto = new THREE.Vector3();
  if (rayo.ray.intersectPlane(plano, punto)) destino = punto;
});

// ---------- día, noche y brote ----------
function actualizarCielo(e, t) {
  const f = (e.t % 1200) / 1200;
  const oscuro = f < 0.65 ? 0 : f < 0.72 ? (f - 0.65) / 0.07 : f < 0.95 ? 1 : (1 - f) / 0.05;
  const col = DIA.clone().lerp(NOCHE, oscuro);
  if (e.brote) col.lerp(ROJO, 0.35 + 0.1 * Math.sin(t * 3));
  escena.background.copy(col); escena.fog.color.copy(col);
  sol.intensity = 2.2 * (1 - oscuro) + 0.15;
  cielo.intensity = 1.7 - 1.2 * oscuro;
  cielo.color.set(oscuro > 0.5 ? 0x6677aa : 0xb8c2cc);
  fuego.intensity = (4 + 10 * oscuro) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7));
  construirMundo.llama.scale.set(1, 0.85 + 0.2 * Math.sin(t * 11), 1);
  const radio = edificios.radio && edificios.radio.grupo && edificios.radio.grupo.children[0];
  if (radio && radio.userData.luz) radio.userData.luz.visible = Math.sin(t * 4) > 0;
}

// ---------- bucle ----------
let antes = performance.now(), sincro = 0;
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  const e = est(), t = ahora / 1000;
  sincro -= dt;
  if (sincro <= 0) { sincro = 0.5; sincronizarEdificios(false); sincronizarGente(e); }
  actualizarJugador(dt, e);
  jug.mixer.update(dt);
  for (const p of gente.slice()) actualizarPersona(p, dt, e);
  const p = jug.obj.position;
  camara.position.lerp(v3.copy(p).add(OFFSET_CAM), Math.min(1, dt * 5));
  camara.lookAt(p.x, 1, p.z - 1);
  sol.position.set(p.x + 10, 20, p.z + 6); sol.target.position.set(p.x, 0, p.z);
  actualizarCielo(e, t);
  actualizarObjetivo(dt, e, t);
  actualizarEtiquetas(dt, e);
  renderer.render(escena, camara);
  requestAnimationFrame(cuadro);
}

window.Mundo = {
  prueba: () => ({ jug, montones, edificios, DEPOSITO, mover: (x, z) => { jug.obj.position.set(x, 0, z); } }),
  reiniciar() {
    for (const p of gente.slice()) quitarPersona(p);
    primeraVez = true;
    const d = datosJugador();
    jug.obj.position.set(d.x, 0, d.z);
    for (const c of colisiones.filter(c => c.id)) colisiones.splice(colisiones.indexOf(c), 1);
    sincronizarEdificios(true); actualizarMochila();
  }
};

(async function iniciar() {
  try {
    redimensionar();
    await cargarTodo();
    construirMundo();
    crearEdificios();
    crearJugador();
    crearFlecha();
    for (let i = 0; i < 9; i++) nuevoMonton();
    actualizarMochila();
    camara.position.copy(jug.obj.position).add(OFFSET_CAM);
    document.getElementById("cargando").classList.add("oculto");
    requestAnimationFrame(cuadro);
  } catch (err) {
    document.getElementById("cargando").textContent = "No se pudo cargar el mundo 3D: " + err.message;
    console.error(err);
  }
})();
