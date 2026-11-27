// Die Probefahrt: Trägheitskräfte nach EN 12195-1 als Zusatz zur Schwerkraft
// (Bezugssystem = LKW). Vorn ist -z, rechts ist +x.
import { TRUCK } from './scene.js';
import { STRAP_FORCE } from './cargo.js';

const G = 9.81;
export const PAYLOAD = 9000; // kg, Nutzlast (Näherung für 18-t-Fahrgestell mit Wechselbrücke)

// Jede Phase: Dauer (s), Beschleunigung der Ladung relativ zum LKW (in g), Pfeilrichtung (Grad, 0 = nach vorn),
// say: was der Weihnachtsmann dazu sagt.
// „gemuetlich“: typische Werte einer ruhigen Fahrt. „norm“: Prüfwerte der EN 12195-1.
const STRENGTH = {
  gemuetlich: { back: 0.25, side: 0.3, brake: 0.5 },
  norm: { back: 0.5, side: 0.5, brake: 0.8 },
};
export const MODES = {
  gemuetlich: { label: 'Gemütlich', hint: '0,25 g Anfahren · 0,3 g Kurve · 0,5 g Bremsen' },
  norm: { label: 'Nach Norm', hint: 'EN 12195-1: 0,5 g · 0,5 g · 0,8 g' },
};
export function phasesFor(mode) {
  const k = STRENGTH[mode] || STRENGTH.gemuetlich;
  return [
    { name: 'Türen zu', say: 'Türen zu – ho ho ho!', dur: 1.0, ax: 0, az: 0 },
    { name: 'Anfahren', say: 'Auf geht’s zum Nordpol!', dur: 1.6, ax: 0, az: k.back, arrow: 180, sfx: 'go' },
    { name: 'Linkskurve', say: 'Kurve am Elchwald …', dur: 1.8, ax: k.side, az: 0, arrow: 90 },
    { name: 'Rechtskurve', say: '… und wieder zurück!', dur: 1.8, ax: -k.side, az: 0, arrow: -90 },
    { name: 'Vollbremsung', say: 'Ein Rentier! Bremsen!', dur: 1.8, ax: 0, az: -k.brake, arrow: 0, sfx: 'brake' },
    { name: 'Stillstand', say: 'Puh. Mal nachsehen …', dur: 1.4, ax: 0, az: 0 },
  ];
}
const RAMP = 0.35; // s, sanfter Kraftaufbau

export function createDrive(cargo, doors, hooks = {}) {
  let state = null;
  let PHASES = phasesFor('gemuetlich');

  function start(mode) {
    PHASES = phasesFor(mode);
    const pre = precheck();
    if (pre.block) return { ok: false, reason: pre.block };
    const start = new Map();
    for (const p of cargo.pallets) {
      const tr = p.body.translation();
      start.set(p.id, { x: tr.x, y: tr.y, z: tr.z, hist: [], maxMoved: 0 });
    }
    hooks.onPhase?.(PHASES[0]);
    state = { t: 0, phase: 0, start, incidents: pre.incidents, broken: new Set(pre.crushed), peak: new Map(), doorTouch: new Set() };
    return { ok: true };
  }

  // Regeln, die schon vor der Fahrt feststehen
  function precheck() {
    const incidents = [];
    const crushed = [];
    const ps = cargo.pallets;
    for (const p of ps) {
      const b = cargo.box(p);
      if (b.maxZ > TRUCK.L / 2 + 0.02) return { block: 'Die Tür geht nicht zu – eine Palette ragt heraus.' };
    }
    // Auflast je Palette: alles, was (direkt oder indirekt) obendrauf steht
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
    for (const p of ps) {
      const above = loadAbove(p);
      if (!above) continue;
      if (!p.good.stackable) {
        incidents.push({ kind: 'bad', icon: '✕', text: `${p.good.name} überstapelt`, sub: `${fmt(above)} kg obendrauf – ${p.good.note}` });
        crushed.push(p.id);
      } else if (above > p.good.maxTop) {
        incidents.push({ kind: 'bad', icon: '✕', text: `${p.good.name} zerdrückt`, sub: `${fmt(above)} kg Auflast, zulässig sind ${fmt(p.good.maxTop)} kg.` });
        crushed.push(p.id);
      }
    }
    const total = ps.reduce((s, p) => s + p.good.mass, 0);
    if (total > PAYLOAD) {
      incidents.push({ kind: 'bad', icon: '⚖', text: 'Überladen', sub: `${fmt(total)} kg bei ${fmt(PAYLOAD)} kg Nutzlast.` });
    }
    const cog = centerOfGravity(cargo);
    if (cog && ps.length >= 3) {
      if (cog.rel > 0.6) incidents.push({ kind: 'warn', icon: '◐', text: 'Schwerpunkt zu weit hinten', sub: 'Die Vorderachse wird entlastet, Lenken und Bremsen leiden.' });
      else if (cog.rel < 0.25 && total > 5000) incidents.push({ kind: 'warn', icon: '◐', text: 'Schwerpunkt sehr weit vorn', sub: 'Viel Gewicht ganz vorn: Gefahr, die Vorderachse zu überladen.' });
    }
    return { incidents, crushed };
  }

  function restsOn(q, p) {
    const a = cargo.box(q), b = cargo.box(p);
    if (Math.abs(a.bottom - b.top) > 0.08) return false;
    const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
    return ox > 0.05 && oz > 0.05;
  }

  // pro Physikschritt aufrufen; liefert die aktuelle Phase oder null wenn fertig
  function tick(dt) {
    if (!state) return null;
    state.t += dt;
    let ph = PHASES[state.phase];
    while (state.t > ph.dur) {
      state.t -= ph.dur;
      state.phase++;
      if (state.phase >= PHASES.length) return finish();
      ph = PHASES[state.phase];
      onPhase(ph);
      hooks.onPhase?.(ph);
    }
    if (state.phase === 0) doors.set(1 - Math.min(1, state.t / ph.dur));
    // weich ein- und ausblenden
    const k = Math.min(1, state.t / RAMP, (ph.dur - state.t) / RAMP);
    cargo.setGravity({ x: ph.ax * G * k, y: -G, z: ph.az * G * k });

    // Gurte drücken während der Fahrt nach unten
    for (const p of cargo.pallets) {
      p.body.resetForces(true);
      if (p.strap) p.body.addForce({ x: 0, y: -STRAP_FORCE, z: 0 }, true);
    }
    return { phase: ph, k };
  }

  // nach jedem Physikschritt: Stöße messen. Maß ist die Geschwindigkeitsänderung
  // innerhalb von 3 Schritten (50 ms) – Kontaktzittern eng gepackter Paletten
  // ist kurz und klein, ein Aufprall nicht.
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
      else if (dv > 1.2 && !(state.bumped?.has(p.id))) { (state.bumped ||= new Set()).add(p.id); hooks.onBump?.(p); }
      if (state.phase >= 1) {
        const b = cargo.box(p);
        if (b.maxZ > TRUCK.L / 2 - 0.02) state.doorTouch.add(p.id);
      }
    }
  }

  function onPhase(ph) {
    if (ph.name === 'Anfahren') cargo.setRearWall(true);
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
    const groups = { bruch: [], kipp: [], rutsch: [], tuer: [], weg: [] };
    for (const p of cargo.pallets) {
      const s = state.start.get(p.id);
      if (!s) continue;
      const tr = p.body.translation();
      const up = cargo.upness(p);
      const name = p.good.short;
      if (tr.y < -0.5) { groups.weg.push(name); continue; }
      if (state.broken.has(p.id) && state.peak.get(p.id) > (p.good.fragile ?? Infinity)) {
        groups.bruch.push(`${name} (${(state.peak.get(p.id) * 3.6).toFixed(0)} km/h)`);
      }
      if (up < 0.85) groups.kipp.push(name);
      else if (s.maxMoved > 0.15) groups.rutsch.push(`${name} ${Math.round(s.maxMoved * 100)} cm`);
      if (state.doorTouch.has(p.id) && up >= 0.85) groups.tuer.push(name);
    }
    const list = (a) => a.join(', ');
    if (groups.weg.length) out.push({ kind: 'bad', icon: '✕', text: 'Vom LKW gefallen', sub: list(groups.weg) });
    if (groups.bruch.length) out.push({ kind: 'bad', icon: '✕', text: `Es hat gescheppert (${groups.bruch.length})`, sub: `${list(groups.bruch)}. Glas mag keine Stöße – Lücke davor schließen oder Matte drunter.` });
    if (groups.kipp.length) out.push({ kind: 'bad', icon: '↯', text: `Umgekippt (${groups.kipp.length})`, sub: `${list(groups.kipp)}. Hohe, schmale Ladung niederzurren oder eng an Nachbarn stellen.` });
    if (groups.rutsch.length) out.push({ kind: 'warn', icon: '⇢', text: `Verrutscht (${groups.rutsch.length})`, sub: `${list(groups.rutsch)}. Tipp: Lücken schließen oder Antirutschmatte drunter (Reibwert 0,35 → 0,6).` });
    if (groups.tuer.length) out.push({ kind: 'warn', icon: '▯', text: `Gegen die Tür gedrückt (${groups.tuer.length})`, sub: `${list(groups.tuer)}. Türen gelten nicht als Ladungssicherung.` });
    if (cargo.pallets.length && !out.length) {
      out.push({ kind: 'good', icon: '✓', text: 'Alles an seinem Platz', sub: 'Nichts verrutscht, nichts kaputt. Die Kinder werden sich freuen!' });
    }
    return out;
  }

  return { start, tick, afterStep, get active() { return !!state; } };
}

export function centerOfGravity(cargo) {
  let m = 0, z = 0;
  for (const p of cargo.pallets) {
    const tr = p.body.translation();
    m += p.good.mass;
    z += p.good.mass * tr.z;
  }
  if (!m) return null;
  const cz = z / m;
  return { z: cz, rel: (cz + TRUCK.L / 2) / TRUCK.L, mass: m };
}

export const fmt = (n) => Math.round(n).toLocaleString('de-DE');
