# Licensing

Copyright © 2026 Gary Frattarola.

## How this project is licensed

This project is dual-licensed:

- **Open source:** `AGPL-3.0-or-later`. You may use, modify, and distribute it under those terms. The full text is in [`LICENSE`](LICENSE) and [`LICENSES/`](LICENSES/).
- **Commercial:** if the open-source terms don't fit your use, a commercial license is available. Inquiries: garyf@parkviewlab.ai.

## Per-bucket licensing

Different kinds of content carry different licenses (encoded in [`REUSE.toml`](REUSE.toml) and per-file SPDX headers):

| Bucket | License |
|---|---|
| Code, build scripts, configs, lockfiles | `AGPL-3.0-or-later` |
| Documentation (`docs/`, `README.md`, this file) | `CC-BY-4.0` |
| The Luxprax icon and brand assets (`build/icon.*`) | All rights reserved (`LicenseRef-AllRightsReserved`), not covered by the AGPL |
| The Michroma typeface (`src/renderer/src/fonts/`) | `OFL-1.1`, its own copyright |

The icon now in `build/` is a placeholder, to be replaced by the designed icon; it is all rights reserved all the same.

## The name and icon

The name Luxprax and the Luxprax icon are used as trademarks of this project (unregistered). They identify the official project and its releases. The AGPL grants rights in the code, not in the name or the icon: a modified version may be distributed under the AGPL's terms, but under another name and with another icon, and must not suggest that it is the official Luxprax. Stating that a build is based on Luxprax is permitted. Unmodified releases may be redistributed with the name and icon.

## The Michroma typeface

[`src/renderer/src/fonts/michroma-latin.woff2`](src/renderer/src/fonts/) is the Michroma typeface, copied unchanged from the ParkviewLab handbook's `brand/fonts/`. It is Copyright 2011 The Michroma Project Authors (https://github.com/googlefonts/Michroma-font), and is licensed under the SIL Open Font License 1.1 (`OFL-1.1`, text in [`LICENSES/OFL-1.1.txt`](LICENSES/OFL-1.1.txt)), a third-party licence that travels with the font and is not replaced by this project's. Its notice is beside it, in [`NOTICE.txt`](src/renderer/src/fonts/NOTICE.txt), and the licence text ships in the packages' `legal/LICENSES/`.

## REUSE compliance

This repo is [REUSE](https://reuse.software/)-compliant. Every file has a license via an SPDX header or a `REUSE.toml` annotation. Verify with:

```bash
uvx --from "reuse[charset-normalizer]" reuse lint
```

Any new file needs an SPDX header or a `REUSE.toml` entry, or the lint breaks.
