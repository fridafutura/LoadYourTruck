// Warenkatalog: Winter- und Weihnachtsstückgut auf Europaletten.
// Gewichte und Höhen sind plausible Näherungswerte, keine Herstellerangaben.
// mass = Gesamtgewicht inkl. Palette (kg), h = Höhe der Ladung über der Palette (m).
// stackable: darf etwas obendrauf? maxTop: zulässige Auflast (kg).
// fragile: Bruchgrenze als Geschwindigkeitsänderung beim Aufprall in m/s (null = unzerbrechlich).
// look: welches 3D-Modell (js/looks.js).

export const PALLET = { w: 0.8, l: 1.2, h: 0.144, mass: 25 };

const ICONS = {
  kugel: `<circle cx="24" cy="29" r="13"/><rect x="20" y="11" width="8" height="5" rx="1"/><path d="M24 11c0-4 4-5 4-2" fill="none" stroke-width="2.5"/>`,
  tanne: `<path d="M24 4 37 21h-6l9 14H8l9-14h-6z"/><rect x="21" y="35" width="6" height="8" rx="1"/>`,
  salz: `<path d="M14 10c3 2 17 2 20 0l3 6c-2 9-2 17 0 26-6 2-20 2-26 0 2-9 2-17 0-26z"/>`,
  dose: `<ellipse cx="24" cy="14" rx="15" ry="5"/><path d="M9 16v18c0 3 7 6 15 6s15-3 15-6V16c-2 3-8 5-15 5S11 19 9 16z"/>`,
  flasche: `<path d="M20 4h8v9c0 2 6 5 6 11v18c0 1-1 2-2 2H16c-1 0-2-1-2-2V24c0-6 6-9 6-11z"/>`,
  lichter: `<path d="M4 14c10 8 30 8 40 0" fill="none" stroke-width="2.5"/><path d="M12 19c-3 5-3 11 0 14 3-3 3-9 0-14zm12 2c-3 5-3 11 0 14 3-3 3-9 0-14zm12-2c-3 5-3 11 0 14 3-3 3-9 0-14z"/>`,
  schlitten: `<rect x="10" y="16" width="26" height="6" rx="2"/><path d="M14 22v10m18-10v10" fill="none" stroke-width="3"/><path d="M5 34h31c5 0 7-3 7-7" fill="none" stroke-width="3.5"/>`,
  kerze: `<rect x="17" y="20" width="14" height="24" rx="2"/><path d="M24 4c4 5 5 8 3 11-1 2-5 2-6 0-2-3-1-6 3-11z"/>`,
  geschenk: `<rect x="8" y="20" width="32" height="22" rx="2"/><rect x="6" y="14" width="36" height="8" rx="2"/><path d="M24 14c-4-8-12-8-10-2 1 2 6 2 10 2 4 0 9 0 10-2 2-6-6-6-10 2z"/>`,
  schneemann: `<circle cx="24" cy="33" r="11"/><circle cx="24" cy="15" r="7.5"/><rect x="18" y="3" width="12" height="5" rx="1"/>`,
  zuckerstange: `<path d="M30 44V16c0-6-4-10-9-10s-9 4-9 9" fill="none" stroke-width="7"/>`,
  heu: `<rect x="6" y="14" width="36" height="24" rx="5"/><path d="M16 14v24m16-24v24" fill="none" stroke-width="3" class="cut"/>`,
};

export function iconSVG(name, color = 'currentColor') {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" fill="${color}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="0">${ICONS[name]}</svg>`;
}

export const GOODS = [
  { id: 'geschenke', name: 'Geschenke', short: 'Geschenke', icon: 'geschenk', color: '#c8323f', look: 'gifts',
    h: 1.6, mass: 140, stackable: true, maxTop: 150, fragile: null,
    note: 'Leicht und bunt. Verträgt nur wenig obendrauf.' },
  { id: 'kugeln', name: 'Christbaumkugeln', short: 'Kugeln', icon: 'kugel', color: '#b3263a', look: 'baubles',
    h: 1.35, mass: 190, stackable: false, maxTop: 0, fragile: 0.5,
    note: 'Glas in der Gitterbox. Nichts obendrauf, keine harten Stöße.' },
  { id: 'tannen', name: 'Nordmanntannen', short: 'Tannen', icon: 'tanne', color: '#2f6b3f', look: 'trees',
    h: 2.05, mass: 420, stackable: false, maxTop: 0, fragile: null,
    note: 'Hoch und schmal: kippt gern.' },
  { id: 'salz', name: 'Streusalz', short: 'Salz', icon: 'salz', color: '#dfe6ee', look: 'sacks',
    h: 0.95, mass: 1025, stackable: true, maxTop: 1100, fragile: null,
    note: 'Säcke, sehr schwer. Gehört nach unten und nach vorn.' },
  { id: 'lebkuchen', name: 'Lebkuchendosen', short: 'Lebkuchen', icon: 'dose', color: '#a8322d', look: 'tins',
    h: 1.5, mass: 330, stackable: true, maxTop: 400, fragile: null,
    note: 'Blechdosen. Verträgt eine leichte Palette obendrauf.' },
  { id: 'gluehwein', name: 'Glühwein', short: 'Glühwein', icon: 'flasche', color: '#5b1f3c', look: 'crates',
    h: 1.15, mass: 760, stackable: true, maxTop: 500, fragile: 0.8,
    note: 'Flaschen in Kisten. Schwer und zerbrechlich.' },
  { id: 'lichter', name: 'Lichterketten', short: 'Lichter', icon: 'lichter', color: '#e8c55a', look: 'lights',
    h: 1.7, mass: 165, stackable: true, maxTop: 200, fragile: null,
    note: 'Leicht, aber hoch. Leuchtet schon zur Probe.' },
  { id: 'schlitten', name: 'Holzschlitten', short: 'Schlitten', icon: 'schlitten', color: '#b98a52', look: 'sleds',
    h: 1.0, mass: 230, stackable: false, maxTop: 0, fragile: null,
    note: 'Sperrig gestapelt. Nicht überstapelbar.' },
  { id: 'kerzen', name: 'Stumpenkerzen', short: 'Kerzen', icon: 'kerze', color: '#f3ead6', look: 'candles',
    h: 1.2, mass: 390, stackable: true, maxTop: 300, fragile: null,
    note: 'Natürlich nicht angezündet!' },
  { id: 'heu', name: 'Heu für die Rentiere', short: 'Heu', icon: 'heu', color: '#d9b45a', look: 'hay',
    h: 1.05, mass: 480, stackable: true, maxTop: 600, fragile: null,
    note: 'Proviant für die Rentiere. Gut stapelbar.' },
];

// Sondergüter ohne Palette: eigene Maße (w × l Grundfläche, h Gesamthöhe), eigene Kollisionsform.
// Sie stehen direkt auf dem Boden, nichts darf darauf, und sie selbst nicht auf etwas anderes.
GOODS.push(
  { id: 'schneemann', name: 'Großer Schneemann', short: 'Schneemann', icon: 'schneemann', color: '#5b8fd9', look: 'snowman',
    base: 'none', shape: 'snowman', w: 0.8, l: 0.8, h: 1.75, mass: 140, stackable: false, maxTop: 0, fragile: 1.6,
    note: 'Ohne Palette, auf einem Schneesockel. Kippt nicht – aber ein harter Rumms zerbricht ihn.' },
  { id: 'zuckerstange', name: 'Riesen-Zuckerstange', short: 'Zuckerstange', icon: 'zuckerstange', color: '#e04f3f', look: 'candycane',
    base: 'none', shape: 'box', w: 0.42, l: 2.4, h: 0.5, mass: 70, stackable: false, maxTop: 0, fragile: 1.2,
    note: 'Ohne Palette, 2,4 m lang – braucht einen langen Platz.' },
  { id: 'rentierschlitten', name: 'Rentierschlitten', short: 'Rentierschlitten', icon: 'schlitten', color: '#3f8f6a', look: 'bigsled',
    base: 'none', shape: 'box', w: 0.78, l: 2.0, h: 0.95, mass: 260, mu: 0.12, stackable: false, maxTop: 0, fragile: null,
    note: 'Ohne Palette, auf Kufen – rutscht leicht!' },
);

// Grundfläche und Gesamthöhe einer Ware (Palettenware: Palette + Ladung)
export function dims(g) {
  const none = g.base === 'none';
  return { w: g.w ?? PALLET.w, l: g.l ?? PALLET.l, H: none ? g.h : PALLET.h + g.h, pallet: !none };
}

export const GOODS_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));
