// Mundo 3D de Refugio Cero. Juegas con tu superviviente del traje antiplagas:
//  - cortas hierba en el monte 🌿 y la llevas al caldero, que da medicinas 💊;
//  - curas pacientes en las camas de la enfermería y te pagan monedas 🪙;
//  - cazas ratas gigantes, lobos, zombis y bichos raros: sueltan carne 🥩 y monedas;
//  - la carne se cocina en la hoguera (comida para el refugio);
//  - quieto sobre el cuadro de un edificio le vas echando monedas hasta construirlo o mejorarlo.
// Las reglas del refugio (recursos, contagios, investigación) siguen en juego.js; las monedas son el recurso "materiales".
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const R = window.Refugio, D = window.DATOS, J = window.Juego;
const est = () => R.estado();
const V = (x, z) => new THREE.Vector3(x, 0, z);
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = l => l[Math.floor(Math.random() * l.length)];

// ---------- distribución (metros; el norte es -z) ----------
const SITIO = {
  almacen: [-15, 4], mando: [-7.5, 4], taller: [7.5, 4], laboratorio: [15, 4],
  huerto: [-15, 15], depurador: [15, 16.5],
  radio: [-15, 28], barracones: [-7, 29], enfermeria: [5, 30], cuarentena: [16, 30]
};
const PAD = {
  almacen: V(-11.5, 8.5), mando: V(-5, 8.6), taller: V(5, 8.6), laboratorio: V(11.5, 7.2),
  huerto: V(-10.5, 15), depurador: V(10.8, 17),
  radio: V(-11, 25), barracones: V(-5.5, 25), enfermeria: V(2.4, 26), cuarentena: V(16, 25.6)
};
const PLAZA = V(0, 15);                       // hoguera = cocina
const CALDERO = V(15.5, 10.8), BANDEJA = V(18.3, 10.8);
const CAMAS = [V(7.6, 22.4), V(9.6, 22.4), V(11.6, 22.4), V(13.6, 22.4)];
const COLA = i => V(5.4 - i * 1.1, 19.6);
const PUERTA_DENTRO = V(0, 1.5), PUERTA_FUERA = V(0, -4);
const REF = { x0: -20, x1: 20, z0: -1, z1: 34 };
const MUNDO = { x0: -36, x1: 36, z0: -50, z1: 36 };
const MONTE = { x0: -31, x1: -8, z0: -16, z1: -4 };
const MAX_GENTE = 12;
const dentroRefugio = p => p.x > REF.x0 && p.x < REF.x1 && p.z > REF.z0 && p.z < REF.z1;
const cercaRefugio = p => p.x > REF.x0 - 1.5 && p.x < REF.x1 + 1.5 && p.z > REF.z0 - 2 && p.z < REF.z1 + 1.5;

// ---------- modelos (todos CC0) ----------
const MODELOS = {
  jugador: "assets/personajes/Hazmat.glb",
  aldeanos: ["assets/personajes/Trabajador.glb", "assets/personajes/MujerCasual.glb", "assets/personajes/Casual.glb", "assets/personajes/Hombre.glb"],
  rata: "assets/enemigos/Rata.glb", lobo: "assets/enemigos/Lobo.glb", zombi1: "assets/enemigos/Zombi1.glb",
  zombi2: "assets/enemigos/Zombi2.glb", esqueleto: "assets/enemigos/Esqueleto.glb", fantasma: "assets/enemigos/Fantasma.glb",
  seta: "assets/enemigos/Seta.glb", blob: "assets/enemigos/BlobPinchos.glb"
};
const ENEMIGOS = {
  rata:      { nombre: "Rata gigante", modelos: ["rata"], alto: 2.0, largo: true, vida: 3, vel: 3.0, dano: 1, carne: 1, monedas: 2, max: 6, zona: [6, 30, -17, -5] },
  lobo:      { nombre: "Lobo", modelos: ["lobo"], alto: 2.0, largo: true, vida: 6, vel: 3.8, dano: 2, carne: 2, monedas: 4, max: 4, zona: [-30, -4, -32, -19] },
  zombi:     { nombre: "Zombi", modelos: ["zombi1", "zombi2"], alto: 1.8, vida: 8, vel: 1.4, dano: 3, carne: 0, monedas: 6, max: 5, zona: [4, 32, -34, -19] },
  seta:      { nombre: "Seta mutante", modelos: ["seta"], alto: 1.3, vida: 9, vel: 1.6, dano: 2, carne: 1, monedas: 6, max: 2, zona: [-30, 0, -47, -35] },
  blob:      { nombre: "Baba de pinchos", modelos: ["blob"], alto: 1.1, vida: 5, vel: 2.1, dano: 2, carne: 1, monedas: 5, max: 3, zona: [-10, 14, -47, -36] },
  esqueleto: { nombre: "Esqueleto", modelos: ["esqueleto"], alto: 1.85, vida: 11, vel: 2.0, dano: 3, carne: 0, monedas: 9, max: 2, zona: [12, 32, -48, -36] },
  fantasma:  { nombre: "Fantasma", modelos: ["fantasma"], alto: 1.5, vida: 7, vel: 2.3, dano: 2, carne: 0, monedas: 8, max: 2, zona: [-32, -12, -48, -38], flota: 0.5 }
};
const ITEMS = {
  hierba:   { icono: "🌿", color: 0x5cbf3a },
  carne:    { icono: "🥩", color: 0xc2453a },
  medicina: { icono: "💊", color: 0xf2f2f2 }
};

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
escena.fog = new THREE.Fog(DIA.clone(), 30, 66);
const camara = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
const OFFSET_CAM = new THREE.Vector3(0, 14, 10.5);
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

// ---------- carga ----------
const gestor = new THREE.LoadingManager();
gestor.onProgress = (url, hechos, total) => { document.getElementById("carga-pct").textContent = Math.round(100 * hechos / total) + " %"; };
const cargador = new GLTFLoader(gestor);
const cargar = url => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
const M = {};    // modelos estáticos de escenario
const G = {};    // gltf animados (personajes, enemigos)

async function cargarTodo() {
  const kenney = ["building-small-a", "building-small-b", "building-small-c", "building-small-d", "building-garage",
    "road-straight", "road-straight-lightposts", "road-intersection", "grass-trees", "grass-trees-tall"];
  const kaykit = ["barrel", "crate_A_big", "sack", "tent", "wheelbarrow", "fence_wood_straight", "rock_single_A", "rock_single_C",
    "rock_single_E", "building_destroyed", "resource_lumber"];
  const animados = Object.entries(MODELOS).flatMap(([k, v]) => Array.isArray(v) ? v.map((u, i) => [k + i, u]) : [[k, v]]);
  await Promise.all([
    ...kenney.map(n => cargar("assets/kenney/" + n + ".glb").then(g => { M[n] = g.scene; })),
    ...kaykit.map(n => cargar("assets/kaykit/" + n + ".gltf").then(g => { M[n] = g.scene; })),
    ...animados.map(([k, u]) => cargar(u).then(g => { G[k] = g; }))
  ]);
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
function anillo(r0, r1, color, opacidad) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacidad || 0.8, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ---------- seres animados ----------
const tamanos = {};
function medida(clave) {   // caja del modelo en reposo, para escalarlo a metros
  if (tamanos[clave]) return tamanos[clave];
  const s = G[clave].scene;
  s.updateMatrixWorld(true);
  const c = new THREE.Box3();
  s.traverse(m => {
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    c.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
  });
  return (tamanos[clave] = c);
}
const sinPrefijo = n => n.split("|").pop().replace(/^(Female|Man|Rat)_/, "");
function clip(clave, ...nombres) {
  const lista = G[clave].animations;
  for (const n of nombres) {
    const c = lista.find(a => sinPrefijo(a.name) === n);
    if (c) return c;
  }
  return null;
}
// Crea un ser: grupo exterior (posición y giro) + modelo escalado a "alto" metros.
function crearSer(clave, alto, opciones = {}) {
  const exterior = new THREE.Group();
  const modelo = SkeletonUtils.clone(G[clave].scene);
  const c = medida(clave), tam = new THREE.Vector3(); c.getSize(tam);
  const k = alto / Math.max(0.0001, opciones.largo ? Math.max(tam.x, tam.y, tam.z) : tam.y);   // animales: "alto" es su largo
  modelo.scale.multiplyScalar(k);
  modelo.position.y = -c.min.y * k + (opciones.flota || 0);
  const mats = [];
  modelo.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = true; m.frustumCulled = false;
    m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone();
    (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { x.userData.base = x.color.clone(); mats.push(x); });
  });
  exterior.add(modelo);
  const mixer = new THREE.AnimationMixer(modelo);
  let actual = null, nombreActual = "";
  const ser = {
    obj: exterior, modelo, mixer, mats, clave,
    poner(nombres, { fundido = 0.2, unaVez = false, vel = 1 } = {}) {
      const c = clip(clave, ...(Array.isArray(nombres) ? nombres : [nombres]));
      if (!c) return;
      if (c.name === nombreActual) { if (actual) actual.timeScale = vel; return; }
      const a = mixer.clipAction(c);
      a.reset(); a.timeScale = vel;
      a.setLoop(unaVez ? THREE.LoopOnce : THREE.LoopRepeat);
      a.clampWhenFinished = unaVez;
      a.play();
      if (actual) actual.crossFadeTo(a, fundido, false);
      actual = a; nombreActual = c.name;
    },
    tintar(t) { mats.forEach(x => { x.color.copy(x.userData.base); if (t) x.color.multiply(new THREE.Color(t)); }); },
    destello(t) { mats.forEach(x => { if (x.emissive) x.emissive.setRGB(t, t * 0.1, t * 0.1); }); }
  };
  if (opciones.tinte) ser.tintar(opciones.tinte);
  return ser;
}
const A = {   // nombres de animación por acción (se usa la primera que tenga el modelo)
  quieto: ["Idle", "Idle_Neutral", "Flying_Idle", "Standing"],
  andar: ["Walk", "Flying_Idle"],
  correr: ["Run", "Gallop", "Fast_Flying", "Walk"],
  atacar: ["Attack", "Bite_Front", "Punch", "Headbutt", "Idle_Attack", "Punch_Right"],
  disparar: ["Idle_Shoot", "Idle_Gun_Shoot", "Punch"],
  correrDisparando: ["Run_Shoot", "Run_Gun", "Run"],
  golpe: ["HitReact", "HitRecieve", "RecieveHit", "Idle_HitReact_Left"],
  morir: ["Death"],
  trabajar: ["Interact", "PickUp", "Punch_Left", "Clapping", "Yes", "Idle"],
  sentado: ["Sitting", "Idle"]
};

// ---------- terreno, ruinas, monte ----------
const colisiones = [];   // círculos {x, z, r}
let llama, caldo;

function construirMundo() {
  const plano = (w, h, color, x, z, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; escena.add(m); return m;
  };
  plano(100, 110, 0x2f302c, 0, -7, 0);
  plano(REF.x1 - REF.x0, REF.z1 - REF.z0, 0x4d4537, 0, (REF.z0 + REF.z1) / 2, 0.01);
  plano(MONTE.x1 - MONTE.x0 + 2, MONTE.z1 - MONTE.z0 + 2, 0x3e5a2a, (MONTE.x0 + MONTE.x1) / 2, (MONTE.z0 + MONTE.z1) / 2, 0.015);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.5, 32), new THREE.MeshStandardMaterial({ color: 0x5c564b, roughness: 1 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(PLAZA.x, 0.02, PLAZA.z); plaza.receiveShadow = true; escena.add(plaza);

  // carretera hacia la ciudad
  for (let z = -6; z >= -48; z -= 6) {
    const t = copia(z === -18 ? "road-intersection" : (z % 12 === 0 ? "road-straight-lightposts" : "road-straight"), 6, 0x8a8a8a);
    t.rotation.y = Math.PI / 2; t.position.set(0, 0, z); escena.add(t);
  }
  for (let x = -36; x <= 36; x += 6) { if (x !== 0) { const t = copia("road-straight", 6, 0x8a8a8a); t.position.set(x, 0, -18); escena.add(t); } }

  // edificios en ruinas
  [[12, -10, "building-small-d"], [24, -11, "building-garage"], [-12, -27, "building-small-a"], [-23, -29, "building-small-c"],
    [11, -27, "building-small-b"], [25, -29, "building-small-c"], [-28, -43, "building-small-d"], [28, -43, "building-small-a"],
    [-14, -45, "building-small-b"], [15, -45, "building-small-d"]].forEach(([x, z, n], i) => {
    const r = copia(n, 5.5, i % 2 ? 0x7d7f84 : 0x6b6d70);
    r.position.set(x, -0.2 - (i % 3) * 0.35, z);
    r.rotation.set(i % 3 === 0 ? 0.06 : 0, (i % 4) * Math.PI / 2, i % 4 === 1 ? -0.07 : 0);
    escena.add(r);
    colisiones.push({ x, z, r: 3.4 });
  });
  [[-5, -33], [5, -40], [-20, -38], [20, -21]].forEach(([x, z], i) => {
    const d = copia("building_destroyed", 4, 0x9a9a9a); d.position.set(x, 0, z); d.rotation.y = i; escena.add(d);
    colisiones.push({ x, z, r: 2.6 });
  });
  for (let i = 0; i < 40; i++) {
    const p = V(azar(MUNDO.x0, MUNDO.x1), azar(MUNDO.z0, -6));
    if (Math.abs(p.x) < 3 || dentroMonte(p, 1)) continue;
    const r = copia(elegir(["rock_single_A", "rock_single_C", "rock_single_E"]), azar(3, 6), 0x8d8a84);
    r.position.copy(p); r.rotation.y = azar(0, 6); escena.add(r);
  }
  [[-33, -2], [30, -4], [-33, -24], [33, -36], [-6, -24], [7, -48]].forEach(([x, z]) => {
    const a = copia(elegir(["grass-trees", "grass-trees-tall"]), 5, 0x6e6a55); a.position.set(x, -0.1, z); escena.add(a);
  });

  // valla con puerta al norte
  const valla = (x, z, rotY) => { const f = copia("fence_wood_straight", 3.6, 0x9a8c74); f.position.set(x, 0, z); f.rotation.y = rotY; escena.add(f); };
  for (let x = REF.x0 + 2; x < REF.x1; x += 4) { if (Math.abs(x) > 3) valla(x, REF.z0, Math.PI / 2); valla(x, REF.z1, Math.PI / 2); }
  for (let z = REF.z0 + 2; z < REF.z1; z += 4) { valla(REF.x0, z, 0); valla(REF.x1, z, 0); }
  [-2.6, 2.6].forEach(x => { const p = caja(0.5, 3, 0.5, 0xc8d64a); p.position.set(x, 1.5, REF.z0); escena.add(p); });
  const cartel = caja(6, 0.6, 0.2, 0x2a2a2a); cartel.position.set(0, 3.1, REF.z0); escena.add(cartel);

  // hoguera = cocina
  const piedras = new THREE.Group();
  for (let i = 0; i < 9; i++) { const p = copia("rock_single_A", 2.2, 0x777777); p.position.set(Math.cos(i * 0.7) * 0.9, 0, Math.sin(i * 0.7) * 0.9); piedras.add(p); }
  piedras.position.copy(PLAZA); escena.add(piedras);
  llama = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  llama.position.set(PLAZA.x, 0.6, PLAZA.z); escena.add(llama);
  const asador = cilindro(0.04, 0.04, 2.4, 0x777777, 6); asador.rotation.z = Math.PI / 2; asador.position.set(PLAZA.x, 1.3, PLAZA.z); escena.add(asador);
  [-1.1, 1.1].forEach(dx => { const p = cilindro(0.05, 0.05, 1.4, 0x5a4330, 6); p.position.set(PLAZA.x + dx, 0.7, PLAZA.z); escena.add(p); });
  [-3.2, 3.2].forEach(dx => { const b = caja(0.6, 0.45, 2.4, 0x5a4330); b.position.set(PLAZA.x + dx, 0.22, PLAZA.z); escena.add(b); });
  const zonaCocina = anillo(2.0, 2.35, 0xff8a3a, 0.75); zonaCocina.position.set(PLAZA.x, 0.04, PLAZA.z); escena.add(zonaCocina);
  colisiones.push({ x: PLAZA.x, z: PLAZA.z, r: 1.2 });

  // caldero de medicinas y mesa
  const caldero = new THREE.Group();
  const olla = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }));
  olla.position.y = 1.0; olla.castShadow = true; caldero.add(olla);
  caldo = new THREE.Mesh(new THREE.CircleGeometry(0.78, 20), new THREE.MeshBasicMaterial({ color: 0x55ff66 }));
  caldo.rotation.x = -Math.PI / 2; caldo.position.y = 1.55; caldero.add(caldo);
  [0, 2.1, 4.2].forEach(a => { const p = cilindro(0.06, 0.06, 0.6, 0x333333, 5); p.position.set(Math.cos(a) * 0.7, 0.3, Math.sin(a) * 0.7); caldero.add(p); });
  caldero.position.copy(CALDERO); escena.add(caldero);
  const luzCaldero = new THREE.PointLight(0x55ff66, 3, 6, 1.8); luzCaldero.position.set(CALDERO.x, 2, CALDERO.z); escena.add(luzCaldero);
  const zonaCaldero = anillo(1.7, 2.0, 0x55ff66, 0.7); zonaCaldero.position.set(CALDERO.x, 0.04, CALDERO.z); escena.add(zonaCaldero);
  const mesa = caja(1.8, 0.7, 1.4, 0x6a4c34); mesa.position.set(BANDEJA.x, 0.35, BANDEJA.z); escena.add(mesa);
  colisiones.push({ x: CALDERO.x, z: CALDERO.z, r: 1.1 }, { x: BANDEJA.x, z: BANDEJA.z, r: 0.9 });

  // camas de la enfermería
  CAMAS.forEach((c, i) => {
    const cama = new THREE.Group();
    const base = caja(1.1, 0.45, 2.1, 0x8a6a4a); base.position.y = 0.22; cama.add(base);
    const colchon = caja(1.0, 0.16, 2.0, 0xe8e4da); colchon.position.y = 0.52; cama.add(colchon);
    const almohada = caja(0.8, 0.12, 0.4, 0xffffff); almohada.position.set(0, 0.64, -0.75); cama.add(almohada);
    const manta = caja(1.02, 0.1, 1.1, 0x6b8fb8); manta.position.set(0, 0.62, 0.42); cama.add(manta);
    cama.position.copy(c); escena.add(cama);
    const z = anillo(0.75, 0.95, 0x55ff88, 0); z.position.set(c.x, 0.04, c.z + 1.6); escena.add(z);
    camas.push({ pos: c, grupo: cama, zona: z, paciente: null, curando: 0, i });
  });
}
function dentroMonte(p, margen = 0) { return p.x > MONTE.x0 - margen && p.x < MONTE.x1 + margen && p.z > MONTE.z0 - margen && p.z < MONTE.z1 + margen; }

// ---------- monte (hierba que se corta) ----------
const matas = [];
function crearMonte() {
  const geo = new THREE.IcosahedronGeometry(0.42, 0);
  const tonos = [0x4f8f2f, 0x5fa83a, 0x6dbb45, 0x3f7a28].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  for (let x = MONTE.x0 + 0.8; x < MONTE.x1; x += 1.55) {
    for (let z = MONTE.z0 + 0.8; z < MONTE.z1; z += 1.55) {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(geo, elegir(tonos));
        b.position.set(azar(-0.3, 0.3), 0.3 + azar(0, 0.25), azar(-0.3, 0.3)); b.scale.set(azar(0.8, 1.2), azar(0.9, 1.4), azar(0.8, 1.2));
        b.receiveShadow = true; g.add(b);
      }
      g.position.set(x + azar(-0.35, 0.35), 0, z + azar(-0.35, 0.35)); g.rotation.y = azar(0, 6.28);
      escena.add(g);
      matas.push({ g, crece: 1 });
    }
  }
}
function actualizarMonte(dt) {
  for (const m of matas) if (m.crece < 1) { m.crece = Math.min(1, m.crece + dt / 35); m.g.scale.setScalar(0.12 + 0.88 * m.crece); }
}

// ---------- edificios ----------
const edificios = {};
const camas = [];

function modeloEdificio(id) {
  const g = new THREE.Group();
  const add = (o, x, y, z, ry) => { o.position.set(x || 0, y || 0, z || 0); if (ry) o.rotation.y = ry; g.add(o); return o; };
  switch (id) {
    case "mando": add(copia("building-small-c", 3.6, 0xc4ccd6)); add(cilindro(0.06, 0.06, 4, 0x999999), 1.2, 8, 1); add(caja(1.2, 0.7, 0.05, 0xc8d64a), 1.75, 9.4, 1); break;
    case "almacen": add(copia("building-garage", 4, 0xd2b48c)); add(copia("crate_A_big", 4), -1.6, 0, 2.6); add(copia("crate_A_big", 4), -0.8, 0, 2.9, 0.5); add(copia("sack", 5), 1.4, 0, 2.7); break;
    case "taller": add(copia("building-small-d", 3.8, 0xa0a0a0)); add(copia("resource_lumber", 3.5), -1.6, 0, 2.8); add(copia("wheelbarrow", 4), 2.4, 0, 1.4, 1); break;
    case "laboratorio": add(copia("building-small-b", 3.6, 0xeef3f6)); add(caja(1.2, 0.8, 0.1, 0x113322, 0x33ff88), 0, 1.6, 1.9); break;
    case "huerto":
      for (let i = -1; i <= 1; i++) {
        add(caja(1.1, 0.35, 4.2, 0x5a3e26), i * 1.6, 0.17, 0);
        for (let k = -1.6; k <= 1.6; k += 0.8) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x4f9a3f })); h.castShadow = true; add(h, i * 1.6, 0.6, k); }
      }
      break;
    case "depurador":
      add(cilindro(0.9, 0.9, 2.4, 0x6f8fa6), -1, 1.2, -0.6); add(cilindro(0.9, 0.9, 2.4, 0x6f8fa6), 1, 1.2, -0.6);
      add(cilindro(0.12, 0.12, 2.2, 0x888888), 0, 2.2, -0.6).rotation.z = Math.PI / 2; add(caja(2.6, 1.2, 1.2, 0x55606a), 0, 0.6, 1.2);
      break;
    case "radio":
      for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const p = add(cilindro(0.05, 0.05, 7.2, 0xaaaaaa, 6), x * 0.55, 3.6, z * 0.55); p.rotation.set(z * 0.08, 0, -x * 0.08); }
      for (let y = 1; y < 7; y += 1.2) add(caja(1.1 - y * 0.1, 0.06, 0.06, 0xaaaaaa), 0, y, 0);
      g.userData.luz = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3322 })), 0, 7.3, 0);
      add(caja(2, 1.4, 1.6, 0x4a4a58), 1.8, 0.7, 1.4);
      break;
    case "barracones": add(copia("tent", 5.2, 0x8a9a70), -1.6, 0, -0.6, 0.3); add(copia("tent", 5.2, 0x9a8a70), 1.7, 0, -0.4, -0.2); break;
    case "enfermeria": add(copia("building-small-a", 3.8, 0xf4f4f4)); add(caja(1, 0.3, 0.08, 0xdd2222), 0, 3, 1.95); add(caja(0.3, 1, 0.08, 0xdd2222), 0, 3, 1.95); break;
    case "cuarentena":
      for (let i = 0; i < 20; i++) {
        const lado = Math.floor(i / 5), t = (i % 5) / 5 * 5 - 2.5;
        const pos = [[t, -2.5], [2.5, t], [-t, 2.5], [-2.5, -t]][lado];
        add(caja(0.18, 1.1, 0.18, i % 2 ? 0x1d1d1d : 0xe0c12a), pos[0], 0.55, pos[1]);
      }
      add(copia("tent", 4.2, 0xdedad0), 0, 0, -1, 0);
      break;
  }
  return g;
}
function andamio() {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5, 4, 5, 2, 3, 2)), new THREE.LineBasicMaterial({ color: 0xe0b62a }));
  l.position.y = 2;
  return l;
}
function crearEdificios() {
  for (const id in SITIO) {
    const pad = PAD[id];
    const plano = (color, op) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(pad.x, 0.04, pad.z); escena.add(m); return m;
    };
    const borde = plano(0xffffff, 0.18), relleno = plano(0xffd34a, 0.6);
    relleno.position.y = 0.045;
    const marco = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.4, 2.4)), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.25, gapSize: 0.15 }));
    marco.computeLineDistances(); marco.rotation.x = -Math.PI / 2; marco.position.set(pad.x, 0.05, pad.z); escena.add(marco);
    const etiqueta = document.createElement("div"); etiqueta.className = "etiq"; document.getElementById("etiquetas").appendChild(etiqueta);
    edificios[id] = { grupo: null, nivel: -1, enObra: null, pad, borde, marco, relleno, etiqueta, html: "", ritmo: 0, salir: false };
  }
  sincronizarEdificios(true);
}
function sincronizarEdificios(forzar) {
  const e = est();
  for (const id in edificios) {
    const b = edificios[id], n = e.edificios[id], obra = !!(e.obra && e.obra.id === id);
    if (!forzar && b.nivel === n && b.enObra === obra) continue;
    if (b.grupo) escena.remove(b.grupo);
    const g = new THREE.Group(), s = SITIO[id];
    g.position.set(s[0], 0, s[1]);
    g.rotation.y = Math.atan2(PAD[id].x - s[0], PAD[id].z - s[1]);
    if (n > 0) { const m = modeloEdificio(id); m.scale.setScalar(0.9 + 0.03 * n); g.add(m); }
    else if (!obra) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 4.5), new THREE.MeshBasicMaterial({ color: 0xc8d64a, transparent: true, opacity: 0.12 }));
      f.position.y = 0.05; g.add(f);
    }
    if (obra) g.add(andamio());
    if (!forzar && b.nivel >= 0 && n > b.nivel) { flotar(V(s[0], s[1]).setY(5), "⬆️ " + D.edificios[id].nombre + " " + n); confeti(V(s[0], s[1])); }
    if (id !== "huerto" && id !== "cuarentena" && n > 0 && !colisiones.some(c => c.id === id)) colisiones.push({ x: s[0], z: s[1], r: 2.4, id });
    escena.add(g);
    b.grupo = g; b.nivel = n; b.enObra = obra;
  }
}

// ---------- objetos sueltos: monedas y carne ----------
const sueltos = [];
const geoMoneda = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14);
const matMoneda = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.8, roughness: 0.3, emissive: 0x442200 });
const geoCarne = new THREE.DodecahedronGeometry(0.2, 0), matCarne = new THREE.MeshStandardMaterial({ color: 0xc2453a, roughness: 0.6 });
function soltar(tipo, pos, n) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(tipo === "moneda" ? geoMoneda : geoCarne, tipo === "moneda" ? matMoneda : matCarne);
    m.castShadow = true;
    m.position.copy(pos).setY(0.8);
    const a = azar(0, 6.28), f = azar(1, 2.6);
    escena.add(m);
    sueltos.push({ tipo, obj: m, vel: new THREE.Vector3(Math.cos(a) * f, azar(3, 5), Math.sin(a) * f), vida: 0, aJugador: false });
  }
}
function actualizarSueltos(dt, e) {
  const p = jug.obj.position, d = datosJugador();
  for (let i = sueltos.length - 1; i >= 0; i--) {
    const s = sueltos[i], o = s.obj;
    s.vida += dt;
    if (s.aJugador) {
      const v = p.clone().setY(1.2).sub(o.position), dist = v.length();
      if (dist < 0.35) {
        escena.remove(o); sueltos.splice(i, 1);
        if (s.tipo === "moneda") { ganarMonedas(e, 1); d.monedasRecogidas = (d.monedasRecogidas || 0) + 1; }
        else if (d.pila.length < capacidad()) { meterEnPila("carne"); d.carneRecogida = (d.carneRecogida || 0) + 1; }
        else soltar("carne", p, 1);
        continue;
      }
      o.position.addScaledVector(v.normalize(), Math.min(dist, dt * (10 + s.vida * 8)));
    } else {
      s.vel.y -= 14 * dt;
      o.position.addScaledVector(s.vel, dt);
      if (o.position.y < 0.06) { o.position.y = 0.06; s.vel.set(s.vel.x * 0.3, Math.abs(s.vel.y) * 0.25, s.vel.z * 0.3); if (Math.abs(s.vel.y) < 0.5) s.vel.set(0, 0, 0); }
      o.rotation.y += dt * 3;
      const lleno = s.tipo === "carne" && d.pila.length >= capacidad();
      if (s.vida > 0.6 && !lleno && muerto <= 0 && o.position.distanceTo(p) < 2.4) s.aJugador = true;
      if (lleno && s.vida > 0.6 && o.position.distanceTo(p) < 1.5) burbuja("🎒 Pila llena: lleva cosas a su sitio");
    }
  }
}
function ganarMonedas(e, n) {
  const lim = J.limite(e);
  if (e.recursos.materiales >= lim) { burbuja("📦 Monedero lleno: mejora el Almacén"); return; }
  e.recursos.materiales = Math.min(lim, e.recursos.materiales + n);
  sonido(1200, 1800, 0.05);
}

// ---------- jugador ----------
let jug, pilaVisual, vidaEl;
const entrada = { x: 0, z: 0 }, teclas = {};
let destino = null, muerto = 0, golpeT = 0, sinDano = 9, cortarT = 0, entregaT = 0, disparoVisto = 0;

function datosJugador() {
  const e = est();
  if (!e.jugador || e.jugador.version !== 2) e.jugador = { version: 2 };
  const d = e.jugador;
  if (!Array.isArray(d.pila)) d.pila = [];
  if (d.x === undefined || !isFinite(d.x)) { d.x = 0; d.z = 11; }
  if (d.vida === undefined) d.vida = vidaMax();
  if (!d.pagos) d.pagos = {};
  if (d.objetivo === undefined) d.objetivo = 0;
  return d;
}
const capacidad = () => 10 + 5 * est().edificios.almacen;
const vidaMax = () => 30 + 5 * (est().edificios.barracones || 0);
const danoJugador = () => 2 + Math.floor((est().edificios.mando || 1) / 2);

function crearJugador() {
  jug = crearSer("jugador", 1.8);
  const d = datosJugador();
  jug.obj.position.set(d.x, 0, d.z);
  escena.add(jug.obj);
  jug.poner(A.quieto);
  const aro = anillo(0.55, 0.72, 0xc8d64a, 0.9); aro.position.y = 0.04; jug.obj.add(aro);
  pilaVisual = new THREE.Group(); pilaVisual.position.set(0, 0.95, -0.4); jug.obj.add(pilaVisual);
  vidaEl = document.createElement("div"); vidaEl.className = "vida-jug"; vidaEl.innerHTML = "<i></i>";
  document.getElementById("etiquetas").appendChild(vidaEl);
}
const geoItem = new THREE.BoxGeometry(0.46, 0.2, 0.34);
const matItem = {};
for (const k in ITEMS) matItem[k] = new THREE.MeshStandardMaterial({ color: ITEMS[k].color, roughness: 0.7 });
const matCruz = new THREE.MeshBasicMaterial({ color: 0xdd2222, side: THREE.DoubleSide });
function meterEnPila(tipo) { datosJugador().pila.push(tipo); dibujarPila(); }
function sacarDePila(tipo) {
  const d = datosJugador(), i = d.pila.lastIndexOf(tipo);
  if (i < 0) return false;
  d.pila.splice(i, 1); dibujarPila();
  return true;
}
function dibujarPila() {
  const d = datosJugador();
  while (pilaVisual.children.length) pilaVisual.remove(pilaVisual.children[0]);
  d.pila.forEach((t, k) => {
    const m = new THREE.Mesh(geoItem, matItem[t]);
    m.position.set(Math.sin(k * 1.7) * 0.03, k * 0.21, 0); m.rotation.y = Math.sin(k * 2.3) * 0.12; m.castShadow = true;
    if (t === "medicina") { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), matCruz); c.position.z = -0.172; m.add(c); const c2 = c.clone(); c2.rotation.z = Math.PI / 2; m.add(c2); }
    pilaVisual.add(m);
  });
  const cuenta = {};
  d.pila.forEach(t => { cuenta[t] = (cuenta[t] || 0) + 1; });
  const el = document.getElementById("mochila");
  el.innerHTML = "🎒 " + d.pila.length + "/" + capacidad() + " " + Object.keys(cuenta).map(t => ITEMS[t].icono + cuenta[t]).join(" ");
  el.classList.toggle("llena", d.pila.length >= capacidad());
}

function moverConColision(p, dx, dz, radio = 0.4) {
  const cruzaValla = (x, z) => {
    const a = dentroRefugio(p), b = dentroRefugio({ x, z });
    return a !== b && !(Math.abs(x) < 2 && Math.abs(z - REF.z0) < 1.5);
  };
  if (!cruzaValla(p.x + dx, p.z)) p.x += dx;
  if (!cruzaValla(p.x, p.z + dz)) p.z += dz;
  p.x = THREE.MathUtils.clamp(p.x, MUNDO.x0, MUNDO.x1);
  p.z = THREE.MathUtils.clamp(p.z, MUNDO.z0, MUNDO.z1);
  for (const c of colisiones) {
    const vx = p.x - c.x, vz = p.z - c.z, d = Math.hypot(vx, vz), r = c.r + radio;
    if (d < r && d > 0.001) { p.x = c.x + vx / d * r; p.z = c.z + vz / d * r; }
  }
}
function girarHacia(obj, ang, f) {
  let dif = ang - obj.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
  obj.rotation.y += dif * Math.min(1, f);
}

function actualizarJugador(dt, e) {
  const d = datosJugador(), p = jug.obj.position;
  if (muerto > 0) {
    muerto -= dt;
    if (muerto <= 0) { p.copy(PLAZA).add(V(0, -3.4)); d.vida = vidaMax(); jug.poner(A.quieto); flotar(p.clone().setY(2.4), "💚 ¡De vuelta!"); }
    jug.mixer.update(dt);
    return;
  }
  let ix = entrada.x + (teclas.ArrowRight || teclas.d ? 1 : 0) - (teclas.ArrowLeft || teclas.a ? 1 : 0);
  let iz = entrada.z + (teclas.ArrowDown || teclas.s ? 1 : 0) - (teclas.ArrowUp || teclas.w ? 1 : 0);
  if (ix || iz) destino = null;
  else if (destino) {
    const vx = destino.x - p.x, vz = destino.z - p.z, dist = Math.hypot(vx, vz);
    if (dist < 0.3) destino = null; else { ix = vx / dist; iz = vz / dist; }
  }
  const fuerza = Math.min(1, Math.hypot(ix, iz)), moviendo = fuerza > 0.1;
  if (moviendo) {
    const n = Math.hypot(ix, iz), vel = 5.6 * fuerza;
    moverConColision(p, ix / n * vel * dt, iz / n * vel * dt);
  }
  d.x = p.x; d.z = p.z;

  // vida: se recupera rápido dentro del refugio
  sinDano += dt;
  if (dentroRefugio(p)) d.vida = Math.min(vidaMax(), d.vida + dt * 6);
  else if (sinDano > 4) d.vida = Math.min(vidaMax(), d.vida + dt);

  // disparar al bicho más cercano
  golpeT -= dt;
  let blanco = null, mejor = 7.5;
  for (const en of enemigos) { if (en.vida > 0) { const dd = en.obj.position.distanceTo(p); if (dd < mejor) { mejor = dd; blanco = en; } } }
  if (blanco) {
    girarHacia(jug.obj, Math.atan2(blanco.obj.position.x - p.x, blanco.obj.position.z - p.z), dt * 14);
    if (golpeT <= 0) { golpeT = 0.4; disparar(blanco); }
    disparoVisto = 0.6;
  } else if (moviendo) girarHacia(jug.obj, Math.atan2(ix, iz), dt * 12);
  disparoVisto -= dt;

  // cortar el monte al pasar
  cortarT -= dt;
  if (cortarT <= 0) {
    for (const m of matas) {
      if (m.crece < 0.95 || m.g.position.distanceTo(p) > 1.25) continue;
      if (d.pila.length >= capacidad()) { burbuja("🎒 Pila llena: lleva las hierbas al 🧪 Caldero"); break; }
      m.crece = 0; m.g.scale.setScalar(0.12); cortarT = 0.08;
      meterEnPila("hierba"); d.hierbas = (d.hierbas || 0) + 1;
      hojas(m.g.position); sonido(300, 180, 0.03);
      break;
    }
  }

  // entregas en estaciones
  entregaT -= dt;
  if (entregaT <= 0) {
    if (p.distanceTo(CALDERO) < 2.4 && sacarDePila("hierba")) { entregaT = 0.09; calderoCola++; d.hierbasEntregadas = (d.hierbasEntregadas || 0) + 1; vuela(p, CALDERO, ITEMS.hierba.color); }
    else if (p.distanceTo(PLAZA) < 2.7 && sacarDePila("carne")) { entregaT = 0.12; cocinaCola++; d.carneEntregada = (d.carneEntregada || 0) + 1; vuela(p, PLAZA, ITEMS.carne.color); }
    else if (p.distanceTo(BANDEJA) < 2.1 && bandeja.length) {
      if (d.pila.length < capacidad()) { entregaT = 0.1; escena.remove(bandeja.pop()); meterEnPila("medicina"); d.medsRecogidas = (d.medsRecogidas || 0) + 1; }
      else burbuja("🎒 Pila llena");
    }
  }

  // curar en las camas
  for (const c of camas) {
    if (!c.paciente || c.paciente.estado !== "cama" || c.curando > 0) continue;
    if (c.pos.distanceTo(p) > 2.0) continue;
    if (sacarDePila("medicina")) { c.curando = 1.3; vuela(p, c.pos, ITEMS.medicina.color); }
    else burbuja("Necesitas 💊: haz medicinas en el 🧪 Caldero");
  }

  // cuadros de obra: pagar con monedas
  for (const id in edificios) {
    const b = edificios[id];
    if (b.pad.distanceTo(p) > 1.4) { b.salir = false; b.ritmo = 0; continue; }
    const coste = J.coste(id, e.edificios[id]), cm = coste.materiales || 0, pagado = d.pagos[id] || 0;
    const motivo = J.motivoNoMejorar(e, id);
    const otros = Object.keys(coste).filter(r => r !== "materiales" && e.recursos[r] < coste[r]);
    if (motivo && motivo !== "Faltan recursos") { if (!(e.obra && e.obra.id === id)) burbuja(motivo); continue; }
    if (otros.length) { burbuja("Faltan " + otros.map(r => D.recursos[r].icono + " " + Math.ceil(coste[r] - e.recursos[r])).join(" ")); continue; }
    if (b.salir) { burbuja("Sal y vuelve a entrar para mejorar otra vez"); continue; }
    if (moviendo) continue;
    if (pagado < cm) {
      if (e.recursos.materiales < 1) { burbuja("Te faltan 🪙: cura enfermos, caza o cocina"); continue; }
      b.ritmo += dt;
      const porSeg = Math.max(25, cm / 1.6);
      let n = Math.floor(b.ritmo * porSeg);
      if (n > 0) {
        b.ritmo -= n / porSeg;
        n = Math.min(n, cm - pagado, Math.floor(e.recursos.materiales));
        e.recursos.materiales -= n; d.pagos[id] = pagado + n;
        if (Math.random() < 0.6) vuelaMoneda(p, b.pad);
      }
    } else {
      e.recursos.materiales += d.pagos[id]; d.pagos[id] = 0;   // devuelve lo echado y deja que el motor cobre la obra
      J.mejorar(e, id); b.salir = true;
      sonido(500, 900, 0.08);
      R.guardar(); R.dibujar();
    }
  }

  // animación
  const disparando = disparoVisto > 0;
  if (moviendo) jug.poner(disparando ? A.correrDisparando : A.correr);
  else jug.poner(disparando ? A.disparar : A.quieto);
  jug.mixer.update(dt);
  jug.destello(Math.max(0, 1 - sinDano * 4) * 0.8);
}
const geoBala = new THREE.SphereGeometry(0.09, 6, 4), matBala = new THREE.MeshBasicMaterial({ color: 0xfff27a });
function disparar(en) {
  const a = jug.obj.position.clone().setY(1.25), dano = danoJugador();
  a.add(new THREE.Vector3(Math.sin(jug.obj.rotation.y), 0, Math.cos(jug.obj.rotation.y)).multiplyScalar(0.5));
  const b = en.obj.position.clone().setY(Math.min(1.2, en.c.alto * 0.6) + (en.c.flota || 0));
  const dur = Math.max(0.06, a.distanceTo(b) / 28);
  sonido(220, 90, 0.04);
  efecto(new THREE.Mesh(geoBala, matBala), dur, (o, k) => { o.position.lerpVectors(a, b, k); }, () => { if (en.vida > 0) herir(en, dano); particulas(b, 0xfff27a, 3, 1.5); });
}
function danarJugador(n, de) {
  const d = datosJugador();
  if (muerto > 0) return;
  d.vida -= n; sinDano = 0;
  flotar(jug.obj.position.clone().setY(2.2), "-" + n, "rojo");
  sonido(160, 60, 0.07);
  if (d.vida <= 0) {
    d.vida = 0; muerto = 3;
    jug.poner(A.morir, { unaVez: true });
    const perdidos = d.pila.length; d.pila = []; dibujarPila();
    flotar(jug.obj.position.clone().setY(2.8), "💀 Te ha tumbado " + de + (perdidos ? " (pierdes la pila)" : ""));
  }
}

// ---------- estaciones: caldero, cocina, camas ----------
let calderoCola = 0, calderoT = 0, cocinaCola = 0, cocinaT = 0;
const bandeja = [];
const geoBote = new THREE.BoxGeometry(0.34, 0.2, 0.26);
function actualizarEstaciones(dt, e, t) {
  caldo.material.color.setHSL(0.33, 1, 0.5 + 0.08 * Math.sin(t * 5));
  if (calderoCola > 0) {   // cada 2 hierbas sale una medicina (más rápido con laboratorio)
    calderoT += dt * (1 + 0.25 * (e.edificios.laboratorio || 0));
    if (calderoT >= 0.5) {
      calderoT = 0; calderoCola--;
      burbujas(CALDERO);
      calderoCuenta = (calderoCuenta || 0) + 1;
      if (calderoCuenta % 2 === 0) {
        e.recursos.medicinas = Math.min(J.limite(e), e.recursos.medicinas + 1);
        if (bandeja.length < 36) {
          const k = bandeja.length, m = new THREE.Mesh(geoBote, matItem.medicina);
          m.position.set(BANDEJA.x - 0.6 + (k % 4) * 0.4, 0.8 + Math.floor(k / 12) * 0.21, BANDEJA.z - 0.45 + (Math.floor(k / 4) % 3) * 0.32);
          m.castShadow = true; escena.add(m); bandeja.push(m);
        }
      }
    }
  }
  if (cocinaCola > 0) {   // la carne da comida a todos y unas monedas
    cocinaT += dt;
    if (cocinaT >= 0.5) {
      cocinaT = 0; cocinaCola--;
      e.recursos.comida = Math.min(J.limite(e), e.recursos.comida + 12);
      flotar(PLAZA.clone().setY(2.2), "+12 🥫");
      soltar("moneda", PLAZA.clone().add(jug.obj.position.clone().sub(PLAZA).setY(0).normalize().multiplyScalar(2.3)), 2);
    }
  }
  const activas = Math.min(CAMAS.length, e.edificios.enfermeria);
  for (const c of camas) {
    c.grupo.visible = c.i < activas;
    c.zona.material.opacity = c.i < activas && c.paciente && c.paciente.estado === "cama" ? 0.45 + 0.3 * Math.sin(t * 6) : 0;
    if (c.curando > 0) {
      c.curando -= dt;
      chispas(c.pos);
      if (c.curando <= 0) curado(c, e);
    }
  }
}
let calderoCuenta = 0;

// ---------- pacientes: vienen de fuera, se tumban, se curan y pagan ----------
const pacientes = [];
let llegadaT = 3;
function actualizarPacientes(dt, e) {
  const activas = Math.min(CAMAS.length, e.edificios.enfermeria);
  llegadaT -= dt;
  const esperando = pacientes.filter(p => p.estado === "cola");
  if (activas > 0 && llegadaT <= 0 && esperando.length < 4) {
    llegadaT = azar(8, 14);
    const p = crearSer("aldeanos" + Math.floor(Math.random() * MODELOS.aldeanos.length), 1.7, { tinte: 0xa8d890 });
    p.obj.position.copy(PUERTA_FUERA).add(V(azar(-1, 1), -3));
    escena.add(p.obj);
    p.estado = "cola"; p.ruta = [PUERTA_FUERA.clone(), PUERTA_DENTRO.clone(), V(3.5, 9.5)];
    pacientes.push(p);
  }
  pacientes.filter(p => p.estado === "cola").forEach((p, i) => {
    if (p.ruta.length) return;
    const sitio = COLA(i);
    if (p.obj.position.distanceTo(sitio) > 0.3) { p.ruta = [sitio]; return; }
    const libre = i === 0 && camas.find(c => c.i < activas && !c.paciente);
    if (libre) { libre.paciente = p; p.cama = libre; p.estado = "a_cama"; p.ruta = [libre.pos.clone().add(V(0, 1.6))]; }
    else p.obj.rotation.y = Math.PI / 2;
  });
  for (const p of pacientes.slice()) {
    if (p.estado === "cama") { p.poner(A.quieto, { vel: 0.4 }); p.mixer.update(dt); continue; }
    if (p.ruta.length) {
      const dst = p.ruta[0], pos = p.obj.position, vx = dst.x - pos.x, vz = dst.z - pos.z, dist = Math.hypot(vx, vz);
      if (dist < 0.12) {
        p.ruta.shift();
        if (!p.ruta.length) {
          if (p.estado === "a_cama") {   // tumbarse: cabeza en la almohada
            p.estado = "cama"; p.obj.position.set(p.cama.pos.x, 0.6, p.cama.pos.z + 0.85); p.obj.rotation.set(-Math.PI / 2, 0, 0);
            flotar(p.cama.pos.clone().setY(1.8), "🤒 ¡Ayuda!");
          } else if (p.estado === "fuera" || p.estado === "se_queda") { escena.remove(p.obj); pacientes.splice(pacientes.indexOf(p), 1); continue; }
        }
      } else {
        const rapido = p.estado === "fuera" || p.estado === "se_queda";
        const paso = Math.min(dist, (rapido ? 2.8 : 1.5) * dt);
        pos.x += vx / dist * paso; pos.z += vz / dist * paso;
        p.obj.rotation.y = Math.atan2(vx, vz);
        p.poner(rapido ? A.correr : A.andar, { vel: rapido ? 1 : 0.7 });
      }
    } else p.poner(A.quieto);
    p.mixer.update(dt);
  }
}
function curado(c, e) {
  const p = c.paciente, d = datosJugador();
  c.paciente = null;
  d.curados = (d.curados || 0) + 1;
  const pago = 6 + 2 * e.edificios.enfermeria;
  soltar("moneda", c.pos.clone().add(V(0, 1.7)), pago);
  flotar(c.pos.clone().setY(2), "💚 ¡Curado! +" + pago + " 🪙");
  sonido(600, 1200, 0.1);
  p.tintar(null);
  p.obj.rotation.set(0, Math.PI, 0); p.obj.position.set(c.pos.x, 0, c.pos.z + 1.5);
  if (J.total(e) + 1 <= J.capacidad(e) && Math.random() < 0.35) {
    e.sanos += 1; J.anotar(e, "💚 Un paciente curado se queda a vivir en el refugio.");
    p.estado = "se_queda"; p.ruta = [PLAZA.clone().add(V(azar(-3, 3), 3))];
    flotar(c.pos.clone().setY(2.7), "👋 ¡Me quedo!");
  } else { p.estado = "fuera"; p.ruta = [V(3.5, 9.5), PUERTA_DENTRO.clone(), PUERTA_FUERA.clone(), V(azar(-3, 3), -14)]; }
}

// ---------- enemigos ----------
const enemigos = [];
let aparecerT = 1;
function crearEnemigo(tipo) {
  const c = ENEMIGOS[tipo];
  const ser = crearSer(elegir(c.modelos), c.alto, { largo: c.largo, flota: c.flota });
  let pos;
  for (let k = 0; k < 30; k++) {
    pos = V(azar(c.zona[0], c.zona[1]), azar(c.zona[2], c.zona[3]));
    if (!colisiones.some(o => Math.hypot(o.x - pos.x, o.z - pos.z) < o.r + 1) && !dentroMonte(pos, 1) && pos.distanceTo(jug.obj.position) > 10) break;
  }
  ser.obj.position.copy(pos);
  ser.obj.rotation.y = azar(0, 6.28);
  Object.assign(ser, { tipo, c, vida: c.vida, casa: pos.clone(), dest: null, espera: azar(0, 3), atqT: 0, golpeado: 0, muerteT: 0 });
  ser.barra = document.createElement("div"); ser.barra.className = "vida-en"; ser.barra.innerHTML = "<i></i>";
  document.getElementById("etiquetas").appendChild(ser.barra);
  escena.add(ser.obj);
  ser.poner(A.quieto);
  enemigos.push(ser);
}
function herir(en, n) {
  en.vida -= n; en.golpeado = 0.18;
  flotar(en.obj.position.clone().setY(en.c.alto + 0.6), "-" + n, "blanco");
  if (en.vida <= 0) {
    en.muerteT = 1.6;
    en.poner(A.morir, { unaVez: true, fundido: 0.1 });
    const d = datosJugador(); d.muertes = (d.muertes || 0) + 1;
    soltar("moneda", en.obj.position, en.c.monedas);
    if (en.c.carne) soltar("carne", en.obj.position, en.c.carne);
  } else if (Math.random() < 0.3) en.poner(A.golpe, { unaVez: true, fundido: 0.05 });
}
function actualizarEnemigos(dt) {
  aparecerT -= dt;
  if (aparecerT <= 0) {
    aparecerT = 2.5;
    for (const t in ENEMIGOS) if (enemigos.filter(x => x.tipo === t).length < ENEMIGOS[t].max) { crearEnemigo(t); break; }
  }
  const p = jug.obj.position, presa = !dentroRefugio(p) && muerto <= 0;
  for (const en of enemigos.slice()) {
    const pos = en.obj.position;
    if (en.vida <= 0) {
      en.muerteT -= dt; en.mixer.update(dt);
      if (en.muerteT < 0.5) en.obj.scale.setScalar(Math.max(0.01, en.muerteT / 0.5));
      if (en.muerteT <= 0) { escena.remove(en.obj); en.barra.remove(); enemigos.splice(enemigos.indexOf(en), 1); }
      continue;
    }
    const dj = pos.distanceTo(p), deCasa = pos.distanceTo(en.casa);
    let meta = null, rapido = false;
    if (presa && dj < 8 && deCasa < 22) { meta = p; rapido = true; en.dest = null; }
    else if (deCasa > 6 && !en.dest) en.dest = en.casa.clone();
    en.atqT -= dt;
    if (rapido && dj < 1.4 + (en.c.largo ? 0.3 : 0)) {
      girarHacia(en.obj, Math.atan2(p.x - pos.x, p.z - pos.z), dt * 10);
      if (en.atqT <= 0) {
        en.atqT = 1.2; en.poner(A.atacar, { unaVez: true, fundido: 0.08 });
        setTimeout(() => { if (en.vida > 0 && en.obj.position.distanceTo(jug.obj.position) < 2) danarJugador(en.c.dano, "un/a " + en.c.nombre.toLowerCase()); }, 350);
      } else if (en.atqT < 0.5) en.poner(A.quieto);
    } else {
      if (!meta) {
        if (en.dest) meta = en.dest;
        else { en.espera -= dt; if (en.espera <= 0) { en.dest = en.casa.clone().add(V(azar(-4, 4), azar(-4, 4))); en.espera = azar(2, 5); } }
      }
      if (meta) {
        const vx = meta.x - pos.x, vz = meta.z - pos.z, dist = Math.hypot(vx, vz);
        if (dist < 0.3) { en.dest = null; en.poner(A.quieto); }
        else {
          const vel = rapido ? en.c.vel : en.c.vel * 0.4, antes = pos.clone();
          moverConColision(pos, vx / dist * vel * dt, vz / dist * vel * dt, 0.3);
          if (cercaRefugio(pos) || dentroMonte(pos, -0.5)) { pos.copy(antes); en.dest = null; }
          girarHacia(en.obj, Math.atan2(vx, vz), dt * 8);
          en.poner(rapido ? A.correr : A.andar);
        }
      } else en.poner(A.quieto);
    }
    en.golpeado = Math.max(0, en.golpeado - dt);
    en.destello(en.golpeado * 4);
    en.mixer.update(dt);
  }
}

// ---------- supervivientes del refugio ----------
const gente = [];
function nuevaPersona(tipo, pos) {
  const tinte = tipo === "sano" ? null : 0x9fcf8a;
  const p = crearSer("aldeanos" + Math.floor(Math.random() * MODELOS.aldeanos.length), 1.7, { tinte });
  Object.assign(p, { tipo, ruta: [], espera: azar(0, 2), tarea: null });
  p.obj.position.copy(pos);
  escena.add(p.obj);
  p.poner(A.quieto);
  gente.push(p);
  return p;
}
function quitarPersona(p) { escena.remove(p.obj); p.mixer.stopAllAction(); gente.splice(gente.indexOf(p), 1); }
let primeraVez = true;
function sincronizarGente(e) {
  const meta = { sano: Math.round(e.sanos), inf: Math.round(e.infectados), ais: Math.round(e.aislados) };
  const tot = meta.sano + meta.inf + meta.ais;
  if (tot > MAX_GENTE) { const k = MAX_GENTE / tot; for (const t in meta) meta[t] = Math.round(meta[t] * k); }
  const cuenta = t => gente.filter(p => p.tipo === t).length;
  for (const t of ["sano", "inf", "ais"]) {
    while (cuenta(t) > meta[t]) { const p = elegir(gente.filter(q => q.tipo === t)); if (!primeraVez) flotar(p.obj.position.clone().setY(2.3), t === "sano" ? "🤒" : "💚"); quitarPersona(p); }
    while (cuenta(t) < meta[t]) nuevaPersona(t, t === "ais" && e.edificios.cuarentena ? puntoCuarentena() : puntoPatio());
  }
  primeraVez = false;
}
function puntoPatio() { return V(azar(-8, 8), azar(11, 19)); }
function puntoCuarentena() { const s = SITIO.cuarentena; return V(s[0] + azar(-1.8, 1.8), s[1] + azar(-0.5, 1.8)); }
function tareaPersona(p, e) {
  if (p.tipo !== "sano") { p.ruta = [p.tipo === "ais" && e.edificios.cuarentena ? puntoCuarentena() : puntoPatio()]; p.espera = azar(3, 8); return; }
  const lugares = Object.keys(SITIO).filter(id => e.edificios[id] > 0 && id !== "cuarentena" && id !== "enfermeria");
  if (lugares.length && Math.random() < 0.7) {
    const id = elegir(lugares), s = SITIO[id], pad = PAD[id];
    const dir = V(s[0] - pad.x, s[1] - pad.z).normalize();
    p.tarea = "trabajar"; p.donde = id;
    p.ruta = [pad.clone().addScaledVector(dir, 0.9).add(V(azar(-1.2, 1.2), azar(-0.4, 0.4)))];
    return;
  }
  const ang = azar(0, 6.28);
  p.tarea = "descansar";
  p.ruta = [PLAZA.clone().add(V(Math.cos(ang) * 3.3, Math.sin(ang) * 3.3))];
}
function actualizarPersona(p, dt, e) {
  if (p.ruta.length) {
    const d = p.ruta[0], pos = p.obj.position, vx = d.x - pos.x, vz = d.z - pos.z, dist = Math.hypot(vx, vz);
    if (dist < 0.15) {
      p.ruta.shift();
      if (!p.ruta.length) {
        if (p.tarea === "trabajar") { p.espera = azar(6, 12); p.anim = A.trabajar; p.obj.rotation.y = Math.atan2(SITIO[p.donde][0] - pos.x, SITIO[p.donde][1] - pos.z); }
        else if (p.tarea === "descansar") { p.espera = azar(5, 10); p.anim = A.sentado; p.obj.rotation.y = Math.atan2(PLAZA.x - pos.x, PLAZA.z - pos.z); }
        else p.anim = A.quieto;
        p.tarea = null;
      }
    } else {
      const paso = Math.min(dist, (p.tipo === "sano" ? 2.0 : 0.9) * dt);
      moverConColision(pos, vx / dist * paso, vz / dist * paso, 0.3);
      p.obj.rotation.y = Math.atan2(vx, vz);
      p.poner(A.andar, { vel: p.tipo === "sano" ? 1 : 0.6 });
      if (Math.random() < dt * 0.2 && pos.distanceTo(d) > 0.5 && p.ultima && p.ultima.distanceTo(pos) < 0.01) p.ruta.shift();   // atascado
      p.ultima = pos.clone();
    }
  } else if (p.espera > 0) { p.espera -= dt; p.poner(p.anim || A.quieto); }
  else tareaPersona(p, e);
  p.mixer.update(dt);
}

// ---------- efectos ----------
const efectos = [];
function efecto(obj, vida, fn, alAcabar) { escena.add(obj); efectos.push({ obj, vida, t: 0, fn, alAcabar }); }
function actualizarEfectos(dt) {
  for (let i = efectos.length - 1; i >= 0; i--) {
    const f = efectos[i]; f.t += dt;
    if (f.t >= f.vida) { escena.remove(f.obj); efectos.splice(i, 1); if (f.alAcabar) f.alAcabar(); continue; }
    f.fn(f.obj, f.t / f.vida, dt);
  }
}
const geoChispa = new THREE.OctahedronGeometry(0.08, 0);
function particulas(pos, color, n, fuerza, subir) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geoChispa, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    const v = new THREE.Vector3(azar(-1, 1), azar(0.5, 1.5), azar(-1, 1)).multiplyScalar(fuerza);
    efecto(m, azar(0.4, 0.8), (o, k, dt) => { o.position.addScaledVector(v, dt); if (!subir) v.y -= 6 * dt; o.material.opacity = 1 - k; });
  }
}
function hojas(pos) { particulas(pos.clone().setY(0.6), 0x6fcf4a, 6, 2.2); }
function chispas(pos) { if (Math.random() < 0.5) particulas(pos.clone().add(V(azar(-0.4, 0.4), azar(-0.6, 0.6))).setY(0.8), 0x55ff88, 1, 1.2, true); }
function burbujas(pos) { particulas(pos.clone().setY(1.6), 0x88ff99, 3, 0.9, true); }
function confeti(pos) { particulas(pos.clone().setY(2), 0xffd34a, 20, 4); }
function vuela(desde, hasta, color) {
  const m = new THREE.Mesh(geoItem, new THREE.MeshStandardMaterial({ color }));
  const a = desde.clone().setY(1.6), b = hasta.clone().setY(1.2);
  efecto(m, 0.3, (o, k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * 1.2; });
}
function vuelaMoneda(desde, hasta) {
  const a = desde.clone().setY(1.3), b = hasta.clone().setY(0.1);
  efecto(new THREE.Mesh(geoMoneda, matMoneda), 0.35, (o, k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * 1.5; o.rotation.x += 0.4; });
}
let audio, ultimoSonido = 0;
function sonido(f0, f1, vol) {
  try {
    if (!audio || audio.state !== "running") return;
    const ahora = audio.currentTime;
    if (ahora - ultimoSonido < 0.03) return;
    ultimoSonido = ahora;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(f0 * azar(0.95, 1.05), ahora);
    o.frequency.exponentialRampToValueAtTime(f1, ahora + 0.07);
    g.gain.setValueAtTime(vol, ahora); g.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.15);
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(ahora + 0.16);
  } catch (err) { /* sin sonido */ }
}

// ---------- textos sobre el mundo ----------
const flotantes = [];
const v3 = new THREE.Vector3();
const capaTextos = document.getElementById("etiquetas");
function flotar(pos, texto, clase) {
  const el = document.createElement("div"); el.className = "flotante" + (clase ? " " + clase : ""); el.textContent = texto;
  capaTextos.appendChild(el);
  flotantes.push({ pos: pos.clone(), el, vida: 1.2 });
  if (flotantes.length > 40) { flotantes[0].el.remove(); flotantes.shift(); }
}
function aPantalla(pos, el, ajustar) {
  v3.copy(pos).project(camara);
  if (v3.z > 1 || Math.abs(v3.x) > 1.15 || Math.abs(v3.y) > 1.15) { el.style.display = "none"; return false; }
  el.style.display = "";
  let x = (v3.x + 1) / 2 * cont.clientWidth;
  if (ajustar) { const medio = el.offsetWidth / 2 + 4; x = Math.max(medio, Math.min(cont.clientWidth - medio, x)); }
  el.style.left = x + "px";
  el.style.top = ((1 - v3.y) / 2 * cont.clientHeight) + "px";
  return true;
}
const burbujaEl = document.createElement("div"); burbujaEl.className = "etiq burbuja"; capaTextos.appendChild(burbujaEl);
let burbujaTexto = "", burbujaHasta = 0;
function burbuja(texto) { burbujaTexto = texto; burbujaHasta = performance.now() + 1400; }
const fijas = [   // carteles de las estaciones
  { pos: CALDERO.clone().setY(2.7), html: "<b>🧪 Caldero</b><div class='sub'>Trae 🌿 → salen 💊</div>" },
  { pos: BANDEJA.clone().setY(1.8), html: "<b>💊</b>", cuenta: () => bandeja.length },
  { pos: PLAZA.clone().setY(2.7), html: "<b>🔥 Cocina</b><div class='sub'>Trae 🥩 → 🥫 y 🪙</div>" },
  { pos: V(-19.5, -10).setY(1.8), html: "<b>🌿 Monte</b><div class='sub'>Pasa por encima para cortar</div>" },
  { pos: V(0, -8).setY(1.6), html: "<b>☠️ Zona peligrosa</b><div class='sub'>Ratas, lobos, zombis…</div>" },
  { pos: CAMAS[1].clone().add(V(1, -1.7)).setY(1.4), html: "<b>🏥 Camas</b><div class='sub'>Lleva 💊 a los enfermos</div>", si: e => e.edificios.enfermeria > 0 }
].map(f => { const el = document.createElement("div"); el.className = "etiq estacion"; el.innerHTML = f.html; capaTextos.appendChild(el); return Object.assign(f, { el }); });

let refresco = 0;
function actualizarEtiquetas(dt, e) {
  const p = jug.obj.position, d = datosJugador();
  refresco -= dt;
  const refrescar = refresco <= 0;
  if (refrescar) refresco = 0.2;
  for (const id in edificios) {
    const b = edificios[id], dd = D.edificios[id], n = e.edificios[id], cerca = b.pad.distanceTo(p) < 9;
    if (refrescar) {
      const obra = e.obra && e.obra.id === id, maximo = n >= dd.max;
      const coste = J.coste(id, n), cm = coste.materiales || 0, pagado = d.pagos[id] || 0;
      let sub = "";
      if (obra) sub = "<div class='sub ok'>🏗️ " + R.tiempo(e.obra.fin - e.t) + "</div>";
      else if (!maximo && cerca) {
        const otros = Object.keys(coste).filter(r => r !== "materiales").map(r => "<span class='" + (e.recursos[r] < coste[r] ? "no" : "") + "'>" + D.recursos[r].icono + " " + coste[r] + "</span>").join(" ");
        sub = "<div class='pago'>🪙 " + pagado + " / " + cm + "</div>" + (otros ? "<div class='sub'>" + otros + "</div>" : "");
      }
      const html = "<b>" + dd.icono + " " + (cerca ? dd.nombre : "") + "</b> <span class='nv'>" + (n ? "Nv " + n : "＋") + "</span>" + sub;
      if (html !== b.html) { b.etiqueta.innerHTML = html; b.html = html; }
      b.etiqueta.classList.toggle("lejos", !cerca);
      const frac = cm ? Math.min(1, pagado / cm) : 0;
      b.relleno.scale.set(1, Math.max(0.001, frac), 1); b.relleno.position.z = b.pad.z + 1.2 * (1 - frac);
      const motivo = J.motivoNoMejorar(e, id);
      b.borde.material.color.set(obra ? 0xe0b62a : (motivo && motivo !== "Faltan recursos") ? 0x555555 : 0xffffff);
      b.borde.visible = b.marco.visible = b.relleno.visible = !maximo;
    }
    aPantalla(v3.set(b.pad.x, 1.3, b.pad.z).clone(), b.etiqueta, true);
  }
  for (const f of fijas) {
    if (f.si && !f.si(e)) { f.el.style.display = "none"; continue; }
    if (refrescar && f.cuenta) f.el.innerHTML = f.html + " <span class='nv'>" + f.cuenta() + "</span>";
    aPantalla(f.pos, f.el, true);
  }
  if (d.vida < vidaMax() && muerto <= 0) { vidaEl.firstChild.style.width = (100 * d.vida / vidaMax()) + "%"; aPantalla(p.clone().setY(2.3), vidaEl); }
  else vidaEl.style.display = "none";
  for (const en of enemigos) {
    if (en.vida > 0 && en.vida < en.c.vida) { en.barra.firstChild.style.width = (100 * en.vida / en.c.vida) + "%"; aPantalla(en.obj.position.clone().setY(en.c.alto + 0.35 + (en.c.flota || 0)), en.barra); }
    else en.barra.style.display = "none";
  }
  if (performance.now() < burbujaHasta) { burbujaEl.textContent = burbujaTexto; aPantalla(p.clone().setY(2.8 + Math.min(3, d.pila.length * 0.21)), burbujaEl, true); }
  else burbujaEl.style.display = "none";
  for (let i = flotantes.length - 1; i >= 0; i--) {
    const f = flotantes[i]; f.vida -= dt; f.pos.y += dt * 1.3;
    if (f.vida <= 0) { f.el.remove(); flotantes.splice(i, 1); continue; }
    aPantalla(f.pos, f.el); f.el.style.opacity = Math.min(1, f.vida * 2);
  }
}

// ---------- objetivos guiados ----------
const cnt = (d, k) => d[k] || 0;
const OBJETIVOS = [
  { texto: d => "Sal por la puerta y corta hierba en el <b>🌿 Monte</b>: " + Math.min(10, cnt(d, "hierbas")) + "/10", hecho: (e, d) => cnt(d, "hierbas") >= 10, donde: () => mataCercana() },
  { texto: () => "Lleva las hierbas al <b>🧪 Caldero</b>", hecho: (e, d) => cnt(d, "hierbasEntregadas") >= 10, donde: () => CALDERO },
  { texto: () => "Recoge las <b>💊 medicinas</b> de la mesa", hecho: (e, d) => cnt(d, "medsRecogidas") >= 2, donde: () => BANDEJA },
  { texto: () => "Construye la <b>🏥 Enfermería</b>: quédate quieto en su cuadro", hecho: e => e.edificios.enfermeria > 0, donde: () => PAD.enfermeria },
  { texto: () => "Lleva 💊 a un <b>enfermo en la cama</b>", hecho: (e, d) => cnt(d, "curados") >= 1, donde: () => (camas.find(c => c.paciente && c.paciente.estado === "cama") || {}).pos || CAMAS[0] },
  { texto: () => "Sal a <b>cazar</b>: ratas 🐀, lobos 🐺, zombis 🧟…", hecho: (e, d) => cnt(d, "muertes") >= 3, donde: () => enemigoCercano() },
  { texto: () => "Lleva la <b>🥩 carne</b> a la <b>🔥 Cocina</b>", hecho: (e, d) => cnt(d, "carneEntregada") >= 1, donde: () => datosJugador().pila.includes("carne") ? PLAZA : enemigoCercano() },
  { texto: () => "Construye el <b>🛠️ Taller</b> (da monedas solo)", hecho: e => e.edificios.taller > 0, donde: () => PAD.taller },
  { texto: () => "Construye el <b>🧪 Laboratorio</b>", hecho: e => e.edificios.laboratorio > 0, donde: () => PAD.laboratorio },
  { texto: () => "Investiga las <b>😷 Mascarillas</b> (botón 🔬)", hecho: e => e.investigado.mascarillas || (e.estudio && e.estudio.id === "mascarillas"), donde: () => null },
  { texto: () => "Construye la <b>🚧 Cuarentena</b>", hecho: e => e.edificios.cuarentena > 0, donde: () => PAD.cuarentena },
  { texto: () => "Construye la <b>📻 Radio</b> para que llegue más gente", hecho: e => e.edificios.radio > 0, donde: () => PAD.radio },
  { texto: () => "Investiga hasta conseguir la <b>🏆 VACUNA</b>", hecho: e => e.investigado.vacuna, donde: () => null }
];
function mataCercana() {
  const p = jug.obj.position; let mejor = null, dm = 1e9;
  for (const m of matas) if (m.crece >= 0.95) { const d = m.g.position.distanceTo(p); if (d < dm) { dm = d; mejor = m.g.position; } }
  return mejor;
}
function enemigoCercano() {
  const p = jug.obj.position; let mejor = null, dm = 1e9;
  for (const en of enemigos) if (en.vida > 0) { const d = en.obj.position.distanceTo(p); if (d < dm) { dm = d; mejor = en.obj.position; } }
  return mejor;
}
let flecha, revisarObj = 0;
function actualizarObjetivo(dt, e, t) {
  const d = datosJugador();
  revisarObj -= dt;
  if (revisarObj <= 0) {
    revisarObj = 0.3;
    while (d.objetivo < OBJETIVOS.length && OBJETIVOS[d.objetivo].hecho(e, d)) { d.objetivo++; flotar(jug.obj.position.clone().setY(3.4), "✅ ¡Hecho!"); }
    document.getElementById("objetivo").innerHTML = d.objetivo < OBJETIVOS.length ? "🎯 " + OBJETIVOS[d.objetivo].texto(d) : "";
  }
  const donde = d.objetivo < OBJETIVOS.length ? OBJETIVOS[d.objetivo].donde() : null;
  flecha.visible = !!donde;
  if (donde) flecha.position.set(donde.x, 2.6 + Math.sin(t * 4) * 0.35, donde.z);
}

// ---------- controles ----------
const joy = document.getElementById("joystick"), pomo = joy.querySelector(".mando-joy");
let joyId = null;
function activarAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (err) { /* nada */ } }
joy.addEventListener("pointerdown", ev => { joyId = ev.pointerId; joy.setPointerCapture(joyId); moverJoy(ev); activarAudio(); });
joy.addEventListener("pointermove", ev => { if (ev.pointerId === joyId) moverJoy(ev); });
const soltarJoy = ev => { if (ev.pointerId !== joyId) return; joyId = null; entrada.x = entrada.z = 0; pomo.style.transform = ""; };
joy.addEventListener("pointerup", soltarJoy); joy.addEventListener("pointercancel", soltarJoy);
function moverJoy(ev) {
  const r = joy.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dz = ev.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 10, d = Math.min(max, Math.hypot(dx, dz)), a = Math.atan2(dz, dx);
  entrada.x = Math.cos(a) * d / max; entrada.z = Math.sin(a) * d / max;
  pomo.style.transform = "translate(" + Math.cos(a) * d + "px," + Math.sin(a) * d + "px)";
}
window.addEventListener("keydown", ev => { teclas[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key] = true; activarAudio(); });
window.addEventListener("keyup", ev => { teclas[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key] = false; });
const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
renderer.domElement.addEventListener("pointerdown", ev => {
  activarAudio();
  const r = renderer.domElement.getBoundingClientRect();
  rayo.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1), camara);
  const punto = new THREE.Vector3();
  if (rayo.ray.intersectPlane(plano, punto)) destino = punto;
});

// ---------- día, noche y brote ----------
function actualizarCielo(e, t) {
  const f = (e.t % 1200) / 1200;
  const oscuro = f < 0.65 ? 0 : f < 0.72 ? (f - 0.65) / 0.07 : f < 0.95 ? 1 : (1 - f) / 0.05;
  const col = DIA.clone().lerp(NOCHE, oscuro * 0.85);
  if (e.brote) col.lerp(ROJO, 0.35 + 0.1 * Math.sin(t * 3));
  escena.background.copy(col); escena.fog.color.copy(col);
  sol.intensity = 2.2 * (1 - oscuro) + 0.25;
  cielo.intensity = 1.7 - 1.1 * oscuro;
  cielo.color.set(oscuro > 0.5 ? 0x6677aa : 0xc8d2dc);
  fuego.intensity = (4 + 10 * oscuro) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7));
  llama.scale.set(1, 0.85 + 0.2 * Math.sin(t * 11) + (cocinaCola > 0 ? 0.5 : 0), 1);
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
  actualizarEnemigos(dt);
  actualizarPacientes(dt, e);
  actualizarEstaciones(dt, e, t);
  actualizarSueltos(dt, e);
  actualizarMonte(dt);
  actualizarEfectos(dt);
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
  reiniciar() {
    for (const p of gente.slice()) quitarPersona(p);
    primeraVez = true;
    const d = datosJugador();
    jug.obj.position.set(d.x, 0, d.z);
    for (const c of colisiones.filter(c => c.id)) colisiones.splice(colisiones.indexOf(c), 1);
    sincronizarEdificios(true); dibujarPila();
  },
  prueba: () => ({ jug, enemigos, matas, camas, pacientes, bandeja, edificios, CALDERO, BANDEJA, PLAZA, PAD,
    mover: (x, z) => { jug.obj.position.set(x, 0, z); }, meter: (t, n) => { for (let i = 0; i < n; i++) meterEnPila(t); } })
};

(async function iniciar() {
  try {
    redimensionar();
    await cargarTodo();
    construirMundo();
    crearMonte();
    crearEdificios();
    crearJugador();
    flecha = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffd34a }));
    flecha.rotation.x = Math.PI; escena.add(flecha);
    dibujarPila();
    camara.position.copy(jug.obj.position).add(OFFSET_CAM);
    document.getElementById("cargando").classList.add("oculto");
    requestAnimationFrame(cuadro);
  } catch (err) {
    document.getElementById("cargando").textContent = "No se pudo cargar el mundo 3D: " + err.message;
    console.error(err);
  }
})();
