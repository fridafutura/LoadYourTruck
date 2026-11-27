// Der LKW: Wechselbrücke (Laderaum), Frontlenker-Fahrerhaus, Fahrgestell, Räder, Türen.
// Alles hängt an einer Gruppe, die bei der Fahrt durch die Welt bewegt wird.
// Koordinaten: Laderaumboden y = 0, Boden draußen y = -1,15, vorn = -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALLET } from './goods.js';
import { makeSanta } from './santa.js';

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
  const aluminium = mat('#d9dee4', { metalness: 0.35, roughness: 0.45 });
  add(root, new THREE.BoxGeometry(W + 2 * t, H, t), aluminium, [0, H / 2, -L / 2 - t / 2]);
  const glass = new THREE.MeshStandardMaterial({ color: '#e9eef3', roughness: 0.4, metalness: 0.1, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const rail = mat('#b9c2cc', { metalness: 0.5, roughness: 0.4 });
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
  const m = mat('#dfe5ec', { metalness: 0.3, roughness: 0.45 });
  const bar = mat('#8d97a3', { metalness: 0.7, roughness: 0.3 });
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

// --- Fahrerhaus (Frontlenker) -----------------------------------------------------
function buildCab(root) {
  const cab = new THREE.Group();
  cab.position.set(0, 0, -TRUCK.L / 2 - 0.2 - 1.1); // Rückwand 20 cm vor der Stirnwand
  root.add(cab);
  const CW = 2.48;
  const red = mat('#b51621', { metalness: 0.35, roughness: 0.35 });
  const dark = mat('#26292e', { roughness: 0.7 });
  const chrome = mat('#cfd5db', { metalness: 0.95, roughness: 0.15 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#8fb4c8', metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });

  // Karosserie: Unterteil, Schlafkabine hinten, Dach, Säulen
  add(cab, rbox(CW, 1.4, 2.2, 0.1), red, [0, -0.1, 0]);
  add(cab, rbox(CW, 1.2, 0.75, 0.08), red, [0, 1.15, 0.725]);
  add(cab, rbox(CW, 0.22, 2.2, 0.08), red, [0, 1.8, 0]);
  for (const s of [-1, 1]) {
    add(cab, new THREE.BoxGeometry(0.1, 1.2, 0.1), red, [s * (CW / 2 - 0.05), 1.15, -1.04]);
    add(cab, new THREE.BoxGeometry(0.1, 1.2, 0.1), red, [s * (CW / 2 - 0.05), 1.15, 0.32]);
  }
  // Scheiben
  const ws = add(cab, new THREE.PlaneGeometry(CW - 0.2, 1.12), glassM, [0, 1.15, -1.07], [0, Math.PI, 0], false);
  ws.renderOrder = 3;
  for (const s of [-1, 1]) {
    const sg = add(cab, new THREE.PlaneGeometry(1.26, 1.1), glassM, [s * (CW / 2 - 0.02), 1.15, -0.36], [0, s * Math.PI / 2, 0], false);
    sg.renderOrder = 3;
  }
  // Innenraum: Armaturenbrett, Lenkrad, Sitze
  add(cab, new THREE.BoxGeometry(CW - 0.25, 0.2, 0.4), dark, [0, 0.62, -0.82]);
  add(cab, new THREE.TorusGeometry(0.2, 0.028, 8, 24), dark, [-0.55, 0.92, -0.62], [-1.0, 0, 0]);
  add(cab, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), dark, [-0.55, 0.78, -0.72], [-1.0, 0, 0]);
  for (const s of [-1, 1]) {
    add(cab, rbox(0.55, 0.15, 0.55, 0.05), dark, [s * 0.55, 0.42, 0.0]);
    add(cab, rbox(0.55, 0.75, 0.14, 0.05), dark, [s * 0.55, 0.85, 0.3]);
  }
  // Front: Kühlergrill mit Lamellen, Kranz, Scheinwerfer, Blinker, Stoßfänger, Sonnenblende
  add(cab, rbox(1.55, 0.62, 0.06, 0.03), dark, [0, 0.08, -1.11]);
  for (let i = 0; i < 5; i++) add(cab, new THREE.BoxGeometry(1.45, 0.035, 0.03), chrome, [0, -0.15 + i * 0.12, -1.145]);
  add(cab, new THREE.TorusGeometry(0.17, 0.055, 10, 24), mat('#1e5b34', { roughness: 0.9 }), [0, 0.12, -1.17]);
  add(cab, new THREE.SphereGeometry(0.05, 10, 8), mat('#c41e2a'), [0, -0.04, -1.2]);
  for (const s of [-1, 1]) {
    add(cab, new THREE.SphereGeometry(0.035, 8, 6), mat('#c41e2a'), [s * 0.12, 0.27, -1.2]);
    add(cab, rbox(0.46, 0.2, 0.08, 0.04), new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe7a8', emissiveIntensity: 1.4 }), [s * 0.88, -0.42, -1.11]);
    add(cab, rbox(0.14, 0.12, 0.08, 0.03), new THREE.MeshStandardMaterial({ color: '#ffb02e', emissive: '#ff9a1a', emissiveIntensity: 0.6 }), [s * 1.13, -0.42, -1.1]);
  }
  add(cab, rbox(CW + 0.02, 0.3, 0.2, 0.05), mat('#2d3036', { roughness: 0.5 }), [0, -0.68, -1.1]);
  add(cab, rbox(CW - 0.05, 0.06, 0.28, 0.02), red, [0, 1.74, -1.2]);
  // Dachspoiler bis auf Höhe des Kofferaufbaus
  const sh = new THREE.Shape();
  sh.moveTo(-0.95, 1.9); sh.lineTo(0.95, 1.9); sh.lineTo(0.95, TRUCK.H - 0.05);
  sh.quadraticCurveTo(0.2, TRUCK.H - 0.15, -0.95, 2.0); sh.closePath();
  const sp = new THREE.ExtrudeGeometry(sh, { depth: CW - 0.2, bevelEnabled: false });
  sp.rotateY(-Math.PI / 2);
  sp.translate((CW - 0.2) / 2, 0, 0);
  add(cab, sp, red, [0, 0, 0]);
  // Spiegel, Trittstufen, Türgriffe, Beschriftung
  const logo = textTexture(512, 160, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#f4e3b0';
    c.font = 'italic 700 64px Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Nordpol-Express', w / 2, h * 0.42);
    c.font = '600 30px system-ui, sans-serif';
    c.fillText('❄  Geschenke & mehr  ❄', w / 2, h * 0.82);
  });
  const logoMat = new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.5 });
  for (const s of [-1, 1]) {
    add(cab, new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), dark, [s * (CW / 2 + 0.15), 1.35, -0.95], [0, 0, Math.PI / 2]);
    add(cab, rbox(0.08, 0.42, 0.24, 0.03), dark, [s * (CW / 2 + 0.32), 1.15, -0.95]);
    add(cab, new THREE.BoxGeometry(0.3, 0.05, 0.5), dark, [s * (CW / 2 - 0.08), -0.92, -0.3]);
    add(cab, new THREE.BoxGeometry(0.03, 0.04, 0.18), chrome, [s * (CW / 2 + 0.01), 0.45, 0.15]);
    const l = add(cab, new THREE.PlaneGeometry(1.2, 0.375), logoMat, [s * (CW / 2 + 0.003), 0.05, -0.35], [0, s * Math.PI / 2, 0], false);
    void l;
  }
  // Der Weihnachtsmann am Steuer (nur während der Fahrt sichtbar)
  const driver = makeSanta({ sitting: true });
  driver.group.scale.setScalar(0.72);
  driver.group.position.set(-0.55, 0.5, -0.05);
  driver.group.rotation.y = Math.PI;
  driver.group.visible = false;
  cab.add(driver.group);
  return { cab, driver };
}

// --- Fahrgestell und Räder ------------------------------------------------------------
function buildChassis(root) {
  const { W, L } = TRUCK;
  const dark = mat('#24272b', { roughness: 0.7 });
  add(root, new THREE.BoxGeometry(W + 0.1, 0.2, L), mat('#3a3f46', { roughness: 0.6 }), [0, -0.16, 0]);
  for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.14, 0.26, 9.6), dark, [s * 0.45, -0.38, -0.9]);
  // Seitenschutz, Tank
  for (const s of [-1, 1]) {
    add(root, new THREE.BoxGeometry(0.04, 0.06, 5.6), mat('#9aa3ad', { metalness: 0.6 }), [s * 1.2, -0.5, -1.7]);
    add(root, new THREE.BoxGeometry(0.04, 0.06, 5.6), mat('#9aa3ad', { metalness: 0.6 }), [s * 1.2, -0.72, -1.7]);
  }
  add(root, new THREE.CylinderGeometry(0.28, 0.28, 1.0, 20), mat('#c8ced4', { metalness: 0.8, roughness: 0.25 }), [-0.95, -0.62, -3.0], [Math.PI / 2, 0, 0]);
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

  // Räder: vorn unter dem Fahrerhaus, hinten Doppelachse mit Zwillingsreifen
  const tire = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, 28);
  tire.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.3, 0.3, 0.32, 20);
  rim.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.09, 0.09, 0.34, 10);
  hub.rotateZ(Math.PI / 2);
  const tireM = mat('#141414', { roughness: 0.9 }), rimM = mat('#b9bfc6', { metalness: 0.8, roughness: 0.3 });
  const wheels = [];
  const axles = [[-L / 2 - 1.65, false], [1.3, true], [2.65, true]];
  const y = GROUND_Y + WHEEL_R;
  for (const [z, twin] of axles) for (const s of [-1, 1]) {
    for (const k of twin ? [0, 1] : [0]) {
      const w = new THREE.Group();
      w.position.set(s * (1.0 - k * 0.32), y, z);
      add(w, tire, tireM, [0, 0, 0]);
      add(w, rim, rimM, [0, 0, 0]);
      add(w, hub, dark, [0, 0, 0]);
      for (let i = 0; i < 6; i++) add(w, new THREE.BoxGeometry(0.33, 0.04, 0.04), dark, [0, Math.cos(i) * 0.2, Math.sin(i) * 0.2]);
      root.add(w);
      wheels.push(w);
    }
  }
  // Kotflügel über den Hinterrädern
  for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.75, 0.05, 2.5), dark, [s * 0.86, -0.08 - 0.06, 1.97]);
  return wheels;
}

export function createTruck(scene) {
  const root = new THREE.Group();
  scene.add(root);
  buildBox(root);
  const doors = buildDoors(root);
  const { driver } = buildCab(root);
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
    },
    // zurück an die Rampe
    park() {
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      root.updateMatrixWorld(true);
    },
  };
}
