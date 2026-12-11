English | [Français](README.fr.md) | [Español](README.es.md) | [Italiano](README.it.md) | [Deutsch](README.de.md)

# SplitPDF

A small, fast desktop app to visually split a PDF into thumbnails, pick the exact pages you want, and generate a new concatenated PDF locally on macOS, Windows, and Linux — built with Rust and Tauri in the same spirit as [ClarityPDF](https://github.com/philippebaque/ClarityPDF).

## What it does

- Displays every page of your PDF as a resizable thumbnail (`Small`, `Medium`, `Large`), plus a full-page zoom preview modal.
- Preserves your **exact selection order**:
  - Select a single page → generates a 1-page PDF.
  - Click page `3`, then `5`, then `7` → generates a 3-page PDF containing pages `3`, `5`, and `7` in that exact order.
- Supports quick page sequence input (e.g. `3, 5, 7` or `1-4, 8`), Select All, Clear, Invert, Sort ascending, and step-by-step reordering in the sidebar.
- Extracts and concatenates pages **losslessly** in Rust (`lopdf`), keeping original text, vectors, and images untouched.
- Remembers your preferred default output folder and filename suffix (`_split` by default) in Settings.
- Works 100% offline in English, French, Spanish, Italian, and German.
- Checks GitHub Releases for newer versions and offers to open the download page and quit the app cleanly for easy updating.

## Downloads

Installers are published on the [Releases](https://github.com/philippebaque/SplitPDF/releases) page:

- **macOS** (Universal Apple Silicon `arm64` + Intel `x86_64`): `.dmg` or via Homebrew:
  ```bash
  brew install --cask philippebaque/tap/splitpdf
  ```
- **Windows** (x64): portable `.zip`, `.msi`, or `.exe`
- **Linux** (x64): `.AppImage`, `.deb`, or `.rpm`

## Building from source

You need Node.js 20+ and a Rust toolchain. On Linux, you also need the WebKitGTK development packages (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`).

```bash
npm install
npm run tauri dev
```

To build a release package:

```bash
npm run tauri build
```

For a macOS Universal binary (Apple Silicon + Intel):

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run tauri build -- --target universal-apple-darwin
```

## Version & Author

- **Version**: 0.1.0 (December 11, 2026)
- **Author**: Philippe BAQUÉ — philippe@baque.fr
