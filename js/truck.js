// Der LKW: Wechselbrücke (Laderaum), Frontlenker-Fahrerhaus, Fahrgestell, Räder, Türen.
// Alles hängt an einer Gruppe, die bei der Fahrt durch die Welt bewegt wird.
// Koordinaten: Laderaumboden y = 0, Boden draußen y = -1,15, vorn = -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALLET } from './goods.js';
import { makeSanta } from './santa.js';
import { model } from './assets.js';

export const TRUCK = { W: 2.46, L: 7.3, H: 2.65 };
export const GROUND_Y = -1.15;
const WHEEL_R = 0.5;

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function add(parent, geo, material, pos, rot, cast = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const rbox = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, r);

function plankTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  const planks = 8;
  for (let i = 0; i < planks; i++) {
    const t = 0.85 + Math.random() * 0.15;
    g.fillStyle = `rgb(${Math.round(132 * t)},${Math.round(98 * t)},${Math.round(64 * t)})`;
    g.fillRect((i * c.width) / planks, 0, c.width / planks, c.height);
    g.strokeStyle = 'rgba(40,25,10,0.5)'; g.lineWidth = 3;
    g.strokeRect((i * c.width) / planks, 0, c.width / planks, c.height);
  }
  // dezentes Stellplatzraster als Hilfe beim Laden
  g.strokeStyle = 'rgba(255,244,214,0.3)'; g.setLineDash([14, 10]); g.lineWidth = 3;
  const sx = c.width / TRUCK.W, sz = c.height / TRUCK.L, x0 = (TRUCK.W - 3 * PALLET.w) / 2;
  for (let i = 0; i <= 3; i++) { const x = (x0 + i * PALLET.w) * sx; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 6 * PALLET.l * sz); g.stroke(); }
  for (let j = 0; j <= 6; j++) { const z = j * PALLET.l * sz; g.beginPath(); g.moveTo(x0 * sx, z); g.lineTo((x0 + 3 * PALLET.w) * sx, z); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function textTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- Laderaum ----------------------------------------------------------------
function buildBox(root) {
  const { W, L, H } = TRUCK;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, L), [
    mat('#3b2a1c'), mat('#3b2a1c'), mat('#ffffff', { map: plankTexture(), roughness: 0.85 }), mat('#3b2a1c'), mat('#3b2a1c'), mat('#3b2a1c'),
  ]);
  floor.position.set(0, -0.03, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const t = 0.05;
  const aluminium = mat('#e7e5f0', { roughness: 0.6 });
  add(root, new THREE.BoxGeometry(W + 2 * t, H, t), aluminium, [0, H / 2, -L / 2 - t / 2]);
  const glass = new THREE.MeshStandardMaterial({ color: '#e9eef3', roughness: 0.4, metalness: 0.1, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const rail = mat('#c9c6db', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    const side = add(root, new THREE.BoxGeometry(t, H, L), glass, [s * (W / 2 + t / 2), H / 2, 0], null, false);
    side.renderOrder = 2;
    // Rahmen: Ober- und Unterkante, Eckpfosten
    add(root, new THREE.BoxGeometry(0.07, 0.07, L + 0.1), rail, [s * (W / 2 + t / 2), H, 0]);
    add(root, new THREE.BoxGeometry(0.07, 0.12, L + 0.1), rail, [s * (W / 2 + t / 2), 0.0, 0]);
    for (const z of [-L / 2 - 0.02, L / 2]) add(root, new THREE.BoxGeometry(0.09, H, 0.09), rail, [s * (W / 2 + 0.03), H / 2, z]);
    // Lichterkette an der Oberkante
    const bulbGeo = new THREE.SphereGeometry(0.035, 8, 6);
    const colors = ['#ffd27a', '#ff8a5c', '#fff1c4'];
    for (let i = 0; i < 22; i++) {
      const z = -L / 2 + 0.2 + (i * (L - 0.4)) / 21;
      const sag = Math.sin(((i % 3) / 3) * Math.PI) * 0.06;
      const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: colors[i % 3] }));
      b.position.set(s * (W / 2 + 0.07), H - 0.1 - sag, z);
      root.add(b);
    }
  }
  add(root, new THREE.BoxGeometry(W + 0.12, 0.07, 0.07), rail, [0, H, -L / 2 - 0.03]);
  add(root, new THREE.BoxGeometry(W + 0.12, 0.07, 0.07), rail, [0, H, L / 2]);
}

function buildDoors(root) {
  const { W, L, H } = TRUCK;
  const m = mat('#e7e5f0', { roughness: 0.6 });
  const bar = mat('#8f8ba3', { roughness: 0.4 });
  const doors = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * (W / 2 + 0.05), 0, L / 2 + 0.03);
    add(pivot, new THREE.BoxGeometry(W / 2 + 0.05, H, 0.05), m, [-s * (W / 4 + 0.025), H / 2, 0]);
    for (const dx of [0.25, 0.75]) add(pivot, new THREE.CylinderGeometry(0.02, 0.02, H - 0.1, 8), bar, [-s * (W / 2 + 0.05) * dx, H / 2, 0.04]);
    root.add(pivot);
    doors.push({ pivot, side: s });
  }
  const api = { set(open) { for (const d of doors) d.pivot.rotation.y = d.side * open * (Math.PI * 0.97); } };
  api.set(1);
  return api;
}

// --- Fahrerhaus: Kenney „delivery-flat“ (CC0), nur der Kabinenteil ------------------
// Maßstab Kenney → Meter: etwas höher und länger als breit, damit die Kabine zum hohen Koffer passt
const CAB = { x: 1.75, y: 2.1, z: 1.85 };
const CAB_S = 1.75; // Räder
function buildCab(root) {
  const m = model('truck');
  // Hinterräder und Ladefläche entfernen: wir haben unseren eigenen Laderaum
  const drop = [];
  m.traverse((o) => { if (o.name.startsWith('wheel-back')) drop.push(o); });
  drop.forEach((o) => o.parent.remove(o));
  const frontWheels = [];
  m.traverse((o) => {
    if (o.name.startsWith('wheel-front')) frontWheels.push(o);
    if (o.isMesh && o.name === 'body') {
      // Dreiecke der Ladefläche (hinter der Kabine, z < 0,28) verwerfen
      const g = o.geometry.clone();
      const pos = g.attributes.position, idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) {
        const cz = (pos.getZ(idx[i]) + pos.getZ(idx[i + 1]) + pos.getZ(idx[i + 2])) / 3;
        if (cz > 0.28) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      g.setIndex(keep);
      o.geometry = g;
      // Scheiben der Kabine sind in der Farbpalette halbtransparent
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.depthWrite = true;
    }
  });
  m.scale.set(CAB.x, CAB.y, CAB.z);
  m.rotation.y = Math.PI; // Kenney fährt nach +z, wir nach -z
  m.position.set(0, GROUND_Y, -3.2);
  // Räder trotz ungleichem Maßstab rund halten
  for (const w of frontWheels) { w.scale.set(1, CAB.z / CAB.y, 1); w.position.y -= 0.3 * (1 - CAB.z / CAB.y); }
  root.add(m);

  // Schriftzug vorn auf dem Koffer, über dem Fahrerhaus
  const logo = textTexture(1024, 256, (c, w, h) => {
    c.fillStyle = '#d94a3a';
    c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 60); c.fill();
    c.fillStyle = '#ffffff';
    c.font = '600 92px "Fredoka", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('❄ Nordpol-Express', w / 2, h / 2 + 6);
  });
  add(root, new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshStandardMaterial({ map: logo, transparent: true }), [0, TRUCK.H - 0.4, -TRUCK.L / 2 - 0.056], [0, Math.PI, 0], false);
  // Kranz am Kühlergrill
  const wr = model('wreath');
  wr.scale.setScalar(1.1);
  wr.rotation.y = Math.PI;
  wr.position.set(0, GROUND_Y + 0.62, -6.28);
  root.add(wr);

  // Der Weihnachtsmann am Steuer (nur während der Fahrt sichtbar)
  const driver = makeSanta({ sitting: true });
  driver.group.scale.setScalar(0.72);
  driver.group.position.set(-0.5, 0.12, -5.25);
  driver.group.rotation.y = Math.PI;
  driver.group.visible = false;
  root.add(driver.group);
  return { driver, frontWheels };
}

// --- Fahrgestell und Räder ------------------------------------------------------------
function buildChassis(root) {
  const { W, L } = TRUCK;
  const dark = mat('#4a4658', { roughness: 0.7 });
  add(root, new THREE.BoxGeometry(W + 0.1, 0.2, L), mat('#5d596e', { roughness: 0.6 }), [0, -0.16, 0]);
  for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.14, 0.26, 7.6), dark, [s * 0.45, -0.38, -0.2]);
  // Seitenschutz, Tank
  for (const s of [-1, 1]) {
    add(root, new THREE.BoxGeometry(0.04, 0.06, 3.0), mat('#c9c6db'), [s * 1.2, -0.5, -1.0]);
    add(root, new THREE.BoxGeometry(0.04, 0.06, 3.0), mat('#c9c6db'), [s * 1.2, -0.72, -1.0]);
  }
  add(root, new THREE.CylinderGeometry(0.28, 0.28, 1.0, 20), mat('#c9c6db', { roughness: 0.4 }), [-0.95, -0.62, -2.4], [Math.PI / 2, 0, 0]);
  // Heck: Unterfahrschutz, Rückleuchten, Kennzeichen
  add(root, new THREE.BoxGeometry(W - 0.1, 0.12, 0.1), dark, [0, -0.72, L / 2 - 0.1]);
  for (const s of [-1, 1]) add(root, rbox(0.36, 0.14, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: '#a3101a', emissive: '#ff1a1a', emissiveIntensity: 0.7 }), [s * 1.0, -0.4, L / 2 + 0.03]);
  const plate = textTexture(256, 56, (c, w, h) => {
    c.fillStyle = '#f7f7f2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d3f9a'; c.fillRect(0, 0, 26, h);
    c.fillStyle = '#111'; c.font = '700 36px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('NP-X 2412', w / 2 + 12, h / 2 + 2);
  });
  add(root, new THREE.PlaneGeometry(0.52, 0.12), new THREE.MeshStandardMaterial({ map: plate }), [0, -0.42, L / 2 + 0.04], null, false);

  // Hinterräder: Kenney-LKW-Räder, Doppelachse
  const wheels = [];
  for (const z of [1.3, 2.65]) for (const sx of [-1, 1]) {
    const w = model('wheelTruck');
    w.scale.setScalar(CAB_S);
    if (sx < 0) w.rotation.y = Math.PI;
    const g = new THREE.Group();
    g.position.set(sx * 0.98, GROUND_Y + 0.3 * CAB_S, z);
    w.position.x = 0;
    g.add(w);
    root.add(g);
    wheels.push(g);
  }
  // Kotflügel über den Hinterrädern
  for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.75, 0.05, 2.5), dark, [s * 0.98, -0.08 - 0.06, 1.97]);
  return wheels;
}

export function createTruck(scene) {
  const root = new THREE.Group();
  scene.add(root);
  buildBox(root);
  const doors = buildDoors(root);
  const { driver, frontWheels } = buildCab(root);
  const wheels = buildChassis(root);
  let rolled = 0;
  return {
    root,
    doors,
    driver,
    // Räder drehen sich mit der gefahrenen Strecke
    roll(dist) {
      rolled += dist;
      for (const w of wheels) w.rotation.x = -rolled / WHEEL_R;
      // Kenney-Vorderräder liegen im gedrehten Modell: andere Drehrichtung
      for (const w of frontWheels) w.rotation.x = rolled / (0.3 * CAB.z);
    },
    // zurück an die Rampe
    park() {
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      root.updateMatrixWorld(true);
    },
  };
}
