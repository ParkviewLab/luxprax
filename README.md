# Luxprax

<img src="build/icon.png" alt="The Luxprax icon" width="128" align="right">

See what's due and what matters now. Luxprax is a small desktop application for macOS and Ubuntu that shows, for each kind of waiting matter in the owner's work, how many are due and how many are outstanding.

## Status

The first release, 0.1.0 ("seeing"), reads the places (nine at first; ten since 5 December 2026, when the Library's Near-term Plans were given a row of their own) and shows them: the window with Everything and its rows, an opened row listing a category's matters with their facts, and each matter opened in its right place. It writes nothing anywhere. Spotlighted, the menu-bar figure, notifications, the settings and the setting of a due date come in 0.2.0; Luxprax finds matters and opens them where they live, and changes none of them but their `due` date, the owner having ruled so on 5 December 2026 (see [`docs/decisions.md`](docs/decisions.md)); the server for agents in 0.3.0; the weekly check in 0.4.0. Intent, requirements and design are in [`docs/`](docs/northstar.md).

`npm run counts` prints the ten rows for this machine's places without opening the window.

## Running from source

```bash
npm ci
node node_modules/electron/install.js   # fetches Electron's binary, which npm ci can leave out
npm run dev            # the electron-vite dev server
npm start              # builds, then runs the built app
npm run lint
npm test
npm run build          # electron-vite build -> out/
npm run build:dist     # installers -> dist/
```

## Releasing

Releases are tag-driven, as the ParkviewLab handbook's `releases.md` describes: a `v*` tag on `main` builds the macOS, Windows and Linux installers and attaches them to a GitHub Release. The Windows installer is built because the handbook prescribes it for an Electron application; it is untried and not supported.

Luxprax is licensed under AGPL-3.0-or-later, and a commercial licence is available; see [`LICENSING.md`](LICENSING.md). The name Luxprax and its icon identify this project and are not covered by that licence.

---
<sub>© 2026 Gary Frattarola · Licensed under [CC-BY-4.0](LICENSES/CC-BY-4.0.txt)</sub>
