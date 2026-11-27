// Three.js-Szene: Laderaum, Licht, Schnee, Kamera-Ansichten, Palettenmodelle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALLET, iconSVG } from './goods.js';

// Innenmaße Wechselbrücke (Näherung): 7,30 × 2,46 × 2,65 m
export const TRUCK = { W: 2.46, L: 7.3, H: 2.65 };

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0e1828');
  scene.fog = new THREE.Fog('#0e1828', 18, 45);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

  // Licht: kühler Winterhimmel, warmes Hallenlicht von der Rampe
  scene.add(new THREE.HemisphereLight('#bcd3f0', '#3a2a1c', 1.1));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2);
  sun.position.set(3.5, 9, 7);
  sun.target.position.set(0, 0, -0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -5; sc.right = 5; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 25;
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  buildTruck(scene);
  const snow = buildSnow(scene);
  const doors = buildDoors(scene);

  return { renderer, scene, camera, snow, doors };
}

function plankTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  const planks = 8;
  for (let i = 0; i < planks; i++) {
    const t = 0.85 + Math.random() * 0.15;
    g.fillStyle = `rgb(${Math.round(132 * t)},${Math.round(98 * t)},${Math.round(64 * t)})`;
    g.fillRect((i * c.width) / planks, 0, c.width / planks, c.height);
    g.strokeStyle = 'rgba(40,25,10,0.5)';
    g.lineWidth = 3;
    g.strokeRect((i * c.width) / planks, 0, c.width / planks, c.height);
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = `rgba(60,38,18,${0.08 + Math.random() * 0.1})`;
      g.lineWidth = 1;
      const x = (i + Math.random()) * (c.width / planks);
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 8, c.height); g.stroke();
    }
  }
  // Stellplatzraster: 3 quer × 6 hintereinander (Paletten längs)
  g.strokeStyle = 'rgba(255,244,214,0.35)';
  g.setLineDash([14, 10]);
  g.lineWidth = 3;
  const sx = c.width / TRUCK.W, sz = c.height / TRUCK.L;
  const x0 = (TRUCK.W - 3 * PALLET.w) / 2;
  for (let i = 0; i <= 3; i++) {
    const x = (x0 + i * PALLET.w) * sx;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 6 * PALLET.l * sz); g.stroke();
  }
  for (let j = 0; j <= 6; j++) {
    const z = j * PALLET.l * sz;
    g.beginPath(); g.moveTo(x0 * sx, z); g.lineTo((x0 + 3 * PALLET.w) * sx, z); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildTruck(scene) {
  const { W, L, H } = TRUCK;
  // Boden des Laderaums
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.06, L),
    [null, null, new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.85 }), null, null, null]
      .map((m) => m || new THREE.MeshStandardMaterial({ color: '#3b2a1c', roughness: 0.9 })),
  );
  floor.position.set(0, -0.03, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#e9eef3', roughness: 0.55, metalness: 0.15, transparent: true, opacity: 0.22,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const frontMat = new THREE.MeshStandardMaterial({ color: '#d4dbe3', roughness: 0.6, metalness: 0.2 });
  const t = 0.05;
  const front = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * t, H, t), frontMat);
  front.position.set(0, H / 2, -L / 2 - t / 2);
  front.receiveShadow = true;
  scene.add(front);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(t, H, L), wallMat);
    side.position.set(s * (W / 2 + t / 2), H / 2, 0);
    side.renderOrder = 2;
    scene.add(side);
    // Kanten der Seitenwand, damit man den Laderaum klar sieht
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(side.geometry),
      new THREE.LineBasicMaterial({ color: '#9fb2c6', transparent: true, opacity: 0.6 }),
    );
    edges.position.copy(side.position);
    scene.add(edges);
    // Lichterkette an der Oberkante
    const bulbGeo = new THREE.SphereGeometry(0.035, 8, 6);
    const colors = ['#ffd27a', '#ff8a5c', '#fff1c4'];
    for (let i = 0; i < 22; i++) {
      const z = -L / 2 + 0.2 + (i * (L - 0.4)) / 21;
      const sag = Math.sin(((i % 3) / 3) * Math.PI) * 0.06;
      const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: colors[i % 3] }));
      b.position.set(s * (W / 2 + 0.06), H - 0.08 - sag, z);
      scene.add(b);
    }
  }
  // Fahrerhaus angedeutet hinter der Stirnwand
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.1, 2.4, 1.9),
    new THREE.MeshStandardMaterial({ color: '#a11d2b', roughness: 0.5, metalness: 0.3 }),
  );
  cab.position.set(0, 0.9, -L / 2 - 1.35);
  scene.add(cab);

  // Hof mit Schnee und Rampe
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: '#c9d4e0', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.15;
  ground.receiveShadow = true;
  scene.add(ground);
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(W + 3, 1.15, 4),
    new THREE.MeshStandardMaterial({ color: '#5d6672', roughness: 0.9 }),
  );
  ramp.position.set(0, -0.6, L / 2 + 2.15);
  ramp.receiveShadow = true;
  scene.add(ramp);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(W + 3, 0.02, 0.18),
    new THREE.MeshStandardMaterial({ color: '#e6b422', roughness: 0.6 }),
  );
  stripe.position.set(0, -0.02, L / 2 + 0.3);
  scene.add(stripe);
}

function buildDoors(scene) {
  const { W, L, H } = TRUCK;
  const mat = new THREE.MeshStandardMaterial({ color: '#dfe5ec', roughness: 0.5, metalness: 0.2 });
  const doors = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * (W / 2 + 0.05), 0, L / 2 + 0.03);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(W / 2 + 0.05, H, 0.05), mat);
    leaf.position.set(-s * (W / 4 + 0.025), H / 2, 0);
    leaf.castShadow = true;
    pivot.add(leaf);
    scene.add(pivot);
    doors.push({ pivot, side: s });
  }
  const api = {
    // open = 1: ganz offen (an die Seitenwand geklappt), 0: geschlossen
    set(open) {
      for (const d of doors) d.pivot.rotation.y = d.side * open * (Math.PI * 0.97);
    },
  };
  api.set(1);
  return api;
}

function buildSnow(scene) {
  const n = 500;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 30;
    pos[i * 3 + 1] = Math.random() * 12 - 1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: '#ffffff', size: 0.07, transparent: true, opacity: 0.8, depthWrite: false,
  }));
  scene.add(pts);
  return {
    update(dt, t) {
      const a = geo.attributes.position.array;
      for (let i = 0; i < n; i++) {
        a[i * 3 + 1] -= dt * (0.5 + (i % 7) * 0.08);
        a[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.15;
        // kein Schnee im Laderaum
        const x = a[i * 3], z = a[i * 3 + 2];
        const inside = Math.abs(x) < TRUCK.W / 2 + 0.1 && Math.abs(z) < TRUCK.L / 2 + 0.1 && a[i * 3 + 1] < TRUCK.H + 0.1;
        if (a[i * 3 + 1] < -1.1 || inside) a[i * 3 + 1] = 11;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// --- Kamera-Ansichten -------------------------------------------------------
// dir: Blickrichtung zur Kamera hin, half: benötigte halbe Breite/Höhe im Bild
const VIEWS = {
  rampe: { dir: new THREE.Vector3(0, 0.62, 1).normalize(), target: new THREE.Vector3(0, 0.5, -0.2), half: [1.75, 3.0] },
  oben: { dir: new THREE.Vector3(0, 1, 0.001).normalize(), target: new THREE.Vector3(0, 0, 0), half: [1.55, 3.9] },
  seite: { dir: new THREE.Vector3(1, 0.55, 0.35).normalize(), target: new THREE.Vector3(0, 0.6, 0), half: [3.4, 1.9] },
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
const texCache = new Map();

function cartonTexture(good) {
  if (texCache.has(good.id)) return texCache.get(good.id);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = good.color;
  g.fillRect(0, 0, 256, 256);
  // Kartonkanten
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 4;
  for (let i = 1; i < 3; i++) {
    g.beginPath(); g.moveTo((i * 256) / 3, 0); g.lineTo((i * 256) / 3, 256); g.stroke();
    g.beginPath(); g.moveTo(0, (i * 256) / 3); g.lineTo(256, (i * 256) / 3); g.stroke();
  }
  // Stretchfolien-Glanz
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.1)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const light = isLight(good.color);
  const img = new Image();
  img.onload = () => {
    g.fillStyle = light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)';
    g.beginPath(); g.arc(128, 128, 70, 0, Math.PI * 2); g.fill();
    g.drawImage(img, 78, 78, 100, 100);
    tex.needsUpdate = true;
  };
  img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    iconSVG(good.icon, light ? '#3a3a3a' : '#ffffff').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '),
  );
  texCache.set(good.id, tex);
  return tex;
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * gg + 0.114 * b > 160;
}

const coneGeo = new THREE.ConeGeometry(0.2, 1, 7);
const treeMat = new THREE.MeshStandardMaterial({ color: '#2f6b3f', roughness: 0.9, flatShading: true });
const netMat = new THREE.MeshStandardMaterial({ color: '#e7efe9', roughness: 1, transparent: true, opacity: 0.18 });

// Liefert eine Gruppe, Ursprung = Mitte der Palettenunterseite
export function makePalletMesh(good) {
  const group = new THREE.Group();
  const pallet = new THREE.Mesh(palletGeometry(), palletMat);
  pallet.castShadow = true;
  pallet.receiveShadow = true;
  group.add(pallet);

  const { w, l } = PALLET;
  const y0 = PALLET.h;
  if (good.look === 'trees') {
    // liegende Tannen sind unüblich; hier stehend im Netz, gebündelt
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const cone = new THREE.Mesh(coneGeo, treeMat);
      const hh = good.h * (0.9 + Math.random() * 0.1);
      cone.scale.set(0.95, hh, 0.95);
      cone.position.set((j - 0.5) * 0.36, y0 + hh / 2, (i - 1) * 0.38);
      cone.castShadow = true;
      group.add(cone);
    }
    const net = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, good.h, l - 0.02), netMat);
    net.position.y = y0 + good.h / 2;
    group.add(net);
  } else {
    const tex = cartonTexture(good);
    const side = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const top = new THREE.MeshStandardMaterial({ color: good.color, roughness: 0.75 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, good.h, l - 0.02), [side, side, top, top, side, side]);
    box.position.y = y0 + good.h / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  }

  // Antirutschmatte (unter der Palette) und Spanngurte – per Sichtbarkeit geschaltet
  const matte = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.012, l + 0.04), matteMat);
  matte.position.y = 0.004;
  matte.visible = false;
  group.add(matte);
  const straps = new THREE.Group();
  const top = y0 + good.h;
  for (const z of [-0.3, 0.3]) {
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
