import * as THREE from 'three';
import { GOODS, GOODS_BY_ID, PALLET, iconSVG, dims } from './goods.js';
import { createScene, viewPose, makeGhost, TRUCK } from './scene.js';
import { createCargo } from './cargo.js';
import { createDrive, PAYLOAD, fmt } from './drive.js';
import { audio } from './audio.js';
import { loadModels } from './assets.js';
import { createCrash } from './crash.js';
import { createRace } from './race.js';
import { makeElf } from './santa.js';
import { createDelivery } from './delivery.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const canvas = $('#view');
const STORE = 'lyt-load-v1';
const DT = 1 / 60;

await loadModels((f) => { $('.loading-word').textContent = `LKW wird bereitgestellt … ${Math.round(f * 100)} %`; });
const { renderer, scene, camera, snow, truck, santa, world, followSun } = createScene(canvas);
const cargo = await createCargo(truck.root);
const crash = createCrash(truck.root);
const drive = createDrive(cargo, truck, {
  onPhase(ph) {
    if (ph.sfx === 'go') audio.sleigh();
    if (ph.sfx === 'brake') audio.brake();
  },
  onBreak(p) { audio.glass(); crashEvent('burst', p); },
  onBump(p) { audio.bump(); crashEvent('bump', p); },
  onTip(p) { crashEvent('tip', p); },
});

// --- Crash-Show: Zeitlupe beim ersten Knall ------------------------------------
let rec = null;
let stepNow = 0;
let slowmo = null; // { steps: verbleibende Physikschritte, focus: palletId }
let cut = false;    // Kamera springt (Filmschnitt) statt zu schwenken
let timeScale = 1;
function poseOf(p) {
  const t = p.body.translation(), v = p.body.linvel();
  return { x: t.x, y: t.y, z: t.z, vx: v.x, vy: v.y, vz: v.z };
}
function crashEvent(kind, p) {
  if (!rec) return;
  const seed = 1013 + rec.events.length * 7919;
  const pose = poseOf(p);
  crash[kind](p, seed, pose);
  rec.events.push({ step: stepNow, kind, id: p.id, seed, pose });
  // beim ersten richtigen Knall: Zeitlupe und Kamera auf die Unfallstelle
  if (kind !== 'tip' && !rec.slowmoDone) {
    rec.slowmoDone = true;
    rec.first = stepNow;
    slowmo = { steps: 55, focus: p.id };
    cut = true;
    say(kind === 'burst' ? 'Oh nein!' : 'Hoppla!');
  }
}
// Kamera dicht an der Unfallstelle, schräg von der Seite (Wände sind durchsichtig)
function focusPose(id, frame) {
  let x = 0, y = 0, z = 0;
  if (frame) {
    const i = frame.ids.indexOf(id);
    if (i >= 0) { x = frame.a[i * 7]; y = frame.a[i * 7 + 1]; z = frame.a[i * 7 + 2]; }
  } else {
    const p = cargo.byId(id);
    if (p) ({ x, y, z } = p.body.translation());
  }
  truck.root.updateMatrixWorld();
  const target = new THREE.Vector3(x, y + 0.9, z).applyMatrix4(truck.root.matrixWorld);
  const pos = new THREE.Vector3(x - 4.2, y + 3.6, z + 2.2).applyMatrix4(truck.root.matrixWorld);
  return { pos, target };
}


// Einstellungen (nur Komfort, darf fehlen)
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { /* egal */ } };
audio.setMusic(pref('lyt-music', '1') === '1');
const ghost = makeGhost();
scene.add(ghost);

// --- Kamera ------------------------------------------------------------------
let viewName = 'rampe';
let camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();
let goal = null;
let fit = { tv: 0.4, th: 0.2 };
function setView(name, instant = false) {
  viewName = name;
  goal = viewPose(name, fit.tv, fit.th);
  if (instant) { camPos.copy(goal.pos); camTarget.copy(goal.target); }
  document.querySelectorAll('.views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
}
// Der Laderaum soll in den freien Bereich zwischen Kopfzeile und Leiste passen:
// Bildmitte per View-Offset dorthin verschieben.
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  const top = $('.views').getBoundingClientRect().bottom + 4;
  const anchor = $('.feed').hidden ? $('.tray') : $('.feed');
  const bottom = anchor.getBoundingClientRect().top - (selbar.hidden ? $('.stats') : selbar).offsetHeight + 4;
  const c = (top + bottom) / 2;
  const free = Math.max(120, bottom - top);
  const fullH = 2 * Math.max(c, h - c);
  camera.aspect = w / fullH;
  camera.setViewOffset(w, fullH, 0, fullH / 2 - c, w, h);
  camera.updateProjectionMatrix();
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  fit = { tv: (t * free) / fullH, th: (t * w) / fullH };
  goal = viewPose(viewName, fit.tv, fit.th);
}
window.addEventListener('resize', resize);
document.querySelectorAll('.views button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

// --- Ware-Leiste ---------------------------------------------------------------
const tray = $('.tray');
for (const g of GOODS) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'card';
  card.dataset.good = g.id;
  const light = ['#dfe6ee', '#f3ead6', '#e8c55a'].includes(g.color);
  card.innerHTML = `<span class="sw" style="background:${g.color}">${iconSVG(g.icon, light ? '#333' : '#fff')}</span>
    <span class="nm">${g.short}</span><span class="kg">${fmt(g.mass)} kg</span>`;
  card.setAttribute('aria-label', `${g.name}, ${fmt(g.mass)} kg`);
  card.insertAdjacentHTML('beforeend', '<span class="left-badge" hidden></span>');
  tray.append(card);
}
// Im Wettladen zeigt die Leiste nur die Auftragsware, mit Restzahl
function refreshTray() {
  for (const card of tray.querySelectorAll('.card')) {
    const id = card.dataset.good;
    const badge = card.querySelector('.left-badge');
    if (!race?.active) { card.hidden = false; card.classList.remove('used-up'); badge.hidden = true; continue; }
    const n = race.order[id] || 0;
    card.hidden = n === 0;
    const left = race.remaining(id);
    badge.hidden = false;
    badge.textContent = `×${Math.max(0, left)}`;
    card.classList.toggle('used-up', left <= 0);
  }
}

// --- Platzierung -------------------------------------------------------------
const overlap = (a, b) => Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.02
  && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.02;

function footprint(x, z, rot, good) {
  const d = good ? dims(good) : { w: PALLET.w, l: PALLET.l };
  const hx = rot ? d.l / 2 : d.w / 2;
  const hz = rot ? d.w / 2 : d.l / 2;
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, hx, hz };
}

// Wohin käme Palette p (oder Ware good), wenn man sie bei x/z loslässt?
const DOOR_GAP = 0.03; // Abstand zur Tür, damit sie sicher zugeht
function placement(good, x, z, rot, exclude) {
  const { W, L, H } = TRUCK;
  let f = footprint(x, z, rot, good);
  if (f.minZ > L / 2 - 0.15 || Math.abs(x) > W / 2 + 0.9) return { out: true, x, z, y: 0, f };
  x = THREE.MathUtils.clamp(x, -W / 2 + f.hx, W / 2 - f.hx);
  z = THREE.MathUtils.clamp(z, -L / 2 + f.hz, L / 2 - f.hz - DOOR_GAP);
  f = footprint(x, z, rot, good);
  const others = cargo.pallets.filter((q) => q !== exclude).map((q) => ({ q, b: Object.assign(cargo.box(q), { good: q.good, special: q.good.base === 'none' }) }));

  // Auflagehöhe: höchste Palette, die deutlich unter dem Grundriss liegt
  let y = 0, base = null;
  const area = 4 * f.hx * f.hz;
  for (const { b } of others) {
    const ox = Math.min(f.maxX, b.maxX) - Math.max(f.minX, b.minX);
    const oz = Math.min(f.maxZ, b.maxZ) - Math.max(f.minZ, b.minZ);
    if (ox > 0 && oz > 0 && ox * oz > 0.25 * area && b.top > y) { y = b.top; base = b; }
  }
  // Sondergüter: nur auf den Boden, und auf ihnen hält nichts
  const H2 = dims(good).H;
  if (base && (good.base === 'none' || base.special)) {
    return { out: false, valid: false, reason: good.base === 'none' ? 'Das gehört auf den Boden.' : 'Darauf hält nichts.', x, z, y, f };
  }
  // Stapeln: mittig auf die Palette darunter einrasten, damit nichts schief überhängt
  if (base) {
    x = (base.minX + base.maxX) / 2;
    z = (base.minZ + base.maxZ) / 2;
    f = footprint(x, z, rot, good);
    const level = others.filter(({ b }) => Math.abs(b.bottom - y) < 0.15).map(({ b }) => b);
    const blocked = level.some((b) => overlap(f, b));
    const tooHigh = y + H2 > H + 0.001;
    // trägt die Unterlage das? (wird nicht verhindert – aber der Schatten warnt orange)
    const bg = base.good;
    const weak = !bg.stackable || bg.maxTop < good.mass;
    const reason = blocked ? 'Da ist kein Platz.' : tooHigh ? `Zu hoch – innen sind nur ${String(H).replace('.', ',')} m Platz.` : null;
    return { out: false, valid: !reason, reason, x, z, y, f, weak, baseGood: bg };
  }
  const level = others.filter(({ b }) => Math.abs(b.bottom - y) < 0.15).map(({ b }) => b);

  // Einrasten an Wänden und Nachbarn (bis 22 cm) – lückenlos laden soll leicht sein
  const SNAP = 0.22;
  const snapAxis = (min, max, cands) => {
    let best = 0, bd = SNAP;
    for (const [edge, isMin] of cands) {
      const d = edge - (isMin ? min : max);
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = d; }
    }
    return best;
  };
  const xc = [[-W / 2, true], [W / 2, false]];
  const zc = [[-L / 2, true]];
  for (const b of level) {
    if (Math.min(f.maxZ, b.maxZ) - Math.max(f.minZ, b.minZ) > 0.05) xc.push([b.maxX, true], [b.minX, false]);
    if (Math.min(f.maxX, b.maxX) - Math.max(f.minX, b.minX) > 0.05) zc.push([b.maxZ, true], [b.minZ, false]);
  }
  x += snapAxis(f.minX, f.maxX, xc);
  z += snapAxis(f.minZ, f.maxZ, zc);
  f = footprint(x, z, rot, good);

  // Überschneidungen auf gleicher Ebene auflösen
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const b of level) {
      if (!overlap(f, b)) continue;
      const px = Math.min(f.maxX, b.maxX) - Math.max(f.minX, b.minX);
      const pz = Math.min(f.maxZ, b.maxZ) - Math.max(f.minZ, b.minZ);
      if (px < pz) x += (x < (b.minX + b.maxX) / 2 ? -px : px);
      else z += (z < (b.minZ + b.maxZ) / 2 ? -pz : pz);
      x = THREE.MathUtils.clamp(x, -W / 2 + f.hx, W / 2 - f.hx);
      z = THREE.MathUtils.clamp(z, -L / 2 + f.hz, L / 2 - f.hz - DOOR_GAP);
      f = footprint(x, z, rot, good);
      moved = true;
    }
    if (!moved) break;
  }
  let reason = null;
  if (level.some((b) => overlap(f, b))) reason = 'Da ist kein Platz.';
  else if (y + H2 > H + 0.001) reason = `Zu hoch – innen sind nur ${String(H).replace('.', ',')} m Platz.`;
  return { out: false, valid: !reason, reason, x, z, y, f };
}

const SLOTS = [];
for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) {
  SLOTS.push({ x: -TRUCK.W / 2 + (TRUCK.W - 3 * PALLET.w) / 2 + PALLET.w / 2 + i * PALLET.w, z: -TRUCK.L / 2 + PALLET.l / 2 + j * PALLET.l });
}
function freeSlot(good) {
  if (good && good.base === 'none') return freeSpot(good);
  for (const s of SLOTS) {
    const f = footprint(s.x, s.z, 0);
    if (!cargo.pallets.some((q) => { const b = cargo.box(q); return b.bottom < 0.6 && overlap(f, b); })) return s;
  }
  return null;
}

// freie Bodenstelle für Sondergüter: von vorn nach hinten, von links nach rechts abtasten
function freeSpot(good) {
  const { W, L } = TRUCK;
  for (const rot of [0, 1]) {
    const f0 = footprint(0, 0, rot, good);
    for (let z = -L / 2 + f0.hz; z <= L / 2 - f0.hz - 0.03; z += 0.05) {
      for (let x = -W / 2 + f0.hx; x <= W / 2 - f0.hx + 1e-6; x += 0.05) {
        const f = footprint(x, z, rot, good);
        if (!cargo.pallets.some((q) => { const b = cargo.box(q); return b.bottom < 0.6 && overlap(f, b); })) return { x, z, rot };
      }
    }
  }
  return null;
}

function autoPlace(goodId) {
  if (race?.active && !race.allow(goodId)) return toast(race.phase === 'loading' ? 'Davon ist nichts mehr übrig.' : 'Gleich geht’s los …');
  if (delivery?.active && !delivery.allow(goodId)) return toast('Moment, der Stapler kommt gerade …');
  const s = freeSlot(GOODS_BY_ID[goodId]);
  if (!s) return toast(GOODS_BY_ID[goodId].base === 'none' ? 'Dafür ist kein Platz mehr am Boden.' : 'Kein freier Bodenplatz mehr – zum Stapeln auf eine Palette ziehen.');
  const p = cargo.add(goodId, { x: s.x, y: 0, z: s.z, rot: s.rot || 0 });
  delivery?.placed(p);
  setTimeout(() => audio.thud(p.good.mass), 250);
  select(p);
  changed();
}

// --- Ziehen ------------------------------------------------------------------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function pointerWorld(cx, cy, exclude) {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const meshes = cargo.pallets.filter((q) => q !== exclude).map((q) => q.mesh);
  const hit = ray.intersectObjects(meshes, true).find((h) => h.object.visible && h.object.type === 'Mesh');
  if (hit) return hit.point;
  const pt = new THREE.Vector3();
  return ray.ray.intersectPlane(floorPlane, pt) ? pt : null;
}
function pickPallet(cx, cy) {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(cargo.pallets.map((q) => q.mesh), true).find((h) => h.object.visible && h.object.type === 'Mesh');
  return hit ? cargo.byId(hit.object.userData.palletId) : null;
}

let pending = null; // Zeiger gedrückt, Ziehen noch nicht begonnen
let drag = null;

function beginDrag(p, isNew, cx, cy) {
  const tr = p.body.translation();
  drag = { p, isNew, rot: isNew ? 0 : cargo.rotOf(p), from: { x: tr.x, y: tr.y, z: tr.z }, place: null };
  cargo.makeKinematic(p);
  audio.pick();
  select(null);
  updateDrag(cx, cy);
}
function updateDrag(cx, cy) {
  const pt = pointerWorld(cx, cy, drag.p);
  if (!pt) return;
  const pl = placement(drag.p.good, pt.x, pt.z, drag.rot, drag.p);
  drag.place = pl;
  cargo.moveKinematic(drag.p, { x: pl.x, y: pl.y + 0.3, z: pl.z }, drag.rot);
  ghost.visible = true;
  ghost.scale.set(pl.f.hx * 2, pl.f.hz * 2, 1);
  ghost.position.set(pl.x, pl.y + 0.01, pl.z);
  ghost.material.color.set(pl.out ? '#8a96a6' : !pl.valid ? '#ff6b6b' : pl.weak ? '#ffa53a' : '#7cf29a');
  if (pl.weak && drag.warned !== pl.baseGood.id) {
    drag.warned = pl.baseGood.id;
    toast(pl.baseGood.stackable ? `${pl.baseGood.short} tragen nur ${fmt(pl.baseGood.maxTop)} kg – das wird eng!` : `${pl.baseGood.short} vertragen nichts obendrauf!`);
  }
}
function endDrag() {
  const { p, isNew, place, from, rot } = drag;
  drag = null;
  ghost.visible = false;
  if (!place || place.out) {
    if (!isNew) delivery?.removed(p);
    cargo.remove(p);
  } else if (!place.valid) {
    toast(place.reason);
    if (isNew) cargo.remove(p);
    else cargo.dropAt(p, from, rot);
  } else {
    cargo.dropAt(p, { x: place.x, y: place.y + 0.002, z: place.z }, rot);
    if (isNew) delivery?.placed(p);
    setTimeout(() => audio.thud(p.good.mass), 120);
    praise();
    select(p);
  }
  changed();
}

canvas.addEventListener('pointerdown', (e) => {
  if (drive.active || drag) return;
  const p = pickPallet(e.clientX, e.clientY);
  pending = { kind: 'pallet', p, x: e.clientX, y: e.clientY, id: e.pointerId };
});
$('.feed .cur').addEventListener('pointerdown', (e) => {
  const good = e.currentTarget.dataset.good;
  if (!good || drive.active || drag) return;
  if (!delivery.allow(good)) { toast('Moment, der Stapler kommt gerade …'); return; }
  pending = { kind: 'card', good, x: e.clientX, y: e.clientY, id: e.pointerId };
});
tray.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.card');
  if (!card || drive.active || drag) return;
  if (race?.active && !race.allow(card.dataset.good)) { toast(race.phase === 'loading' ? 'Davon ist nichts mehr übrig.' : 'Gleich geht’s los …'); return; }
  pending = { kind: 'card', good: card.dataset.good, x: e.clientX, y: e.clientY, id: e.pointerId };
});
window.addEventListener('pointermove', (e) => {
  if (drag) { updateDrag(e.clientX, e.clientY); return; }
  if (!pending || e.pointerId !== pending.id) return;
  const dx = e.clientX - pending.x, dy = e.clientY - pending.y;
  if (pending.kind === 'pallet' && pending.p && Math.hypot(dx, dy) > 8) {
    beginDrag(pending.p, false, e.clientX, e.clientY);
    pending = null;
  } else if (pending.kind === 'card' && dy < -14 && Math.abs(dy) > Math.abs(dx)) {
    const p = cargo.add(pending.good, { x: 0, y: 3, z: TRUCK.L / 2 + 1, kinematic: true });
    pending = null;
    beginDrag(p, true, e.clientX, e.clientY);
  }
});
window.addEventListener('pointerup', (e) => {
  if (drag) { endDrag(); return; }
  if (!pending || e.pointerId !== pending.id) return;
  const moved = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
  if (moved < 10) {
    if (pending.kind === 'card') autoPlace(pending.good);
    else select(pending.p);
  }
  pending = null;
});
window.addEventListener('pointercancel', () => {
  pending = null;
  if (drag) endDrag();
});

// --- Auswahl -----------------------------------------------------------------
let selected = null;
const selbar = $('.selbar');
function select(p) {
  if (selected) selected.mesh.userData.sel.visible = false;
  selected = p && cargo.pallets.includes(p) ? p : null;
  selbar.hidden = !selected;
  $('.stats').hidden = !!selected;
  if (!selected) return;
  selected.mesh.userData.sel.visible = true;
  const g = selected.good;
  const fam = delivery?.familyOf(selected);
  $('.selname').innerHTML = `${g.name}${fam ? ` für Familie ${fam}` : ''} · ${fmt(g.mass)} kg <small>– ${g.note}</small>`;
  selbar.querySelector('[data-tool="matte"]').setAttribute('aria-pressed', String(selected.matte));
  selbar.querySelector('[data-tool="strap"]').setAttribute('aria-pressed', String(selected.strap));
}
selbar.addEventListener('click', (e) => {
  const tool = e.target.closest('button')?.dataset.tool;
  const p = selected;
  if (!tool || !p) return;
  if (tool === 'delete') { delivery?.removed(p); cargo.remove(p); select(null); changed(); return; }
  if (tool === 'matte') {
    cargo.setMatte(p, !p.matte);
    p.body.wakeUp();
    const without = cargo.pallets.filter((q) => !q.matte && cargo.box(q).bottom < 0.3);
    if (p.matte && without.length) {
      toast('Matte drunter – jetzt rutscht’s nicht mehr so leicht.', {
        label: `Alle ${without.length} anderen auch`,
        fn: () => { without.forEach((q) => cargo.setMatte(q, true)); select(selected); changed(); say('Schlau, Wichtel! Alles schön rutschfest.'); },
      });
    } else if (p.matte) toast('Matte drunter – jetzt rutscht’s nicht mehr so leicht.');
  }
  if (tool === 'strap') { cargo.setStrap(p, !p.strap); if (p.strap) toast('Festgezurrt – die kippt so schnell nicht um.'); }
  if (tool === 'rotate') {
    // um die vordere linke Ecke drehen, damit Kontakt zur Stirnwand erhalten bleibt
    const b = cargo.box(p);
    const rot = 1 - cargo.rotOf(p);
    const f = footprint(0, 0, rot, p.good);
    const pl = placement(p.good, b.minX + f.hx, b.minZ + f.hz, rot, p);
    if (!pl.valid) return toast('Zum Drehen ist hier kein Platz.');
    cargo.dropAt(p, { x: pl.x, y: pl.y + 0.002, z: pl.z }, rot);
  }
  select(p);
  changed();
});

// --- Menü --------------------------------------------------------------------
const helpDlg = $('dialog.help');
document.querySelector('.acts').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (act === 'help') helpDlg.showModal();
  if (act === 'new' && !race?.active) { resetForRace(); delivery.start(); }
  if (act === 'random' && !race?.active) randomLoad();
  if (act === 'music') {
    audio.unlock();
    audio.setMusic(!audio.musicOn);
    setPref('lyt-music', audio.musicOn ? '1' : '0');
    syncMusicBtn();
  }
});
function syncMusicBtn() {
  const b = $('[data-act="music"]');
  b.setAttribute('aria-pressed', String(audio.musicOn));
  b.classList.toggle('off', !audio.musicOn);
}
syncMusicBtn();

// Ton erst nach der ersten Berührung (Browser-Regel)
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

function randomLoad() {
  select(null);
  cargo.clear();
  const ids = GOODS.filter((g) => g.base !== 'none').map((g) => g.id);
  for (const s of SLOTS) {
    if (Math.random() < 0.2) continue;
    const id = ids[Math.floor(Math.random() * ids.length)];
    // kleine Lücken zum Entdecken, aber nie über die Türkante hinaus
    const jitter = Math.min(Math.random() < 0.3 ? Math.random() * 0.15 : 0, TRUCK.L / 2 - PALLET.l / 2 - 0.01 - s.z);
    cargo.add(id, { x: s.x, y: 0.01, z: s.z + jitter, rot: 0, matte: Math.random() < 0.3 });
    // gelegentlich etwas obendrauf
    const g = GOODS_BY_ID[id];
    if (Math.random() < 0.25) {
      const light = GOODS.filter((o) => o.base !== 'none' && g.h + o.h + 2 * PALLET.h <= TRUCK.H);
      if (light.length) {
        const top = light[Math.floor(Math.random() * light.length)];
        cargo.add(top.id, { x: s.x, y: PALLET.h + g.h + 0.002, z: s.z + jitter, rot: 0 });
      }
    }
  }
  changed();
  say('Die anderen Wichtel haben schon mal angefangen. Hält das wohl?');
}

// --- Anzeige -----------------------------------------------------------------
function updateStats() {
  const mass = cargo.pallets.reduce((s, p) => s + p.good.mass, 0);
  $('.weight .kg').textContent = fmt(mass);
  $('.weight .bar i').style.width = `${Math.min(100, (mass / PAYLOAD) * 100)}%`;
  $('.stat.weight').classList.toggle('over', mass > PAYLOAD);
  $('.places .n').textContent = cargo.pallets.length;
  $('.go').disabled = !cargo.pallets.length;
  $('.places .of').textContent = race?.active ? Object.values(race.order).reduce((x, y) => x + y, 0) : 18;
  if (race?.active) {
    tray.hidden = false;
    refreshTray();
    const left = race.totalLeft();
    $('.go').textContent = left > 0 ? `Noch ${left} Paletten …` : 'Fertig! ⏱';
    $('.go').disabled = left > 0 || race.phase !== 'loading';
  } else if (delivery?.active) {
    const n = delivery.remainingCount();
    $('.go').textContent = n > 0 ? `Losfahren – ${n} bleiben da` : 'Alles drin – los, Weihnachtsmann!';
    tray.hidden = true;
  } else {
    tray.hidden = false;
    $('.go').textContent = 'Fertig – los, Weihnachtsmann!';
  }
}

let toastTimer = 0;
function toast(msg, action, santaSays = false) {
  const t = $('.toast');
  t.classList.toggle('santa', santaSays);
  t.innerHTML = '';
  if (santaSays) t.append(Object.assign(document.createElement('span'), { className: 'who', textContent: '🎅' }));
  t.append(Object.assign(document.createElement('span'), { textContent: msg }));
  if (action) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: action.label });
    b.addEventListener('click', () => { action.fn(); t.classList.remove('show'); });
    t.append(b);
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2800);
}
const say = (msg) => toast(msg, null, true);
// der Weihnachtsmann lobt ab und zu – nicht bei jeder Palette
const PRAISE = ['Prima, Wichtel!', 'Passt wie angegossen!', 'Ho ho, schön eng gestellt!', 'Du bist mein bester Wichtel!', 'Sehr ordentlich!'];
let placed = 0;
function praise() {
  placed++;
  if (placed === 1 || placed % 5 === 0) say(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
}

let saveTimer = 0;
function changed() {
  updateStats();
  clearTimeout(saveTimer);
  // nach dem Setzen kurz warten, bis alles liegt
  saveTimer = setTimeout(() => {
    updateStats();
    if (drive.active) return;
    try { localStorage.setItem(STORE, JSON.stringify(cargo.snapshot())); } catch { /* egal */ }
  }, 1500);
}

// --- Fahrt -------------------------------------------------------------------
const hud = $('.drive-hud');
const reportDlg = $('dialog.report');
let preDrive = null;
let viewBeforeDrive = 'rampe';

$('.go').addEventListener('click', () => {
  if (drive.active) return;
  select(null);
  preDrive = cargo.snapshot();
  if (race?.active && (race.phase !== 'loading' || race.totalLeft() > 0)) return;
  const r = drive.start();
  if (!r.ok) { say(r.reason); return; }
  if (race?.active) race.stopClock();
  if (delivery.active) delivery.depart();
  world.build(r.route);
  crash.clear();
  rec = { events: [], first: -1, slowmoDone: false };
  stepNow = 0;
  // was schon vor der Fahrt plattgedrückt ist, sieht man sofort
  for (const id of r.crushed) { const p = cargo.byId(id); if (p) crashEvent('squash', p); }
  if (rec.events.length) { rec.first = -1; rec.slowmoDone = false; slowmo = null; }
  // der Weihnachtsmann steigt ein
  santa.group.visible = false;
  truck.driver.group.visible = true;
  audio.hoho();
  audio.duck(true);
  app.classList.add('driving');
  hud.hidden = false;
  viewBeforeDrive = viewName;
  chase = true;
});

// Verfolgerkamera: hinter dem LKW, zum Rentier hin nach vorn schwenken
let chase = false;
let lastDrive = null;
function chasePose(info) {
  const front = info.segIndex >= 6; // Rentier & Stillstand: von vorn
  const off = front ? new THREE.Vector3(-6.5, 3.4, -17.5) : new THREE.Vector3(0.0, 11.5, 10.5);
  const look = front ? new THREE.Vector3(0, 0.8, -6.5) : new THREE.Vector3(0, 0.4, -3.2);
  truck.root.updateMatrixWorld();
  return { pos: off.applyMatrix4(truck.root.matrixWorld), target: look.applyMatrix4(truck.root.matrixWorld) };
}

function onDriveFrame(info) {
  lastDrive = info;
  hud.querySelector('.phase').textContent = `🎅 ${info.seg.say}`;
  hud.querySelector('.speed').textContent = `${Math.round(info.sample.v * 3.6)} km/h`;
  audio.engine(0.2 + info.sample.v / 9 * 0.6);
  // Rentier: läuft los, wenn das Dorf auftaucht, und steht beim Bremsen auf der Straße
  const S = info.route.segs;
  const i0 = S[5].start, i1 = S[6].start + 50;
  const i = info.index;
  world.reindeer(i < i0 ? 0 : (i - i0) / (i1 - i0), performance.now() / 1000);
}

let lastReport = null;
function showReport(rep) {
  if (delivery?.active && !race?.active) { deliverCeremony(rep); return; }
  lastReport = rep;
  if (race?.active) {
    app.classList.remove('driving');
    hud.hidden = true;
    audio.engine(0);
    audio.duck(false);
    if (rep.counts.kaputt === 0 && rep.counts.rutsch === 0) { audio.fanfare(); } else if (rep.counts.kaputt) audio.ohno();
    race.afterDrive(rep);
    return;
  }
  const items = rep.items;
  app.classList.remove('driving');
  hud.hidden = true;
  audio.engine(0);
  audio.duck(false);
  const bad = items.filter((i) => i.kind === 'bad').length;
  const warn = items.filter((i) => i.kind === 'warn').length;
  $('.report .title').textContent = bad ? 'Oh je, Wichtel … da hat’s gerumpelt' : warn ? 'Angekommen – mit etwas Gewackel' : 'Ho ho ho – danke, Wichtel! Alles heil.';
  if (!bad && !warn) { audio.fanfare(); santa.cheer(); } else if (bad) audio.ohno();
  $('.report .summary').textContent = rep.total ? `${rep.ok} von ${rep.total} Paletten heil angekommen.` : '';
  $('.report .incidents').innerHTML = items.map((i) => `<li class="${i.kind}"><span class="ic">${i.icon}</span><span>${i.text}${i.sub ? `<small>${i.sub}</small>` : ''}</span></li>`).join('');
  reportDlg.showModal();
}

function backToRamp() {
  if (reportDlg.open) reportDlg.close();
  cargo.setRearWall(false);
  // zurück an die Rampe, Weihnachtsmann steigt aus
  chase = false;
  truck.park();
  truck.doors.set(1);
  world.hide();
  santa.group.visible = true;
  truck.driver.group.visible = false;
  crash.clear();
  rec = null;
  slowmo = null;
  if (preDrive) cargo.restore(preDrive);
  preDrive = null;
  setView(viewBeforeDrive, true);
  changed();
}
reportDlg.addEventListener('cancel', (e) => { e.preventDefault(); backToRamp(); });
reportDlg.querySelector('[data-act="back"]').addEventListener('click', backToRamp);

// --- Foto --------------------------------------------------------------------
const photoDlg = $('dialog.photo');
let photoBlob = null;
reportDlg.querySelector('[data-act="photo"]').addEventListener('click', takePhoto);
photoDlg.querySelector('[data-act="close-photo"]').addEventListener('click', () => photoDlg.close());
photoDlg.querySelector('[data-act="share"]').addEventListener('click', async () => {
  if (!photoBlob) return;
  const file = new File([photoBlob], 'ladung.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Meine Ladung' });
      return;
    }
  } catch { /* abgebrochen */ }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(photoBlob);
  a.download = 'ladung.png';
  a.click();
});

function takePhoto() {
  renderer.render(scene, camera);
  const src = renderer.domElement;
  const band = Math.round(56 * renderer.getPixelRatio());
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height + band;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.fillStyle = '#0e1828';
  g.fillRect(0, src.height, c.width, band);
  g.fillStyle = '#eef3f9';
  g.font = `600 ${Math.round(band * 0.32)}px system-ui, sans-serif`;
  g.textBaseline = 'middle';
  const mass = cargo.pallets.reduce((s, p) => s + p.good.mass, 0);
  const date = new Date().toLocaleDateString('de-DE');
  g.fillText(`❄ Von Wichtelhand geladen · ${cargo.pallets.length} Paletten · ${fmt(mass)} kg · ${date}`, band * 0.4, src.height + band / 2);
  c.toBlob((b) => {
    photoBlob = b;
    photoDlg.querySelector('img').src = URL.createObjectURL(b);
    photoDlg.showModal();
  }, 'image/png');
}

// --- Schleife ----------------------------------------------------------------
let last = performance.now();
let acc = 0;
let statTimer = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // Zeitlupe weich ein- und ausblenden
  const want = slowmo ? 0.22 : 1;
  timeScale += (want - timeScale) * Math.min(1, dt * 8);
  acc += dt * timeScale;
  let steps = 0;
  while (acc >= DT && steps < 4) {
    if (drive.active) {
      const info = drive.tick(DT);
      if (info?.done) {
        cargo.step();
        const report = info.report;
        slowmo = null;
        showReport(report);
      } else {
        if (info) { stepNow = info.step; onDriveFrame(info); }
        cargo.step();
        drive.afterStep();
        if (info && rec) crash.step(DT, info.sample.ax, info.sample.az);
        if (slowmo && --slowmo.steps <= 0) slowmo = null;
      }
    } else {
      cargo.step();
      crash.step(DT, 0, 0);
    }
    acc -= DT;
    steps++;
  }
  if (steps === 4) acc = 0;

  // Kamera weich nachführen
  const focusId = slowmo?.focus;
  const g = villageCam ? villageCam : ceremonyCam ? ceremonyCam : focusId != null
    ? focusPose(focusId)
    : chase && lastDrive ? chasePose(lastDrive) : goal;
  if (g && cut) { camPos.copy(g.pos); camTarget.copy(g.target); cut = false; }
  if (g) {
    const k = 1 - Math.pow(focusId != null ? 0.05 : chase ? 0.08 : 0.001, dt);
    camPos.lerp(g.pos, k);
    camTarget.lerp(g.target, k);
  }
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
  followSun(truck.root.position);
  snow.update(dt, now / 1000, camTarget, !chase);
  santa.update(dt, now / 1000);
  for (const e of elves) if (e.group.visible) e.update(dt, now / 1000);
  truck.driver.update(dt, now / 1000);
  if (chase && !drive.active) world.reindeer(1, now / 1000);
  delivery.tick(dt, now / 1000);
  world.tick(dt);
  // Probe-Lichter funkeln
  const tw = 0.55 + 0.45 * Math.sin(now / 260);
  for (const p of cargo.pallets) if (p.good.look === 'lights') {
    for (const c of p.mesh.children) if (c.userData.twinkle) c.material.color.setScalar(tw);
  }
  renderer.render(scene, camera);

  race.tick(now);
  statTimer += dt;
  if (statTimer > 0.5) { statTimer = 0; if (!drive.active) updateStats(); }
  requestAnimationFrame(frame);
}

// --- Wettladen -----------------------------------------------------------------
// LKW zurück an die Rampe und leer machen (für den nächsten Durchgang)
function resetForRace() {
  for (const d of document.querySelectorAll('dialog.report[open]')) d.close();
  cargo.setRearWall(false);
  chase = false;
  slowmo = null;
  rec = null;
  crash.clear();
  truck.park();
  truck.doors.set(1);
  world.hide();
  santa.group.visible = true;
  truck.driver.group.visible = false;
  select(null);
  cargo.clear();
  preDrive = null;
  setView('rampe', true);
  changed();
}
// Siegerehrung an der Rampe: Weihnachtsmann in der Mitte, reißt dem Sieger-Wichtel den Arm hoch
const elves = [makeElf({ tunic: '#3f8f6a', hat: '#e04f3f' }), makeElf({ tunic: '#e04f3f', hat: '#3f8f6a' })];
function nameSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath(); g.roundRect(8, 16, 496, 96, 48); g.fill();
  g.fillStyle = '#3d3a4b';
  g.font = '600 64px "Fredoka", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
  sp.scale.set(0.8, 0.2, 1);
  return sp;
}
for (const e of elves) { e.group.visible = false; scene.add(e.group); }
let ceremonyCam = null;
const santaHome = { p: santa.group.position.clone(), r: santa.group.rotation.y };
function onCeremony(winnerName, loserName, tie) {
  const z0 = TRUCK.L / 2 + 2.2;
  santa.group.position.set(0, 0, z0);
  santa.group.rotation.y = 0;
  santa.group.visible = true;
  const [w, l] = elves;
  // Sieger steht so, dass seine erhobene Hand genau in der des Weihnachtsmanns liegt
  w.group.position.set(1.07, 0, z0); w.group.rotation.y = 0;
  l.group.position.set(-1.2, 0, z0 + 0.25); l.group.rotation.y = 0.35;
  for (const [e, name] of [[w, winnerName], [l, loserName]]) {
    e.group.visible = true;
    e.group.children.filter((c) => c.isSprite).forEach((c) => e.group.remove(c));
    const sp = nameSprite(name);
    sp.position.y = 1.3;
    e.group.add(sp);
    e.setMood('idle');
  }
  app.classList.add('ceremony');
  ceremonyCam = { pos: new THREE.Vector3(0.1, 1.9, z0 + 10.5), target: new THREE.Vector3(-0.15, 0.85, z0) };
  cut = true;
  setTimeout(() => {
    santa.raise(true);
    w.setMood('win', { lift: tie ? 0 : 0.74 });
    l.setMood(tie ? 'win' : 'clap');
    audio.hoho();
  }, 700);
}
function onCeremonyEnd() {
  app.classList.remove('ceremony');
  ceremonyCam = null;
  santa.raise(false);
  santa.group.position.copy(santaHome.p);
  santa.group.rotation.y = santaHome.r;
  for (const e of elves) e.group.visible = false;
}
const race = createRace({ cargo, onReset: resetForRace, say, audio, refreshTray: () => { refreshTray(); updateStats(); }, app, onCeremony, onCeremonyEnd });
const turnDlg = $('dialog.race-turn');
$('[data-act="race"]').addEventListener('click', () => { audio.unlock(); race.open(); });
$('[data-act="race-cancel"]').addEventListener('click', () => $('dialog.race-setup').close());
$('[data-act="race-begin"]').addEventListener('click', () => { delivery.stop(); app.classList.remove('delivering'); race.begin(); });
turnDlg.querySelector('[data-act="next"]').addEventListener('click', () => race.next());
turnDlg.addEventListener('cancel', (e) => e.preventDefault());
$('[data-act="race-rematch"]').addEventListener('click', () => race.rematch());
$('.race-hud').addEventListener('click', () => { if (confirm('Wettladen abbrechen?')) race.quit(); });
$('[data-act="race-quit"]').addEventListener('click', () => { race.quit(); app.classList.add('delivering'); delivery.start(); });
$('dialog.race-end').addEventListener('cancel', (e) => { e.preventDefault(); race.quit(); });

// --- Lieferrunde (Gabelstapler + Ausliefern) ----------------------------------------
const delivery = createDelivery({ scene, onChange: () => updateStats(), say, audio, world });
let villageCam = null;
const deliveryDlg = $('dialog.delivery-end');
function deliverCeremony(rep) {
  app.classList.remove('driving');
  hud.hidden = true;
  audio.engine(0);
  audio.duck(false);
  const res = delivery.results(rep);
  app.classList.add('ceremony');
  const houses = world.houses;
  // Kamera hoch über das Dorf
  const c = houses.reduce((a, h) => a.add(new THREE.Vector3(h.x, 0, h.z)), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, houses.length));
  const back = new THREE.Vector3(truck.root.position.x, 0, truck.root.position.z).sub(c).normalize();
  villageCam = { pos: c.clone().addScaledVector(back, 30).add(new THREE.Vector3(0, 22, 0)), target: c.clone() };
  cut = true;
  chase = false;
  let i = 0;
  const step = () => {
    if (i >= res.length) {
      const happy = res.filter((r) => r.happy).length;
      deliveryDlg.querySelector('.title').textContent = happy === res.length ? '🎄 Alle Familien sind glücklich!' : happy ? `${happy} von ${res.length} Familien glücklich` : 'Oh je – niemand ist glücklich';
      deliveryDlg.querySelector('.summary').textContent = happy === res.length ? 'Ho ho ho – perfekt geliefert, Wichtel!' : 'Was gefehlt hat oder kaputt war:';
      deliveryDlg.querySelector('.fams').innerHTML = res.map((r) => `<li class="${r.happy ? 'happy' : ''}"><span class="ic">${r.happy ? '★' : '☹'}</span><span>Familie ${r.name}<small>${r.happy ? r.items.join(', ') : r.why.join(', ')}</small></span></li>`).join('');
      if (happy === res.length) { audio.fanfare(); santa.cheer(); } else if (happy < res.length / 2) audio.ohno();
      deliveryDlg.showModal();
      return;
    }
    const r = res[i];
    // Kamera vor das Haus (von der Straßenseite), dann Schild aufploppen lassen
    const h = houses[i];
    if (h) {
      // gerade vor die Haustür, mit Abstand und etwas erhöht
      villageCam = {
        pos: new THREE.Vector3(h.x + h.door.x * 21, 7.5, h.z + h.door.z * 21),
        target: new THREE.Vector3(h.x, 2.6, h.z),
      };
      cut = true;
    }
    world.mark(i, r.happy, `Familie ${r.name}`);
    if (r.happy) audio.tick?.(true); else audio.bump();
    i++;
    setTimeout(step, 1100);
  };
  setTimeout(step, 900);
}
function newRound() {
  deliveryDlg.close();
  app.classList.remove('ceremony');
  villageCam = null;
  resetForRace();
  delivery.start();
  say('Der Gabelstapler bringt die nächste Ladung!');
}
deliveryDlg.querySelector('[data-act="new-round"]').addEventListener('click', newRound);
deliveryDlg.querySelector('[data-act="photo2"]').addEventListener('click', takePhoto);
deliveryDlg.addEventListener('cancel', (e) => { e.preventDefault(); newRound(); });

// --- Start -------------------------------------------------------------------
resize();
setView('rampe', true);
// Testbranch: Lieferrunde mit Gabelstapler ist der Standard (mit ?frei der alte Sandkasten)
if (!new URLSearchParams(location.search).has('frei')) {
  app.classList.add('delivering');
  delivery.start();
}
updateStats();
app.classList.remove('loading');
requestAnimationFrame(frame);
let seen = false;
try { seen = localStorage.getItem('lyt-help-seen') === '1'; localStorage.setItem('lyt-help-seen', '1'); } catch { /* egal */ }
if (!seen) helpDlg.showModal();
else setTimeout(() => say('Ho ho ho, da bist du ja, mein Wichtel! Hilfst du mir beim Beladen?'), 600);

// für Tests
window.__goods = GOODS_BY_ID;
window.__lyt = {
  cargo, drive, placement, autoPlace, randomLoad, setView, delivery, world,
  get driveIndex() { return lastDrive?.index ?? -1; },
  race,
  get slowmo() { return !!slowmo; },
  project: (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight }; },
};
