# Alpenpass

Ein 3D-Rallyespiel im Browser mit Alpenlandschaft, Passstraßen, Schotterwegen und einem frei erkundbaren Dorf.

Öffne **alpenpass.html** lokal in einem Browser mit WebGL. Die gebündelte Datei enthält die Spielassets und läuft offline. Wähle **Losfahren** oder klicke auf die Karte, um einen Startort festzulegen.

| Taste | Funktion |
| --- | --- |
| WASD oder Pfeiltasten | Gas, Bremse, Rückwärtsgang und Lenkung |
| Leertaste | Handbremse |
| C | Cockpit- und Außenansicht wechseln |
| R | Auf die Straße zurücksetzen |
| M | Ton stummschalten |
| Esc | Zur Landschaftsansicht wechseln |

## Entwicklung

Der Quellcode liegt in `index.html`, `terrain.css`, `terrain.js`, `scenery.js`, `drive.js` und `sound.js`. Baue die Offline-Datei nach Änderungen mit Node.js und einem installierten esbuild neu.

```sh
node build.cjs
```

Du kannst als erstes Argument auch den Pfad zur esbuild-Datei angeben.

## Assets

Herkunft und Lizenzbedingungen der eingebundenen Modelle, Texturen und Tonaufnahmen stehen in [alpen-assets.html](alpen-assets.html). Für die Assets gelten die dort angegebenen jeweiligen Bedingungen.
