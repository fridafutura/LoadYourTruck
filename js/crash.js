// Crash-Show: Was kaputtgeht, soll man sehen. Scherben, Spritzer, Staubwolken, „Peng“-Sterne
// und herumfliegende Geschenke – alles im LKW-System (hängt an truck.root, fährt also mit).
// Deterministisch (eigener Zufallsgenerator, fester Zeitschritt), damit die Wiederholung
// genau dasselbe zeigt.
import * as THREE from 'three';
import { TRUCK } from './truck.js';
import { model } from './assets.js';

const G = 9.81;
const FLOOR = 0.0;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// „Peng!“-Stern als Textur
function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 62 : 120 - (i % 4) * 10;
    const a = (i / 24) * Math.PI * 2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = '#f7c04a'; g.fill();
  g.lineWidth = 10; g.strokeStyle = '#e04f3f'; g.stroke();
  g.fillStyle = '#e04f3f';
  g.font = '800 64px "Fredoka", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('PENG', 0, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCrash(root) {
  const group = new THREE.Group();
  root.add(group);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();

  // --- Pools ---
  const SHARDS = 900, DROPS = 400;
  const shardMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.045), new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.4 }), SHARDS);
  const dropMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: '#b0122a', roughness: 0.1 }), DROPS);
  for (const im of [shardMesh, dropMesh]) {
    im.count = 0;
    im.frustumCulled = false;
    im.castShadow = true;
    group.add(im);
  }
  const puffGeo = new THREE.IcosahedronGeometry(0.25, 1);
  const puffs = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, flatShading: true }));
    m.visible = false;
    group.add(m);
    puffs.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, color: '#fff' });
  }
  const starMat = new THREE.SpriteMaterial({ map: starTexture(), transparent: true, depthTest: true });
  const stars = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(starMat.clone());
    sp.visible = false;
    sp.renderOrder = 10;
    group.add(sp);
    stars.push({ sp, life: 0 });
  }

  let shards = [], drops = [], props = [], puddles = [], hidden = [], squashed = [];
  let rng = Math.random;

  function spawnShard(pos, vel, color) {
    if (shards.length >= SHARDS) return;
    shards.push({
      p: pos.clone(), v: vel.clone(), r: new THREE.Vector3(rng() * 6, rng() * 6, rng() * 6),
      w: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(30),
      c: new THREE.Color(color), s: 0.6 + rng() * 0.9, rest: false,
    });
  }
  function spawnDrop(pos, vel) {
    if (drops.length >= DROPS) return;
    drops.push({ p: pos.clone(), v: vel.clone(), s: 0.6 + rng() * 0.8, dead: false });
  }
  function puff(pos, n, color = '#ffffff', size = 1) {
    for (let i = 0; i < n; i++) {
      const f = puffs.find((x) => x.life <= 0);
      if (!f) return;
      f.life = f.max = 0.6 + rng() * 0.5;
      f.m.position.set(pos.x + (rng() - 0.5) * 0.6, pos.y + (rng() - 0.5) * 0.4, pos.z + (rng() - 0.5) * 0.6);
      f.vx = (rng() - 0.5) * 1.5; f.vy = 0.4 + rng() * 0.8; f.vz = (rng() - 0.5) * 1.5;
      f.s0 = (0.6 + rng() * 0.6) * size;
      f.m.material.color.set(color);
      f.m.visible = true;
    }
  }
  function star(pos) {
    const st = stars.find((x) => x.life <= 0) || stars[0];
    st.life = 0.7;
    st.sp.position.copy(pos);
    st.sp.visible = true;
  }
  function puddle(x, z) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshStandardMaterial({ color: '#8a0f22', roughness: 0.05, transparent: true, opacity: 0.85 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, FLOOR + 0.004, z);
    m.scale.setScalar(0.01);
    group.add(m);
    puddles.push({ m, target: 0.55 + rng() * 0.25 });
  }
  function hideBreakables(p) {
    p.mesh.traverse((o) => { if (o.userData.breakable && o.visible) { o.visible = false; hidden.push(o); } });
  }

  // Pallet-Daten im LKW-System: Position (Mitte oben), Geschwindigkeit
  // pose: { x, y, z, vx, vy, vz } – bei der Wiederholung aus der Aufzeichnung, sonst aus der Physik
  function where(p, pose) {
    const tr = pose || p.body.translation(), lv = pose ? { x: pose.vx, y: pose.vy, z: pose.vz } : p.body.linvel();
    return { top: new THREE.Vector3(tr.x, tr.y + (p.good.base === 'none' ? p.good.h * 0.6 : 0.144 + p.good.h * 0.6), tr.z), base: new THREE.Vector3(tr.x, tr.y, tr.z), vel: new THREE.Vector3(lv.x, lv.y, lv.z) };
  }
  const rv = () => new THREE.Vector3(rng() - 0.5, rng() * 0.9 + 0.2, rng() - 0.5);

  const api = {
    // Ereignisse. seed macht die Wiederholung identisch.
    burst(p, seed, pose) {
      rng = mulberry32(seed);
      const w = where(p, pose);
      const look = p.good.look;
      if (look === 'baubles') {
        hideBreakables(p);
        const cols = ['#c0263a', '#d9a520', '#e8e8ef', '#2a5fb0', '#1f7a4c', '#9b2fa6'];
        for (let i = 0; i < 170; i++) spawnShard(w.top.clone().add(rv().multiplyScalar(0.5)), w.vel.clone().multiplyScalar(0.6).add(rv().multiplyScalar(5)), cols[i % cols.length]);
        puff(w.top, 5, '#f4f2fa');
      } else if (look === 'crates') {
        hideBreakables(p);
        for (let i = 0; i < 70; i++) spawnShard(w.top.clone().add(rv().multiplyScalar(0.4)), w.vel.clone().multiplyScalar(0.6).add(rv().multiplyScalar(3.5)), i % 3 ? '#4a0f2a' : '#d4a62a');
        for (let i = 0; i < 140; i++) spawnDrop(w.top.clone().add(rv().multiplyScalar(0.4)), w.vel.clone().multiplyScalar(0.6).add(rv().multiplyScalar(4)));
        puddle(w.base.x, w.base.z - 0.3);
      } else if (look === 'snowman') {
        hideBreakables(p);
        for (let i = 0; i < 120; i++) spawnShard(w.top.clone().add(rv().multiplyScalar(0.6)), w.vel.clone().multiplyScalar(0.6).add(rv().multiplyScalar(3.5)), i % 9 ? '#f4f6fb' : '#f08a2a');
        puff(w.top, 9, '#ffffff', 1.3);
      } else if (look === 'candycane') {
        hideBreakables(p);
        for (let i = 0; i < 90; i++) spawnShard(w.base.clone().add(new THREE.Vector3((rng() - 0.5) * 0.4, 0.2, (rng() - 0.5) * 2.2)), w.vel.clone().multiplyScalar(0.6).add(rv().multiplyScalar(3)), i % 2 ? '#e04f3f' : '#fbf7f2');
        puff(w.base.clone().add(new THREE.Vector3(0, 0.3, 0)), 5, '#ffffff');
      } else {
        puff(w.top, 7, look === 'sacks' ? '#f4f2fa' : '#e9e6f2');
      }
      star(w.top.clone().add(new THREE.Vector3(0, 0.5, 0)));
    },
    bump(p, seed, pose) {
      rng = mulberry32(seed);
      const w = where(p, pose);
      puff(w.top, 4, '#eeeaf6', 0.8);
      star(w.top.clone().add(new THREE.Vector3(0, 0.4, 0)));
      // Geschenke purzeln herunter
      if (p.good.look === 'gifts') {
        const keys = ['presentACube', 'presentBRound', 'presentARect'];
        for (let i = 0; i < 3; i++) {
          const m = model(keys[i]);
          m.scale.setScalar(0.85);
          m.position.copy(w.top).add(new THREE.Vector3((rng() - 0.5) * 0.6, 0.6, (rng() - 0.5) * 0.8));
          group.add(m);
          props.push({ m, v: w.vel.clone().multiplyScalar(0.8).add(rv().multiplyScalar(3)), w: new THREE.Vector3(rng() * 8, rng() * 8, rng() * 8), rest: false });
        }
      }
    },
    // zu viel obendrauf: zusammengedrückt
    squash(p, seed, pose) {
      rng = mulberry32(seed);
      const w = where(p, pose);
      p.mesh.children.forEach((c) => { if (c.position.y > 0.1 || c.isInstancedMesh) { squashed.push({ c, y: c.scale.y, py: c.position.y }); } });
      squashed.forEach(({ c, y, py }) => { c.scale.y = y * 0.62; c.position.y = py * 0.62 + 0.05; });
      if (p.good.fragile) hideBreakables(p);
      puff(w.top, 6, '#f4f2fa');
      star(w.top.clone().add(new THREE.Vector3(0, 0.3, 0)));
    },
    tip(p, seed, pose) {
      rng = mulberry32(seed);
      puff(where(p, pose).base.add(new THREE.Vector3(0, 0.3, 0)), 6, '#eeeaf6');
    },

    // fester Zeitschritt; ax/az: Trägheitsbeschleunigung im LKW (Bremsen schiebt nach vorn)
    step(dt, ax = 0, az = 0) {
      const hw = TRUCK.W / 2 - 0.03, hl = TRUCK.L / 2 - 0.03;
      const move = (o, bounce) => {
        o.v.x += ax * dt; o.v.z += az * dt; o.v.y -= G * dt;
        o.p.addScaledVector(o.v, dt);
        const inside = Math.abs(o.p.x) < hw + 0.2 && Math.abs(o.p.z) < hl + 0.2;
        const floor = inside ? FLOOR : -1.15;
        if (inside) {
          if (Math.abs(o.p.x) > hw) { o.p.x = Math.sign(o.p.x) * hw; o.v.x *= -bounce; }
          if (o.p.z < -hl) { o.p.z = -hl; o.v.z *= -bounce; }
        }
        if (o.p.y < floor) {
          o.p.y = floor; o.v.y *= -bounce; o.v.x *= 0.6; o.v.z *= 0.6;
          if (Math.abs(o.v.y) < 0.4 && o.v.lengthSq() < 0.3) o.rest = true;
        }
      };
      let i = 0;
      for (const sh of shards) {
        if (!sh.rest) { move(sh, 0.3); sh.r.addScaledVector(sh.w, dt); if (sh.rest) sh.w.set(0, 0, 0); }
        e.set(sh.r.x, sh.r.y, sh.r.z); q.setFromEuler(e);
        m4.compose(sh.p, q, s.set(sh.s, sh.s * 0.5, sh.s));
        shardMesh.setMatrixAt(i, m4);
        shardMesh.setColorAt(i, sh.c);
        i++;
      }
      shardMesh.count = i;
      shardMesh.instanceMatrix.needsUpdate = true;
      if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
      i = 0;
      for (const d of drops) {
        if (d.dead) continue;
        move(d, 0);
        if (d.rest) { d.dead = true; continue; }
        m4.compose(d.p, q.identity(), s.set(d.s, d.s * 1.4, d.s));
        dropMesh.setMatrixAt(i++, m4);
      }
      dropMesh.count = i;
      dropMesh.instanceMatrix.needsUpdate = true;
      for (const pr of props) {
        if (pr.rest) continue;
        pr.p = pr.m.position;
        move(pr, 0.25);
        pr.m.rotation.x += pr.w.x * dt; pr.m.rotation.z += pr.w.z * dt;
        if (pr.rest) pr.w.set(0, 0, 0);
      }
      for (const pd of puddles) pd.m.scale.setScalar(pd.m.scale.x + (pd.target - pd.m.scale.x) * Math.min(1, dt * 2.5));
      for (const f of puffs) {
        if (f.life <= 0) continue;
        f.life -= dt;
        const k = 1 - f.life / f.max;
        f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
        f.m.scale.setScalar(f.s0 * (0.5 + k * 1.3));
        f.m.material.opacity = 0.85 * (1 - k);
        if (f.life <= 0) f.m.visible = false;
      }
      for (const st of stars) {
        if (st.life <= 0) continue;
        st.life -= dt;
        const k = 1 - st.life / 0.7;
        const sc = k < 0.25 ? k / 0.25 * 1.2 : 1.2 - (k - 0.25) * 0.4;
        st.sp.scale.set(sc, sc, 1);
        st.sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        if (st.life <= 0) st.sp.visible = false;
      }
    },

    // alles zurück auf „heil“ (vor Wiederholung oder neuer Runde)
    clear() {
      shards = []; drops = [];
      for (const pr of props) group.remove(pr.m);
      for (const pd of puddles) { group.remove(pd.m); pd.m.geometry.dispose(); }
      props = []; puddles = [];
      for (const o of hidden) o.visible = true;
      hidden = [];
      for (const { c, y, py } of squashed) { c.scale.y = y; c.position.y = py; }
      squashed = [];
      for (const f of puffs) { f.life = 0; f.m.visible = false; }
      for (const st of stars) { st.life = 0; st.sp.visible = false; }
      shardMesh.count = 0; dropMesh.count = 0;
    },
  };
  return api;
}
