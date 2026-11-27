# LoadYourTruck

Paletten mit Winter- und Weihnachtsware in einen LKW laden, losfahren und sehen, was passiert.
Ein Spielzeug für das Telefon, angelehnt an das Prinzip „ausprobieren statt Punkte sammeln“:
Es gibt keine Level. Die Fahrt selbst ist der Test.

## Spielprinzip

- **Laden:** Ware aus der Leiste nach oben in den Laderaum ziehen (oder antippen: nächster freier Platz).
  Auf eine andere Palette ziehen stapelt sie.
- **Palette antippen:** drehen, Antirutschmatte, Spanngurte, entfernen.
- **Losfahren:** Anfahren (0,5 g nach hinten), Links- und Rechtskurve (je 0,5 g seitlich),
  Vollbremsung (0,8 g nach vorn). Das sind die Prüfwerte der EN 12195-1.
- **Abfahrtsbericht:** Bruch, umgekippt, verrutscht, gegen die Tür gedrückt, überstapelt, überladen,
  Schwerpunkt. Danach: Foto teilen oder zurück an die Rampe und verbessern.

## Ware

| Ware | kg | Höhe | Besonderheit |
|---|---|---|---|
| Christbaumkugeln | 190 | 1,35 m | Glas, nicht überstapelbar |
| Nordmanntannen | 420 | 2,05 m | kippt gern, nicht überstapelbar |
| Streusalz | 1.025 | 0,95 m | schwer, verträgt 1.100 kg Auflast |
| Lebkuchen | 330 | 1,50 m | verträgt 400 kg |
| Glühwein | 760 | 1,15 m | Glas, verträgt 500 kg |
| Lichterketten | 165 | 1,70 m | verträgt 200 kg |
| Holzschlitten | 230 | 1,00 m | nicht überstapelbar |
| Kerzen | 390 | 1,45 m | verträgt 300 kg |

Laderaum: Wechselbrücke ca. 7,30 × 2,46 × 2,65 m, 18 Europaletten-Stellplätze, 9.000 kg Nutzlast.

## Vereinfachungen (bewusst)

Alle Werte sind Näherungen, kein Ersatz für eine Ladungssicherungsberechnung:
Reibbeiwerte μ 0,35 (Palette auf Siebdruckboden) und 0,6 (Matte), Gurte als pauschale Anpresskraft
(2 Gurte ≈ 13 kN), Bruch ab einer Aufprallgeschwindigkeit (Kugeln 0,5 m/s, Glühwein 0,8 m/s),
Schwerpunktbereich pauschal statt fahrzeugspezifischem Lastverteilungsplan.
Die Physik ist Rapier (starre Körper), Weichkörper gibt es nicht.

## Technik

Statische Seite ohne Build: `index.html`, ES-Module in `js/`, Three.js 0.170 und Rapier 0.14 per Import-Map von jsDelivr.
Jeder statische Webserver genügt (z. B. GitHub Pages).

```
js/goods.js   Warenkatalog und Symbole
js/scene.js   Laderaum, Licht, Schnee, Kamera, Palettenmodelle
js/cargo.js   Physik und Palettenverwaltung
js/drive.js   Probefahrt und Auswertung
js/main.js    Bedienung, Platzierung, Oberfläche
```

Test im Headless-Chromium (Playwright muss vorhanden sein, `npm install` für die lokalen Bibliothekskopien):

```
npm install
npm test
```
