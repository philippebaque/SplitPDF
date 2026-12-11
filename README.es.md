[English](README.md) | [Français](README.fr.md) | Español | [Italiano](README.it.md) | [Deutsch](README.de.md)

# SplitPDF

Una pequeña aplicación de escritorio para dividir visualmente un PDF en miniaturas, seleccionar las páginas deseadas y generar un nuevo PDF concatenado en local en macOS, Windows y Linux — desarrollada con Rust y Tauri en el mismo espíritu que [ClarityPDF](https://github.com/philippebaque/ClarityPDF).

## Qué hace

- Muestra todas las páginas del PDF en miniaturas ajustables (`Pequeño`, `Mediano`, `Grande`) con lupa de vista previa completa.
- Respeta el **orden exacto de selección** (por ejemplo, elegir `3`, luego `5` y `7` genera un PDF con 3 páginas en ese orden; elegir 1 página genera un PDF de 1 página).
- Incluye entrada rápida de rangos (`3, 5, 7` o `1-4, 8`), selección total, inversión, ordenación y reordenación en la barra lateral.
- Extrae y concatena páginas **sin pérdida de calidad** usando Rust (`lopdf`).
- Comprueba si hay nuevas versiones en GitHub Releases y permite descargar la actualización cerrando la aplicación.

## Descargas

Los instaladores están disponibles en la página [Releases](https://github.com/philippebaque/SplitPDF/releases):

- **macOS** (Universal Apple Silicon `arm64` + Intel `x86_64`): `.dmg` o mediante Homebrew:
  ```bash
  brew install --cask philippebaque/tap/splitpdf
  ```
- **Windows** (x64): `.zip` portátil, `.msi` o `.exe`
- **Linux** (x64): `.AppImage`, `.deb` o `.rpm`

## Versión y Autor

- **Versión**: 0.1.0 (11 de diciembre de 2026)
- **Autor**: Philippe BAQUÉ — philippe@baque.fr
