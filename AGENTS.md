# Rezepte in InstaCook einpflegen

## Startpunkt

Arbeite im lokalen Checkout `Rezepte/insta-cook`. Die Rezepte stehen in `recipes.js`, die Medien in `assets/`. `index.html` lädt `styles.css`, dann `recipes.js` und `app.js`. Die Seite muss ohne Build und direkt über eine lokale Datei funktionieren. Halte die Fassungen dieser Anleitung im Projektordner und im Checkout synchron. Der Browser dient zur Vorschau. Bearbeite und committe Dateien lokal per Git.

Prüfe zuerst `git status --short --branch`. Bewahre vorhandene Änderungen. Nutze das Rezept, das die Person im aktuellen Chat bereitstellt. Wenn die Quelle nicht zugänglich ist, bitte um Rezepttext, Untertitel oder eine lokale Datei. Übernimm aus einem Standbild oder Video nur Mengen, Zeiten und Temperaturen, die sich daraus sicher ablesen lassen.

Prüfe zuerst, ob das Rezept schon in `recipes.js` steht. Suche nach dem Titel und bei Instagram-Reels zusätzlich nach der Reel-ID aus dem Pfad `/reel/<ID>/`. Vergleiche die Reel-ID unabhängig von den Parametern hinter dem Fragezeichen. Wenn das Rezept bereits vorhanden ist, füge nur ausdrücklich gewünschte Korrekturen oder Ergänzungen hinzu.

## Rezeptdaten ergänzen

1. Suche in `recipes.js` nach `const recipes = [` und hänge das neue Rezept als Objekt am Ende des Arrays an. Liste, Detailansicht und Kochmodus werden daraus erzeugt.
2. Übernimm Mengen, Garzeiten und Temperaturen aus der Vorlage. Schreibe Zutaten und Schritte auf Deutsch. Frage bei fehlenden Angaben nach, wenn sie für die Zubereitung nötig sind.
3. Nutze das folgende Muster. Ersetze die Beispieldaten vollständig durch das angefragte Rezept.

```js
{
  id: 'apfelkompott',
  title: 'Apfelkompott',
  description: 'Ein einfaches Kompott aus weich gekochten Apfelwürfeln.',
  symbol: '🍎',
  ingredients: [
    ['Kompott', ['2 Äpfel', '50 ml Wasser']],
  ],
  steps: [
    {
      title: 'Äpfel schneiden',
      text: 'Äpfel entkernen und in kleine Würfel schneiden.',
      symbol: '🔪',
    },
    {
      title: 'Äpfel köcheln',
      text: 'Apfelwürfel mit Wasser zugedeckt 10 Minuten köcheln lassen.',
      seconds: 10 * 60,
      symbol: '🍲',
    },
  ],
},
```

- `ingredients` enthält Paare aus Gruppenname und Zutatenliste. Verwende für jede einzeln abhakbare Zutat einen eigenen Eintrag.
- Wähle für `id` eine eindeutige Kennung aus Kleinbuchstaben, Ziffern und Bindestrichen. Die Kennung bleibt stabil, weil Navigation und gespeicherte Timer darauf verweisen. Die Reihenfolge veröffentlichter Kochschritte bestimmt die Schrittnummern in Links und Timern.
- Schreibe für `description` einen kurzen Satz, der das Gericht anhand seiner Zutaten, Zubereitung oder Beilagen beschreibt. Der Satz erscheint in der Rezeptliste.
- `steps` enthält mindestens einen Schritt in der Reihenfolge der Zubereitung. Ein `symbol` pro Schritt ist optional und wird derzeit nicht angezeigt.
- Nenne jede bekannte Menge direkt im Schritt, in dem die Zutat gebraucht oder vorbereitet wird. Beschränke den Text auf den aktuellen Arbeitsschritt. Mengen und Aufgaben für spätere Schritte gehören dorthin, wo sie gebraucht werden.
- Ordne die Vorbereitung vor dem jeweiligen Anbraten an. Schneide, würze und miss die benötigten Zutaten ab, bevor du die Pfanne erhitzt. Verteile die Vorarbeiten auf passende Schritte, damit etwa beim Kartoffelkochen nur die dafür nötigen Angaben erscheinen.
- `seconds` ist optional und erzeugt bei einer positiven Sekundenzahl einen Timer-Button. Die Dauer muss zur Anweisung im selben Schritt passen.
- Schreibe Rezepttexte und Alternativtexte als Klartext ohne HTML oder HTML-Entities. Beim Einsetzen in HTML maskiert `escapeHtml()` in `app.js` die Sonderzeichen. Nutze diese Funktion auch bei neuen Textfeldern.

## Bilder und Video einbinden

- Lege die verwendeten Dateien unter `assets/<rezept-id>/` ab. Verwende kurze Dateinamen und relative Pfade wie `./assets/apfelkompott/fertiges-gericht.jpg`. Eine bereitgestellte MP4 kann auch als Quelle für passende Standbilder dienen. Bewahre Dateien aus Downloads und temporäre Exporte außerhalb des Repos auf.
- `symbol` auf Rezeptebene liefert das Platzhalterbild. Für ein echtes Titelbild enthält `cover` ein Paar aus relativem Pfad und Alternativtext, etwa `cover: ['./assets/apfelkompott/fertiges-gericht.jpg', 'Apfelkompott in einer Schale']`. Verwende in der Rezeptübersicht ein Bild ohne eingeblendeten Text, Untertitel oder Play-Symbol. Wenn das Original einen Schriftzug enthält, wähle ein passendes textfreies Standbild oder speichere eine bereinigte Kopie nur für die Übersicht. Video-Vorschaubilder, Kochschrittbilder und die Abschlussgalerie behalten ihre Originaldateien.
- Verwende bei Videos im jeweiligen Kochschritt `photos: [['./assets/<rezept-id>/video-12s.jpg', 'Beschreibung des Standbilds'], …]`. Wähle aufeinanderfolgende Standbilder aus dem Originalvideo, die verschiedene Handgriffe des Schritts zeigen. Passe die Anzahl an das verfügbare Material und den Umfang des Schritts an. Wenn das Video einen Schritt überspringt, bleibt er ohne Bilder. `photo` und `photoAlt` unterstützen weiterhin einzelne vorhandene Schrittbilder.
- Setze auf Rezeptebene `highlights` im selben Format wie `photos`, damit „Fertig gekocht!“ eine Auswahl wichtiger Zubereitungsmomente und zum Schluss das angerichtete Gericht zeigt. Verwende vorhandene Standbilder erneut, wenn sie passen. `finishedPhoto` dient als Einzelbild, wenn keine Highlights vorliegen.
- Beschreibe in den Alternativtexten auf Deutsch, was auf dem jeweiligen Bild tatsächlich zu sehen ist.
- Trage bei einem Reel die Original-URL ohne Tracking-Parameter in `sourceUrl` ein. Das Feld dient der Duplikatprüfung und steuert den Hinweis „Beispielrezept“ in der Liste. Für ein Video in der Detailansicht setze `video` auf die lokale MP4 und optional `poster` auf ein lokales Vorschaubild.

## Kochmodus und Vollbild

- `photoRow()` rendert die Schrittbilder direkt unter dem Text und die Highlights unter „Fertig gekocht!“. Beide Bildreihen bleiben einzeilig und lassen sich bei Überlauf horizontal scrollen. Ein Wischen innerhalb der Reihe scrollt die Bilder. Außerhalb der Reihe wechselt der bestehende Wischgestus im Kochmodus den Schritt.
- Auf unterstützten Browsern startet das kleine Symbol oben rechts den Vollbildmodus und blendet sich dabei aus. Zum Verlassen dient die native Browsersteuerung. Halte in Safari nur den betroffenen Text oben links seitlich frei. Die Seite behält im Vollbild ihren normalen oberen Abstand.

## Änderungen prüfen

- Führe im Checkout `node --check app.js`, `node check-recipes.mjs` und `git diff --check` aus. Die Rezeptprüfung kontrolliert unter anderem doppelte IDs und Reels, Timerwerte, Bildpaare und lokale Mediendateien. Prüfe mit `git status --short`, welche Dateien in den Commit gehören.
- Bei neuen Rezepten genügt eine kurze Vorschau in `index.html`. Prüfe den neuen Eintrag, das textfreie Titelbild und stichprobenartig einen bebilderten Schritt, falls vorhanden. Prüfe nach dem Push einmal, ob das Rezept auf GitHub Pages verfügbar ist.
- Nur bei Änderungen an der jeweiligen Funktion oder konkreten Auffälligkeiten die betroffene Bedienung ausführlich testen. Dazu gehören Zutaten-Checkboxen, Video, Bilderreihen und Wischgesten bei iPad-Breite sowie das letzte Bild unter „Fertig gekocht!“.
- Prüfe bei Änderungen am Vollbild den Einstieg über das Symbol, den Freiraum für Safaris native Steuerung oben links und die Rückkehr zum normalen Layout nach dem Verlassen.
- Nur bei Änderungen an der Timerfunktion oder Auffälligkeiten bei einem Timer-Schritt die Seite neu laden. Kontrolliere, dass der Schritt und die verbleibende Zeit erhalten bleiben. Prüfe, dass ein zweiter Druck auf die Timer-Schaltfläche eine Bestätigung zum Zurücksetzen verlangt.
- Prüfe bei Änderungen am Timer-Signal, dass die Tonfolge beim Ablauf einmal pro Timerstart ausgelöst wird. Prüfe bei gesperrtem Ton nach dem Neuladen die Schaltfläche „Timer-Ton aktivieren“. Die Schaltflächen in der Kochsteuerung und am Timer haben mindestens 52 CSS-Pixel Höhe.
- Committe die geprüften Änderungen einschließlich neuer Medien und aktualisierter Anleitungen. Pushe die Commits ohne Rückfrage auf `origin/main` und prüfe anschließend die Live-Version auf GitHub Pages. Verzichte auf den Push, wenn die Person ausdrücklich nur lokale Änderungen wünscht.
