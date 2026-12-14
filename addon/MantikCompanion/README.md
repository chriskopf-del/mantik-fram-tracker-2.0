# Mantik Companion 0.1.0

Ein kleines, eigenständiges WoW-Forever-Addon als erster Baustein für Mantik's Live Tracker.

## Funktionen in 0.1.0

- Eigenes verschiebbares Mantik-Fenster im dunklen Design
- Anzeige des aktuellen Goldbestands
- Farm-Session per Start/Stop erfassen
- Beim Stoppen werden Dauer sowie Goldbestand vorher/nachher lokal in SavedVariables gespeichert
- Die letzten 50 Sessions bleiben in `MantikDB.sessions`

## Installation

1. Im Battle.net-Launcher bei WoW Forever über das Zahnrad den Installationsordner öffnen.
2. In den Ordner `_forever_/Interface/AddOns` wechseln. Falls `Interface` oder `AddOns` fehlt, den Ordner anlegen.
3. Den Ordner `MantikCompanion` aus diesem Verzeichnis direkt nach `AddOns` kopieren.
4. WoW Forever vollständig neu starten und das Addon im AddOns-Menü aktivieren.
5. Im Spiel `/mantik` oder `/mc` eingeben.

## Interface-Version

Die TOC-Datei verwendet derzeit `16001` (Forever 1.60.1). Nach Client-Updates prüfen: Im Spiel kann die erwartete Interface-Nummer mit `/dump select(4, GetBuildInfo())` angezeigt werden. Falls Blizzard sie ändert, muss `## Interface:` in der TOC-Datei angepasst werden.

## Aktueller Umfang und Grenzen

- Das Addon sendet **keine Daten ins Internet** und benötigt keine Zugangsdaten.
- Die Goldanzeige nutzt den vom Client bereitgestellten Geldwert.
- Eine Farm-Session speichert Zeit und Golddifferenz. Sie erkennt in dieser ersten Version noch keine Kills, Mobs oder einzelnen Loot-Gegenstände.
- Ein UI-Reload während einer laufenden Session beendet diese Session in Version 0.1.0 nicht als gespeicherte Messung. Bitte Sessions vor `/reload` stoppen.
- Die Dateien sind noch nicht im Spiel getestet. Bitte zuerst mit einer kurzen Testsession prüfen und mögliche Lua-Fehler melden.

## Geplante nächste Schritte

1. Loot-Ereignisse und Item-Mengen auf Forever-Kompatibilität prüfen.
2. Session-Auswertung und Gold-pro-Stunde verbessern.
3. Eine ausdrücklich aktivierbare Datenübergabe an Mantik's Live Tracker entwerfen.
