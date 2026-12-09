# Stadt Tycoon 3D

Ein kleines 3D-Idle-Tycoon-Spiel für Handy, Tablet und Desktop im Browser: Du startest mit einem Limonadenstand, verdienst an jedem Kunden und baust daraus eine ganze Stadt mit 12 Läden in 4 Stadtteilen.

## Start

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1            # Port 8130
powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8131 # anderer Port
```

Dann im Browser öffnen: <http://localhost:8130/>

Der Server liefert nur die Spieldateien aus (feste Liste, nur GET/HEAD).

## Bedienung

- **Antippen**: Im Laden mitarbeiten (Kunden schneller bedienen / Trinkgeld) und die Laden-Karte öffnen; Bauplätze und Stadtteile antippen zum Bauen bzw. Freischalten.
- **Ziehen**: Karte verschieben.
- **Zwei Finger**: Zoomen und drehen (Maus: Rad bzw. rechte Taste).
- **Ziel-Chip** oben: zeigt das nächste lohnende Ziel, Antippen öffnet die passende Karte.
- **Grüne Pfeile** über Läden: Verbesserung ist bezahlbar.
- **Gedrückt halten** auf „Verbessern“ kauft wiederholt; x1 / x10 / Max wählt die Menge.

## Spielprinzip

- **Läden**: Kunden laufen durch die Stadt zu deinen Läden, stellen sich an und kaufen. Verbessern erhöht den Verkaufswert; bei Stufe 10, 25, 50, 100 und danach alle 100 Stufen gibt es einen Tempo-Bonus (2× Wert, 1,6× schneller).
- **Neues Aussehen**: Alle 10 Stufen bekommt ein Laden ein neues Aussehen (Markise, Schild, Obergeschoss … bis zur goldenen Fassade bei Stufe 100).
- **Mitarbeiter** (bis 5 je Laden): bedienen parallel, verlängern die Schlange und locken mehr Kunden an.
- **Werbung**: mehr Kunden für alle Läden.
- **Stadtteile**: Altstadt, Marktviertel, Neustadt, Hafen-City – je 3 neue Bauplätze und mehr Einwohner.
- **Offline-Verdienst**: Während du weg bist, verkaufen deine Läden mit halbem Tempo weiter (höchstens 8 Stunden).

Das Spiel speichert automatisch alle 5 Sekunden. Ist es in mehreren Tabs offen, spielt nur einer; die anderen pausieren.

## Tests

- <http://localhost:8130/tests.html> – Logik- und Balancing-Tests (`logic.js`).
- <http://localhost:8130/uitest.html> – UI-Tests im iframe (Start, Kaufen, Layout auf 4 Bildschirmgrößen, Speichern/Laden, Offline-Dialog, mehrere Tabs, Figurenlimit, keine externen Requests). Sie nutzen einen eigenen Test-Speicherschlüssel und lassen den echten Spielstand unverändert.

Beide Seiten zeigen am Ende `RESULT: X passed, Y failed` (auch im Fenstertitel).

Testhilfen: `?nosave=1` (nicht speichern), `?demo=1` (große Demo-Stadt), `?looks=1` (alle Aussehen).

## Datenschutz

Alles läuft lokal. Der Spielstand liegt nur im `localStorage` dieses Browsers; es werden keine Daten gesendet und keine externen Ressourcen (Schriften, CDNs, Tracking) geladen.

## Lizenz-Hinweis

Die 3D-Darstellung nutzt [three.js](https://threejs.org/) (r160, MIT-Lizenz), lokal in `vendor/`. Der Lizenztext liegt in `vendor/THREE-LICENSE.txt`.
