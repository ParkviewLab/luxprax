# Luxprax

<img src="build/icon.png" alt="The Luxprax icon (a placeholder)" width="128" align="right">

See what's due and what matters now. Luxprax is a small desktop application for macOS and Ubuntu that shows, for each kind of waiting matter in the owner's work, how many are due and how many are outstanding.

The icon shown is a placeholder, to be replaced by the designed icon.

## Status

Version 0.1.0-dev0: the scaffold only. The application opens an empty window titled Luxprax and runs as one copy; nothing is read or written yet. The documents of record (`docs/`) follow in the first release.

## Running from source

```bash
npm ci
npm run dev            # the electron-vite dev server
npm start              # the built app (after npm run build)
npm run lint
npm test
npm run build          # electron-vite build -> out/
npm run build:dist     # installers -> dist/
```

## Releasing

Releases are tag-driven, as the ParkviewLab handbook's `releases.md` describes: a `v*` tag on `main` builds the macOS, Windows and Linux installers and attaches them to a GitHub Release.

Luxprax is licensed under AGPL-3.0-or-later, and a commercial licence is available; see [`LICENSING.md`](LICENSING.md). The name Luxprax and its icon identify this project and are not covered by that licence.

---
<sub>© 2026 Gary Frattarola · Licensed under [CC-BY-4.0](LICENSES/CC-BY-4.0.txt)</sub>
