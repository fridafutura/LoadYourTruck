# LoadYourTruck

Du bist Wichtel: Heiligabend naht, der Weihnachtsmann fährt dieses Jahr Truck, und du hilfst ihm, Paletten mit Winter- und
Weihnachtsware zu laden – dann losfahren und sehen, ob alles heil am Nordpol ankommt.
Ein Spielzeug fürs Telefon: keine Punkte, keine Level, kein Zeitdruck. Die Fahrt selbst ist der Test.

## Spielprinzip

- **Laden:** Ware aus der Leiste nach oben in den Laderaum ziehen (oder antippen: nächster freier Platz).
  Paletten rasten an Wänden und Nachbarn ein. Auf eine andere Palette ziehen stapelt sie.
- **Palette antippen:** drehen, Matte drunter (auf Wunsch gleich für alle), festzurren, raus.
- **Losfahren:** Der Weihnachtsmann steigt ein und fährt los – die Kamera folgt dem LKW über eine verschneite
  Landstraße, durch zwei Kurven am Tannenwald bis ins Dorf, wo ein Rentier über die Straße läuft.
- **Bericht:** wie viele Paletten heil angekommen sind, was gescheppert hat, umgekippt oder gerutscht ist.
  Danach: Foto teilen oder zurück an die Rampe und besser laden.
- **Sondergüter ohne Palette:** Schneemann (kippelig), Riesen-Zuckerstange (2,4 m), Rentierschlitten (rutscht).
- **Wettladen (zu zweit):** Beide laden nacheinander am selben Handy dieselbe Ware. Es gewinnt, wer schneller
  lädt – aber jede kaputte Palette kostet 15 Strafsekunden, jede gerutschte 3. Es ist mehr Ware als Bodenplatz,
  also muss gestapelt werden. Zum Schluss reißt der Weihnachtsmann dem Sieger-Wichtel den Arm hoch.
- **Musik:** „Jingle Bells“ (1857, gemeinfrei) als Glocken und Spieluhr, dazu Geräusche – alles live per
  WebAudio erzeugt, ohne Audiodateien. Abschaltbar mit ♪.

## Ware

| Ware | kg | Höhe | Besonderheit |
|---|---|---|---|
| Geschenke | 140 | 1,60 m | leicht, verträgt 150 kg |
| Christbaumkugeln (Gitterbox) | 190 | 1,35 m | Glas, nicht überstapelbar |
| Nordmanntannen | 420 | 2,05 m | kippt gern, nicht überstapelbar |
| Streusalz (Säcke) | 1.025 | 0,95 m | sehr schwer, verträgt 1.100 kg |
| Lebkuchendosen | 330 | 1,50 m | verträgt 400 kg |
| Glühwein (Kisten) | 760 | 1,15 m | Glas, verträgt 500 kg |
| Lichterketten | 165 | 1,70 m | verträgt 200 kg, leuchtet |
| Holzschlitten | 230 | 1,00 m | nicht überstapelbar |
| Stumpenkerzen | 390 | 1,20 m | verträgt 300 kg |
| Heu für die Rentiere | 480 | 1,05 m | verträgt 600 kg |

Laderaum: Wechselbrücke ca. 7,30 × 2,46 × 2,65 m, 18 Europaletten-Stellplätze, 9.000 kg Nutzlast.

## Veröffentlichen (Vercel)

Statische Seite ohne Build. In Vercel das Repository importieren, Framework „Other“, kein Build-Befehl,
Ausgabeverzeichnis = Projektwurzel. `.vercelignore` lässt die Tests weg.

## Vereinfachungen (bewusst)

Alle Werte sind Näherungen, kein Ersatz für eine Ladungssicherungsberechnung. Intern:
Fahrt mit 0,25 g Anfahren, 0,3 g Kurve, 0,5 g Bremsen; Reibbeiwerte μ 0,35 (Palette) und 0,6 (Matte), Gurte als pauschale Anpresskraft
(2 Gurte ≈ 13 kN), Bruch ab einer Aufprallgeschwindigkeit (Kugeln 0,5 m/s, Glühwein 0,8 m/s),
Schwerpunktbereich pauschal statt fahrzeugspezifischem Lastverteilungsplan.
Die Physik ist Rapier (starre Körper), Weichkörper gibt es nicht.

## Grafik

3D-Modelle: [Kenney](https://kenney.nl) – „Holiday Kit“ und „Car Kit“, Lizenz CC0 (siehe `models/LICENSE-*.txt`).
Weihnachtsmann, Laderaum und ein Teil der Waren sind eigene Modelle im selben Stil.

## Technik

Statische Seite ohne Build: `index.html`, ES-Module in `js/`, Three.js 0.170 und Rapier 0.14 per Import-Map von jsDelivr.
Jeder statische Webserver genügt (z. B. GitHub Pages).

```
js/assets.js  lädt die Kenney-Modelle
js/goods.js   Warenkatalog und Symbole
js/looks.js   3D-Optik je Ware
js/audio.js   Musik und Geräusche (WebAudio)
js/truck.js   LKW: Laderaum, Fahrerhaus, Räder, Türen
js/santa.js   Weihnachtsmann und Rentier
js/world.js   Landschaft entlang der Strecke
js/route.js   Fahrstrecke und Kräfte
js/scene.js   Szene, Licht, Schnee, Kamera, Paletten
js/cargo.js   Physik und Palettenverwaltung
js/drive.js   Probefahrt und Auswertung
js/crash.js   Bruch-Effekte, Zeitlupe-Daten
js/race.js    Wettladen zu zweit
js/main.js    Bedienung, Platzierung, Oberfläche, Aufzeichnung/Wiederholung
```

Test im Headless-Chromium (Playwright muss vorhanden sein, `npm install` für die lokalen Bibliothekskopien):

```
npm install
npm test
```
