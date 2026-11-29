// Die Fahrt: Der LKW fährt die vorab berechnete Strecke ab. Die Ladung spürt dabei
// Beschleunigen, Kurven und Bremsen als Zusatz zur Schwerkraft (Bezugssystem = LKW).
import { TRUCK } from './scene.js';
import { STRAP_FORCE } from './cargo.js';
import { buildRoute, DT } from './route.js';

const G = 9.81;
export const PAYLOAD = 9000; // kg

export function createDrive(cargo, truck, hooks = {}) {
  let state = null;
  let route = null;

  function start() {
    const pre = precheck();
    if (pre.block) return { ok: false, reason: pre.block };
    route = buildRoute();
    cargo.unfreeze(); // ab jetzt echte Physik
    const start = new Map();
    for (const p of cargo.pallets) {
      const tr = p.body.translation();
      start.set(p.id, { x: tr.x, y: tr.y, z: tr.z, hist: [], maxMoved: 0 });
    }
    state = { i: 0, seg: -1, start, incidents: pre.incidents, broken: new Set(pre.crushed), peak: new Map(), doorTouch: new Set(), bumped: new Set(), tipped: new Set() };
    return { ok: true, route, crushed: pre.crushed };
  }

  // Was schon vor der Fahrt feststeht
  function precheck() {
    const incidents = [];
    const crushed = [];
    const ps = cargo.pallets;
    // Tür: kleine Überstände schiebt das Spiel selbst zurecht, gemeldet wird nur, was wirklich draußen ist
    for (const p of ps) {
      const over = cargo.maxZ(p) - TRUCK.L / 2;
      if (over > 0.3) return { block: `Halt, die Tür geht nicht zu – ${p.good.short} steht noch draußen! Ganz reinziehen oder zurück in die Leiste.` };
      if (over > -0.01) {
        const t = p.body.translation();
        p.body.setTranslation({ x: t.x, y: t.y, z: t.z - over - 0.02 }, true);
      }
    }
    const onTop = (p) => ps.filter((q) => q !== p && restsOn(q, p));
    const loadAbove = (p, seen = new Set()) => {
      let m = 0;
      for (const q of onTop(p)) {
        if (seen.has(q)) continue;
        seen.add(q);
        m += q.good.mass + loadAbove(q, seen);
      }
      return m;
    };
    const squashed = [];
    for (const p of ps) {
      const above = loadAbove(p);
      if (above && (!p.good.stackable || above > p.good.maxTop)) { squashed.push(p.good.short); crushed.push(p.id); }
    }
    if (squashed.length) incidents.push({ kind: 'bad', icon: '🫓', text: `Plattgedrückt (${squashed.length})`, sub: `${squashed.join(', ')} – da lag zu viel obendrauf.` });
    const total = ps.reduce((s, p) => s + p.good.mass, 0);
    if (total > PAYLOAD) incidents.push({ kind: 'bad', icon: '😵', text: 'Viel zu schwer!', sub: 'Der Truck ächzt. Etwas weniger Salz vielleicht?' });
    return { incidents, crushed };
  }

  function restsOn(q, p) {
    const a = cargo.box(q), b = cargo.box(p);
    if (Math.abs(a.bottom - b.top) > 0.08) return false;
    const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
    return ox > 0.05 && oz > 0.05;
  }

  // pro Physikschritt: LKW bewegen, Kräfte setzen. Liefert Infos für Kamera und Anzeige.
  function tick() {
    if (!state) return null;
    const S = route.samples;
    if (state.i >= S.length) return finish();
    const s = S[state.i];
    const prev = S[Math.max(0, state.i - 1)];
    state.i++;
    if (s.seg !== state.seg) {
      state.seg = s.seg;
      const seg = route.segs[s.seg];
      if (seg.name === 'Anfahren') cargo.setRearWall(true);
      hooks.onPhase?.(seg);
    }
    const seg = route.segs[s.seg];
    // Türen schließen sich in der ersten Phase
    if (s.seg === 0) truck.doors.set(1 - Math.min(1, (state.i - seg.start) / ((seg.dur ?? 1) * 60)));
    truck.root.position.set(s.x, 0, s.z);
    truck.root.rotation.y = s.th;
    truck.roll(s.s - prev.s);
    cargo.setGravity({ x: s.ax, y: -G, z: s.az });
    for (const p of cargo.pallets) {
      p.body.resetForces(true);
      if (p.strap) p.body.addForce({ x: 0, y: -STRAP_FORCE, z: 0 }, true);
    }
    return { sample: s, index: state.i - 1, seg, segIndex: s.seg, route, step: state.i - 1 };
  }

  // nach jedem Physikschritt: Stöße messen (Geschwindigkeitsänderung über 50 ms)
  const WIN = 3;
  function afterStep() {
    if (!state) return;
    for (const p of cargo.pallets) {
      const v = p.body.linvel();
      const s = state.start.get(p.id);
      if (!s) continue;
      s.hist.push({ x: v.x, y: v.y, z: v.z });
      if (s.hist.length > WIN + 1) s.hist.shift();
      const tr = p.body.translation();
      s.maxMoved = Math.max(s.maxMoved, Math.hypot(tr.x - s.x, tr.z - s.z));
      if (s.hist.length <= WIN) continue;
      const a = s.hist[0];
      const dv = Math.hypot(v.x - a.x, v.y - a.y, v.z - a.z);
      if (dv > (state.peak.get(p.id) || 0)) state.peak.set(p.id, dv);
      if (p.good.fragile && dv > p.good.fragile && !state.broken.has(p.id)) { state.broken.add(p.id); hooks.onBreak?.(p); }
      else if (dv > 1.2 && !state.bumped.has(p.id)) { state.bumped.add(p.id); hooks.onBump?.(p); }
      if (!state.tipped.has(p.id) && cargo.upness(p) < 0.85) { state.tipped.add(p.id); hooks.onTip?.(p); }
      if (state.seg >= 1 && cargo.box(p).maxZ > TRUCK.L / 2 - 0.02) state.doorTouch.add(p.id);
    }
  }

  function finish() {
    for (const p of cargo.pallets) p.body.resetForces(true);
    cargo.setGravity({ x: 0, y: -G, z: 0 });
    const r = evaluate();
    state = null;
    return { done: true, report: r };
  }

  function evaluate() {
    const out = [...state.incidents];
    const groups = { bruch: [], kipp: [], rutsch: [], tuer: [] };
    let ok = 0;
    const status = new Map(); // je Palette: ok | kaputt | umgekippt
    for (const p of cargo.pallets) {
      const s = state.start.get(p.id);
      if (!s) continue;
      const up = cargo.upness(p);
      const name = p.good.short;
      let fine = !state.broken.has(p.id);
      if (state.broken.has(p.id) && state.peak.get(p.id) > (p.good.fragile ?? Infinity)) groups.bruch.push(name);
      if (up < 0.85) { groups.kipp.push(name); fine = false; } else if (s.maxMoved > 0.15) groups.rutsch.push(name);
      if (state.doorTouch.has(p.id) && up >= 0.85) groups.tuer.push(name);
      if (fine) ok++;
      status.set(p.id, fine ? 'ok' : (up < 0.85 ? 'umgekippt' : 'kaputt'));
    }
    const list = (a) => a.join(', ');
    if (groups.bruch.length) out.push({ kind: 'bad', icon: '💥', text: `Es hat gescheppert (${groups.bruch.length})`, sub: `${list(groups.bruch)}. Zerbrechliches mag keine Lücke davor.` });
    if (groups.kipp.length) out.push({ kind: 'bad', icon: '🙃', text: `Umgekippt (${groups.kipp.length})`, sub: `${list(groups.kipp)}. Mit Gurten festzurren hilft.` });
    if (groups.rutsch.length) out.push({ kind: 'warn', icon: '🛷', text: `Ins Rutschen gekommen (${groups.rutsch.length})`, sub: `${list(groups.rutsch)}. Lücken zu – oder eine Matte drunter.` });
    if (groups.tuer.length) out.push({ kind: 'warn', icon: '🚪', text: `Lehnt an der Tür (${groups.tuer.length})`, sub: `${list(groups.tuer)}. Beim Aufmachen fällt’s raus!` });
    if (cargo.pallets.length && !out.length) out.push({ kind: 'good', icon: '⭐', text: 'Alles an seinem Platz', sub: 'Nichts verrutscht, nichts kaputt. Die Kinder werden sich freuen!' });
    // Zählwerte für das Wettladen (Strafsekunden)
    const counts = {
      kaputt: cargo.pallets.length - ok,
      rutsch: groups.rutsch.length,
      tuer: groups.tuer.length,
    };
    return { items: out, ok, total: cargo.pallets.length, counts, status };
  }

  return { start, tick, afterStep, get active() { return !!state; }, get route() { return route; } };
}

export { DT };
export const fmt = (n) => Math.round(n).toLocaleString('de-DE');
