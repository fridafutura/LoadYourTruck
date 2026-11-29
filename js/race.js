// Wettladen zu zweit am selben Handy: Beide laden nacheinander dieselbe Ware.
// Gewertet wird Ladezeit + Strafsekunden für das, was bei der Fahrt passiert.
// Zusätzlicher Modus – der gemütliche Sandkasten bleibt Standard.
import { GOODS_BY_ID } from './goods.js';

export const PENALTY = { kaputt: 15, rutsch: 3, tuer: 3 }; // Sekunden
const PAYLOAD = 9000;

// Auftrag: 10 Paletten – schnell geladen, aber mit Zerbrechlichem und einem Stapel-Paar,
// das man stapeln kann (nicht muss: es ist genug Bodenplatz).
const ORDER_SIZE = 10;
function makeOrder() {
  const pool = ['geschenke', 'kugeln', 'tannen', 'salz', 'lebkuchen', 'gluehwein', 'lichter', 'schlitten', 'kerzen', 'heu'];
  const weights = { geschenke: 3, kugeln: 2, tannen: 2, salz: 1.2, lebkuchen: 2, gluehwein: 1.5, lichter: 2, schlitten: 2, kerzen: 2, heu: 1.5 };
  const pick = () => {
    const sum = pool.reduce((a, g) => a + weights[g], 0);
    let r = Math.random() * sum;
    for (const g of pool) { r -= weights[g]; if (r <= 0) return g; }
    return pool[0];
  };
  const stacks = [['salz', 'schlitten'], ['heu', 'schlitten'], ['heu', 'heu'], ['kerzen', 'schlitten'], ['gluehwein', 'schlitten'], ['salz', 'salz']];
  for (let tries = 0; tries < 200; tries++) {
    const chosen = [stacks[Math.floor(Math.random() * stacks.length)]];
    const list = [...chosen[0]];
    while (list.length < ORDER_SIZE) list.push(pick());
    const mass = list.reduce((a, g) => a + GOODS_BY_ID[g].mass, 0);
    if (mass > PAYLOAD) continue;
    // mindestens etwas Zerbrechliches, damit Sorgfalt zählt
    if (!list.includes('kugeln') && !list.includes('gluehwein')) continue;
    const order = {};
    for (const g of list) order[g] = (order[g] || 0) + 1;
    // das mögliche Stapel-Paar (nur für Tests, nicht angezeigt)
    Object.defineProperty(order, 'stacks', { value: chosen, enumerable: false });
    return order;
  }
  return { geschenke: 3, lebkuchen: 2, kugeln: 2, lichter: 2, schlitten: 1 };
}

const fmtTime = (s) => {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0').replace('.', ',')}`;
};

export function createRace(env) {
  // env: { cargo, onReset(), say(msg), audio, refreshTray(), app }
  const st = { active: false, phase: 'off', names: ['Wichtel 1', 'Wichtel 2'], turn: 0, order: null, results: [], t0: 0, elapsed: 0 };
  const hudEl = document.querySelector('.race-hud');
  const setupDlg = document.querySelector('dialog.race-setup');
  const turnDlg = document.querySelector('dialog.race-turn');
  const endDlg = document.querySelector('dialog.race-end');
  const countEl = document.querySelector('.countdown');

  function remaining(goodId) {
    if (!st.active) return Infinity;
    const used = env.cargo.pallets.filter((p) => p.good.id === goodId).length;
    return (st.order[goodId] || 0) - used;
  }
  const totalLeft = () => Object.keys(st.order).reduce((a, g) => a + Math.max(0, remaining(g)), 0);

  function showHud() {
    hudEl.hidden = !st.active || !['countdown', 'loading'].includes(st.phase);
  }

  function countdown(then) {
    st.phase = 'countdown';
    showHud();
    const steps = ['3', '2', '1', 'Los!'];
    let i = 0;
    countEl.hidden = false;
    const next = () => {
      if (i >= steps.length) { countEl.hidden = true; then(); return; }
      countEl.textContent = steps[i];
      countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
      env.audio.tick?.(i === steps.length - 1);
      i++;
      setTimeout(next, 650);
    };
    next();
  }

  function startTurn() {
    env.onReset();
    st.elapsed = 0;
    env.refreshTray();
    countdown(() => {
      st.phase = 'loading';
      st.t0 = performance.now();
      showHud();
    });
  }

  const api = {
    get active() { return st.active; },
    get phase() { return st.phase; },
    get order() { return st.order; },
    remaining,
    totalLeft,
    // darf diese Ware gerade in den LKW?
    allow(goodId) {
      if (!st.active) return true;
      if (st.phase !== 'loading') return false;
      return remaining(goodId) > 0;
    },
    open() {
      setupDlg.querySelector('[name=p1]').value = st.names[0];
      setupDlg.querySelector('[name=p2]').value = st.names[1];
      setupDlg.showModal();
    },
    begin() {
      st.names = [setupDlg.querySelector('[name=p1]').value.trim() || 'Wichtel 1', setupDlg.querySelector('[name=p2]').value.trim() || 'Wichtel 2'];
      setupDlg.close();
      st.active = true;
      st.order = makeOrder();
      st.results = [];
      st.turn = 0;
      env.app.classList.add('racing');
      startTurn();
    },
    // „Fertig“ gedrückt: Uhr anhalten, die Fahrt beginnt
    stopClock() {
      st.elapsed = (performance.now() - st.t0) / 1000;
      st.phase = 'driving';
      showHud();
      return st.elapsed;
    },
    tick(now) {
      if (!st.active || hudEl.hidden) return;
      const t = st.phase === 'loading' ? (now - st.t0) / 1000 : 0;
      hudEl.querySelector('.who').textContent = st.names[st.turn];
      hudEl.querySelector('.time').textContent = fmtTime(t);
      hudEl.querySelector('.left').textContent = `noch ${totalLeft()} Paletten`;
    },
    // nach Fahrt und Crash-Show: Ergebnis dieses Durchgangs
    afterDrive(rep) {
      const c = rep.counts;
      const pen = c.kaputt * PENALTY.kaputt + c.rutsch * PENALTY.rutsch + c.tuer * PENALTY.tuer;
      const r = { name: st.names[st.turn], time: st.elapsed, pen, total: st.elapsed + pen, counts: c, ok: rep.ok, n: rep.total };
      st.results.push(r);
      st.phase = 'turn-result';
      const last = st.turn === 1;
      turnDlg.querySelector('.title').textContent = r.pen ? `${r.name}: ${rep.ok} von ${rep.total} heil` : `${r.name}: alles heil! 🎉`;
      turnDlg.querySelector('.lines').innerHTML = `
        <div><span>⏱ Ladezeit</span><b>${fmtTime(r.time)}</b></div>
        ${c.kaputt ? `<div><span>💥 ${c.kaputt} kaputt × ${PENALTY.kaputt} s</span><b>+${c.kaputt * PENALTY.kaputt} s</b></div>` : ''}
        ${c.rutsch ? `<div><span>🛷 ${c.rutsch} gerutscht × ${PENALTY.rutsch} s</span><b>+${c.rutsch * PENALTY.rutsch} s</b></div>` : ''}
        ${c.tuer ? `<div><span>🚪 ${c.tuer} an der Tür × ${PENALTY.tuer} s</span><b>+${c.tuer * PENALTY.tuer} s</b></div>` : ''}
        <div class="sum"><span>Gesamt</span><b>${fmtTime(r.total)}</b></div>`;
      turnDlg.querySelector('[data-act="next"]').textContent = last ? 'Zur Siegerehrung 🏆' : `Handy an ${st.names[1]} geben ➜`;
      turnDlg.showModal();
    },
    next() {
      turnDlg.close();
      if (st.turn === 0) {
        st.turn = 1;
        // kurzer Übergabe-Hinweis, damit Wichtel 2 nicht überrumpelt wird
        env.onReset();
        env.say(`${st.names[1]}, du bist dran! Gleiche Ware, gleiche Chance.`);
        setTimeout(startTurn, 1400);
        st.phase = 'handover';
        return;
      }
      // Siegerehrung
      const [a, b] = st.results;
      const winner = a.total === b.total ? null : a.total < b.total ? a : b;
      endDlg.querySelector('.title').textContent = winner ? `🏆 ${winner.name} gewinnt!` : '🤝 Unentschieden!';
      const diff = Math.abs(a.total - b.total);
      endDlg.querySelector('.summary').textContent = winner ? `Mit ${diff.toFixed(1).replace('.', ',')} Sekunden Vorsprung. Ho ho ho!` : 'Ganz genau gleich schnell – das schafft nicht jeder Wichtel.';
      endDlg.querySelector('.table').innerHTML = st.results.map((r) => `
        <div class="${r === winner ? 'win' : ''}"><span class="n">${r.name}</span><span>${fmtTime(r.time)}</span><span>+${r.pen} s</span><b>${fmtTime(r.total)}</b></div>`).join('');
      env.audio.fanfare?.();
      endDlg.showModal();
      st.phase = 'end';
    },
    rematch() {
      endDlg.close();
      st.order = makeOrder();
      st.results = [];
      st.names.reverse(); // die andere fängt an
      st.turn = 0;
      startTurn();
    },
    quit() {
      endDlg.close();
      turnDlg.close();
      setupDlg.close();
      st.active = false;
      st.phase = 'off';
      countEl.hidden = true;
      env.app.classList.remove('racing');
      showHud();
      env.onReset();
      env.refreshTray();
    },
  };
  return api;
}

