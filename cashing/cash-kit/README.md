# Cash-Kit – wiederverwendbare Grundlage für Cashing-Videos

Dieses Paket enthält alles, was für die 3D-Szenen mit Cash gebaut wurde: Modell, Skelett, Materialien, Animationshelfer, die Schlafzimmerumgebung und eine fertige Beispielszene („Cash sitzt auf dem Bett und scrollt am Handy“). Damit muss für neue Videos nichts neu erstellt werden.

## Schnellstart

```bash
cd cashing/cash-kit
./setup.sh                                  # lädt three.js r170 + GSAP 3.14.2 nach lib/ (einmalig)
npx hyperframes render . -f 30 -o renders/vorschau.mp4   # rendert die Beispielszene (5 s, 1080×1920)
```

Einzelbilder zur Kontrolle (ohne komplettes Rendering):

```bash
NODE_PATH=$(npm root -g) PROJ_DIR=. node tools/shoot.cjs renders/test.png "0.5,3.0"
NODE_PATH=$(npm root -g) node tools/probe.cjs . 'JSON.stringify(window.__qa())'   # Kollisions-/Kontaktwerte
```

## Inhalt

| Pfad                                              | Was es ist                                                                                                                                                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/cash.glb`                                 | Cash: Modell mit Skelett (Armature), Skin-Gewichten und Materialnamen – das Laufzeit-Asset                                                                                                                        |
| `assets/cash.blend`                               | Dasselbe als Blender-Datei zum Weiterbearbeiten                                                                                                                                                                   |
| `blender/build_cash.py`                           | Erzeugt `cash.glb` + `cash.blend` komplett aus Code (Körper, Pullover mit Falten, Hose, Hände, Haare, Schuhe, Skelett)                                                                                            |
| `assets/bed.glb`, `blender/build_bed.py`          | Bett mit Stoffsimulation (Decke), Matratze, Kissen                                                                                                                                                                |
| `assets/<polyhaven-name>/`                        | CC0-Assets von Poly Haven (Boden, Wände, Leinen, Nachttisch, Lampe, Sessel, Tisch, Regal, Pflanze, Wecker, Bilderrahmen)                                                                                          |
| `js/engine.js`                                    | Renderer + Nachbearbeitung (Tone-Mapping, AO, Tiefenunschärfe, Bloom, Farbkorrektur, Vignette)                                                                                                                    |
| `js/cash.js`                                      | `loadCash()` lädt Cash mit allen Materialien; Pose-Helfer (siehe unten)                                                                                                                                           |
| `js/room.js`                                      | `buildBedroom(scene)` baut das komplette Schlafzimmer inkl. Licht, liefert Kollisionsboxen                                                                                                                        |
| `js/scene_bett_handy.js`                          | Beispielszene: Sitzen auf der Bettkante, Handy-Griff, Daumen-Wischen, zwei Kameras, Qualitätsprüfung                                                                                                              |
| `js/scene_handy_gewohnheit.js` + `index_003.html` | Video #003 komplett (59,6 s, ~20 Einstellungen): Handy halten/in den Schoß/aufs Bett legen und wieder aufnehmen, Hand auf dem Oberschenkel, Kopfhaltungen, Kamera-Liste, Untertitel, Tipp-Einblendungen, Endkarte |
| `js/screens.js`                                   | Handy-Bildschirme (ohne echte Logos): Feed, Startbildschirm mit Wackeln/Entfernen, Mitteilungen + Schalter, Chat, Sperrbildschirm mit Frage, App-Zoom                                                             |
| `produktionen/003-handy-gewohnheit/`              | Skript, Voiceover (mp3), Geräusch-Skript `audio/sfx.py`                                                                                                                                                           |
| `js/scene_overthinking.js` + `index_004.html`     | Video #004 „Overthinking“ (50,2 s, 25 Einstellungen): Chat mit Tastatur und Tippen/Löschen/Senden, Gedankenblasen, Gedankenschleifen, Fakten-/Vermutungs-Tafeln, Licht dimmt bei Sorgen                           |
| `js/screens4.js`, `js/fx4.js`, `js/words_004.js`  | Chat-Bildschirm mit Tastatur (Entf/Senden in Daumenreichweite); Billboards für Blasen/Tafeln, leuchtende Schleifen; Wortzeiten (VO um Faktor 1,05 beschleunigt)                                                   |
| `produktionen/004-overthinking/`                  | Skript, Voiceover (mp3, Rohfassung; im Video mit `rubberband=tempo=1.05:formant=preserved` beschleunigt)                                                                                                          |
| `js/scene_testbild.js`                            | Stehende Testpose für Modellprüfungen (drei Ansichten)                                                                                                                                                            |
| `tools/`                                          | `shoot.cjs` (Standbilder), `probe.cjs` (Werte aus der Szene auslesen), `ph_get.py` (Poly-Haven-Download)                                                                                                          |

## Pose- und Animationshelfer (`js/cash.js`)

- `resetPose(C)` – Ruhepose
- `rotW(C, bone, achseWelt, winkel)` – Knochen um eine Weltachse drehen
- `aim(C, bone, richtungWelt)` – Knochen in eine Richtung ausrichten
- `ik2(C, oben, unten, ziel, pol)` – Zwei-Knochen-IK (Arme, Beine)
- `orientHand(C, seite, fingerRichtung, handflächenNormale)` – Hand exakt ausrichten
- `setWorldQuat`, `boneWorld`, `handFrame`, `curlHand`, `bend`

In `scene_bett_handy.js` zusätzlich: `curlW` (Fingerbeugung um die anatomische Achse), Griff-Solver (Finger beugen sich Gelenk für Gelenk bis zum Kontakt, Daumen per Suche auf dem Display), `dentBed` (Decke/Matratze geben unter dem Körper nach), `restQ` (Füße flach auf dem Boden), Kollisionsprüfung der Kamera.

Knochennamen: `hips, spine, chest, neck, head`, je Seite (`.R` = Cash' rechte Seite, `.L`): `shoulder, upper_arm, forearm, hand, f{0-3}{0-2}` (Finger), `th{0-2}` (Daumen), `thigh, shin, foot, toe`.

## Neues Video aus Video #003 ableiten

`index_003.html` als Vorlage kopieren, in `js/scene_handy_gewohnheit.js` die Zeitlisten `RH` (Handmodi `HOLD`, `LAP`, `BED`, `LIFT`, `THIGH`), `HD` (Kopf/Oberkörper `PHONE`, `LAPP`, `UP`, `AWAY`, `BED`), `SHOTS` (Kameras), `TAPS`/`FLICKS` (Daumen) und `drawScreen()` anpassen. Daumen-Reichweite auf dem Display: u 0,3–0,7, v 0,25–0,5 – Bedienelemente dort platzieren. Wortzeiten kommen aus der ElevenLabs-Ausrichtung (`words_003.js`).

## Qualitätsregeln (gelten für alle Cashing-Videos)

Keine Durchdringungen (Hände/Beine/Decke/Möbel/Kamera), gehaltene Objekte liegen in der Hand, Füße mit Bodenkontakt, Decke verformt sich beim Sitzen. Vor jedem finalen Rendering mit `tools/probe.cjs` die Werte aus `window.__qa()` prüfen und Standbilder jeder Einstellung in voller Größe ansehen.

## Modell ändern

```bash
python -m venv bvenv && bvenv/bin/pip install bpy      # Blender als Python-Modul
bvenv/bin/python blender/build_cash.py -- assets/cash.glb
bvenv/bin/python blender/build_bed.py -- assets/bed.glb
```

Lizenzen: Poly-Haven-Assets sind CC0. three.js (MIT) und GSAP (GreenSock-Standardlizenz) werden von `setup.sh` aus npm geladen und nicht mitgeliefert.
