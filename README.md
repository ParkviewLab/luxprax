# Luxprax

<img src="build/icon.png" alt="The Luxprax icon" width="128" align="right">

See what's due and what matters now. Luxprax is a small desktop application for macOS and Ubuntu, made for ParkviewLab developers. It reads the places where ParkviewLab development keeps matters waiting on a decision (Discovered Tangents, in-flight ideas, near-term plans, proposals and ideas, runbooks' open items, GitHub pull requests and issues, reports of scheduled runs, and merges not yet released), shows how many of each are due and how many outstanding, and opens each one where it lives. It also keeps Spotlighted, a shared list of the matters that bear on the work in hand, and gives Claude Code agents the same lists.

Documentation: https://parkviewlab.github.io/luxprax/

## Install

Download from the [download page](https://parkviewlab.github.io/luxprax/downloads/), or from the [releases page](https://github.com/ParkviewLab/luxprax/releases).

## Status

The first release, 0.1.0 ("seeing"), reads the places where waiting matters live and shows them: the window with Everything and its rows, an opened row listing a category's matters with their facts, and each matter opened in its right place. Release 0.2.0 adds the Spotlighted list, kept in a note of the Library: a matter can be put forward with a reason, and an entry is removed from the window, which moves it to the note's Removed section. It adds the menu-bar figure, notifications for a matter that has fallen due and for a report that has arrived, and the settings. A matter under merges not yet released in a ParkviewLab repository opens in a window of the Engineering Dashboard, at that repository's row. The Plans row is replaced by Near-term Plans, the books of the Library's `Near-term Plans`; the plans folder at `~/dev/plans` is not read. Luxprax finds matters and opens them where they live, and gives no answer to any of them: the one thing it writes into a matter is a reassessment date, the `due` property of a tangent, a proposal or a near-term plan, the owner having ruled so on 5 December 2026 (see [`docs/decisions.md`](docs/decisions.md)). Release 0.3.0 adds the server for agents. Release 0.4.0 adds a control in the bar that shows the Engineering Dashboard's window, shows the bar's three controls as icons, whose words are their tooltips, and adds the Appearance setting (Light, Dark, System) with a dark theme. Release 0.5.0 shows the application's version after the name in the bar, and is the first release whose macOS build is signed with the lab's Developer ID and notarized (see [`docs/decisions.md`](docs/decisions.md)). Release 0.6.0 adds the weekly check: the bar's control "Run the check now" starts one run of Claude Code with the check's prompt, the settings' model at high effort, the settings' limit of time, and the Library as its folder, and says when it is running and how it ended; nothing else starts it, Luxprax never running the check on a schedule (decided 7 December 2026; see [`docs/decisions.md`](docs/decisions.md)), and the control glows amber where the last check is more than seven days old or there is none; a check running on another computer is marked in the Library's book note, so that a press there starts nothing; the bar shows the date of the last report, which opens it; and the newest eight reports are kept, the others going to the system's trash after a run that finished. The options that govern what a run may read and write were confirmed by a run made with the owner watching on 7 December 2026 (see [`docs/design.md`](docs/design.md), section 7). Release 0.8.0 adds the search: a search box in the bar searches the waiting matters as the owner types, matching a literal string against each matter's title, where it comes from and its own text, and shows the matches in the right column grouped by kind, newest first where the kind records the day a matter was raised; agents have the same search as a fifth tool on the server (requirement 22). Release 0.9.0 carries the server's registration as a Claude Code plugin at the app's version, installed from Help, Agent Set-up…, in place of the hand-run `claude mcp add` (requirement 23). Intent, requirements and design are in [`docs/`](docs/northstar.md).

`npm run counts` prints the nine rows for this machine without opening the window, read with the settings' first values (a setting changed in the window is not applied).

## The server for agents

Whilst Luxprax runs, it serves agents on this machine over MCP at `http://127.0.0.1:35870/mcp`, and nowhere else. An agent can read the nine rows, the matters of a category in the window's order (the in-flight ideas in one list, where the window groups them by repository), with where each lives and the link that names it, and the Spotlighted list; it can search the waiting matters for a string, as the window's search does, and have the matches grouped by category with the reason each matched; it can add an entry to the Spotlighted list, and can change nothing else: it cannot remove an entry, set a date, start the weekly check, or change a matter.

Luxprax carries the server's registration as a Claude Code plugin, `luxprax@luxprax`, at the app's own version (requirement 23). Install it from Help, Agent Set-up…: the window shows whether Claude Code is found and whether the plugin is installed, turned off or at another version, and its Install or Update button runs Claude Code's own plugin commands; then restart Claude Code, or run `/reload-plugins` in a session. Luxprax copies the plugin at each start to `claude-plugin` in its own data folder, and changes nothing in Claude Code's configuration folder. The window also lists the commands, to run by hand where the button cannot be used; for a first install they are:

```bash
claude plugin marketplace add '<Luxprax data folder>/claude-plugin'
claude plugin install luxprax@luxprax
```

The window gives the folder's exact path, which is in Electron's folder for the app's data, under `~/Library/Application Support` on macOS and `~/.config` on Ubuntu. A server registered by hand before the plugin, with `claude mcp add`, should be removed once the plugin is installed, so that the tools are not listed twice; Agent Set-up says when one is still present, and does not remove it:

```bash
claude mcp remove --scope user luxprax
```

The same install or update can be run without the window, by a person or a set-up program, whether or not Luxprax is open, and on Ubuntu with no display, as over SSH; it prints one line of JSON and exits with 0 only where every step succeeded and the plugin is now at the app's version or newer, and 1 otherwise. Run the binary itself, as below: `open -a Luxprax --args --agent-setup` would only bring an open Luxprax forward (requirement 23):

```bash
/Applications/Luxprax.app/Contents/MacOS/Luxprax --agent-setup
```

Claude Code names a plugin's tools after the plugin, so the tools are now `mcp__plugin_luxprax_luxprax__counts` and so on, where a hand registration gave `mcp__luxprax__counts`.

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

A run from source keeps its own data folder, `luxprax-dev` beside the installed app's, so that it has settings and a copy of the plugin of its own; it still cannot run at the same time as the installed app, both serving one port.

## Releasing

Releases are tag-driven, as the ParkviewLab handbook's `releases.md` describes: a `v*` tag on `main` builds the macOS and Linux installers and attaches them to a GitHub Release. No Windows installer is built: Luxprax is made for the machines of the ParkviewLab development lab, none of which runs Windows, and the decision is recorded in [`docs/decisions.md`](docs/decisions.md).

Luxprax is licensed under AGPL-3.0-or-later, and a commercial licence is available; see [`LICENSING.md`](LICENSING.md). The name Luxprax and its icon identify this project and are not covered by that licence.

---
<sub>© 2026 Gary Frattarola · Licensed under [CC-BY-4.0](LICENSES/CC-BY-4.0.txt)</sub>
