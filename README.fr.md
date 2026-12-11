[English](README.md) | Français | [Español](README.es.md) | [Italiano](README.it.md) | [Deutsch](README.de.md)

# SplitPDF

Une petite application bureau rapide pour découper visuellement un fichier PDF en vignettes, sélectionner les pages souhaitées et générer un nouveau PDF concaténé en local sur macOS, Windows et Linux — développée en Rust et Tauri dans le même esprit que [ClarityPDF](https://github.com/philippebaque/ClarityPDF).

## Fonctionnement

- Affiche toutes les pages du PDF sous forme de vignettes réduites (taille `Petit`, `Moyen` ou `Grand`), avec un aperçu plein écran à la loupe pour chaque page.
- Conserve **l'ordre exact de sélection** :
  - Sélectionner une seule page → crée un PDF d'une seule page.
  - Cliquer sur la page `3`, puis `5`, puis `7` → crée un PDF de 3 pages contenant les pages `3`, `5` et `7` dans cet ordre.
- Propose une saisie rapide de séquences (ex. `3, 5, 7` ou `1-4, 8`), tout sélectionner, tout effacer, inverser, trier par ordre croissant, et réordonner les pages dans la barre latérale.
- Extrait et assemble les pages **sans aucune perte** côté Rust (`lopdf`), en préservant textes vectoriels, polices et images d'origine.
- Mémorise votre dossier de sauvegarde par défaut et le suffixe de fichier (`_split` par défaut) dans les Paramètres.
- Fonctionne entièrement hors ligne, avec une interface en français, anglais, espagnol, italien et allemand.
- Vérifie sur GitHub Releases s'il existe une nouvelle version et propose de la télécharger tout en quittant l'application proprement.

## Téléchargement

Les installateurs sont disponibles dans la section [Releases](https://github.com/philippebaque/SplitPDF/releases) :

- **macOS** (Universel Apple Silicon `arm64` + Intel `x86_64`) : `.dmg` ou via Homebrew :
  ```bash
  brew install --cask philippebaque/tap/splitpdf
  ```
- **Windows** (x64) : `.zip` portable, `.msi` ou `.exe`
- **Linux** (x64) : `.AppImage`, `.deb` ou `.rpm`

## Compiler depuis les sources

Prérequis : Node.js 20+ et Rust (`rustup` / `cargo`). Sous Linux, il faut aussi les paquets de développement WebKitGTK (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`).

```bash
npm install
npm run tauri dev
```

Pour générer un paquet de distribution :

```bash
npm run tauri build
```

Pour un binaire macOS universel (Apple Silicon + Intel) :

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run tauri build -- --target universal-apple-darwin
```

## Version & Auteur

- **Version** : 0.1.0 (11 décembre 2026)
- **Auteur** : Philippe BAQUÉ — philippe@baque.fr
