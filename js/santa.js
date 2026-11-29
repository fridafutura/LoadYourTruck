// Der Weihnachtsmann – stehend (an der Rampe) oder sitzend (am Steuer).
// Maße in Metern, Ursprung zwischen den Füßen (stehend) bzw. auf der Sitzfläche (sitzend).
import * as THREE from 'three';

// Farben aus der Kenney-Palette: kräftig, leicht pastellig, Schatten ins Violette
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, flatShading: true, ...o });
const M = {
  coat: std('#e04f3f'),
  fur: std('#f4f2fa'),
  skin: std('#f6c9a5'),
  cheek: std('#f0938a'),
  boot: std('#3d3a4b'),
  belt: std('#3d3a4b'),
  gold: std('#f7c04a'),
  eyeW: std('#ffffff'),
  eye: std('#2e2b3a'),
  glove: std('#3f8f6a'),
};

function mesh(geo, mat, parent, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(lowPoly(geo), mat);
  m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// Kenney-Modelle sind bewusst grob facettiert: Rundformen mit weniger Segmenten neu bauen
function lowPoly(g) {
  const p = g.parameters || {};
  const cap = (n, lo) => Math.max(lo, Math.round(n * 0.45));
  switch (g.type) {
    case 'SphereGeometry': return new THREE.SphereGeometry(p.radius, cap(p.widthSegments, 8), cap(p.heightSegments, 6));
    case 'CylinderGeometry': return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, cap(p.radialSegments, 8), 1, p.openEnded);
    case 'TorusGeometry': return new THREE.TorusGeometry(p.radius, p.tube, cap(p.radialSegments, 5), cap(p.tubularSegments, 10), p.arc);
    case 'CapsuleGeometry': return new THREE.CapsuleGeometry(p.radius, p.length, 2, 8);
    default: return g;
  }
}

// Mantel als Drehkörper: weit unten, Bauch, schmale Schultern
function coatGeometry() {
  const pts = [
    [0.0, 0.0], [0.43, 0.0], [0.45, 0.06], [0.44, 0.2], [0.45, 0.33], [0.44, 0.45],
    [0.4, 0.6], [0.33, 0.72], [0.22, 0.8], [0.12, 0.84], [0.0, 0.85],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 12);
}

// Zipfelmütze: Kegel, dessen Spitze nach hinten-seitlich hängt
function hatGeometry() {
  const g = new THREE.ConeGeometry(0.2, 0.55, 10, 6, true);
  g.translate(0, 0.275, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = y / 0.55;
    p.setX(i, p.getX(i) + 0.32 * k * k);
    p.setY(i, y * (1 - 0.35 * k * k));
    p.setZ(i, p.getZ(i) - 0.08 * k * k);
  }
  g.computeVertexNormals();
  return g;
}

function head(parent) {
  const h = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.17, 28, 20), M.skin, h, [0, 0, 0], [1, 1.05, 1]);
  // Haar hinten
  mesh(new THREE.SphereGeometry(0.175, 24, 16), M.fur, h, [0, -0.02, -0.035], [1.05, 1, 0.95]);
  // Bart: großer, nach unten auslaufender Bogen
  mesh(new THREE.SphereGeometry(0.17, 24, 18), M.fur, h, [0, -0.12, 0.07], [1.08, 1.25, 0.75]);
  mesh(new THREE.ConeGeometry(0.11, 0.16, 18), M.fur, h, [0, -0.3, 0.1], [1.2, 1, 0.7], [Math.PI, 0, 0]);
  // Wangen, Nase
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.045, 14, 10), M.cheek, h, [s * 0.09, -0.015, 0.13]);
  mesh(new THREE.SphereGeometry(0.038, 16, 12), M.cheek, h, [0, -0.01, 0.17], [1, 0.9, 1]);
  // Schnurrbart: zwei geschwungene Locken
  for (const s of [-1, 1]) {
    mesh(new THREE.CapsuleGeometry(0.03, 0.08, 6, 12), M.fur, h, [s * 0.06, -0.06, 0.155], [1, 1, 0.8], [0, 0, s * 1.15]);
  }
  // Augen, Augenbrauen, Brille
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.022, 12, 10), M.eyeW, h, [s * 0.058, 0.045, 0.145]);
    mesh(new THREE.SphereGeometry(0.012, 10, 8), M.eye, h, [s * 0.058, 0.045, 0.163]);
    mesh(new THREE.CapsuleGeometry(0.012, 0.045, 4, 8), M.fur, h, [s * 0.06, 0.085, 0.15], [1, 1, 1], [0, 0, s * 1.35]);
    mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 20, Math.PI), M.gold, h, [s * 0.058, 0.035, 0.168], [1, 1, 1], [0, 0, Math.PI]);
  }
  // Mütze
  mesh(new THREE.TorusGeometry(0.165, 0.045, 12, 28), M.fur, h, [0, 0.1, -0.005], [1, 1, 1], [Math.PI / 2 - 0.12, 0, 0]);
  const hat = mesh(hatGeometry(), M.coat, h, [0, 0.12, -0.02], [1, 1, 1], [-0.12, 0, 0]);
  hat.material = M.coat;
  mesh(new THREE.SphereGeometry(0.06, 16, 12), M.fur, h, [0.32, 0.47, -0.11]);
  h.position.y = 0;
  parent.add(h);
  return h;
}

function arm(parent, side) {
  const shoulder = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.1, 16, 12), M.coat, shoulder);
  const upper = mesh(new THREE.CapsuleGeometry(0.085, 0.24, 6, 14), M.coat, shoulder, [0, -0.17, 0]);
  void upper;
  const elbow = new THREE.Group();
  elbow.position.y = -0.33;
  shoulder.add(elbow);
  mesh(new THREE.CapsuleGeometry(0.08, 0.2, 6, 14), M.coat, elbow, [0, -0.12, 0]);
  mesh(new THREE.TorusGeometry(0.085, 0.035, 10, 20), M.fur, elbow, [0, -0.25, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  const hand = mesh(new THREE.SphereGeometry(0.075, 16, 12), M.glove, elbow, [0, -0.32, 0.01], [1, 1.15, 0.9]);
  mesh(new THREE.SphereGeometry(0.035, 10, 8), M.glove, hand, [side * -0.06, 0.02, 0.03]);
  parent.add(shoulder);
  return { shoulder, elbow };
}

function leg(parent, sitting) {
  const hip = new THREE.Group();
  mesh(new THREE.CapsuleGeometry(0.1, 0.25, 6, 14), M.coat, hip, [0, -0.17, 0]);
  const knee = new THREE.Group();
  knee.position.y = -0.36;
  hip.add(knee);
  mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.22, 16), M.boot, knee, [0, -0.11, 0]);
  mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 20), M.fur, knee, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  mesh(new THREE.SphereGeometry(0.1, 16, 12), M.boot, knee, [0, -0.24, 0.07], [1, 0.6, 1.5]);
  if (sitting) { hip.rotation.x = -Math.PI / 2; knee.rotation.x = Math.PI / 2; }
  parent.add(hip);
  return hip;
}

export function makeSanta({ sitting = false } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hipY = sitting ? 0.05 : 0.6;
  body.position.y = hipY;

  // Mantel, Pelzsaum, Knopfleiste, Gürtel
  mesh(coatGeometry(), M.coat, body, [0, -0.08, 0], [1, 1, 0.9]);
  mesh(new THREE.TorusGeometry(0.44, 0.045, 12, 36), M.fur, body, [0, -0.07, 0], [1, 0.9, 1], [Math.PI / 2, 0, 0]);
  mesh(new THREE.BoxGeometry(0.11, 0.62, 0.05), M.fur, body, [0, 0.22, 0.385], [1, 1, 1], [-0.32, 0, 0]);
  mesh(new THREE.CylinderGeometry(0.445, 0.445, 0.085, 36), M.belt, body, [0, 0.3, 0], [1, 1, 0.9]);
  mesh(new THREE.BoxGeometry(0.15, 0.12, 0.03), M.gold, body, [0, 0.3, 0.405]);
  mesh(new THREE.BoxGeometry(0.09, 0.06, 0.035), M.belt, body, [0, 0.3, 0.41]);
  mesh(new THREE.TorusGeometry(0.17, 0.05, 12, 24), M.fur, body, [0, 0.74, 0], [1, 1, 0.9], [Math.PI / 2, 0, 0]);

  const hd = head(body);
  hd.position.set(0, 0.92, 0.02);

  const armL = arm(body, -1), armR = arm(body, 1);
  armL.shoulder.position.set(-0.36, 0.62, 0);
  armR.shoulder.position.set(0.36, 0.62, 0);

  const legs = [leg(root, sitting), leg(root, sitting)];
  legs[0].position.set(-0.15, hipY, 0);
  legs[1].position.set(0.15, hipY, 0);

  if (sitting) {
    // Hände am Lenkrad
    for (const a of [armL, armR]) { a.shoulder.rotation.x = -1.1; a.elbow.rotation.x = -0.5; }
    armL.shoulder.rotation.z = -0.15; armR.shoulder.rotation.z = 0.15;
  } else {
    armL.shoulder.rotation.z = -0.25;
  }

  let wave = 0, look = 0, raise = 0;
  return {
    group: root,
    cheer() { wave = 2.6; },
    // Siegerehrung: rechten Arm (zum Sieger hin) hochreißen wie der Ringrichter beim Boxen
    raise(on) { raise = on ? 0.0001 : 0; },
    lookAt(x) { look = THREE.MathUtils.clamp(x, -0.7, 0.7); },
    update(dt, t) {
      wave = Math.max(0, wave - dt);
      body.scale.y = 1 + Math.sin(t * 2.2) * 0.008; // atmen
      hd.rotation.y += (look + Math.sin(t * 0.5) * 0.15 - hd.rotation.y) * Math.min(1, dt * 3);
      hd.rotation.z = Math.sin(t * 0.8) * 0.04;
      if (sitting) {
        // am Steuer: leicht mitschaukeln
        body.rotation.z = Math.sin(t * 3) * 0.02;
        return;
      }
      if (raise > 0) {
        raise += dt;
        const k = Math.min(1, raise / 0.35); // schneller Ruck nach oben
        armR.shoulder.rotation.z = 0.25 + (2.55 - 0.25) * (1 - Math.pow(1 - k, 3));
        armR.elbow.rotation.z = 0.05;
        armL.shoulder.rotation.z = -0.25 - Math.sin(t * 6) * 0.15;
        root.position.y = Math.abs(Math.sin(t * 6)) * 0.05;
        return;
      }
      const w = wave > 0;
      armR.shoulder.rotation.z = w ? 2.6 + Math.sin(t * 10) * 0.35 : 0.25 + Math.sin(t * 1.3) * 0.04;
      armR.elbow.rotation.z = w ? 0.4 + Math.sin(t * 10) * 0.3 : 0.1;
      root.position.y = w ? Math.abs(Math.sin(t * 7)) * 0.1 : 0;
    },
  };
}

// Wichtel: kleiner Helfer in Grün mit Zipfelmütze und Spitzohren (eigene Figur im Kenney-Stil)
export function makeElf({ tunic = '#3f8f6a', hat = '#e04f3f' } = {}) {
  const T = std(tunic), Hm = std(hat);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.position.y = 0.42;
  // Beine und Schnabelschuhe
  for (const x of [-0.09, 0.09]) {
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), M.boot, root, [x, 0.2, 0]);
    mesh(new THREE.ConeGeometry(0.07, 0.22, 8), M.boot, root, [x, 0.04, 0.07], [1, 1, 1], [Math.PI / 2 + 0.3, 0, 0]);
  }
  // Kittel mit Zackensaum, Gürtel
  mesh(new THREE.CylinderGeometry(0.17, 0.26, 0.42, 10), T, body, [0, 0.12, 0]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    mesh(new THREE.ConeGeometry(0.05, 0.1, 4), T, body, [Math.sin(a) * 0.24, -0.11, Math.cos(a) * 0.24], [1, 1, 1], [Math.PI, a, 0]);
  }
  mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10), M.belt, body, [0, 0.06, 0]);
  mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), M.gold, body, [0, 0.06, 0.2]);
  // Kopf, Ohren, Mütze mit Glöckchen
  const head = new THREE.Group(); head.position.y = 0.5; body.add(head);
  mesh(new THREE.SphereGeometry(0.15, 12, 10), M.skin, head);
  for (const sx of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.045, 0.16, 6), M.skin, head, [sx * 0.16, 0.03, 0], [1, 1, 0.5], [0, 0, -sx * 1.1]);
    mesh(new THREE.SphereGeometry(0.022, 8, 6), M.eye, head, [sx * 0.05, 0.02, 0.135]);
    mesh(new THREE.SphereGeometry(0.03, 8, 6), M.cheek, head, [sx * 0.08, -0.04, 0.12]);
  }
  mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14), M.fur, head, [0, 0.08, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  const cap = mesh(hatGeometry(), Hm, head, [0, 0.09, -0.01], [0.8, 0.9, 0.8], [-0.2, 0, 0]);
  void cap;
  mesh(new THREE.SphereGeometry(0.045, 8, 6), M.gold, head, [0.25, 0.42, -0.1]);
  // Arme
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.2, 0.28, 0); body.add(sh);
    mesh(new THREE.CapsuleGeometry(0.05, 0.22, 2, 8), T, sh, [0, -0.15, 0]);
    mesh(new THREE.SphereGeometry(0.05, 8, 6), M.skin, sh, [0, -0.3, 0]);
    sh.rotation.z = sx * 0.2;
    arms.push(sh);
  }
  let mood = 'idle', tm = 0, lift = 0;
  const legs = root.children.filter((c) => c.geometry?.type === 'CylinderGeometry');
  return {
    group: root,
    // 'win': linker Arm hoch; mit lift (m) wird der Wichtel an der Hand hochgezogen · 'clap' · 'idle'
    setMood(m, opts = {}) { mood = m; tm = 0; lift = opts.lift ?? 0; },
    update(dt, t) {
      tm += dt;
      if (mood === 'win') {
        const k = Math.min(1, tm / 0.35);
        const e = 1 - Math.pow(1 - k, 3);
        arms[0].rotation.z = -0.2 - (2.55 - 0.2) * e;                // linker Arm hoch (zum Weihnachtsmann)
        arms[1].rotation.z = 0.2 + Math.abs(Math.sin(t * 8)) * 0.8;  // rechter Arm jubelt
        // hochgezogen: hängt an der Hand und zappelt mit den Beinen
        root.position.y = lift ? lift * e + Math.sin(t * 5) * 0.03 : Math.abs(Math.sin(t * 7)) * 0.18;
        legs.forEach((l, i) => { l.rotation.x = lift ? Math.sin(t * 12 + i * Math.PI) * 0.5 : 0; });
      } else if (mood === 'clap') {
        const c = Math.abs(Math.sin(t * 9));
        arms[0].rotation.set(-1.2, 0, -0.2 - c * 0.5);
        arms[1].rotation.set(-1.2, 0, 0.2 + c * 0.5);
        root.position.y = 0;
      } else {
        arms[0].rotation.set(0, 0, -0.2 - Math.sin(t * 1.5) * 0.05);
        arms[1].rotation.set(0, 0, 0.2 + Math.sin(t * 1.5) * 0.05);
        root.position.y = 0;
      }
      head.rotation.z = Math.sin(t * 2) * 0.06;
    },
  };
}

// Rentier (bewusst ohne rote Nase)
export function makeReindeer() {
  const brown = new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.9 });
  const light = new THREE.MeshStandardMaterial({ color: '#d9c3a0', roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b1d14', roughness: 0.6 });
  const horn = new THREE.MeshStandardMaterial({ color: '#cdb38a', roughness: 0.8 });
  const g = new THREE.Group();
  mesh(new THREE.CapsuleGeometry(0.32, 0.9, 8, 16), brown, g, [0, 1.15, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
  mesh(new THREE.SphereGeometry(0.3, 16, 12), light, g, [0.55, 1.1, 0], [0.8, 1, 0.9]);
  const neck = new THREE.Group(); neck.position.set(0.62, 1.3, 0); g.add(neck);
  mesh(new THREE.CapsuleGeometry(0.14, 0.35, 6, 12), brown, neck, [0.1, 0.22, 0], [1, 1, 1], [0, 0, -0.6]);
  const headG = new THREE.Group(); headG.position.set(0.28, 0.48, 0); neck.add(headG);
  mesh(new THREE.CapsuleGeometry(0.12, 0.25, 6, 12), brown, headG, [0.12, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2 - 0.3]);
  mesh(new THREE.SphereGeometry(0.06, 10, 8), dark, headG, [0.35, -0.08, 0]);
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.025, 8, 6), dark, headG, [0.18, 0.05, s * 0.1]);
    mesh(new THREE.ConeGeometry(0.05, 0.16, 8), brown, headG, [-0.02, 0.12, s * 0.12], [1, 1, 0.5], [s * 0.9, 0, 0]);
    const a = new THREE.Group(); a.position.set(0, 0.12, s * 0.07); a.rotation.set(s * 0.5, 0, -0.3); headG.add(a);
    mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.5, 6), horn, a, [0, 0.25, 0]);
    mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.25, 6), horn, a, [0.08, 0.3, 0], [1, 1, 1], [0, 0, -0.9]);
    mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.22, 6), horn, a, [-0.06, 0.42, 0], [1, 1, 1], [0, 0, 0.8]);
  }
  mesh(new THREE.SphereGeometry(0.08, 10, 8), light, g, [-0.75, 1.3, 0]);
  const legs = [];
  for (const [x, z] of [[0.45, 0.17], [0.45, -0.17], [-0.45, 0.17], [-0.45, -0.17]]) {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, z); g.add(hip);
    mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.95, 8), brown, hip, [0, -0.47, 0]);
    mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), dark, hip, [0, -0.96, 0]);
    legs.push(hip);
  }
  return {
    group: g,
    walk(t, speed) {
      legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 8 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.35 * speed; });
      headG.rotation.z = Math.sin(t * 4) * 0.05;
    },
    look(on) { neck.rotation.y += ((on ? -0.9 : 0) - neck.rotation.y) * 0.1; },
  };
}
