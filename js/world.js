// Winterlandschaft entlang der Fahrstrecke: Straße, Tannenwald, Dorf, Rentier.
import * as THREE from 'three';
import { GROUND_Y } from './truck.js';
import { makeReindeer } from './santa.js';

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
    c.fillStyle = '#3d434b'; c.fillRect(0, 0, w, h);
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

function buildForest(pts, group) {
  const trees = [];
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  const minX = Math.min(...xs) - 45, maxX = Math.max(...xs) + 45, minZ = Math.min(...zs) - 30, maxZ = Math.max(...zs) + 10;
  const coarse = pts.filter((_, i) => i % 2 === 0);
  for (let i = 0; i < 900 && trees.length < 260; i++) {
    const x = rnd(minX, maxX), z = rnd(minZ, maxZ);
    const d = distToLine(coarse, x, z);
    if (d < 7 || d > 45) continue;
    if (z > 8 && Math.abs(x) < 12) continue; // nicht auf den Hof
    trees.push({ x, z, s: rnd(0.8, 1.8) });
  }
  const green = new THREE.MeshStandardMaterial({ color: '#244f33', roughness: 0.9, flatShading: true });
  const snowM = new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 1, flatShading: true });
  const trunkM = new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: 1 });
  const parts = [
    [new THREE.ConeGeometry(1.4, 2.6, 8), green, 1.9],
    [new THREE.ConeGeometry(1.05, 2.2, 8), green, 3.3],
    [new THREE.ConeGeometry(0.7, 1.8, 8), green, 4.5],
    [new THREE.ConeGeometry(0.42, 0.8, 8), snowM, 5.15],
    [new THREE.CylinderGeometry(0.2, 0.25, 1.2, 6), trunkM, 0.6],
  ];
  for (const [geo, material, y] of parts) {
    const im = new THREE.InstancedMesh(geo, material, trees.length);
    trees.forEach((t, i) => {
      q.setFromAxisAngle(v3.set(0, 1, 0), t.x * 7.3);
      m4.compose(v3.set(t.x, Y + y * t.s, t.z), q, sc.set(t.s, t.s, t.s));
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true;
    group.add(im);
  }
  // Schneehauben auf den unteren Ästen
  const caps = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 0.5, 8), snowM, trees.length);
  trees.forEach((t, i) => { m4.compose(v3.set(t.x, Y + 2.95 * t.s, t.z), q.identity(), sc.set(t.s, t.s, t.s)); caps.setMatrixAt(i, m4); });
  group.add(caps);
}

function house(group, x, z, rot, color) {
  const h = new THREE.Group();
  const w = rnd(4.5, 6.5), d = rnd(4.5, 5.5), ht = rnd(2.8, 3.6);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  walls.position.y = ht / 2;
  walls.castShadow = walls.receiveShadow = true;
  h.add(walls);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-w / 2 - 0.4, 0); roofShape.lineTo(w / 2 + 0.4, 0); roofShape.lineTo(0, 2.2); roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.6, bevelEnabled: false });
  roofGeo.translate(0, 0, -(d + 0.6) / 2);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: '#f1f4f8', roughness: 1 }));
  roof.position.y = ht;
  roof.castShadow = true;
  h.add(roof);
  const win = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb84a', emissiveIntensity: 1.2 });
  for (const sx of [-w / 4, w / 4]) {
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), win);
    wm.position.set(sx, ht * 0.55, d / 2 + 0.01);
    h.add(wm);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), new THREE.MeshStandardMaterial({ color: '#5a3522' }));
  door.position.set(0, 0.9, d / 2 + 0.01);
  h.add(door);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), new THREE.MeshStandardMaterial({ color: '#8c3d2e' }));
  chimney.position.set(w / 4, ht + 1.5, 0);
  h.add(chimney);
  h.position.set(x, Y, z);
  h.rotation.y = rot;
  group.add(h);
}

function villageTree(group, x, z) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5, 10), new THREE.MeshStandardMaterial({ color: '#2a6b3c', roughness: 0.9, flatShading: true }));
  cone.position.y = 3;
  g.add(cone);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffc81a', emissiveIntensity: 1.5 }));
  star.position.y = 5.7;
  g.add(star);
  const cols = ['#ff5a4f', '#ffd25a', '#7fd3ff', '#9cff8a'];
  for (let i = 0; i < 40; i++) {
    const t = i / 40, a = i * 2.4, r = 1.7 * (1 - t) + 0.1;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: cols[i % 4] }));
    b.position.set(Math.cos(a) * r, 0.6 + t * 4.8, Math.sin(a) * r);
    g.add(b);
  }
  g.position.set(x, Y, z);
  group.add(g);
}

export function createWorld(scene) {
  const group = new THREE.Group();
  scene.add(group);
  let reindeer = null, rd = null;

  return {
    // Landschaft passend zur Strecke aufbauen (einmal pro Fahrt)
    build(route) {
      group.clear();
      const S = route.samples;
      const pts = centerline(S);
      group.add(buildRoad(pts));
      buildForest(pts, group);
      // Dorf rund um den Haltepunkt
      const end = S[S.length - 1];
      const fx = -Math.sin(end.th), fz = -Math.cos(end.th), rx = Math.cos(end.th), rz = -Math.sin(end.th);
      const colors = ['#c9a27a', '#b8504a', '#e2d6bf', '#6f8fa8', '#d9b56a', '#9a6b4b'];
      let k = 0;
      for (const along of [-18, -6, 8, 22, 36]) for (const side of [-1, 1]) {
        if ((along === 8 && side === 1)) continue;
        const off = side * rnd(11, 14);
        house(group, end.x + fx * along + rx * off, end.z + fz * along + rz * off, end.th + (side > 0 ? -Math.PI / 2 : Math.PI / 2), colors[k++ % colors.length]);
      }
      villageTree(group, end.x + fx * 10 + rx * 9, end.z + fz * 10 + rz * 9);

      // Rentier: kommt von links und läuft vor dem LKW über die Straße
      reindeer = makeReindeer();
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
  };
}
