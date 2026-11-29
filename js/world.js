// Winterlandschaft entlang der Fahrstrecke: Straße, Tannenwald, Dorf, Rentier.
import * as THREE from 'three';
import { GROUND_Y } from './truck.js';
import { model, meshOf } from './assets.js';

const Y = GROUND_Y;
const rnd = (a, b) => a + Math.random() * (b - a);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Mittellinie: Strecke plus je ein Stück Gerade davor und danach
function centerline(samples) {
  const pts = [];
  const first = samples[0], last = samples[samples.length - 1];
  for (let d = 40; d > 0; d -= 2) pts.push({ x: first.x, z: first.z + d, th: 0 });
  let acc = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (i === 0 || s.s - acc >= 1.5) { pts.push({ x: s.x, z: s.z, th: s.th }); acc = s.s; }
  }
  for (let d = 2; d <= 80; d += 2) pts.push({ x: last.x - Math.sin(last.th) * d, z: last.z - Math.cos(last.th) * d, th: last.th });
  return pts;
}

function buildRoad(pts) {
  const W = 3.6; // halbe Breite
  const pos = [], uv = [], idx = [];
  let len = 0;
  pts.forEach((p, i) => {
    if (i) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const nx = Math.cos(p.th), nz = -Math.sin(p.th); // rechts
    pos.push(p.x - nx * W, Y + 0.02, p.z - nz * W, p.x + nx * W, Y + 0.02, p.z + nz * W);
    uv.push(0, len / 6, 1, len / 6);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const tex = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#6b6880'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    c.fillStyle = '#e9edf1'; c.fillRect(4, 0, 5, h); c.fillRect(w - 9, 0, 5, h);
    c.fillStyle = '#f2f2ee'; c.fillRect(w / 2 - 3, 0, 6, h * 0.5);
    // verschneite Ränder
    const gr = c.createLinearGradient(0, 0, 14, 0); gr.addColorStop(0, 'rgba(235,240,246,0.9)'); gr.addColorStop(1, 'rgba(235,240,246,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 14, h);
    const gr2 = c.createLinearGradient(w, 0, w - 14, 0); gr2.addColorStop(0, 'rgba(235,240,246,0.9)'); gr2.addColorStop(1, 'rgba(235,240,246,0)');
    c.fillStyle = gr2; c.fillRect(w - 14, 0, 14, h);
  });
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  road.receiveShadow = true;
  return road;
}

function distToLine(pts, x, z) {
  let d = Infinity;
  for (const p of pts) d = Math.min(d, Math.hypot(p.x - x, p.z - z));
  return d;
}

function instanced(key, list) {
  const src = meshOf(key);
  const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
  list.forEach((t, i) => {
    q.setFromAxisAngle(v3.set(0, 1, 0), t.r);
    m4.compose(v3.set(t.x, Y, t.z), q, sc.set(t.s, t.s, t.s));
    im.setMatrixAt(i, m4);
  });
  im.castShadow = true;
  im.receiveShadow = true;
  return im;
}

function buildForest(pts, group, avoid = []) {
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  const minX = Math.min(...xs) - 45, maxX = Math.max(...xs) + 45, minZ = Math.min(...zs) - 30, maxZ = Math.max(...zs) + 10;
  const coarse = pts.filter((_, i) => i % 2 === 0);
  const kinds = { tree: [], treeSnowA: [], treeSnowB: [], treeSnowC: [], rocksM: [], rocksS: [], snowPile: [] };
  const keys = ['tree', 'treeSnowA', 'treeSnowB', 'treeSnowC', 'treeSnowA', 'treeSnowB'];
  for (let i = 0; i < 1200; i++) {
    const x = rnd(minX, maxX), z = rnd(minZ, maxZ);
    const d = distToLine(coarse, x, z);
    if (d < 6.5 || d > 45) continue;
    if (z > 8 && Math.abs(x) < 12) continue; // nicht auf den Hof
    if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 9)) continue; // Häuser frei halten
    const roll = Math.random();
    if (roll < 0.06) kinds.rocksM.push({ x, z, s: rnd(1.4, 2.4), r: rnd(0, 6) });
    else if (roll < 0.1) kinds.rocksS.push({ x, z, s: rnd(1.5, 2.5), r: rnd(0, 6) });
    else if (roll < 0.16 && d < 14) kinds.snowPile.push({ x, z, s: rnd(2, 4), r: rnd(0, 6) });
    else kinds[keys[Math.floor(Math.random() * keys.length)]].push({ x, z, s: rnd(2.2, 3.8), r: rnd(0, 6) });
  }
  for (const [k, list] of Object.entries(kinds)) if (list.length) group.add(instanced(k, list));
}

// Blockhütte aus Kenney-Bauteilen: 2 × 2 Felder, Satteldach mit First in z-Richtung
const CABIN_S = 2.6;
function cabin(group, x, z, rot, seed) {
  const h = new THREE.Group();
  const put = (key, cx, cz, theta, y = 0, flip = false) => {
    const m = model(key);
    m.position.set(cx, y, cz);
    m.rotation.y = theta;
    if (flip) m.scale.x = -1;
    h.add(m);
  };
  const cells = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
  // Wände: vorn (+z) Tür und Fenster, sonst Fenster/Wand gemischt
  put('cabinDoorway', 0.5, 0.5, 0); put('cabinDoor', 0.5, 0.5, 0);
  put(seed % 2 ? 'cabinWindowA' : 'cabinWallWreath', -0.5, 0.5, 0);
  put('cabinWindowB', -0.5, -0.5, Math.PI); put('cabinWall', 0.5, -0.5, Math.PI);
  put('cabinWindowA', 0.5, -0.5, Math.PI / 2); put('cabinWall', 0.5, 0.5, Math.PI / 2);
  put('cabinWall', -0.5, -0.5, -Math.PI / 2); put('cabinWindowA', -0.5, 0.5, -Math.PI / 2);
  // Ecken
  put('cabinCorner', -0.5, 0.5, 0); put('cabinCorner', 0.5, 0.5, Math.PI / 2);
  put('cabinCorner', 0.5, -0.5, Math.PI); put('cabinCorner', -0.5, -0.5, -Math.PI / 2);
  // Dach
  for (const [cx, cz] of cells) put(cx > 0 && cz < 0 ? 'cabinRoofChimney' : 'cabinRoof', cx, cz, cx > 0 ? 0 : Math.PI, 1);
  // Giebel vorn und hinten
  put('cabinWallRoof', 0.5, 0.5, 0, 1); put('cabinWallRoof', -0.5, 0.5, 0, 1, true);
  put('cabinWallRoof', -0.5, -0.5, Math.PI, 1); put('cabinWallRoof', 0.5, -0.5, Math.PI, 1, true);
  h.scale.setScalar(CABIN_S);
  h.position.set(x, Y, z);
  h.rotation.y = rot;
  group.add(h);
}

// Kenney-Rentier mit kleiner Lauf-Animation (das Modell hat kein Skelett: wir lassen es wippen)
function makeKenneyReindeer() {
  const g = new THREE.Group();
  const m = model('reindeer');
  m.scale.setScalar(1.6);
  m.rotation.y = -Math.PI / 2; // Kopf zeigt entlang +x der Gruppe
  g.add(m);
  let lookY = 0;
  return {
    group: g,
    walk(t, speed) {
      m.position.y = Math.abs(Math.sin(t * 8)) * 0.08 * speed;
      m.rotation.z = Math.sin(t * 8) * 0.04 * speed;
    },
    look(on) {
      lookY += ((on ? -0.9 : 0) - lookY) * 0.1;
      m.rotation.y = -Math.PI / 2 - lookY;
    },
  };
}

export function createWorld(scene) {
  const group = new THREE.Group();
  scene.add(group);
  let reindeer = null, rd = null;
  let houses = [], markers = [];

  return {
    // Landschaft passend zur Strecke aufbauen (einmal pro Fahrt)
    build(route) {
      group.clear();
      const S = route.samples;
      houses = [];
      for (const m of markers) group.remove(m);
      markers = [];
      const pts = centerline(S);
      group.add(buildRoad(pts));
      // Dorf rund um den Haltepunkt
      const end = S[S.length - 1];
      const fx = -Math.sin(end.th), fz = -Math.cos(end.th), rx = Math.cos(end.th), rz = -Math.sin(end.th);
      const at = (along, off) => [end.x + fx * along + rx * off, end.z + fz * along + rz * off];
      let k = 0;
      for (const along of [-20, -6, 22, 36]) for (const side of [-1, 1]) {
        const [hx, hz] = at(along, side * rnd(11, 13));
        // Haustür zur Straße
        const rot = end.th + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
        cabin(group, hx, hz, rot, k++);
        houses.push({ x: hx, z: hz, door: { x: Math.sin(rot), z: Math.cos(rot) } }); // Blickrichtung der Haustür
      }
      const place = (key, along, off, s, r = 0) => {
        const m = model(key);
        const [px, pz] = at(along, off);
        m.position.set(px, Y, pz);
        m.scale.setScalar(s);
        m.rotation.y = end.th + r;
        group.add(m);
        return m;
      };
      // Dorfplatz: geschmückter Baum, Schneemann, Bänke, Geschenke
      place('treeDecorated', 9, 10, 3.2);
      place('snowman', 4, 8, 1.7, -0.6);
      place('bench', 12, 7.5, 1.8, Math.PI / 2);
      place('presentACube', 7.6, 8.6, 1.6, 0.3);
      place('presentBRound', 8.4, 11.6, 1.6);
      // Laternen am Straßenrand
      for (let a = -30; a <= 40; a += 10) for (const side of [-1, 1]) place('lantern', a + (side > 0 ? 5 : 0), side * 4.8, 1.7);

      // Wald zuletzt, damit vor Häusern und Dorfplatz keine Bäume stehen
      buildForest(pts, group, [...houses, { x: end.x + fx * 9 + rx * 10, z: end.z + fz * 9 + rz * 10 }]);

      // Rentier: kommt von links und läuft vor dem LKW über die Straße
      reindeer = makeKenneyReindeer();
      group.add(reindeer.group);
      const ahead = 6.5;
      rd = {
        from: new THREE.Vector3(end.x + fx * ahead - rx * 11, Y, end.z + fz * ahead - rz * 11),
        to: new THREE.Vector3(end.x + fx * ahead + rx * 1.2, Y, end.z + fz * ahead + rz * 1.2),
        th: end.th,
      };
      reindeer.group.position.copy(rd.from);
      reindeer.group.rotation.y = end.th; // Kopf zeigt in Laufrichtung (quer zur Straße)
      reindeer.group.visible = false;
      group.visible = true;
    },
    // u: 0 = Rentier noch nicht da, 0..1 läuft, 1 = steht auf der Straße und schaut
    reindeer(u, t) {
      if (!reindeer) return;
      reindeer.group.visible = u > 0;
      const e = Math.min(1, u);
      reindeer.group.position.lerpVectors(rd.from, rd.to, e);
      reindeer.walk(t, e < 1 ? 1 : 0);
      reindeer.look(e >= 1);
    },
    hide() { group.visible = false; },
    // Häuser im Dorf (Weltkoordinaten) – für die Auslieferung
    get houses() { return houses; },
    get markCount() { return markers.filter((m) => m.isSprite).length; },
    // Haus glücklich/traurig markieren: Schild über dem Dach, glücklich mit warmem Licht
    mark(i, happy, label) {
      const h = houses[i];
      if (!h) return;
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = happy ? '#f7c04a' : '#c9c6db';
      g.beginPath(); g.roundRect(8, 8, 496, 240, 60); g.fill();
      g.fillStyle = '#3d3a4b';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 96px "Fredoka", system-ui, sans-serif';
      g.fillText(happy ? '★' : '☹', 256, 86);
      g.font = '600 52px "Fredoka", system-ui, sans-serif';
      g.fillText(label, 256, 186);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
      sp.scale.set(4.2, 2.1, 1);
      sp.position.set(h.x, Y + 7.6, h.z);
      sp.renderOrder = 20;
      sp.userData.pop = 0;
      group.add(sp);
      markers.push(sp);
      if (happy) {
        const light = new THREE.PointLight('#ffc66b', 25, 14, 1.5);
        light.position.set(h.x, Y + 3.5, h.z);
        group.add(light);
        markers.push(light);
      }
    },
    // Schilder „aufploppen“ lassen
    tick(dt) {
      for (const m of markers) if (m.isSprite && m.userData.pop < 1) {
        m.userData.pop = Math.min(1, m.userData.pop + dt * 3);
        const k = m.userData.pop, s = k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15;
        m.scale.set(4.2 * s, 2.1 * s, 1);
      }
    },
  };
}
