// Musik und Geräusche, komplett mit WebAudio erzeugt – keine Aufnahmen, keine Lizenzfragen.
// Melodie: „Jingle Bells“ (James Lord Pierpont, 1857, gemeinfrei).

let ctx = null, master, musicGain, sfxGain, noiseBuf;
let musicOn = true;
let timer = 0, nextTime = 0, step = 0, loop = 0;

const BPM = 168;
const BEAT = 60 / BPM;
const N = { A2: 45, B2: 47, C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, C6: 84 };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// [Note, Schläge] je Takt; dazu Akkordgrundton je Takt
const VERSE = [
  [['G4', 1], ['E5', 1], ['D5', 1], ['C5', 1]], [['G4', 3], ['G4', 0.5], ['G4', 0.5]],
  [['G4', 1], ['E5', 1], ['D5', 1], ['C5', 1]], [['A4', 4]],
  [['A4', 1], ['F5', 1], ['E5', 1], ['D5', 1]], [['B4', 4]],
  [['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1]], [['E5', 4]],
  [['G4', 1], ['E5', 1], ['D5', 1], ['C5', 1]], [['G4', 4]],
  [['G4', 1], ['E5', 1], ['D5', 1], ['C5', 1]], [['A4', 3], ['A4', 1]],
  [['A4', 1], ['F5', 1], ['E5', 1], ['D5', 1]], [['G5', 1], ['G5', 1], ['G5', 1], ['G5', 1]],
  [['A5', 1], ['G5', 1], ['F5', 1], ['D5', 1]], [['C5', 2], ['G5', 2]],
];
const VERSE_CH = ['C3', 'C3', 'C3', 'F3', 'F3', 'G3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'F3', 'G3', 'G3', 'C3'];
const CHORUS = [
  [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['E5', 1], ['E5', 2]],
  [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]], [['E5', 4]],
  [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5]], [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]],
  [['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1]], [['D5', 2], ['G5', 2]],
  [['E5', 1], ['E5', 1], ['E5', 2]], [['E5', 1], ['E5', 1], ['E5', 2]],
  [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]], [['E5', 4]],
  [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5]], [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]],
  [['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1]], [['C5', 4]],
];
const CHORUS_CH = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'D3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3'];
const SONG = [...VERSE.map((b, i) => ({ notes: b, root: VERSE_CH[i] })), ...CHORUS.map((b, i) => ({ notes: b, root: CHORUS_CH[i] }))];

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// Glocke/Spieluhr: Grundton plus unharmonische Obertöne, schnell abklingend
function bell(freq, t, dur, vol, out, box = false) {
  const partials = box ? [[1, 1], [2, 0.25], [3, 0.08]] : [[1, 1], [2.76, 0.35], [5.4, 0.12], [2, 0.2]];
  for (const [r, a] of partials) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * r;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * a, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (r === 1 ? 1 : 0.5));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
function tone(freq, t, dur, vol, out, type = 'triangle') {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(t, dur, vol, out, { type = 'highpass', freq = 6000, q = 1 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}
function jingle(t, vol, out) {
  // Schlittenglöckchen: ein paar hohe Glöckchen plus Rasseln
  for (let i = 0; i < 3; i++) bell(2400 + Math.random() * 1600, t + i * 0.012, 0.18, vol * 0.25, out, true);
  noise(t, 0.12, vol * 0.5, out, { freq: 7000 });
}

// --- Musik ----------------------------------------------------------------
function schedule() {
  while (nextTime < ctx.currentTime + 0.25) {
    const bar = SONG[step % SONG.length];
    const t0 = nextTime;
    const box = loop % 2 === 1; // jede zweite Runde als Spieluhr
    let b = 0;
    for (const [n, len] of bar.notes) {
      bell(hz(N[n]) * (box ? 2 : 1), t0 + b * BEAT, Math.max(0.4, len * BEAT * 1.3), 0.11, musicGain, box);
      b += len;
    }
    const r = hz(N[bar.root]);
    tone(r, t0, BEAT * 1.6, 0.09, musicGain);
    tone(r * 1.5, t0 + 2 * BEAT, BEAT * 1.6, 0.07, musicGain);
    for (let k = 1; k < 4; k += 2) jingle(t0 + k * BEAT, 0.12, musicGain);
    nextTime += 4 * BEAT;
    step++;
    if (step % SONG.length === 0) loop++;
  }
}

export const audio = {
  // muss aus einer Nutzergeste heraus aufgerufen werden
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (musicOn && !timer) this.startMusic();
  },
  get musicOn() { return musicOn; },
  setMusic(on) {
    musicOn = on;
    if (!ctx) return;
    if (on) this.startMusic(); else this.stopMusic();
  },
  startMusic() {
    if (!ensure() || timer) return;
    nextTime = ctx.currentTime + 0.1;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
    timer = setInterval(schedule, 80);
    schedule();
  },
  stopMusic() {
    if (!ctx) return;
    clearInterval(timer); timer = 0;
    musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  },
  // während der Fahrt leiser
  duck(on) {
    if (!ctx) return;
    musicGain.gain.setTargetAtTime(on ? 0.35 : (timer ? 1 : 0), ctx.currentTime, 0.4);
  },

  // --- Geräusche ---
  thud(mass = 300) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const f = 140 - Math.min(80, mass / 15);
    tone(f, t, 0.18, 0.5, sfxGain, 'sine');
    noise(t, 0.08, 0.25, sfxGain, { type: 'lowpass', freq: 600 });
  },
  pick() {
    if (!ctx) return;
    bell(hz(N.C6), ctx.currentTime, 0.25, 0.06, sfxGain, true);
  },
  glass() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.35, 0.5, sfxGain, { freq: 3500 });
    for (let i = 0; i < 9; i++) bell(2500 + Math.random() * 4000, t + Math.random() * 0.25, 0.3, 0.12, sfxGain, true);
  },
  bump() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(70, t, 0.3, 0.6, sfxGain, 'sine');
    noise(t, 0.2, 0.4, sfxGain, { type: 'lowpass', freq: 400 });
  },
  brake() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 1.2, 0.18, sfxGain, { type: 'bandpass', freq: 2600, q: 8 });
  },
  hoho() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // „Ho ho ho“ als drei tiefe, gesummte Silben
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(150, t + i * 0.28);
      o.frequency.exponentialRampToValueAtTime(105, t + i * 0.28 + 0.22);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.28);
      g.gain.exponentialRampToValueAtTime(0.22, t + i * 0.28 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.28 + 0.24);
      o.connect(f).connect(g).connect(sfxGain);
      o.start(t + i * 0.28); o.stop(t + i * 0.28 + 0.3);
    }
  },
  // Countdown: kurzes Glöckchen, beim „Los!“ höher und mit Schellen
  tick(go) {
    if (!ctx) return;
    const t = ctx.currentTime;
    bell(hz(go ? N.C6 : N.G5), t, go ? 0.9 : 0.35, 0.18, sfxGain);
    if (go) jingle(t, 0.4, sfxGain);
  },
  fanfare() {
    if (!ctx) return;
    const t = ctx.currentTime;
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => bell(hz(N[n]), t + i * 0.12, 0.9, 0.16, sfxGain));
    for (let i = 0; i < 6; i++) jingle(t + 0.5 + i * 0.09, 0.3, sfxGain);
  },
  ohno() {
    if (!ctx) return;
    const t = ctx.currentTime;
    ['G4', 'E5', 'C5'].reverse().forEach((n, i) => bell(hz(N[n]) / 2, t + i * 0.22, 0.6, 0.14, sfxGain, true));
  },
  // Motor während der Fahrt
  engine(level) {
    if (!ctx) return;
    if (!this._eng) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(f).connect(g).connect(sfxGain); o.start();
      this._eng = { o, g };
    }
    this._eng.o.frequency.setTargetAtTime(38 + level * 30, ctx.currentTime, 0.2);
    this._eng.g.gain.setTargetAtTime(level > 0 ? 0.12 + level * 0.1 : 0, ctx.currentTime, 0.2);
  },
  sleigh() {
    if (!ctx) return;
    jingle(ctx.currentTime, 0.35, sfxGain);
  },
};
