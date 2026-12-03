# Grumpy Tomato

Ein digitales Schimpfglas für Freunde. Statische Web-App auf GitHub Pages, ohne weiteren Dienst.
Die Tomato Queen tippt das Schimpfwort ein und drückt "Trigger Tomato". Das Sparschwein sagt es in einer Sprechblase.

## Einrichtung in Kurzform

Die ausführliche Schritt-für-Schritt-Anleitung steht im Dokument "Grumpy Tomato: Anleitung für GitHub".

1. Ein öffentliches Repository auf GitHub anlegen (z. B. `grumpy-tomato`) und alle Dateien hochladen.
2. Settings > Pages > Deploy from a branch > `main` / `(root)`.
3. Settings > Developer settings > Personal access tokens > Fine-grained tokens: neuen Schlüssel anlegen,
   nur für dieses Repository, Berechtigung "Contents: Read and write".
4. App öffnen, Admin, den Schlüssel (`github_pat_…`) einmal einfügen.

Die Adresse der App verrät der App, in welches Repository sie schreiben soll. In `config.js` muss nichts stehen.
Außerhalb von `github.io` läuft die App im Demo-Modus (Einträge bleiben nur im eigenen Browser).

## Wo liegen die Daten?

In der Datei `grumpy-tomato-data.json` auf dem Zweig `data` desselben Repositories. Jeder Eintrag ist ein
Commit, die Versionsgeschichte ist also das Protokoll. Das Repository ist öffentlich, deshalb sind die Einträge
mit Uhrzeit und Wort für alle lesbar. Keine Namen verwenden.

## Sicherheit

- Der Schlüssel steht nie im Quellcode oder in `config.js`. Er wird nur im Admin-Bereich eingegeben
  und im Browser der Queen gespeichert (30 Tage, danach neu anmelden).
- Wer den Schlüssel nicht hat, kann nichts ändern. Der Schutz ist die GitHub-Berechtigung des Schlüssels.
- Der Schlüssel darf nur dieses eine Repository und nur "Contents" betreffen. Klassische Schlüssel lehnt die App ab.
- Läuft ein Schlüssel ab oder wird er widerrufen, einfach einen neuen anlegen und einfügen.

## Update

Alle Dateien außer `config.js` auf GitHub ersetzen. Die Daten liegen auf einem eigenen Zweig und bleiben erhalten.

## Dateien

| Datei | Zweck |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Oberfläche |
| `art.js` | Illustrationen (Sparschwein, Tomaten, Münze) |
| `data.js` | Zugriff auf GitHub bzw. Demo-Speicher, Zählregeln, Stufen (`MILESTONES`) |
| `config.js` | optional: Repository-Name, falls die App nicht unter `name.github.io/repo` läuft |
| `manifest.webmanifest`, `icon-*.png` | Homescreen-Symbol (Tomate), auch als Android-Maskable-Fassung `icon-maskable-512.png` |
