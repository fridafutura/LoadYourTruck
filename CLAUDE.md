# CLAUDE.md – LoadYourTruck

Spielzeug fürs Telefon: Die Spielerin ist **Wichtel** und hilft dem **Weihnachtsmann**, seinen LKW
mit Winter- und Weihnachtsware auf Europaletten zu beladen. Dann fährt er los, und ein Bericht zeigt,
ob alles heil angekommen ist. Zielgruppe: Kolleginnen der Auftraggeberin, auf dem Handy.

## Leitplanken (bewusst entschieden – nicht ohne Rückfrage ändern)

- **Kein Stress:** keine Punkte, keine Level, kein Countdown, kein Zeitdruck. Der Bericht ist freundlich.
- **Freies Beladen:** kein Wunschzettel, keine Aufträge, keine Pflichtware – der Wichtel lädt, was er will (entschieden 11/2026).
- **Spielerisch statt Physikkurs:** Matte und Gurte sind Werkzeuge, aber **keine** Physik-Erklärungen in der
  Oberfläche (keine Reibwerte, g-Kräfte, Schwerpunkt, Normen). Tipps kurz und augenzwinkernd (entschieden 11/2026).
- **Echte Fahrt:** Der LKW fährt sichtbar durch eine Winterlandschaft (Kamera folgt), Strecke in `js/route.js`:
  Anfahren 0,25 g, Kurven 0,3 g, Rentier-Bremsung 0,5 g. Kräfte auf die Ladung kommen aus der Bewegung.
  Wer lückenlos lädt, muss heil ankommen. Es gibt nur diesen einen Fahrstil.
- **Rollen:** Spielerin = Wichtel, Weihnachtsmann = freundlicher Chef, der kommentiert und lobt (nicht bei jeder Aktion).
  Beim Laden steht er an der Rampe, bei der Fahrt sitzt er am Steuer. Das Rentier hat keine rote Nase (kein Rudolph).
- **Waren:** nur winter- oder weihnachtsbezogen, jede mit eigener 3D-Optik (`js/looks.js`), sichtbar unterscheidbar.
- **Musik/Töne:** nur gemeinfreie Melodien, live per WebAudio erzeugt (`js/audio.js`). Keine Aufnahmen, keine aktuellen Songs.
- **Vorbild stulle.app:** nur das Prinzip (Sandkasten mit Physik, Foto). Keinen Look, keine Texte, keine Assets übernehmen.
- Oberfläche und Texte auf Deutsch, du-Form.

## Technik

- Statische Seite ohne Build: `index.html`, `css/style.css`, ES-Module in `js/`.
- Three.js 0.170 und Rapier 0.14 per Import-Map von jsDelivr (feste Versionen).
- `js/goods.js` Katalog · `js/looks.js` Optik der Waren · `js/truck.js` LKW (Laderaum, Fahrerhaus, Räder) ·
  `js/santa.js` Weihnachtsmann & Rentier · `js/world.js` Landschaft · `js/route.js` Fahrstrecke ·
  `js/scene.js` Szene/Licht/Kamera · `js/cargo.js` Physik · `js/drive.js` Fahrt/Bericht · `js/audio.js` Ton ·
  `js/main.js` Bedienung.
- Die Physik rechnet im LKW-System; alles, was mitfährt, hängt an `truck.root`. Beim Laden steht der LKW
  unbewegt an der Rampe (Welt = LKW-Koordinaten).
- Neue Ware: Eintrag in `GOODS` (goods.js) + Funktion in `LOOKS` (looks.js) + Icon in `ICONS`. Optik muss im
  Kollisionsquader bleiben (0,8 × 1,2 m, Höhe `h` ab Palettenoberkante).
- Veröffentlichung: Vercel, Framework „Other“, kein Build-Befehl. `.vercelignore` schließt `tests/` aus.

## Testen

`npm install` (lokale Bibliothekskopien), dann `npm test`. Playwright liefert die Dateien per `route()` aus,
kein Webserver nötig. Einzelszenarien: `node tests/smoke.mjs basic|tools|random|looks` (`looks` macht auch Bilder während der Fahrt).
Software-Rendering im Testbrowser ist langsam (~4 fps); Fahrten dauern dort entsprechend länger.
Vor dem Push Screenshots in `tests/out/` ansehen.
