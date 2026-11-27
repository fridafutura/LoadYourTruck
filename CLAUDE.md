# CLAUDE.md – LoadYourTruck

Spielzeug fürs Telefon: Die Spielerin ist **Wichtel** und hilft dem **Weihnachtsmann**, seinen LKW
mit Winter- und Weihnachtsware auf Europaletten zu beladen. Dann fährt er los, und ein Bericht zeigt,
ob alles heil angekommen ist. Zielgruppe: Kolleginnen der Auftraggeberin, auf dem Handy.

## Leitplanken (bewusst entschieden – nicht ohne Rückfrage ändern)

- **Kein Stress:** keine Punkte, keine Level, kein Countdown, kein Zeitdruck. Der Bericht ist freundlich.
- **Freies Beladen:** kein Wunschzettel, keine Aufträge, keine Pflichtware – der Wichtel lädt, was er will (entschieden 11/2026).
- **Bissl nerdig ist erwünscht:** Reibwerte, Matten, Gurte, g-Kräfte – sichtbar, aber freiwillig.
- **Fahrstil „Gemütlich“ ist Standard** (0,25 g / 0,3 g / 0,5 g). „Nach Norm“ (EN 12195-1: 0,5 / 0,5 / 0,8 g)
  ist die Nerd-Option. Wer lückenlos lädt, muss in „Gemütlich“ durchkommen.
- **Rollen:** Spielerin = Wichtel, Weihnachtsmann = freundlicher Chef, der kommentiert und lobt (nicht bei jeder Aktion).
- **Waren:** nur winter- oder weihnachtsbezogen, jede mit eigener 3D-Optik (`js/looks.js`), sichtbar unterscheidbar.
- **Musik/Töne:** nur gemeinfreie Melodien, live per WebAudio erzeugt (`js/audio.js`). Keine Aufnahmen, keine aktuellen Songs.
- **Vorbild stulle.app:** nur das Prinzip (Sandkasten mit Physik, Foto). Keinen Look, keine Texte, keine Assets übernehmen.
- **Werte sind Näherungen**, kein Ersatz für eine Ladungssicherungsberechnung – so steht es auch in der Hilfe.
- Oberfläche und Texte auf Deutsch, du-Form.

## Technik

- Statische Seite ohne Build: `index.html`, `css/style.css`, ES-Module in `js/`.
- Three.js 0.170 und Rapier 0.14 per Import-Map von jsDelivr (feste Versionen).
- `js/goods.js` Katalog · `js/looks.js` Optik · `js/scene.js` Szene/Kamera/Weihnachtsmann ·
  `js/cargo.js` Physik · `js/drive.js` Fahrt/Bericht · `js/audio.js` Ton · `js/main.js` Bedienung.
- Neue Ware: Eintrag in `GOODS` (goods.js) + Funktion in `LOOKS` (looks.js) + Icon in `ICONS`. Optik muss im
  Kollisionsquader bleiben (0,8 × 1,2 m, Höhe `h` ab Palettenoberkante).
- Veröffentlichung: Vercel, Framework „Other“, kein Build-Befehl. `.vercelignore` schließt `tests/` aus.

## Testen

`npm install` (lokale Bibliothekskopien), dann `npm test`. Playwright liefert die Dateien per `route()` aus,
kein Webserver nötig. Einzelszenarien: `node tests/smoke.mjs basic|tools|random|looks`.
Software-Rendering im Testbrowser ist langsam (~4 fps); Fahrten dauern dort entsprechend länger.
Vor dem Push Screenshots in `tests/out/` ansehen.
