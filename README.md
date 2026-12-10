# Stadt Tycoon 3D

Ein 3D-Idle-Tycoon-Spiel für Handy, Tablet und Desktop im Browser: Du startest mit einem Limonadenstand, verdienst an jedem Kunden und baust daraus langsam eine ganze Stadt mit 12 Läden in 4 Stadtteilen. Das Spiel ist auf **langes Spielen** ausgelegt (viele Tage mit kurzen Besuchen), nicht auf schnelles Durchklicken.

## Start

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1            # Port 8130
powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8131 # anderer Port
```

Dann im Browser öffnen: <http://localhost:8130/>

Der Server liefert nur die Spieldateien aus (feste Liste, nur GET/HEAD).

## Bedienung

- **Antippen**: Im Laden mitarbeiten (Kunden schneller bedienen oder Trinkgeld) und die Laden-Karte öffnen; Bauplätze, Stadtteile und das Rathaus antippen öffnet die passende Karte.
- **Ziehen**: Karte verschieben. **Zwei Finger**: zoomen und drehen (Maus: Rad bzw. rechte Taste).
- **Laden-Karte**: Reiter *Ausbau* (drei Wege, Menge x1 / x10 / Max) und *Team & Preise*. Kauf-Knöpfe: antippen = 1x kaufen, gedrückt halten = wiederholt kaufen, wischen = scrollen.
- **Ziel-Chip** oben: nächstes lohnendes Ziel und Fortschritt zum nächsten Stadtteil; antippen öffnet die passende Karte.
- **Grüne Pfeile** über Läden (und am Rathaus): ein Ausbau ist bezahlbar.
- **Rathaus-Knopf** unten rechts: Projekte und Stadtfest. **Kamera-Knopf** darüber: zur Stadtmitte, mehrfach antippen wechselt durch die Stadtteile.
- **Menü** (oben rechts): Kurzanleitung, Hinweis zum Speichern, Zurücksetzen.

## Spielprinzip

- **Drei Ausbau-Wege je Laden**: *Qualität* (Produkte teurer), *Schaufenster* (mehr Kunden), *Ausstattung* (schneller bedienen), je bis Stufe 100. Alle **25 Stufen** gibt es einen Bonus (z. B. „Hausrezept“, „Leuchtreklame“, „Zweite Kasse“). Gesamtstufe = 1 + Summe der drei Wege.
- **Neues Aussehen**: Alle **10 Gesamtstufen** bekommt ein Laden ein neues Aussehen (Markise, Schild, Obergeschoss … bis zur goldenen Fassade).
- **Mitarbeiter** (bis 5 je Laden): bedienen gleichzeitig. Die Karte zeigt den **Engpass** – zu wenig Personal oder zu wenig Kunden.
- **Preise**: *Günstig* (mehr Kunden, billiger), *Normal*, *Premium* (teurer, weniger Kunden). Der Stern zeigt die langfristig beste Wahl.
- **Zufriedenheit**: Lange Schlangen ärgern Kunden, dann kommen weniger. Zufriedene Kunden bringen mehr Kunden.
- **Rathaus-Projekte** für die ganze Stadt: Stadtwerbung (mehr Kunden), Buslinie (mehr Einwohner), Stadtpark (zufriedenere Kunden), Berufsschule (schnellere Mitarbeiter), Sparkasse (mehr Offline-Verdienst).
- **Stadtfest**: kostet etwa 30 s Einnahmen, 90 s lang doppelt so viele Kunden, Festpreise und niemand ärgert sich; danach 20 min Pause.
- **Stadtteile** (Altstadt, Marktviertel, Neustadt, Hafen-City): Freischalten braucht mehrere **Bedingungen** – alle Läden im vorigen Stadtteil gebaut, Mindeststufe, Einwohner, teils Rathaus-Projekte und Geld. Die Stadtteil-Karte zeigt die Checkliste; offene Punkte antippen führt hin.
- **Offline-Verdienst**: Während du weg bist, verkaufen deine Läden mit **30 %** Tempo weiter, höchstens **30 Minuten** lang, danach stehen sie still, bis du zurückkommst. Die Sparkasse erhöht das Tempo bis **80 %**, die 30 Minuten bleiben.

Das Spiel speichert automatisch alle 5 Sekunden (Spielstand-Version 2). Ein Spielstand der alten Version wird nicht übernommen: Es erscheint der Hinweis „Neue Version“, der alte Stand bleibt unangetastet gespeichert. Ein beschädigter Stand wird als Sicherung aufbewahrt. Ist das Spiel in mehreren Tabs offen, spielt nur einer; die anderen pausieren („Hier weiterspielen“ übernimmt).

## Tests

- <http://localhost:8130/tests.html> – Logik- und Balancing-Tests (`logic.js`).
- <http://localhost:8130/uitest.html> – UI-Tests im iframe: Start ohne Fehler, Laden-Karte und Reiter, Kaufen auf allen Wegen (x1/x10/Max, Boni, Pointer-Bedienung), Mitarbeiter, Preise, Engpass, Bauen, Stadtteil-Bedingungen, Rathaus-Projekte, Stadtfest, Ziel-Chip, Pfeile, Layout auf 390×844, 844×390, 820×1180 und 1280×800, Speichern/Laden, alte Version, kaputter Stand, Offline-Dialog, mehrere Tabs, Figurenlimit, Grafikspeicher, keine externen Requests. Sie nutzen eigene Test-Speicherschlüssel, löschen diese am Ende und lassen den echten Spielstand unverändert.

Beide Seiten zeigen am Ende `RESULT: X passed, Y failed` (auch im Fenstertitel).

Testhilfen (URL-Parameter): `?nosave=1` (nicht speichern), `?key=<name>` (eigener Test-Spielstand), `?demo=1` (große Demo-Stadt), `?looks=1` (alle Aussehen), `?fest=1` (laufendes Stadtfest).

## Datenschutz

Alles läuft lokal. Der Spielstand liegt nur im `localStorage` dieses Browsers; es werden keine Daten gesendet und keine externen Ressourcen (Schriften, CDNs, Tracking) geladen.

## Lizenz-Hinweis

Die 3D-Darstellung nutzt [three.js](https://threejs.org/) (r160, MIT-Lizenz), lokal in `vendor/`. Der Lizenztext liegt in `vendor/THREE-LICENSE.txt`.
