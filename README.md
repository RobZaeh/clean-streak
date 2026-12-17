<p align="center"><img src="icon.svg" width="96" alt="Clean Streak Logo"></p>

# Clean Streak

**➜ [App öffnen und installieren](https://robinrhl.github.io/clean-streak/)**

Ein schlanker, werbefreier Abstinenz-Tracker. Kein Abo, kein Konto, kein Server.

## Funktionen
- Live-Zähler seit dem Start (Tage, Stunden, Minuten)
- Meilensteine (1, 3, 7, 14, 30, 60, 90, 180, 365, 730 Tage)
- Täglicher Check-in
- Rückfall eintragen mit optionalem Auslöser, Rekord bleibt erhalten
- Mehrere Gewohnheiten parallel
- Backup und Wiederherstellung per Text

## Installation als App
Seite im Browser öffnen, dann „Zum Home-Bildschirm“ (iPhone: Teilen-Menü in Safari, Android: Menü in Chrome). Die App startet danach im Vollbild und funktioniert auch offline.

**Android:** am besten mit Chrome installieren. Firefox übernimmt das App-Icon nicht zuverlässig.

## Datenschutz
Alle Daten bleiben im `localStorage` deines Browsers. Nichts wird übertragen, es gibt kein Tracking und keine Verbindung zu Drittanbietern (auch Schriften werden lokal ausgeliefert).
Mach regelmäßig ein Backup, denn gelöschte Browserdaten löschen auch den Verlauf.

## Nutzung
Über GitHub Pages aufrufen und auf dem Handy über „Zum Home-Bildschirm“ wie eine App installieren.
Alternativ `index.html` einfach lokal im Browser öffnen.

## Entwicklung
Die App besteht aus `index.html`, `style.css`, `storage.js` (Datenprüfung und Speicherung) und `app.js` (Bedienung und Berechnungen). Für Offline-Tests lokal mit `python3 -m http.server 8000 --bind 127.0.0.1` starten und http://127.0.0.1:8000 öffnen. Bei Änderungen an App-Dateien die Cache-Version in `sw.js` erhöhen und neue Dateien in `CORE` aufnehmen.

### Regressionstests

Im Projektordner mit Python 3 und Playwright ausführen. Die Tests verwenden ein temporäres Verzeichnis, einen lokalen Server und ein separates Browserprofil.

```sh
python -m pip install "playwright>=1.48"
python -m playwright install chromium
python tests/regression.py
```

Die Tests prüfen unter anderem Eingabegrenzen, Altdaten, Tageswechsel, Speicherausfälle, Konflikte zwischen Tabs, Wiederherstellung und Offline-Updates.

## Lizenz
MIT. Schriften: Bricolage Grotesque, Atkinson Hyperlegible und JetBrains Mono unter der SIL Open Font License 1.1.
