# Treppe, Netz, Essen: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kuno kann im Hochhaus bis aufs Dach laufen, mit dem Fischerboot ein Netz auswerfen und im Haus am Tisch essen.

**Architecture:** Gebäude-Modelle liefern zusätzlich begehbare Flächen (`floors`) und optional höhenbegrenzte Wände; ein reines Modul `core/levels.js` rechnet daraus die Bodenhöhe, die Spielfigur bekommt `pl.y`. Netz und Essen sind je ein eigenes Modul, das nur von `main.js` geladen wird (kein Zyklus) und über Ereignisse mit Aufträgen spricht.

**Tech Stack:** Three.js r128 (globales `THREE`), Vite-Build, vitest, Playwright-Rundgang.

**Spec:** `docs/superpowers/specs/2026-12-19-treppe-netz-essen-design.md`

## Global Constraints

- Nur in `src/` arbeiten; erzeugte Wurzeldateien per `npm run build` mit committen. `legacy/` nie ändern.
- Vor jedem Commit `npm run check`. Gewollte Bildänderungen: Screenshots in `tests/output/aktuell/` ansehen, dann `npm run test:baseline`, Grund im Commit-Text.
- `serialize()` bleibt unverändert; `pl.y` wird nicht gespeichert.
- Spiel-Zufall nur über `Math.random()`, keine eigene Uhr.
- Neue Ereignisse oben in `core/events.js` dokumentieren und in `ORDER_EVENTS` aufnehmen, wenn ein Auftrag darauf hört.
- Keine `if(type==='hochhaus')`-Zweige in Systemen: Gebäude- und Fahrzeugdaten tragen die Angaben (`floors`, `essen`, `net`).
- Texte: Deutsch, kurz, ganze Sätze, keine Gedankenstriche, nach Textänderung `npm run voice` und `voice/texts.json` committen.
- Kommentare nie hinter Code, wenn in derselben Zeile noch eine Anweisung folgt.

## Review Focus

1. Nach dem Neuladen steht die Figur auf Höhe 0 an einer Stelle, wo oben ein Stockwerk war: sie muss auf dem Erdgeschoss stehen und frei laufen können (nicht in einer Treppe feststecken). Test in Task 1: `groundAt` mit `y=0` liefert den Erdgeschoss-Boden auch unter einem Treppenlauf, und Bewegung in den Lauf von der Seite wird verweigert.
2. Hochhaus wird gedreht gebaut (`o.r` = 1, 2, 3): Treppe und Flächen müssen mitdrehen. Test in Task 1: `groundAt` mit gedrehten Flächen.
3. Hochhaus abreißen, während die Figur oben steht: Figur fällt nicht ins Leere, sondern landet auf Höhe 0. Task 2 setzt `pl.y` auf den neuen Boden, Prüfung im Browser-Szenario.
4. Netz auswerfen, wo gar keine Fische sind oder nur geschützte: freundlicher Hinweis, Eimer unverändert. Test in Task 3.
5. Essen mit leerem Eimer: Brot, kein Fisch abgezogen, kein Fehler. Test in Task 4.

---

### Task 1: Begehbare Flächen und Bodenhöhe (`core/levels.js`)

**Files:**
- Create: `src/core/levels.js`
- Modify: `src/core/world-data.js` (Array `floors` je Feld neben `cols`, `setWorldArrays`, `toWorld` kennt Höhen `y0,y1` an Wänden)
- Modify: `src/core/world.js` (beim Bauen `mdl.floors` mit `o.r` und Feldmitte in Weltkoordinaten umrechnen, wie `cols`)
- Modify: `src/core/collision.js` (`resolve(p,rad)` überspringt Wände mit `y0/y1`, wenn `p.y` außerhalb liegt; ohne `p.y` gilt 0)
- Test: `tests/unit/levels.test.js`

**Interfaces:**
- Produces: Flächen-Format im Modell (lokal, Tür nach +z): `{x0,x1,z0,z1,y}` (Boden) oder `{x0,x1,z0,z1,y0,y1,ax:'z'}` (Rampe, Höhe linear von `y0` bei `z0` nach `y1` bei `z1`). Wand-Format erweitert: `['b',x0,x1,z0,z1,y0,y1]`.
- Produces: `floorToWorld(f, r, c)` in `world-data.js` (dreht Boden und Rampe; bei Drehung wird aus `ax:'z'` ggf. `ax:'x'`, Vorzeichen beachten).
- Produces: `groundAt(list, x, z, y, step=.55) -> number` in `levels.js`: höchste Fläche unter (x,z), deren Höhe `<= y+step`; ohne Treffer 0. Reine Funktion, testbar.
- Produces: `heightAt(x, z, y) -> number` (sucht im Feld unter x,z und Nachbarfeldern in `floors`), `canStep(x, z, y) -> boolean` (Ziel-Boden liegt innerhalb ±`step` von `y`).

- [ ] **Step 1: Test schreiben** `tests/unit/levels.test.js`:
  - Erdgeschoss `{y:0}` und Stockwerk `{y:3}` über demselben Bereich: `groundAt(list,0,0,0)===0`, `groundAt(list,0,0,3)===3`.
  - Rampe 0 bis 3 über z: in der Mitte bei `y=1.4` liefert `1.5`; bei `y=0` am oberen Ende (Höhe 3) liefert 0 (Rampe zu hoch, Boden darunter).
  - `floorToWorld` mit `r=1`: ein Punkt, der lokal auf der Rampe bei Höhe 1.5 liegt, liegt nach Drehung in Welt ebenfalls bei 1.5.
- [ ] **Step 2:** `npx vitest run tests/unit/levels.test.js`, erwartet FAIL (Modul fehlt).
- [ ] **Step 3:** `levels.js`, `floorToWorld`, Einbau in `world.js`/`world-data.js`/`collision.js` umsetzen. `levels.js` importiert nur `world-data.js` und `grid.js` (kein Zyklus, `npm run deps` prüft).
- [ ] **Step 4:** `npm test`, erwartet PASS.
- [ ] **Step 5:** Commit "Gebäude können begehbare Stockwerke haben".

### Task 2: Hochhaus mit Treppen und Dach, Figur mit Höhe

**Files:**
- Modify: `src/content/buildings/hochhaus.js` (Modell neu: Erdgeschoss aus `shell`, darüber `N=3` Stockwerke je 3 hoch in einer Schleife, Dach bei 12 mit Brüstung, Treppenläufe abwechselnd linke Wand vorn nach hinten, rechte Wand hinten nach vorn, Breite 0.85; Deckenlöcher über dem ankommenden Lauf; Geländer als höhenbegrenzte Wände an Lochkanten; höhenbegrenzte Wand vor der Türlücke ab Höhe 2.8; Außenseite `facadeMat`, Innenseite helle Wandfarbe; Möbel aus den Treppenstreifen nehmen; Rückgabe `{g, cols, floors}`)
- Modify: `src/core/state.js` (`pl` bekommt `y:0`)
- Modify: `src/systems/player.js` (`updateWalk`: nach `resolve` mit `p.y=pl.y` neuen Boden per `heightAt`; Schritt verweigern, wenn `!canStep`; `pl.y` weich nachführen; Kamera `1.55+pl.y`)
- Modify: `src/ui/modes.js` und überall, wo die Figur gesetzt wird (Aussteigen, Reise, Welt laden): `pl.y=0`
- Modify: `src/core/events.js` (Ereignis `'dach'` dokumentieren), `src/content/orders/index.js` (Auftrag `{ id:'hochhaus-dach', text:'Steig aufs Dach vom Hochhaus.', tip:'Lauf mit dem Männchen ins Hochhaus und die Treppe hoch.', on:'dach', taler:4 }`, `'dach'` in `ORDER_EVENTS`)
- Modify: `tests/e2e/scenarios.mjs` (neues Szenario `hochhaus`: Hochhaus bauen, Figur hineinsetzen, mit Tasten die Läufe hochgehen, Schnappschuss im 1. Stock und auf dem Dach; `fp` enthält `pl.y`) und `src/debug.js`, falls `pl.y` dort fehlt

**Interfaces:**
- Consumes: Flächen- und Wand-Format, `heightAt`, `canStep` aus Task 1.
- Produces: Ereignis `'dach'` ohne Daten, gemeldet beim Erreichen von `pl.y>=11.5`, einmal pro Aufstieg (erneut erst nach `pl.y<1`). Beim ersten Mal pro Spielstart Hinweis "Wow, bist du hoch oben!".

- [ ] **Step 1:** Szenario `hochhaus` in `scenarios.mjs` schreiben; Erwartung im Szenario: nach dem Aufstieg `pl.y` zwischen 11.5 und 12.5, Figur innerhalb des Hochhaus-Felds.
- [ ] **Step 2:** `npm run build && node tests/e2e/run.mjs dist:aktuell`, erwartet Fehler im Szenario `hochhaus` (Figur bleibt auf 0).
- [ ] **Step 3:** Modell, `pl.y`, Laufen, Ereignis, Auftrag umsetzen.
- [ ] **Step 4:** Szenario läuft durch; Screenshots `tests/output/aktuell/` ansehen (Treppe sichtbar, kein Durchblick nach draußen durch Innenwände, Dach mit Brüstung). Abriss-Fall prüfen: im Szenario Hochhaus abreißen, während die Figur oben steht, danach `pl.y===0`.
- [ ] **Step 5:** `npm run voice`, `npm run check`; Referenz für `bauen` und `hochhaus` mit `npm run test:baseline` übernehmen (Hochhaus sieht anders aus). Commit "Hochhaus: Treppen bis aufs Dach" mit Begründung der neuen Referenz.

### Task 3: Netz am Fischerboot (`systems/net.js`)

**Files:**
- Create: `src/systems/net.js` (nur von `src/main.js` importiert)
- Create: `src/systems/net-catch.js` (reine Logik, testbar)
- Modify: `src/content/vehicles/boot.js` (`net: true`, Kommentar)
- Modify: `src/index.html` (Knopf `#btnNet` neben `#btnFish`, Netz-Symbol, Text `#netTxt` "Netz"), `src/styles.css` falls nötig
- Modify: `src/systems/player.js` (`#btnNet` sichtbar, wenn `ITEMS[car.type].net`), `src/ui/modes.js` (beim Aussteigen verstecken)
- Modify: `src/core/events.js` (`'netz'` mit `{ fische }`), `src/content/orders/index.js` (`{ id:'netz', text:'Wirf das Netz aus.', tip:'Steig ins Fischerboot und tippe auf Netz.', on:'netz', taler:4 }`, `'netz'` in `ORDER_EVENTS`)
- Test: `tests/unit/net-catch.test.js`

**Interfaces:**
- Produces: `pickNetCatch(candidates, rnd=Math.random) -> { types: string[], prot: string|null }` in `net-catch.js`. `candidates`: Liste von Arten-IDs in Reichweite (aus `fishes` plus `pickFish(sea,true)` wie beim Angeln). Nimmt 2 bis 3 nicht geschützte (`isProtected`), `prot` = erste geschützte Art oder `null`.
- Consumes: `fishes`, `removeFish`, `splash`, `okF` aus `systems/fish.js`; `pickFish`, `FISH` aus `content/fish.js`; `recordCatch` aus `catch-book.js` (meldet `fang:geaendert` je Fisch); `putInBucket`; `isBoat`-Logik wie in `fishing.js`.
- Ablauf: Tippen stoppt das Boot, Netz (flache grüne Scheibe mit Gitter) wächst 0.6 s neben dem Boot, liegt 2.5 s, wird 1 s eingeholt; dann Fische in Eimer und Fangbuch, Hinweis "Drei Fische im Netz! Ab in den Eimer!" bzw. "Zwei Fische im Netz! Ab in den Eimer!"; bei `prot` zusätzlich einmal "Ein Hai! Der schlüpft durchs Netz." (Name aus `FISH[prot].label`); ohne Fische "Das Netz ist leer. Fahr weiter raus aufs Wasser." Danach 20 s Trocknen: Knopf halbtransparent, Tippen sagt "Das Netz muss erst trocknen.". Während Angeln läuft, ist das Netz gesperrt und umgekehrt.

- [ ] **Step 1:** Test: `pickNetCatch(['barsch','hai','hecht','karpfen'], ()=>0.9)` liefert 2 oder 3 Arten ohne `'hai'`, `prot==='hai'`; `pickNetCatch([])` liefert `types:[]`; nur geschützte Arten liefert `types:[]`, `prot` gesetzt. (Arten-IDs aus `src/content/fish/` nehmen.)
- [ ] **Step 2:** `npx vitest run tests/unit/net-catch.test.js`, erwartet FAIL.
- [ ] **Step 3:** `net-catch.js`, dann `net.js`, Knopf, Ereignis, Auftrag umsetzen.
- [ ] **Step 4:** `npm test` PASS; im Browser-Szenario mit Boot (vorhandenes Angel-Szenario um "Netz tippen, 300 Bilder warten, Eimer > 0" ergänzen).
- [ ] **Step 5:** `npm run voice`, `npm run check`, Referenz falls nötig, Commit "Fischerboot: Netz auswerfen".

### Task 4: Essen im Haus (`ui/meal.js`)

**Files:**
- Create: `src/ui/meal.js` (nur von `src/main.js` importiert; hört auf `'bild'` und `'modus'`)
- Create: `src/systems/meal-choice.js` (reine Logik, testbar)
- Modify: `src/content/buildings/haus.js` (`essen: [.72, -.55]`, Tischmitte), `src/content/buildings/villa.js` (nur wenn dort ein Tisch steht, sonst weglassen)
- Modify: `src/core/world.js` (bei Gebäuden mit `essen` Tischposition in Welt umrechnen und in neuer Map `tables` aus `world-data.js` ablegen; beim Abreißen entfernen wie `doors`)
- Modify: `src/index.html` (Knopf `#btnEat`, Teller-Symbol, Text "Essen")
- Modify: `src/core/events.js` (`'gegessen'` mit `{ fisch }`), `src/content/orders/index.js` (`{ id:'essen', text:'Iss etwas im Haus.', tip:'Lauf ins Haus zum Tisch und tippe auf Essen.', on:'gegessen', taler:3 }`, `'gegessen'` in `ORDER_EVENTS`)
- Test: `tests/unit/meal-choice.test.js`

**Interfaces:**
- Produces: `mealChoice(eimer: {art:anzahl}) -> { fish: string|null }` in `meal-choice.js`: Art mit der größten Anzahl, sonst `null`.
- Consumes: `eimer`, `takeFish` aus `rucksack.js`; `fishModel` aus `content/fish.js`; `tables` aus `world-data.js`; `pl`.
- Ablauf: Knopf erscheint im Laufmodus, wenn ein Tisch näher als 1.4 ist und `pl.y<.5`. Tippen: mit Fisch einen aus dem Eimer nehmen (`takeFish(1)`), Teller mit kleinem Fischmodell 4 s auf dem Tisch, Hinweis "Mmh, lecker! Gebratener Fisch!"; ohne Fisch Teller mit Brot, Hinweis "Mmh, ein leckeres Brot!". Kauton, `emit('gegessen',{fisch:!!fish})`. Während der Teller steht, ist der Knopf aus.

- [ ] **Step 1:** Test: `mealChoice({})` → `{fish:null}`; `mealChoice({barsch:1,hecht:3})` → `{fish:'hecht'}`.
- [ ] **Step 2:** `npx vitest run tests/unit/meal-choice.test.js`, erwartet FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npm test` PASS; Szenario mit Haus: Figur an den Tisch setzen, `#btnEat` sichtbar, tippen, Eimer um 1 kleiner (mit `give` vorher Fisch geben, falls die Test-Schnittstelle das kann, sonst leerer Eimer und Brot).
- [ ] **Step 5:** `npm run voice`, `npm run check`, Referenz falls nötig, Commit "Haus: am Tisch essen".

### Task 5: Doku und Veröffentlichen vorbereiten

**Files:**
- Modify: `docs/SPIELPRINZIP.md` (Abschnitte Netz, Essen, Hochhaus), `docs/ARCHITEKTUR.md` (begehbare Flächen `floors`, `pl.y`, neue Module), `CLAUDE.md` nur bei neuer Regel

- [ ] **Step 1:** Doku schreiben.
- [ ] **Step 2:** `npm run check` grün.
- [ ] **Step 3:** Commit, `git pull --rebase` nicht nötig auf dem Arbeitszweig; Push auf `claude/zealous-wozniak-di1ilo`.
