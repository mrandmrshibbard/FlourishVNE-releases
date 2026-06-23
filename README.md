# Flourish Visual Novel Engine (FlourishVNE)

A no-code visual novel maker and runtime. Build branching stories, characters, scenes, and
in-game UI in a visual editor, then export your game to the **Web**, **Windows desktop**, and
**Android** — no programming required.

## Downloads

Prebuilt releases (installers and packaged builds) are available on the
[**Releases**](https://github.com/mrandmrshibbard/FlourishVNE-releases/releases) page.

This repository also hosts the full source code.

## Highlights

- Visual scene editor with characters, expressions, layered sprites, backgrounds, and audio
- Branching dialogue, choices, variables, and conditions
- Customizable in-game UI (menus, save/load, galleries, HUD, meters, and more)
- Export to Web, Windows desktop (Electron), and Android

## Development

Requires [Node.js](https://nodejs.org/) (LTS recommended).

```bash
npm install      # install dependencies
npm run dev      # start the editor in development mode
npm run build    # build the editor for the web
```

### Desktop (Electron)

```bash
npm run electron:dev      # build and launch the desktop app
npm run electron:build    # produce a packaged desktop build
```

### Tests

```bash
npm test
```

The `mobile_version/` folder contains the touch/Android build of the editor.
