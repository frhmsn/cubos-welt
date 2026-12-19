# Probeszene Insel

Wegwerf-Erkundung für eine mögliche Neuauflage mit hochwertigerer Grafik. Gehört nicht zum Spiel, nutzt nichts aus `src/`.

- Three.js 0.187 (lokal in `vendor/`), eigenes Wasser (Wellen, Spiegelung, Uferschaum, Lichtflecken am Grund), Himmel, Gras, Bäume, Palmen, Steg.
- Figur und Sportwagen: mit Magnific erzeugt (Bild, dann 3D-Modell, Skelett, Lauf- und Stehanimation).
- Steuerung: Joystick unten links (oder WASD), auf dem Bild wischen dreht die Kamera, am Auto "Einsteigen".
- Oben links: Bilder pro Sekunde, Auflösung, Zeichenaufrufe, Dreiecke. Ruckelt es, senkt die Szene selbst die Auflösung.
- `?low` in der Adresse: Sparmodus (weniger Gras, keine Kantenglättung, kein Glühen).

Lokal starten: im Repo-Wurzelverzeichnis `python3 -m http.server`, dann `http://localhost:8000/explore/insel/`.
