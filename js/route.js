// Die Fahrstrecke: Anfahren, Linkskurve, Rechtskurve, Rentier → Bremsen, Stillstand.
// Vorab in 1/60-s-Schritten durchgerechnet. Aus Geschwindigkeit und Krümmung ergeben sich
// die Kräfte auf die Ladung – was man sieht, ist was die Paletten spüren.
// Vorn = -z (Kurswinkel 0), Linkskurve = Kurswinkel wächst.

const G = 9.81;
export const DT = 1 / 60;

// Stärke der Manöver (in g): ruhige, aber spürbare Fahrt.
const K = { accel: 0.25, side: 0.3, brake: 0.5, vmax: 9 };

// Sanfter Übergang 0 → 1
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function buildRoute() {
  const segs = [
    { name: 'Türen zu', say: 'Türen zu – ho ho ho!', kind: 'wait', dur: 1.2 },
    { name: 'Anfahren', say: 'Auf geht’s zum Nordpol!', kind: 'accel', sfx: 'go' },
    { name: 'Geradeaus', say: 'Was für ein schöner Winterabend …', kind: 'cruise', dur: 1.2 },
    { name: 'Linkskurve', say: 'Huiii, Kurve am Tannenwald!', kind: 'turn', dir: 1, angle: 0.95 },
    { name: 'Rechtskurve', say: '… und wieder zurück!', kind: 'turn', dir: -1, angle: 0.95 },
    { name: 'Geradeaus', say: 'Gleich sind wir im Dorf.', kind: 'cruise', dur: 1.0 },
    { name: 'Rentier!', say: 'Ein Rentier! Festhalten!', kind: 'brake', sfx: 'brake', reindeer: true },
    { name: 'Stillstand', say: 'Puh … mal nachsehen, ob alles heil ist.', kind: 'wait', dur: 1.8 },
  ];
  const samples = [];
  let x = 0, z = 0, th = 0, v = 0, s = 0;
  const vmax = K.vmax;
  segs.forEach((seg, si) => {
    let t = 0, a = 0, kappa = 0, turned = 0;
    const aPeak = { accel: K.accel, brake: K.brake }[seg.kind] * G;
    const kPeak = seg.kind === 'turn' ? (K.side * G) / (vmax * vmax) : 0;
    const RAMP = 0.45;
    seg.start = samples.length;
    for (let guard = 0; guard < 2000; guard++) {
      if (seg.kind === 'wait' || seg.kind === 'cruise') {
        if (t >= seg.dur) break;
        a = 0;
      } else if (seg.kind === 'accel') {
        if (v >= vmax - 1e-3) break;
        // sanft hoch, gegen Ende sanft runter
        const rest = vmax - v;
        a = aPeak * Math.min(ease(t / RAMP), Math.min(1, rest / (aPeak * RAMP * 0.5) + 0.05));
      } else if (seg.kind === 'brake') {
        if (v <= 1e-3) { v = 0; break; }
        a = -aPeak * Math.min(ease(t / 0.25), Math.min(1, v / (aPeak * 0.15) + 0.1));
      } else if (seg.kind === 'turn') {
        // Krümmung ein-, halten, ausblenden – bis der Winkel erreicht ist
        const rampAngle = kPeak * vmax * RAMP * 0.5;
        const remaining = seg.angle - turned;
        if (remaining <= 1e-3) break;
        const kIn = ease(t / RAMP);
        const kOut = Math.min(1, remaining / rampAngle + 0.08);
        kappa = seg.dir * kPeak * Math.min(kIn, kOut);
      }
      v = Math.max(0, Math.min(vmax, v + a * DT));
      const dth = v * kappa * DT;
      th += dth;
      turned += Math.abs(dth);
      x += -Math.sin(th) * v * DT;
      z += -Math.cos(th) * v * DT;
      s += v * DT;
      samples.push({
        x, z, th, v, s, seg: si,
        // Kraft auf die Ladung im LKW-System (in m/s²): Beschleunigen drückt nach hinten (+z),
        // Linkskurve drückt nach rechts (+x)
        ax: v * v * kappa,
        az: a,
      });
      t += DT;
    }
  });
  return { segs, samples };
}
