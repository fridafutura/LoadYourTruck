// Lädt die App in Chromium, Dateien kommen per route() aus dem Repo / node_modules.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = process.env.OUT || path.join(ROOT, 'tests', 'out');
fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

await page.route('**/*', async (route) => {
  const u = new URL(route.request().url());
  let file = null;
  if (u.host === 'lyt.test') file = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
  else if (u.host === 'cdn.jsdelivr.net') {
    const m = u.pathname.match(/^\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.*)$/);
    if (m) file = path.join(ROOT, 'node_modules', m[1], m[2]);
  }
  if (file && fs.existsSync(file)) {
    return route.fulfill({ status: 200, body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/octet-stream' });
  }
  return route.fulfill({ status: 404, body: 'nf ' + u.href });
});

const mode = process.argv[2] || 'basic';
await page.goto(mode === 'delivery' ? 'http://lyt.test/' : 'http://lyt.test/?frei');
await page.waitForFunction(() => window.__lyt, null, { timeout: 30000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/s1-help.png` });
await page.click('dialog.help button.primary');

if (mode === 'basic') {
  // Antippen in der Leiste
  for (const id of ['salz', 'salz', 'salz', 'gluehwein', 'kugeln', 'tannen']) {
    await page.click(`.card[data-good="${id}"]`);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/s2-loaded.png` });
  // Ziehen aus der Leiste auf eine Salzpalette (Stapeln)
  const card = await page.locator('.card[data-good="lebkuchen"]').boundingBox();
  const target = await page.evaluate(() => {
    const p = window.__lyt.cargo.pallets[0];
    const v = p.mesh.position.clone(); v.y += 1.1;
    return null;
  });
  await page.mouse.move(card.x + 30, card.y + 20);
  await page.mouse.down();
  await page.mouse.move(card.x + 30, card.y - 30, { steps: 4 });
  await page.mouse.move(195, 330, { steps: 10 });
  await page.screenshot({ path: `${OUT}/s3-drag.png` });
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/s4-dropped.png` });
  const state = await page.evaluate(() => window.__lyt.cargo.snapshot());
  console.log(JSON.stringify(state));
  await page.click('.go');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/s5-driving.png` });
  await page.waitForSelector('dialog.report[open]', { timeout: 480000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/s6-report.png` });
  console.log(await page.locator('.incidents').innerText());
  await page.click('[data-act="photo"]');
  await page.waitForSelector('dialog.photo[open]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/s7-photo.png` });
}
if (mode === 'random') {
  await page.click('[data-act="random"]');
  await page.waitForTimeout(2500);
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  await page.click('.go');
  await page.waitForTimeout(1500);
  console.log('Fahrt läuft:', await page.evaluate(() => window.__lyt.drive.active), 'toast:', await page.locator('.toast').innerText());
  console.log('fps (Software-Rendering):', fps, 'Paletten:', await page.evaluate(() => window.__lyt.cargo.pallets.length));
  await page.screenshot({ path: `${OUT}/r1.png` });
  await page.waitForSelector('dialog.report[open]', { timeout: 480000 });
  await page.screenshot({ path: `${OUT}/r2.png` });
  console.log(await page.locator('.incidents').innerText());
}
if (mode === 'tools') {
  await page.click('.card[data-good="lebkuchen"]');
  await page.waitForTimeout(1200);
  await page.click('[data-act="new"]');
  await page.click('.card[data-good="lichter"]');
  await page.waitForTimeout(1200);
  // Palette im Bild antippen
  // Bildschirmposition der Palette berechnen
  const scr = await page.evaluate(() => {
    const p = window.__lyt.cargo.pallets[0];
    const v = p.mesh.position.clone(); v.y += 1.0;
    return window.__lyt.project(v);
  });
  await page.mouse.click(scr.x, scr.y);
  await page.waitForTimeout(300);
  console.log('selbar visible:', await page.locator('.selbar').isVisible(), await page.locator('.selname').innerText());
  await page.click('[data-tool="rotate"]');
  await page.click('[data-tool="matte"]');
  await page.click('[data-tool="strap"]');
  await page.waitForTimeout(1200);
  console.log(JSON.stringify(await page.evaluate(() => window.__lyt.cargo.snapshot())));
  await page.screenshot({ path: `${OUT}/t1.png` });
}
if (mode === 'looks') {
  const ids = ['geschenke', 'kugeln', 'tannen', 'salz', 'lebkuchen', 'gluehwein', 'lichter', 'schlitten', 'kerzen', 'heu'];
  await page.evaluate((ids) => ids.forEach((id) => window.__lyt.autoPlace(id)), ids);
  await page.waitForTimeout(2000);
  await page.mouse.click(5, 300);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/l1-rampe.png` });
  await page.click('[data-view="seite"]');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/l2-seite.png` });
  await page.click('.go');
  // Bilder an markanten Stellen der Fahrt (Index in 1/60 s)
  for (const [i, name] of [[200, 'l3a-anfahren'], [560, 'l3b-kurve'], [900, 'l3c-rentier'], [1060, 'l3d-stopp']]) {
    await page.waitForFunction((n) => window.__lyt.driveIndex >= n || document.querySelector('dialog.report[open]'), i, { timeout: 120000 });
    await page.screenshot({ path: `${OUT}/${name}.png` });
  }
  await page.waitForSelector('dialog.report[open]', { timeout: 480000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/l4-bericht.png` });
  console.log(await page.locator('.incidents').innerText());
}
if (mode === 'crash') {
  // Kugeln an der Stirnwand, dahinter Salz mit Lücke; Glühwein und Geschenke mit Abstand zur Wand
  const list = [
    { good: 'kugeln', x: -0.8, y: 0, z: -3.05, rot: 0 },
    { good: 'salz', x: -0.8, y: 0, z: -1.4, rot: 0 },
    { good: 'gluehwein', x: 0, y: 0, z: -2.55, rot: 0 },
    { good: 'geschenke', x: 0.8, y: 0, z: -2.5, rot: 0 },
    { good: 'tannen', x: 0.8, y: 0, z: -0.3, rot: 0 },
  ];
  await page.evaluate((l) => window.__lyt.cargo.restore(l), list);
  await page.waitForTimeout(1500);
  await page.click('.go');
  await page.waitForFunction(() => window.__lyt.slowmo, null, { timeout: 180000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/c1-zeitlupe.png` });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/c2-zeitlupe-spaeter.png` });
  await page.waitForSelector('dialog.report[open]', { timeout: 240000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/c4-bericht.png` });
  console.log(await page.locator('.incidents').innerText());
}
if (mode === 'race') {
  // Wettladen: zwei Durchgänge, der zweite absichtlich mit Lücken
  await page.click('[data-act="race"]');
  await page.fill('dialog.race-setup [name=p1]', 'Mia');
  await page.fill('dialog.race-setup [name=p2]', 'Mama');
  await page.screenshot({ path: `${OUT}/r0-setup.png` });
  await page.click('[data-act="race-begin"]');
  for (const [turn, gap] of [[1, 0], [2, 0.25]]) {
    await page.waitForFunction(() => window.__lyt.race.phase === 'loading', null, { timeout: 30000 });
    await page.screenshot({ path: `${OUT}/r${turn}-start.png` });
    await page.evaluate((gap) => {
      const L = window.__lyt;
      const order = L.race.order;
      const tops = (order.stacks || []).map(([, top]) => top);
      const floor = { ...order };
      for (const t of tops) floor[t]--;
      // erst der Boden …
      for (const [id, n] of Object.entries(floor)) for (let k = 0; k < n; k++) {
        L.autoPlace(id);
      }
      // Durchgang 2: hinterste Reihe etwas Richtung Tür geschoben (dort ist 10 cm Luft)
      if (gap) for (const p of L.cargo.pallets) { const t = p.body.translation(); if (t.z > 2.4) p.body.setTranslation({ x: t.x, y: t.y, z: t.z + 0.08 }, true); }
      // … dann die Stapel auf passende Unterlagen
      const used = new Set();
      for (const [base, top] of order.stacks || []) {
        const g = L.cargo.pallets.find((q) => q.good.id === base && !used.has(q.id) && q.body.translation().y < 0.3);
        if (!g) continue;
        used.add(g.id);
        const t = g.body.translation();
        L.cargo.add(top, { x: t.x, y: 0.144 + g.good.h + 0.03, z: t.z, rot: 0 });
      }
    }, gap);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/r${turn}-geladen.png` });
    console.log('turn', turn, 'left', await page.evaluate(() => window.__lyt.race.totalLeft()), await page.locator('.go').innerText());
    await page.click('.go');
    await page.waitForSelector('dialog.race-turn[open]', { timeout: 300000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/r${turn}-ergebnis.png` });
    console.log(await page.locator('dialog.race-turn').innerText());
    await page.click('dialog.race-turn [data-act="next"]');
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/r8-ehrung.png` });
  await page.waitForSelector('dialog.race-end[open]', { timeout: 30000 });
  await page.screenshot({ path: `${OUT}/r9-sieger.png` });
  console.log(await page.locator('dialog.race-end').innerText());
}
if (mode === 'regress') {
  // 1) Palette bündig bzw. 2 cm über der Türkante: Fahrt muss trotzdem starten
  // 2) Stapeln (auch leicht versetzt) darf beim Laden nichts verschieben
  const L = 7.3;
  await page.evaluate((L) => {
    const C = window.__lyt.cargo;
    C.restore([
      { good: 'salz', x: -0.8, y: 0, z: L / 2 - 0.6, rot: 0 },
      { good: 'heu', x: 0.8, y: 0, z: L / 2 - 0.58, rot: 0 },
      { good: 'heu', x: 0, y: 0, z: -3.05, rot: 0 },
    ]);
    // versetzt aufgesetzt: placement zentriert auf die Unterlage
    const pl = window.__lyt.placement(window.__goods.schlitten, 0.25, -2.9, 0, null);
    C.add('schlitten', { x: pl.x, y: pl.y + 0.002, z: pl.z, rot: 0 });
  }, L);
  const before = await page.evaluate(() => window.__lyt.cargo.snapshot());
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => window.__lyt.cargo.snapshot());
  const moved = before.map((b, i) => Math.hypot(b.x - after[i].x, b.y - after[i].y, b.z - after[i].z));
  console.log('Stapel mittig:', JSON.stringify(after[3]), 'max Bewegung beim Laden:', Math.max(...moved).toFixed(4));
  await page.click('.go');
  await page.waitForTimeout(1500);
  console.log('Fahrt gestartet:', await page.evaluate(() => window.__lyt.drive.active), 'Toast:', await page.locator('.toast').innerText());
}
if (mode === 'delivery') {
  // Lieferrunde: alles per Antippen laden, was der Stapler bringt; was nicht passt, parken/dalassen
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/d1-stapler.png` });
  for (let k = 0; k < 30; k++) {
    const cur = await page.evaluate(() => window.__lyt.delivery.current?.good);
    if (!cur) break;
    await page.waitForFunction(() => { const d = window.__lyt.delivery; return !d.current || d.allow(d.current.good); }, null, { timeout: 20000 });
    const before = await page.evaluate(() => window.__lyt.cargo.pallets.length);
    await page.click('.feed .cur');
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => window.__lyt.cargo.pallets.length);
    if (after === before) { await page.click('[data-act="leave"]'); await page.waitForTimeout(200); }
    if (k === 4) await page.screenshot({ path: `${OUT}/d2-laden.png` });
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/d3-geladen.png` });
  console.log('Knopf:', await page.locator('.go').innerText(), 'geladen:', await page.evaluate(() => window.__lyt.cargo.pallets.length), 'dagelassen:', await page.evaluate(() => window.__lyt.delivery.left.length));
  await page.click('.go');
  await page.waitForFunction(() => window.__lyt.world.markCount >= 2, null, { timeout: 600000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/d35-haus.png` });
  await page.waitForSelector('dialog.delivery-end[open]', { timeout: 600000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/d4-dorf.png` });
  console.log(await page.locator('dialog.delivery-end').innerText());
}
if (mode === 'eval') {
  // Szenario per Skript: argv[3] = JSON-Liste
  const list = JSON.parse(process.argv[3]);
  await page.evaluate((l) => { window.__dbg = 1; window.__lyt.cargo.restore(l); }, list);
  await page.waitForTimeout(2000);
  await page.click('.go');
  await page.waitForSelector('dialog.report[open]', { timeout: 480000 });
  console.log(await page.locator('.incidents').innerText());
  await page.screenshot({ path: `${OUT}/e1.png` });
}
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
await browser.close();
