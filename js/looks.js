// Eigene 3D-Optik je Ware. Alles sitzt innerhalb des Kollisionsquaders:
// Breite 0,8 (x), Länge 1,2 (z), Höhe good.h ab Palettenoberkante.
import * as THREE from 'three';
import { PALLET } from './goods.js';

const W = PALLET.w - 0.02, L = PALLET.l - 0.02, Y0 = PALLET.h;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Instanzen: [{ p:[x,y,z], s?:[sx,sy,sz], r?:[rx,ry,rz], c?:'#hex' }]
function inst(geo, mat, list, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((it, i) => {
    e.set(...(it.r || [0, 0, 0]));
    q.setFromEuler(e);
    m4.compose(v.set(...it.p), q, s.set(...(it.s || [1, 1, 1])));
    im.setMatrixAt(i, m4);
    if (it.c) im.setColorAt(i, new THREE.Color(it.c));
  });
  im.castShadow = shadow;
  im.receiveShadow = true;
  return im;
}

function grid(nx, nz, fn) {
  const out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push(fn(-W / 2 + (i + 0.5) * W / nx, -L / 2 + (j + 0.5) * L / nz, i, j));
  return out;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Stretchfolie
const wrapMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false });
function wrap(h) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(W + 0.01, h, L + 0.01), wrapMat);
  m.position.y = Y0 + h / 2;
  return m;
}

const box = new THREE.BoxGeometry(1, 1, 1);

// --- Ladungstypen -----------------------------------------------------------
const LOOKS = {
  // Gitterbox voller Christbaumkugeln
  baubles(g, grp) {
    const r = 0.085, step = 0.18;
    const nx = 4, nz = 6, ny = Math.floor((g.h - 0.06) / step);
    const cols = ['#c0263a', '#d9a520', '#e8e8ef', '#2a5fb0', '#1f7a4c', '#9b2fa6'];
    const list = [];
    for (let k = 0; k < ny; k++) for (const it of grid(nx, nz, (x, z) => ({ x, z }))) {
      list.push({ p: [it.x + rnd(-0.01, 0.01), Y0 + 0.05 + r + k * step + (k % 2) * 0.01, it.z + rnd(-0.01, 0.01)], c: pick(cols) });
    }
    grp.add(inst(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.6 }), list));
    // Gitterwände
    const mesh = canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#9aa3ad'; c.lineWidth = 5;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 16); c.lineTo(w, i * 16); c.stroke(); }
    });
    mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
    mesh.repeat.set(2, 2);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(W + 0.01, g.h, L + 0.01), new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 }));
    cage.position.y = Y0 + g.h / 2;
    grp.add(cage);
    const base = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#7d858e', metalness: 0.5, roughness: 0.5 }));
    base.scale.set(W, 0.04, L); base.position.y = Y0 + 0.02;
    grp.add(base);
  },

  // Tannen im Netz, stehend gebündelt
  trees(g, grp) {
    const list = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const hh = g.h * rnd(0.88, 1);
      list.push({ p: [(j - 0.5) * 0.36, Y0 + hh / 2, (i - 1) * 0.38], s: [0.95, hh, 0.95], r: [0, rnd(0, 6), 0], c: pick(['#2f6b3f', '#2a5f38', '#367a47']) });
    }
    grp.add(inst(new THREE.ConeGeometry(0.2, 1, 7), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), list));
    grp.add(inst(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), new THREE.MeshStandardMaterial({ color: '#5a3a1e' }), list.map((it) => ({ p: [it.p[0], Y0 + 0.03, it.p[2]] }))));
    const net = new THREE.Mesh(new THREE.BoxGeometry(W, g.h, L), new THREE.MeshStandardMaterial({ color: '#e7efe9', transparent: true, opacity: 0.14, depthWrite: false }));
    net.position.y = Y0 + g.h / 2;
    grp.add(net);
  },

  // Salzsäcke im Kreuzverband
  sacks(g, grp) {
    const tex = canvasTex(128, 192, (c, w, h) => {
      c.fillStyle = '#f2f5f8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2b62b5'; c.fillRect(0, h * 0.38, w, h * 0.24);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(w * (0.15 + i * 0.175), h / 2, 6, 0, 7); c.fill(); }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    const geo = new THREE.CapsuleGeometry(0.5, 1, 4, 10);
    geo.rotateZ(Math.PI / 2); // liegend
    const layers = Math.floor(g.h / 0.16), list = [];
    for (let k = 0; k < layers; k++) {
      const y = Y0 + 0.08 + k * 0.158;
      // Geometrie nach rotateZ: x ∈ [-1, 1], y/z ∈ [-0.5, 0.5]
      if (k % 2 === 0) for (const it of grid(2, 2, (x, z) => ({ x, z }))) list.push({ p: [it.x, y, it.z], s: [0.29, 0.155, 0.37], r: [0, Math.PI / 2, 0] });
      else for (const it of grid(2, 3, (x, z) => ({ x, z }))) list.push({ p: [it.x, y, it.z], s: [0.18, 0.155, 0.37] });
    }
    grp.add(inst(geo, mat, list));
    grp.add(wrap(g.h));
  },

  // Lebkuchendosen
  tins(g, grp) {
    const r = 0.125, hh = 0.22;
    const layers = Math.floor(g.h / (hh + 0.02)), list = [], lids = [];
    const cols = ['#a8322d', '#c9a227', '#1f6b45', '#2d4f9e'];
    for (let k = 0; k < layers; k++) for (const it of grid(3, 4, (x, z, i, j) => ({ x, z, i, j }))) {
      const c = cols[(it.i + it.j + k) % cols.length];
      const y = Y0 + 0.01 + k * (hh + 0.02);
      list.push({ p: [it.x, y + hh / 2, it.z], c });
      lids.push({ p: [it.x, y + hh + 0.005, it.z] });
    }
    grp.add(inst(new THREE.CylinderGeometry(r, r, hh, 18), new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.35 }), list));
    grp.add(inst(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.02, 18), new THREE.MeshStandardMaterial({ color: '#e3c25a', metalness: 0.8, roughness: 0.3 }), lids, false));
    grp.add(wrap(g.h));
  },

  // Glühweinkisten mit Flaschenhälsen
  crates(g, grp) {
    const ch = 0.27, layers = Math.floor(g.h / ch);
    const list = [];
    for (let k = 0; k < layers; k++) for (const it of grid(2, 3, (x, z) => ({ x, z }))) {
      list.push({ p: [it.x, Y0 + k * ch + ch / 2, it.z], s: [W / 2 - 0.015, ch - 0.015, L / 3 - 0.015], c: k % 2 ? '#3b2418' : '#4a2c1c' });
    }
    grp.add(inst(box, new THREE.MeshStandardMaterial({ roughness: 0.8 }), list));
    // Flaschen in der obersten Kiste
    const topY = Y0 + layers * ch;
    const necks = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      necks.push({ p: [-W / 2 + (i + 0.5) * W / 4, topY + 0.06, -L / 2 + (j + 0.5) * L / 6] });
    }
    grp.add(inst(new THREE.CylinderGeometry(0.025, 0.045, 0.14, 8), new THREE.MeshStandardMaterial({ color: '#4a0f2a', roughness: 0.1, metalness: 0.3 }), necks));
    grp.add(inst(new THREE.CylinderGeometry(0.027, 0.027, 0.03, 8), new THREE.MeshStandardMaterial({ color: '#d4a62a', metalness: 0.8 }), necks.map((n) => ({ p: [n.p[0], n.p[1] + 0.08, n.p[2]] })), false));
  },

  // Kartons mit leuchtenden Probe-Lichtern
  lights(g, grp) {
    const tex = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#e8c55a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 3;
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
      c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
    });
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, g.h, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    b.position.y = Y0 + g.h / 2;
    b.castShadow = b.receiveShadow = true;
    grp.add(b);
    // eine Lichterkette einmal herumgewickelt
    const list = [];
    const n = 40;
    for (let i = 0; i < n; i++) {
      const t = i / n, per = 2 * (W + L);
      let d = t * per, x, z;
      if (d < W) { x = -W / 2 + d; z = L / 2 + 0.012; } else if ((d -= W) < L) { x = W / 2 + 0.012; z = L / 2 - d; } else if ((d -= L) < W) { x = W / 2 - d; z = -L / 2 - 0.012; } else { d -= W; x = -W / 2 - 0.012; z = -L / 2 + d; }
      const y = Y0 + g.h * (0.15 + 0.7 * t) + Math.sin(i * 1.7) * 0.04;
      list.push({ p: [x, y, z], c: ['#ffcf5a', '#ff5a4f', '#7fd3ff', '#8cff8a'][i % 4] });
    }
    const bulbs = inst(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), list, false);
    bulbs.userData.twinkle = true;
    grp.add(bulbs);
  },

  // gestapelte Holzschlitten
  sleds(g, grp) {
    const n = Math.floor(g.h / 0.19), runners = [], slats = [], posts = [];
    for (let k = 0; k < n; k++) {
      const y = Y0 + k * 0.19;
      for (const sx of [-0.28, 0.28]) {
        runners.push({ p: [sx, y + 0.015, 0], s: [0.04, 0.03, L * 0.98] });
        runners.push({ p: [sx, y + 0.06, L / 2 - 0.06], s: [0.04, 0.09, 0.03], r: [0.5, 0, 0] });
        for (const z of [-0.35, 0, 0.35]) posts.push({ p: [sx, y + 0.08, z], s: [0.035, 0.1, 0.035] });
      }
      for (let i = 0; i < 6; i++) slats.push({ p: [0, y + 0.14, -0.42 + i * 0.17], s: [0.66, 0.025, 0.12] });
    }
    const wood = new THREE.MeshStandardMaterial({ color: '#b98a52', roughness: 0.75 });
    grp.add(inst(box, new THREE.MeshStandardMaterial({ color: '#8a2a22', roughness: 0.5, metalness: 0.3 }), runners));
    grp.add(inst(box, wood, slats));
    grp.add(inst(box, wood, posts));
  },

  // Stumpenkerzen in Lagen mit Zwischenpappe
  candles(g, grp) {
    const ch = 0.28, layers = Math.floor(g.h / (ch + 0.015));
    const list = [], wicks = [], sheets = [];
    for (let k = 0; k < layers; k++) {
      const y = Y0 + k * (ch + 0.015);
      for (const it of grid(4, 6, (x, z) => ({ x, z }))) {
        list.push({ p: [it.x, y + ch / 2, it.z], c: pick(['#f3ead6', '#f6efe0', '#c8323f', '#f3ead6']) });
        if (k === layers - 1) wicks.push({ p: [it.x, y + ch + 0.015, it.z] });
      }
      sheets.push({ p: [0, y + ch + 0.007, 0], s: [W, 0.012, L] });
    }
    grp.add(inst(new THREE.CylinderGeometry(0.085, 0.085, ch, 14), new THREE.MeshStandardMaterial({ roughness: 0.6 }), list));
    grp.add(inst(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 4), new THREE.MeshStandardMaterial({ color: '#222' }), wicks, false));
    grp.add(inst(box, new THREE.MeshStandardMaterial({ color: '#b6976a', roughness: 0.9 }), sheets.slice(0, -1)));
    grp.add(wrap(g.h));
  },

  // bunte Geschenke mit Schleifenbändern
  gifts(g, grp) {
    const cols = ['#c8323f', '#1f7a4c', '#2d5fb0', '#e0b12e', '#8e3fb0', '#e9e4da', '#d95f2b'];
    const boxes = [], ribbons = [];
    let y = Y0;
    while (y < Y0 + g.h - 0.2) {
      let lh = 0;
      for (const it of grid(2, 3, (x, z) => ({ x, z }))) {
        const sx = rnd(0.26, 0.38), sz = rnd(0.28, 0.38), sy = rnd(0.18, Math.min(0.42, Y0 + g.h - y));
        lh = Math.max(lh, sy);
        const ry = rnd(-0.15, 0.15);
        boxes.push({ p: [it.x, y + sy / 2, it.z], s: [sx, sy, sz], r: [0, ry, 0], c: pick(cols) });
        ribbons.push({ p: [it.x, y + sy / 2, it.z], s: [sx + 0.006, sy + 0.006, 0.035], r: [0, ry, 0] });
        ribbons.push({ p: [it.x, y + sy / 2, it.z], s: [0.035, sy + 0.006, sz + 0.006], r: [0, ry, 0] });
      }
      y += lh + 0.005;
    }
    grp.add(inst(box, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 }), boxes));
    grp.add(inst(box, new THREE.MeshStandardMaterial({ color: '#f1d27a', roughness: 0.3, metalness: 0.6 }), ribbons, false));
    grp.add(wrap(g.h));
  },

  // Heuballen mit Schnur
  hay(g, grp) {
    const tex = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#d9b45a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        c.strokeStyle = `rgba(${pick(['120,90,30', '250,225,140', '160,120,40'])},${rnd(0.3, 0.7)})`;
        c.lineWidth = rnd(1, 2);
        const x = rnd(0, w), yy = rnd(0, h), a = rnd(-0.5, 0.5);
        c.beginPath(); c.moveTo(x, yy); c.lineTo(x + Math.cos(a) * 18, yy + Math.sin(a) * 18); c.stroke();
      }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
    const bh = 0.345, layers = Math.round(g.h / bh), list = [], twine = [];
    for (let k = 0; k < layers; k++) {
      const y = Y0 + k * bh + bh / 2;
      for (const it of grid(1, 3, (x, z) => ({ x, z }))) {
        list.push({ p: [it.x, y, it.z], s: [W - 0.02, bh - 0.01, L / 3 - 0.01] });
        for (const dx of [-0.2, 0.2]) twine.push({ p: [it.x + dx, y, it.z], s: [0.012, bh, L / 3 + 0.002] });
      }
    }
    grp.add(inst(box, mat, list));
    grp.add(inst(box, new THREE.MeshStandardMaterial({ color: '#6b4e2a' }), twine, false));
  },
};

export function buildLoad(good, grp) {
  (LOOKS[good.look] || LOOKS.gifts)(good, grp);
}
