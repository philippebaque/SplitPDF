[English](README.md) | [Français](README.fr.md) | [Español](README.es.md) | [Italiano](README.it.md) | Deutsch

# SplitPDF

Eine kompakte Desktop-App zum visuellen Aufteilen von PDFs in Miniaturansichten, Auswählen gewünschter Seiten und lokalen Zusammenfügen zu einem neuen PDF für macOS, Windows und Linux — entwickelt mit Rust und Tauri im gleichen Geist wie [ClarityPDF](https://github.com/philippebaque/ClarityPDF).

## Funktionen

- Zeigt alle Seiten als skalierbare Miniaturansichten (`Klein`, `Mittel`, `Groß`) mit Lupen-Vorschau.
- Behält die **exakte Auswahlreihenfolge** bei (z. B. `3`, dann `5`, dann `7` erstellt ein 3-seitiges PDF in genau dieser Reihenfolge; eine einzelne Seite erstellt ein 1-seitiges PDF).
- Bietet Schnelleingabe (`3, 5, 7` oder `1-4, 8`), Alle auswählen, Umkehren, Sortieren und Umsortieren in der Seitenleiste.
- Extrahiert und kombiniert Seiten **verlustfrei** mit Rust (`lopdf`).
- Prüft GitHub Releases auf neue Versionen und bietet den Download mit sauberem Beenden der App an.

## Downloads

Installationspakete finden Sie unter [Releases](https://github.com/philippebaque/SplitPDF/releases):

- **macOS** (Universal Apple Silicon `arm64` + Intel `x86_64`): `.dmg` oder über Homebrew:
  ```bash
  brew install --cask philippebaque/tap/splitpdf
  ```
- **Windows** (x64): portables `.zip`, `.msi` oder `.exe`
- **Linux** (x64): `.AppImage`, `.deb` oder `.rpm`

## Version & Autor

- **Version**: 0.1.0 (11. Dezember 2026)
- **Autor**: Philippe BAQUÉ — philippe@baque.fr
