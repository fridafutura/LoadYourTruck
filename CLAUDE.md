# CLAUDE.md – LoadYourTruck

Spielzeug fürs Telefon: Die Spielerin ist **Wichtel** und hilft dem **Weihnachtsmann**, seinen LKW
mit Winter- und Weihnachtsware auf Europaletten zu beladen. Dann fährt er los, und ein Bericht zeigt,
ob alles heil angekommen ist. Zielgruppe: Kolleginnen der Auftraggeberin, auf dem Handy.

> **Testbranch `claude/gabelstapler-auslieferung`:** Hier ist die *Lieferrunde* Standard (Experiment, 11/2026):
> Ware kommt per Gabelstapler einzeln (Vorschau + 1 Parkplatz, „dalassen“ wenn nichts passt), jedes Teil gehört
> einer Familie im Dorf; nach der Fahrt Haus für Haus ★/☹ (`js/delivery.js`). Mit `?frei` in der Adresse gibt es
> den alten Sandkasten. Ob das in den Hauptstand kommt, entscheidet die Auftraggeberin nach dem Test.

## Leitplanken (bewusst entschieden – nicht ohne Rückfrage ändern)

- **Standard = Sandkasten:** keine Punkte, keine Level, kein Countdown, kein Zeitdruck, freies Beladen ohne
  Pflichtware. Der Bericht ist freundlich. (entschieden 11/2026)
- **Zusatzmodus „Wettladen“** (`js/race.js`, entschieden 11/2026, Idee der Tochter der Auftraggeberin):
  zu zweit abwechselnd am selben Handy, beide laden denselben Auftrag: 14 Paletten (3 Stapel-Paare, die
  sicher halten) + 3 Sondergüter. Ohne Stapeln passt es nicht (19 > 18 Stellplätze), mit Stapeln schon (16).
  Siegerehrung an der Rampe: Weihnachtsmann reißt dem Sieger-Wichtel den Arm hoch (zieht ihn hoch, er zappelt),
  der andere Wichtel klatscht. Namensschilder über den Wichteln. Wertung = Ladezeit + Strafsekunden (kaputt +15 s, gerutscht/an der Tür +3 s).
  Countdown und Stoppuhr gibt es nur hier.
- **Spielerisch statt Physikkurs:** Matte und Gurte sind Werkzeuge, aber **keine** Physik-Erklärungen in der
  Oberfläche (keine Reibwerte, g-Kräfte, Schwerpunkt, Normen). Tipps kurz und augenzwinkernd (entschieden 11/2026).
- **Echte Fahrt:** Der LKW fährt sichtbar durch eine Winterlandschaft (Kamera folgt), Strecke in `js/route.js`:
  Anfahren 0,25 g, Kurven 0,3 g, Rentier-Bremsung 0,5 g. Kräfte auf die Ladung kommen aus der Bewegung.
  Wer lückenlos lädt, muss heil ankommen. Es gibt nur diesen einen Fahrstil.
- **Rollen:** Spielerin = Wichtel, Weihnachtsmann = freundlicher Chef, der kommentiert und lobt (nicht bei jeder Aktion).
  Beim Laden steht er an der Rampe, bei der Fahrt sitzt er am Steuer. Das Rentier heißt nicht „Rudolph“ (geschützte Figur).
- **Look: Kenney-Stil** (entschieden 11/2026): Modelle aus Kenneys „Holiday Kit“ und „Car Kit“ (CC0) in `models/`,
  heller Wintertag, Kenney-Farbwelt (Lavendelweiß, Violettgrau, Rot #e04f3f, Grün #3f8f6a, Gelb #f7c04a), Schrift Fredoka.
  Eigene Modelle (Weihnachtsmann, Laderaum, manche Waren) im selben Stil: kräftige Farben, grob facettiert.
  Verworfen: Aquarell/Bilderbuch und Retro-Werbung mit Glühen/Filmkorn.
- **Purzeln nur beim Fahren:** Beim Laden sind Paletten eingefroren (kinematisch), nichts kippt oder schubst.
  Stapel rasten mittig ein, 3 cm Abstand zur Tür. Erst `cargo.unfreeze()` beim Losfahren schaltet die Physik scharf.
- **Crash-Show:** Kaputtes sieht man – Scherben, Spritzer, Staub, „PENG“, fliegende Geschenke (`js/crash.js`).
  Beim ersten Knall Zeitlupe mit Schnitt auf die Unfallstelle, danach direkt der kurze Bericht.
  **Keine Wiederholung** nach der Fahrt (entschieden 11/2026: wurde nicht verstanden).
- **Waren:** nur winter- oder weihnachtsbezogen, jede mit eigener 3D-Optik (`js/looks.js`), sichtbar unterscheidbar.
  Dazu 3 **Sondergüter ohne Palette** (`base: 'none'`): Schneemann (Schneesockel, kippt nie – Rotation gesperrt –, bricht nur bei hartem Aufprall), Riesen-Zuckerstange
  (2,4 m), Rentierschlitten (Kufen, μ 0,12). Breite ≤ 0,8 m, damit sie in eine Palettenreihe passen.
  Nicht stapelbar – weder darauf noch darunter. Beim Ziehen färbt sich der Schatten orange, wenn die
  Unterlage die Last nicht trägt (`dims(good)` liefert Grundfläche und Höhe jeder Ware).
- **Musik/Töne:** nur gemeinfreie Melodien, live per WebAudio erzeugt (`js/audio.js`). Keine Aufnahmen, keine aktuellen Songs.
- **Vorbild stulle.app:** nur das Prinzip (Sandkasten mit Physik, Foto). Keinen Look, keine Texte, keine Assets übernehmen.
- Oberfläche und Texte auf Deutsch, du-Form.

## Technik

- Statische Seite ohne Build: `index.html`, `css/style.css`, ES-Module in `js/`, Modelle in `models/` (GLB).
- `js/assets.js` lädt alle Kenney-Modelle vor dem Szenenaufbau (`model(key)` klont, `meshOf(key)` für Instancing).
  Neues Modell: GLB aus dem Kenney-Paket nach `models/…` kopieren und in `LIST` eintragen.
  Fahrerhaus = Kenney „delivery-flat“ ohne Ladefläche; Scheiben über Transparenz in `models/car/Textures/colormap.png`.
- Three.js 0.170 und Rapier 0.14 per Import-Map von jsDelivr (feste Versionen).
- `js/goods.js` Katalog · `js/looks.js` Optik der Waren · `js/truck.js` LKW (Laderaum, Fahrerhaus, Räder) ·
  `js/santa.js` Weihnachtsmann & Rentier · `js/world.js` Landschaft · `js/route.js` Fahrstrecke ·
  `js/scene.js` Szene/Licht/Kamera · `js/crash.js` Bruch-Effekte · `js/race.js` Wettladen · `js/delivery.js` Lieferrunde (Testbranch) · `js/cargo.js` Physik · `js/drive.js` Fahrt/Bericht · `js/audio.js` Ton ·
  `js/main.js` Bedienung.
- Die Physik rechnet im LKW-System; alles, was mitfährt, hängt an `truck.root`. Beim Laden steht der LKW
  unbewegt an der Rampe (Welt = LKW-Koordinaten).
- Neue Ware: Eintrag in `GOODS` (goods.js) + Funktion in `LOOKS` (looks.js) + Icon in `ICONS`. Optik muss im
  Kollisionsquader bleiben (0,8 × 1,2 m, Höhe `h` ab Palettenoberkante).
- Veröffentlichung: Vercel, Framework „Other“, kein Build-Befehl. `.vercelignore` schließt `tests/` aus.

## Testen

`npm install` (lokale Bibliothekskopien), dann `npm test`. Playwright liefert die Dateien per `route()` aus,
kein Webserver nötig. Einzelszenarien: `node tests/smoke.mjs basic|tools|random|looks|crash|race|regress|delivery` (`looks` macht auch Bilder während der Fahrt).
Software-Rendering im Testbrowser ist langsam (~4 fps); Fahrten dauern dort entsprechend länger.
Vor dem Push Screenshots in `tests/out/` ansehen.
