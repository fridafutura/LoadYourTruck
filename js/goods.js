// Warenkatalog: Winter- und Weihnachtsstückgut auf Europaletten.
// Gewichte und Höhen sind plausible Näherungswerte, keine Herstellerangaben.
// mass = Gesamtgewicht inkl. Palette (kg), h = Höhe der Ladung über der Palette (m).
// stackable: darf etwas obendrauf? maxTop: zulässige Auflast (kg).
// fragile: Bruchgrenze als Geschwindigkeitsänderung beim Aufprall in m/s (null = unzerbrechlich).

export const PALLET = { w: 0.8, l: 1.2, h: 0.144, mass: 25 };

const ICONS = {
  kugel: `<circle cx="24" cy="29" r="13"/><rect x="20" y="11" width="8" height="5" rx="1"/><path d="M24 11c0-4 4-5 4-2" fill="none" stroke-width="2.5"/>`,
  tanne: `<path d="M24 4 37 21h-6l9 14H8l9-14h-6z"/><rect x="21" y="35" width="6" height="8" rx="1"/>`,
  salz: `<path d="M14 10c3 2 17 2 20 0l3 6c-2 9-2 17 0 26-6 2-20 2-26 0 2-9 2-17 0-26z"/><path d="M15 13c3 2 15 2 18 0" fill="none" stroke-width="2.5"/>`,
  lebkuchen: `<path d="M24 42 9 27c-6-6-2-17 7-17 4 0 6 2 8 5 2-3 4-5 8-5 9 0 13 11 7 17z"/><path d="M14 24c3 3 6 3 8 0m4 0c2 3 5 3 8 0" fill="none" stroke-width="2.5" class="cut"/>`,
  gluehwein: `<path d="M20 4h8v9c0 2 6 5 6 11v18c0 1-1 2-2 2H16c-1 0-2-1-2-2V24c0-6 6-9 6-11z"/><rect x="14" y="26" width="20" height="9" class="cut"/>`,
  lichter: `<path d="M4 14c10 8 30 8 40 0" fill="none" stroke-width="2.5"/><path d="M12 19c-3 5-3 11 0 14 3-3 3-9 0-14zm12 2c-3 5-3 11 0 14 3-3 3-9 0-14zm12-2c-3 5-3 11 0 14 3-3 3-9 0-14z"/>`,
  schlitten: `<rect x="10" y="16" width="26" height="6" rx="2"/><path d="M14 22v10m18-10v10" fill="none" stroke-width="3"/><path d="M5 34h31c5 0 7-3 7-7" fill="none" stroke-width="3.5"/>`,
  kerze: `<rect x="17" y="20" width="14" height="24" rx="2"/><path d="M24 4c4 5 5 8 3 11-1 2-5 2-6 0-2-3-1-6 3-11z"/>`,
};

export function iconSVG(name, color = 'currentColor') {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" fill="${color}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="0">${ICONS[name]}</svg>`;
}

export const GOODS = [
  { id: 'kugeln', name: 'Christbaumkugeln', short: 'Kugeln', icon: 'kugel', color: '#b3263a',
    h: 1.35, mass: 190, stackable: false, maxTop: 0, fragile: 0.5,
    note: 'Glas. Nichts obendrauf, keine harten Stöße.' },
  { id: 'tannen', name: 'Nordmanntannen', short: 'Tannen', icon: 'tanne', color: '#2f6b3f',
    h: 2.05, mass: 420, stackable: false, maxTop: 0, fragile: null, look: 'trees',
    note: 'Hoch und schmal: kippt gern.' },
  { id: 'salz', name: 'Streusalz', short: 'Salz', icon: 'salz', color: '#dfe6ee',
    h: 0.95, mass: 1025, stackable: true, maxTop: 1100, fragile: null,
    note: 'Schwer. Gehört nach unten und nach vorn.' },
  { id: 'lebkuchen', name: 'Lebkuchen', short: 'Lebkuchen', icon: 'lebkuchen', color: '#9a5a2c',
    h: 1.5, mass: 330, stackable: true, maxTop: 400, fragile: null,
    note: 'Kartons. Verträgt eine leichte Palette obendrauf.' },
  { id: 'gluehwein', name: 'Glühwein', short: 'Glühwein', icon: 'gluehwein', color: '#5b1f3c',
    h: 1.15, mass: 760, stackable: true, maxTop: 500, fragile: 0.8,
    note: 'Flaschen. Schwer und zerbrechlich.' },
  { id: 'lichter', name: 'Lichterketten', short: 'Lichter', icon: 'lichter', color: '#e8c55a',
    h: 1.7, mass: 165, stackable: true, maxTop: 200, fragile: null,
    note: 'Leicht, aber hoch.' },
  { id: 'schlitten', name: 'Holzschlitten', short: 'Schlitten', icon: 'schlitten', color: '#b98a52',
    h: 1.0, mass: 230, stackable: false, maxTop: 0, fragile: null,
    note: 'Sperrig. Nicht überstapelbar.' },
  { id: 'kerzen', name: 'Kerzen', short: 'Kerzen', icon: 'kerze', color: '#f3ead6',
    h: 1.45, mass: 390, stackable: true, maxTop: 300, fragile: null,
    note: 'Kartons, mittelschwer.' },
];

export const GOODS_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));
