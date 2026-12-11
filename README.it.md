[English](README.md) | [Français](README.fr.md) | [Español](README.es.md) | Italiano | [Deutsch](README.de.md)

# SplitPDF

Una piccola applicazione desktop per dividere visivamente un file PDF in miniature, selezionare le pagine desiderate e generare un nuovo PDF concatenato in locale su macOS, Windows e Linux — sviluppata in Rust e Tauri nello stesso spirito di [ClarityPDF](https://github.com/philippebaque/ClarityPDF).

## Funzionalità

- Mostra tutte le pagine del PDF in miniature ridimensionabili (`Piccolo`, `Medio`, `Grande`) con anteprima ingrandita.
- Mantiene l'**ordine esatto di selezione** (ad esempio `3`, poi `5`, poi `7` genera un PDF di 3 pagine in quell'ordine; una sola pagina genera un PDF di 1 pagina).
- Supporta inserimento rapido di intervalli (`3, 5, 7` o `1-4, 8`), selezione totale, inversione, ordinamento e riordino nella barra laterale.
- Estrae e concatena le pagine **senza perdita di qualità** con Rust (`lopdf`).
- Verifica la presenza di nuove versioni su GitHub Releases e propone di scaricarle chiudendo l'app.

## Download

I pacchetti di installazione sono disponibili nella pagina [Releases](https://github.com/philippebaque/SplitPDF/releases):

- **macOS** (Universale Apple Silicon `arm64` + Intel `x86_64`): `.dmg` oppure tramite Homebrew:
  ```bash
  brew install --cask philippebaque/tap/splitpdf
  ```
- **Windows** (x64): `.zip` portatile, `.msi` o `.exe`
- **Linux** (x64): `.AppImage`, `.deb` o `.rpm`

## Versione e Autore

- **Versione**: 0.1.0 (11 dicembre 2026)
- **Autore**: Philippe BAQUÉ — philippe@baque.fr
