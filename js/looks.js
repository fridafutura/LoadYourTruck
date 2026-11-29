// Eigene 3D-Optik je Ware. Alles sitzt innerhalb des Kollisionsquaders:
// Breite 0,8 (x), Länge 1,2 (z), Höhe good.h ab Palettenoberkante.
import * as THREE from 'three';
import { PALLET } from './goods.js';
import { model } from './assets.js';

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
    const balls = inst(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.6 }), list);
    balls.userData.breakable = true; // verschwindet beim Bruch (crash.js)
    grp.add(balls);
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

  // Tannen (Kenney) im Netz, stehend gebündelt
  trees(g, grp) {
    const keys = ['tree', 'treeSnowA', 'tree', 'treeSnowB', 'tree', 'treeSnowC'];
    let k = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const m = model(keys[k++]);
      const s = (g.h / 1.92) * rnd(0.9, 1);
      m.scale.set(0.34 / 0.6, s, 0.34 / 0.6);
      m.position.set((j - 0.5) * 0.36, Y0, (i - 1) * 0.38);
      m.rotation.y = rnd(0, 6);
      grp.add(m);
    }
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
    const neckMesh = inst(new THREE.CylinderGeometry(0.025, 0.045, 0.14, 8), new THREE.MeshStandardMaterial({ color: '#4a0f2a', roughness: 0.1, metalness: 0.3 }), necks);
    const capMesh = inst(new THREE.CylinderGeometry(0.027, 0.027, 0.03, 8), new THREE.MeshStandardMaterial({ color: '#d4a62a', metalness: 0.8 }), necks.map((n) => ({ p: [n.p[0], n.p[1] + 0.08, n.p[2]] })), false);
    neckMesh.userData.breakable = capMesh.userData.breakable = true;
    grp.add(neckMesh, capMesh);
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

  // gestapelte Kenney-Schlitten
  sleds(g, grp) {
    const n = Math.max(1, Math.floor(g.h / 0.42));
    for (let k = 0; k < n; k++) {
      const m = model(k % 2 ? 'sled' : 'sledLong');
      m.scale.setScalar(1.16);
      m.position.set(rnd(-0.02, 0.02), Y0 + k * 0.42, rnd(-0.02, 0.02));
      grp.add(m);
    }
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

  // Kenney-Geschenke, bunt gestapelt
  gifts(g, grp) {
    const keys = ['presentACube', 'presentBCube', 'presentARect', 'presentBRect', 'presentARound', 'presentBRound'];
    let y = Y0, layer = 0;
    while (y < Y0 + g.h - 0.3 && layer < 6) {
      let lh = 0;
      for (const it of grid(2, 3, (x, z) => ({ x, z }))) {
        const key = keys[Math.floor(Math.random() * keys.length)];
        const m = model(key);
        const s = key.endsWith('Rect') ? 0.8 : 0.85;
        m.scale.setScalar(s);
        m.rotation.y = Math.floor(Math.random() * 4) * Math.PI / 2 + rnd(-0.12, 0.12);
        m.position.set(it.x, y, it.z);
        grp.add(m);
        lh = Math.max(lh, 0.3 * s + 0.06);
      }
      y += lh;
      layer++;
    }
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

// --- Sondergüter ohne Palette (stehen direkt auf dem Boden, y = 0) ---------------
const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });
Object.assign(LOOKS, {
  // Großer Schneemann: passt genau zur Kollisionsform (zwei Kugeln) plus Kopf und Hut
  snowman(g, grp) {
    const snow = flat('#f4f6fb');
    const add = (geo, m, x, y, z, breakable = false) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
      o.userData.breakable = breakable; grp.add(o); return o;
    };
    add(new THREE.CylinderGeometry(0.38, 0.4, 0.14, 14), flat('#e4e9f4'), 0, 0.07, 0); // Schneesockel
    add(new THREE.IcosahedronGeometry(0.38, 2), snow, 0, 0.48, 0);
    add(new THREE.IcosahedronGeometry(0.28, 2), snow, 0, 1.08, 0, true);
    add(new THREE.IcosahedronGeometry(0.2, 2), snow, 0, 1.47, 0, true);
    add(new THREE.ConeGeometry(0.05, 0.28, 6).rotateX(Math.PI / 2), flat('#f08a2a'), 0, 1.45, 0.28, true);
    for (const x of [-0.08, 0.08]) add(new THREE.SphereGeometry(0.03, 6, 4), flat('#2e2b3a'), x, 1.54, 0.17, true);
    for (const y of [0.95, 1.08, 1.21]) add(new THREE.SphereGeometry(0.033, 6, 4), flat('#2e2b3a'), 0, y, 0.27, true);
    add(new THREE.TorusGeometry(0.21, 0.055, 6, 14).rotateX(Math.PI / 2), flat('#e04f3f'), 0, 1.31, 0, true);
    add(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12), flat('#2e2b3a'), 0, 1.64, 0, true);
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.17, 12), flat('#2e2b3a'), 0, 1.71, 0, true);
    for (const sx of [-1, 1]) {
      const arm = add(new THREE.CylinderGeometry(0.02, 0.025, 0.4, 5), flat('#6b4a2e'), sx * 0.34, 1.15, 0, true);
      arm.rotation.z = sx * 1.0;
    }
  },
  // Riesen-Zuckerstange, flach liegend, Haken zur Seite
  candycane(g, grp) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const x2 = c.getContext('2d');
    x2.fillStyle = '#fbf7f2'; x2.fillRect(0, 0, 64, 256);
    x2.fillStyle = '#e04f3f';
    for (let i = -2; i < 10; i++) { x2.beginPath(); x2.moveTo(0, i * 32); x2.lineTo(64, i * 32 + 24); x2.lineTo(64, i * 32 + 40); x2.lineTo(0, i * 32 + 16); x2.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 6);
    const r = 0.11, L2 = g.l / 2;
    // gerader Stiel, am vorderen Ende ein flach liegender Haken
    const hz = -L2 + r + 0.12;
    const pts = [];
    for (let z = L2 - r; z > hz; z -= 0.3) pts.push(new THREE.Vector3(0.1, r, z));
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push(new THREE.Vector3(0.1 * Math.cos(a), r, hz - 0.1 * Math.sin(a))); }
    pts.push(new THREE.Vector3(-0.1, r, hz + 0.25));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r, 10, false), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    tube.castShadow = tube.receiveShadow = true;
    tube.userData.breakable = true;
    grp.add(tube);
  },
  // Rentierschlitten: großer Kenney-Schlitten mit Geschenken darauf
  bigsled(g, grp) {
    const m = model('sledLong');
    m.scale.set(g.w / 0.62, 1.6, g.l / 1.0);
    grp.add(m);
    const keys = ['presentACube', 'presentBRound', 'presentBCube'];
    keys.forEach((k, i) => {
      const p = model(k);
      p.scale.setScalar(0.75);
      p.position.set((i - 1) * 0.3, 0.55, (i - 1) * 0.45);
      p.rotation.y = i;
      grp.add(p);
    });
  },
});

export function buildLoad(good, grp) {
  (LOOKS[good.look] || LOOKS.gifts)(good, grp);
}
