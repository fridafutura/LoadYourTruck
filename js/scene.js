// Three.js-Szene: Licht, Hof mit Rampe, Weihnachtsmann, LKW, Landschaft, Schnee, Kamera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALLET, dims } from './goods.js';
import { buildLoad } from './looks.js';
import { createTruck, TRUCK, GROUND_Y } from './truck.js';
import { makeSanta } from './santa.js';
import { createWorld } from './world.js';

export { TRUCK };

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  // heller Wintertag im Kenney-Stil
  scene.background = new THREE.Color('#bcd3ee');
  scene.fog = new THREE.Fog('#cfdcef', 40, 130);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);

  // Licht: kühler Winterhimmel, warmes Licht; die Sonne folgt dem LKW (für Schatten)
  scene.add(new THREE.HemisphereLight('#f2f4ff', '#8e86a8', 1.6));
  const sun = new THREE.DirectionalLight('#fff3df', 2.0);
  const SUN_OFF = new THREE.Vector3(3.5, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -7; sc.right = 7; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  // schwaches Fülllicht von vorn, damit Fahrerhaus und Weihnachtsmann nicht im Dunkeln stehen
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.9);
  scene.add(fill, fill.target);
  const FILL_OFF = new THREE.Vector3(-6, 6, -12);
  const follow = (p) => {
    sun.position.copy(p).add(SUN_OFF); sun.target.position.copy(p);
    fill.position.copy(p).add(FILL_OFF); fill.target.position.copy(p);
  };
  follow(new THREE.Vector3(0, 0, -1.5));

  // Hof: Schnee, Laderampe mit Warnstreifen
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: '#f1f3fa', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  ground.receiveShadow = true;
  scene.add(ground);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(TRUCK.W + 3, -GROUND_Y, 4), new THREE.MeshStandardMaterial({ color: '#8f8ba3', roughness: 0.9 }));
  ramp.position.set(0, GROUND_Y / 2, TRUCK.L / 2 + 2.15);
  ramp.receiveShadow = true;
  scene.add(ramp);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(TRUCK.W + 3, 0.02, 0.18), new THREE.MeshStandardMaterial({ color: '#e6b422', roughness: 0.6 }));
  stripe.position.set(0, -0.02, TRUCK.L / 2 + 0.3);
  scene.add(stripe);

  const truck = createTruck(scene);
  const santa = makeSanta();
  santa.group.position.set(-(TRUCK.W / 2 + 0.6), 0, TRUCK.L / 2 + 0.75);
  santa.group.rotation.y = 0.55;
  scene.add(santa.group);
  const world = createWorld(scene);
  const snow = buildSnow(scene);

  return { renderer, scene, camera, snow, truck, santa, world, followSun: follow };
}

function buildSnow(scene) {
  const n = 700;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 40;
    pos[i * 3 + 1] = Math.random() * 14 - 1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.08, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    // center: Mittelpunkt des Schneegestöbers (folgt der Kamera); parked: LKW steht an der Rampe
    update(dt, t, center, parked) {
      const a = geo.attributes.position.array;
      for (let i = 0; i < n; i++) {
        a[i * 3 + 1] -= dt * (0.5 + (i % 7) * 0.08);
        a[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.15;
        // im Würfel um den Mittelpunkt halten
        for (const [k, c] of [[0, center.x], [2, center.z]]) {
          if (a[i * 3 + k] < c - 20) a[i * 3 + k] += 40;
          else if (a[i * 3 + k] > c + 20) a[i * 3 + k] -= 40;
        }
        const x = a[i * 3], z = a[i * 3 + 2];
        const inside = parked && Math.abs(x) < TRUCK.W / 2 + 0.1 && Math.abs(z) < TRUCK.L / 2 + 0.1 && a[i * 3 + 1] < TRUCK.H + 0.1;
        if (a[i * 3 + 1] < GROUND_Y || inside) a[i * 3 + 1] = 12;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// --- Kamera-Ansichten -------------------------------------------------------
// dir: Blickrichtung zur Kamera hin, half: benötigte halbe Breite/Höhe im Bild
const VIEWS = {
  // etwas weiter gefasst, damit Rampe und Gabelstapler mit ins Bild passen
  rampe: { dir: new THREE.Vector3(0, 0.62, 1).normalize(), target: new THREE.Vector3(0, 0.4, 0.9), half: [2.2, 4.1] },
  oben: { dir: new THREE.Vector3(0, 1, 0.18).normalize(), target: new THREE.Vector3(0, 0, 0), half: [1.55, 3.9] },
  seite: { dir: new THREE.Vector3(1, 0.55, 0.35).normalize(), target: new THREE.Vector3(0, 0.6, -0.4), half: [4.6, 2.2] },
};

// tv/th: Tangens des halben Öffnungswinkels für den freien Bildbereich (vertikal/horizontal)
export function viewPose(name, tv, th) {
  const v = VIEWS[name];
  const [hh, vh] = v.half;
  const d = Math.max(vh / tv, hh / th) + 1.2;
  return { pos: v.target.clone().addScaledVector(v.dir, d), target: v.target.clone() };
}

// --- Palettenmodelle --------------------------------------------------------
let palletGeo = null;
function palletGeometry() {
  if (palletGeo) return palletGeo;
  const parts = [];
  const { w, l } = PALLET;
  // Deckbretter (längs), Klötze, Kufen
  const boardXs = [-0.32, -0.16, 0, 0.16, 0.32];
  for (const x of boardXs) {
    const b = new THREE.BoxGeometry(x === 0 ? 0.145 : 0.1, 0.022, l);
    b.translate(x * (w / 0.8), 0.144 - 0.011, 0);
    parts.push(b);
  }
  for (const x of [-0.345, 0, 0.345]) for (const z of [-0.545, 0, 0.545]) {
    const k = new THREE.BoxGeometry(0.11, 0.078, x === 0 ? 0.145 : 0.11);
    k.translate(x, 0.022 + 0.039, z);
    parts.push(k);
    const q = new THREE.BoxGeometry(0.11, 0.022, l);
    if (z === 0) { q.translate(x, 0.011, 0); parts.push(q); }
  }
  for (const z of [-0.545, 0, 0.545]) {
    const c = new THREE.BoxGeometry(w, 0.022, 0.145);
    c.translate(0, 0.111, z);
    parts.push(c);
  }
  palletGeo = mergeGeometries(parts);
  return palletGeo;
}

const palletMat = new THREE.MeshStandardMaterial({ color: '#c9a274', roughness: 0.9 });
const matteMat = new THREE.MeshStandardMaterial({ color: '#202326', roughness: 1 });
const strapMat = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.6 });
// Liefert eine Gruppe, Ursprung = Mitte der Palettenunterseite
export function makePalletMesh(good) {
  const group = new THREE.Group();
  const d = dims(good);
  if (d.pallet) {
    const pallet = new THREE.Mesh(palletGeometry(), palletMat);
    pallet.castShadow = true;
    pallet.receiveShadow = true;
    group.add(pallet);
  }
  const { w, l } = d;
  buildLoad(good, group);

  // Antirutschmatte (unter der Palette) und Spanngurte – per Sichtbarkeit geschaltet
  const matte = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.012, l + 0.04), matteMat);
  matte.position.y = 0.004;
  matte.visible = false;
  group.add(matte);
  const straps = new THREE.Group();
  const top = d.H;
  for (const z of [-l / 4, l / 4]) {
    const over = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.012, 0.05), strapMat);
    over.position.set(0, top + 0.006, z);
    straps.add(over);
    for (const s of [-1, 1]) {
      const down = new THREE.Mesh(new THREE.BoxGeometry(0.012, top, 0.05), strapMat);
      down.position.set(s * (w / 2 + 0.012), top / 2, z);
      straps.add(down);
    }
  }
  straps.visible = false;
  group.add(straps);

  // Auswahlrahmen
  const sel = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.06, top + 0.04, l + 0.06)),
    new THREE.LineBasicMaterial({ color: '#ffd45c' }),
  );
  sel.position.y = (top + 0.04) / 2;
  sel.visible = false;
  group.add(sel);

  group.userData = { matte, straps, sel };
  return group;
}

// Grundriss-Schatten beim Ziehen
export function makeGhost() {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: '#7cf29a', transparent: true, opacity: 0.35, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 3;
  m.visible = false;
  return m;
}
