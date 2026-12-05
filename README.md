# Luxprax

<img src="build/icon.png" alt="The Luxprax icon" width="128" align="right">

See what's due and what matters now. Luxprax is a small desktop application for macOS and Ubuntu that shows, for each kind of waiting matter in the owner's work, how many are due and how many are outstanding.

## Status

The first release, 0.1.0 ("seeing"), reads the places where waiting matters live and shows them: the window with Everything and its rows, an opened row listing a category's matters with their facts, and each matter opened in its right place. The development branch holds what 0.2.0 ("answering") is to contain, which is not yet released. It adds the Spotlighted list, kept in a note of the Library: a matter can be put forward with a reason, and an entry is removed from the window, which moves it to the note's Removed section. It adds the menu-bar figure, notifications for a matter that has fallen due and for a report that has arrived, and the settings. A matter under merges not yet released in a ParkviewLab repository opens in a window of the Engineering Dashboard, at that repository's row. The Plans row is replaced by Near-term Plans, the books of the Library's `Near-term Plans`; the plans folder at `~/dev/plans` is not read. Luxprax finds matters and opens them where they live, and gives no answer to any of them: the one thing it writes into a matter is a reassessment date, the `due` property of a tangent, a proposal or a near-term plan, the owner having ruled so on 5 December 2026 (see [`docs/decisions.md`](docs/decisions.md)). The server for agents is planned for 0.3.0 and the weekly check for 0.4.0. Intent, requirements and design are in [`docs/`](docs/northstar.md).

`npm run counts` prints the nine rows for this machine's places without opening the window.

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
