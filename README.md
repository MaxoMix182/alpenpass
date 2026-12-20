# Alpenpass

Ein 3D-Rallyespiel im Browser mit Alpenlandschaft, Passstraßen, Schotterwegen und einem frei erkundbaren Dorf.

Öffne **alpenpass.html** lokal in einem Browser mit WebGL. Die gebündelte Datei enthält die Spielassets und läuft offline. Wähle **Losfahren** oder klicke auf die Karte, um einen Startort festzulegen.

## Fahrzeuge

Öffne mit **V** die Garage. Drehe das Modell mit Maus, Touch oder den Pfeiltasten und bestätige mit **Fahrzeug übernehmen**. Der Rallye S1 bleibt auf losem Untergrund gut kontrollierbar. Der BMW M4 GT3 EVO hat mehr Grip auf Asphalt. Der Red Bull RB22 gewinnt mit zunehmendem Tempo Abtrieb und verliert abseits der Straße deutlich an Traktion.

## Rennen

Im **Rennkalender** startest du den Pass-Sprint, die Forst-Rallye oder den Klippen-Sprint. Nach dem Countdown fährst du gegen ein Geisterauto. Durchfahre die Kontrollpunkte in Reihenfolge, um ins Ziel zu kommen. Bestzeiten werden pro Strecke im Browser gespeichert. Während des Rennens bleibt die Strecke frei von zivilem Verkehr.

## Fahrhilfen und Fahrmanöver

- Zum Driften einlenken, die Leertaste kurz antippen und mit Gas und Gegenlenken den Winkel halten. Zum Stabilisieren Gas wegnehmen.
- **Z** oder **↶** gedrückt halten, um bis zu acht Sekunden zurückzuspulen. Das Fahrzeug springt zurück. Die Umgebung läuft weiter. Die aktuelle Punkteserie verfällt und bereits gefahrene Zeitabschnitte zählen erst nach Erreichen des bisherigen Zeitstands wieder.
- Bei einem Standard-Gamepad lenkst du mit dem linken Stick. RT und LT steuern Gas und Bremse, A zieht die Handbremse und Y spult zurück.
- Kombiniere Drifts, Sprünge, Tempo und sauberes Fahren für einen Multiplikator bis ×5. Nach vier Sekunden ohne neues Manöver werden die XP gespeichert. Ein harter Aufprall kostet die laufende Serie. Alle 5.000 XP steigst du ein Level auf. Level und Serienrekord findest du unter der Karte.

## Entdeckungen

Auf der Karte sind zehn Orte markiert. Fahre nah an einen Ort heran, um ihn zu entdecken. Entdeckte Orte werden golden und im Browser gespeichert. Wenn du alle zehn Orte entdeckst, erscheint eine Erfolgsmeldung.

Auf Handys erscheinen Touch-Tasten für Gas, Bremse, Lenkung und Handbremse. Die Auflösung und die Geländedetails passen sich an die Leistung des Geräts an.

| Taste | Funktion |
| --- | --- |
| WASD oder Pfeiltasten | Gas, Bremse, Rückwärtsgang und Lenkung |
| Leertaste | Handbremse |
| C | Cockpit- und Außenansicht wechseln |
| R | Auf die Straße zurücksetzen |
| V | Garage mit 3D-Vorschau öffnen |
| H | Bedienelemente für die Fotoansicht ein- oder ausblenden |
| M | Ton stummschalten |
| Esc | Zur Landschaftsansicht wechseln |

## Entwicklung

Baue die Offline-Datei nach Änderungen mit Node.js und einem installierten esbuild neu.

```sh
node build.cjs
```

Du kannst als erstes Argument auch den Pfad zur esbuild-Datei angeben.

## Assets

Herkunft und Lizenzbedingungen der eingebundenen Modelle, Texturen und Tonaufnahmen stehen in [alpen-assets.html](alpen-assets.html). Für die Assets gelten die dort angegebenen jeweiligen Bedingungen.
