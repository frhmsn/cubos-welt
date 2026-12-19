# Treppe im Hochhaus, Netz am Fischerboot, Essen im Haus

Stand: 19.12.2026. Wünsche von Kuno, Entwurf im Chat bestätigt.

## Warum

Kuno will mehr in den Dingen tun, die er gebaut hat: im Hochhaus nach oben laufen, mit dem Fischerboot ein Netz auswerfen, im Haus am Tisch essen. Alles soll ohne Lesen verständlich sein (Knopf erscheint, wenn man nah dran ist, Hinweis wird vorgelesen).

## Ziele, Nicht-Ziele, No-Gos

- Ziele: drei kleine, sofort spürbare Funktionen, die sich an den Kreislauf aus `docs/SPIELPRINZIP.md` hängen.
- Nicht-Ziele: Hunger-Anzeige, Kochen mit Rezepten, Treppen in anderen Häusern, Aufzug.
- No-Gos: Man darf nirgends herunterfallen oder stecken bleiben. Kein Netz-Fang geschützter Tiere. Keine neue Währung. Spielstände bleiben gültig (kein neues Feld in `serialize()`).

## Ansätze

**Treppe**
1. *Gewählt:* Gebäude liefern neben `cols` auch begehbare Flächen (Böden und Rampen) mit Höhe. Die Spielfigur bekommt eine Höhe `pl.y`; sie darf nur dorthin, wo der Boden höchstens eine Stufe höher oder tiefer liegt. Wände können eine Höhen-Spanne haben. Allgemein, auch für spätere Treppen nutzbar.
2. Treppe als "Teleport-Knopf" (unten tippen, oben stehen). Billig, aber Kuno will die Treppe *gehen*.
3. Eigene Innenszene wie die Unterwasserwelt. Zu viel Aufwand für ein Gebäude.

**Netz**
1. *Gewählt:* Zweiter Knopf "Netz" nur beim Fischerboot (`net: true` in `content/vehicles/boot.js`). Netz fliegt ins Wasser, nach kurzer Zeit wird es eingeholt: zwei bis drei Fische direkt in den Eimer und ins Fangbuch. Danach muss das Netz kurz trocknen.
2. Netz ersetzt die Angel. Verworfen: Angeln mit "Zieh!" macht Kuno Spaß.

**Essen**
1. *Gewählt:* Gebäude mit Tisch geben die Tischposition als Datum an (`essen: [x, z]`). Steht das Männchen nah dran, erscheint "Essen". Ist ein Fisch im Eimer, wird er gebraten und gegessen, sonst gibt es ein Brot. Ein Teller erscheint kurz auf dem Tisch.
2. Hunger-Leiste. Verworfen: wäre eine vierte Anzeige im Rucksack und Druck statt Spaß.

## Festgelegt

- **Hochhaus (Abweichung vom Chat, meine Entscheidung):** Damit es so hoch bleibt wie jetzt, gibt es Erdgeschoss, drei Stockwerke und das Dach (Böden bei 0, 3, 6, 9, Dach bei 12). Treppenläufe abwechselnd an der linken und rechten Wand, oben ein Dach mit Brüstung. Jedes Stockwerk entsteht in einer Schleife; ein Stockwerk mehr oder weniger ist eine Zahl.
- Erstes Mal oben auf dem Dach: Hinweis "Wow, bist du hoch oben!".
- Fischerboot-Netz: nur nicht geschützte Arten im passenden Wasser; liegt ein geschütztes Tier im Netz, sagt das Spiel einmal "Ein Hai! Der schlüpft durchs Netz." Trocknen: 20 Sekunden.
- Essen: Brot kostet nichts, Fisch nimmt einen Fisch aus dem Eimer.
- Neue Ereignisse `netz` (Daten `{ fische }`), `gegessen` (Daten `{ fisch }`), `dach` (ganz oben angekommen). Neue Aufträge: "Wirf das Netz aus.", "Iss etwas im Haus.", "Steig aufs Dach vom Hochhaus.".
- Neue Hinweistexte vorlesbar, `npm run voice` danach.

## Dem Bauenden überlassen

Aussehen von Treppe, Netz und Teller; genaue Zeiten der Netz-Animation; welche Gebäude außer dem Haus einen Tisch zum Essen bekommen (Villa, wenn dort ein Tisch steht).
