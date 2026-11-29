// Lieferrunde (Testbranch): Ein Wichtel bringt die Ware per Gabelstapler einzeln an die Ladetür –
// in zufälliger Reihenfolge, mit Vorschau aufs nächste Teil und einem Parkplatz auf der Rampe.
// Jedes Teil gehört einer Familie im Dorf. Nach der Fahrt wird ausgeliefert: Haus für Haus
// leuchtet auf, wenn alles heil ankam.
import * as THREE from 'three';
import { GOODS_BY_ID, iconSVG } from './goods.js';
import { TRUCK } from './truck.js';
import { makeOrder } from './race.js';
import { makePalletMesh } from './scene.js';
import { makeElf } from './santa.js';

const FAMILIES = ['Huber', 'Müller', 'Schmidt', 'Becker', 'Wagner', 'Fischer', 'Weber', 'Meyer', 'Hoffmann', 'Schulz'];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// --- Gabelstapler (eigenes Modell im Kenney-Stil) -------------------------------
function makeForklift() {
  const g = new THREE.Group();
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true });
  const yellow = m('#f7c04a'), dark = m('#3d3a4b'), grey = m('#8f8ba3');
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(1.1, 0.7, 1.5), yellow, 0, 0.55, 0.15);           // Rumpf
  add(new THREE.BoxGeometry(1.1, 0.5, 0.5), dark, 0, 0.6, 0.85);              // Gegengewicht
  for (const x of [-0.5, 0.5]) for (const z of [-0.45, 0.7]) {                // Räder
    const w = add(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12), dark, x, 0.25, z);
    w.rotation.z = Math.PI / 2;
  }
  for (const x of [-0.45, 0.45]) for (const z of [-0.2, 0.6]) add(new THREE.BoxGeometry(0.06, 1.3, 0.06), dark, x, 1.55, z); // Schutzdach-Pfosten
  // offenes Schutzdach (nur Rahmen), damit man Fahrer und Ladung sieht
  for (const x of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.06, 0.06, 0.9), dark, x, 2.2, 0.2);
  for (const z of [-0.2, 0.6]) add(new THREE.BoxGeometry(0.96, 0.06, 0.06), dark, 0, 2.2, z);
  for (const x of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.08, 2.3, 0.08), grey, x, 1.15, -0.65); // Hubmast
  const carriage = new THREE.Group(); carriage.position.set(0, 0.12, -0.7); g.add(carriage);
  const forks = new THREE.Group(); carriage.add(forks);
  for (const x of [-0.22, 0.22]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 1.2), grey); f.position.set(x, 0, -0.6); forks.add(f); }
  const elf = makeElf({ tunic: '#3f8f6a', hat: '#e04f3f' });
  elf.group.scale.setScalar(0.85);
  elf.group.position.set(0, 0.6, 0.25);
  g.add(elf.group);
  const load = new THREE.Group(); load.position.set(0, 0.05, -0.62); carriage.add(load);
  return { group: g, carriage, load, elf };
}

export function createDelivery(env) {
  // env: { scene, onChange(), say(msg), audio, world }
  const st = { active: false, queue: [], current: null, parked: null, left: [], placed: new Map(), families: [] };
  const fl = makeForklift();
  env.scene.add(fl.group);
  const parkSpot = new THREE.Group();
  env.scene.add(parkSpot);
  // Wege auf der Rampe (Rampe: z von L/2 bis L/2+4,15)
  const P0 = new THREE.Vector3(2.0, 0, TRUCK.L / 2 + 3.8), P1 = new THREE.Vector3(1.25, 0, TRUCK.L / 2 + 2.4);
  let anim = { mode: 'away', t: 1 };

  const feed = document.querySelector('.feed');
  const curCard = feed.querySelector('.cur');
  const nextEl = feed.querySelector('.next');
  const parkBtn = feed.querySelector('[data-act="park"]');
  const leaveBtn = feed.querySelector('[data-act="leave"]');

  function cardHTML(item, big) {
    const g = GOODS_BY_ID[item.good];
    const light = ['#dfe6ee', '#f3ead6', '#e8c55a'].includes(g.color);
    return `<span class="sw" style="background:${g.color}">${iconSVG(g.icon, light ? '#333' : '#fff')}</span>
      <span class="txt"><b>${g.short}</b>${big ? `<small>für Familie ${item.family}</small>` : ''}</span>`;
  }

  function showItemOnForks() {
    fl.load.clear();
    if (st.current) {
      const mesh = makePalletMesh(GOODS_BY_ID[st.current.good]);
      fl.load.add(mesh);
    }
  }
  function showParked() {
    parkSpot.clear();
    if (st.parked) {
      const mesh = makePalletMesh(GOODS_BY_ID[st.parked.good]);
      mesh.position.set(-1.65, 0, TRUCK.L / 2 + 3.0);
      parkSpot.add(mesh);
    }
  }

  function render() {
    feed.hidden = !st.active;
    if (!st.active) return;
    curCard.dataset.good = st.current ? st.current.good : '';
    curCard.innerHTML = st.current ? cardHTML(st.current, true) : '<span class="txt"><b>Alles da!</b><small>Ab zum Weihnachtsmann</small></span>';
    curCard.classList.toggle('empty', !st.current);
    nextEl.innerHTML = st.queue[0] ? `<small>Danach</small>${cardHTML(st.queue[0], false)}` : '<small>Danach</small><span class="txt">–</span>';
    parkBtn.innerHTML = st.parked ? `<small>Geparkt</small>${cardHTML(st.parked, false)}` : '<small>Parkplatz</small><span class="txt">frei</span>';
    parkBtn.disabled = !st.current && !st.parked;
    leaveBtn.hidden = !st.current;
    showParked();
    env.onChange();
  }

  function next() {
    st.current = st.queue.shift() || null;
    anim = { mode: 'arrive', t: 0 };
    showItemOnForks();
    render();
  }

  const api = {
    get active() { return st.active; },
    get current() { return st.current; },
    get left() { return st.left; },
    remainingCount() { return st.queue.length + (st.current ? 1 : 0) + (st.parked ? 1 : 0); },
    familyOf(p) { return st.placed.get(p.id)?.family; },
    start() {
      const order = makeOrder();
      const goods = [];
      for (const [g, n] of Object.entries(order)) for (let i = 0; i < n; i++) goods.push(g);
      shuffle(goods);
      // jedes Teil einer Familie zuordnen (2–3 Wünsche je Haus)
      const fams = shuffle([...FAMILIES]).slice(0, 8); // 8 Häuser im Dorf
      st.families = fams.map((name) => ({ name, items: [] }));
      st.queue = goods.map((g, i) => ({ good: g, family: fams[i % fams.length] }));
      st.queue.forEach((it) => st.families.find((f) => f.name === it.family).items.push(it));
      st.parked = null; st.left = []; st.placed = new Map();
      st.active = true;
      fl.group.visible = true;
      next();
    },
    stop() {
      st.active = false;
      fl.group.visible = false;
      parkSpot.clear();
      render();
    },
    // darf diese Ware jetzt in den LKW? (nur das, was der Stapler gerade bringt)
    allow(goodId) { return !st.active || (st.current && st.current.good === goodId && anim.mode !== 'arrive'); },
    // ein Teil ist im LKW gelandet
    placed(p) {
      if (!st.active || !st.current) return;
      st.placed.set(p.id, st.current);
      fl.load.clear();
      anim = { mode: 'leave', t: 0 };
      st.current = null;
      setTimeout(() => { if (st.active) next(); }, 450);
      render();
    },
    // ein geladenes Teil wurde wieder herausgenommen: kommt zurück auf den Stapler
    removed(p) {
      const it = st.placed.get(p.id);
      if (!it) return;
      st.placed.delete(p.id);
      if (st.current) st.queue.unshift(st.current);
      st.current = it;
      anim = { mode: 'arrive', t: 0 };
      showItemOnForks();
      render();
    },
    park() {
      if (!st.active) return;
      const cur = st.current;
      if (st.parked) { st.current = st.parked; st.parked = cur; showItemOnForks(); anim = { mode: 'arrive', t: 0.5 }; render(); }
      else if (cur) { st.parked = cur; next(); }
      env.audio.pick?.();
    },
    leave() {
      if (!st.current) return;
      st.left.push(st.current);
      env.say(`Schade – ${GOODS_BY_ID[st.current.good].short} für Familie ${st.current.family} bleibt hier.`);
      next();
    },
    // vor der Abfahrt: was nicht im LKW ist, bleibt da
    depart() {
      for (const it of [st.current, st.parked, ...st.queue]) if (it) st.left.push(it);
      st.current = null; st.parked = null; st.queue = [];
      fl.group.visible = false;
      parkSpot.clear();
      feed.hidden = true;
    },
    // nach der Fahrt: Ergebnis je Familie
    results(rep) {
      const status = new Map();
      for (const [pid, it] of st.placed) status.set(it, rep.status.get(pid) || 'ok');
      for (const it of st.left) status.set(it, 'fehlt');
      return st.families.map((f) => {
        const problems = f.items.filter((it) => status.get(it) !== 'ok');
        const why = problems.map((it) => `${GOODS_BY_ID[it.good].short} ${status.get(it) === 'fehlt' ? 'fehlt' : 'kaputt'}`);
        return { name: f.name, happy: problems.length === 0, items: f.items.map((it) => GOODS_BY_ID[it.good].short), why };
      });
    },
    tick(dt, t) {
      fl.elf.update(dt, t);
      if (!fl.group.visible) return;
      anim.t = Math.min(1, anim.t + dt / 0.6);
      const e = anim.t * anim.t * (3 - 2 * anim.t);
      const from = anim.mode === 'arrive' ? P0 : P1, to = anim.mode === 'arrive' ? P1 : P0;
      if (anim.mode === 'away' || anim.mode === 'wait') fl.group.position.copy(anim.mode === 'away' ? P0 : P1);
      else fl.group.position.lerpVectors(from, to, e);
      if (anim.mode === 'arrive' && anim.t >= 1) anim = { mode: 'wait', t: 1 };
      // Gabel: oben beim Fahren, unten beim Warten
      const lift = anim.mode === 'wait' ? 0.35 : 0.7;
      fl.carriage.position.y += (lift - fl.carriage.position.y) * Math.min(1, dt * 6);
    },
  };
  parkBtn.addEventListener('click', () => api.park());
  leaveBtn.addEventListener('click', () => api.leave());
  fl.group.visible = false;
  return api;
}
