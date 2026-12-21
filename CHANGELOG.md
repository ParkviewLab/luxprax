# Changelog

All notable changes to this project are recorded here.

## [Unreleased]

## [v0.12.0] - 2026-12-20

### Highlights

The "Pull requests" and "Issues" rows are now labelled "GitHub pull requests" and "GitHub issues", a change that carries through the window, the server's counts, search and spotlighted listings, and the search column. Spotlighted entries whose file link points at a clone that is not present on this computer now open the file's page on GitHub for the relevant branch, jumping to the heading anchor when the link names one; any other missing file still opens its folder with a message naming the file.

### Features

- Label the GitHub rows "GitHub pull requests" and "GitHub issues" (#88)
- Open a Spotlighted file on GitHub where its clone is absent (#89)

## [v0.11.0] - 2026-12-20

### Highlights

Opening a matter in Scrinotia now also reveals it in Scrinotia's file tree, since every `scrinotia://open` link carries `reveal=1`; older Scrinotia versions ignore the parameter. On macOS, the readers now locate `gh` when Luxprax is started at login or from the Finder, which previously failed with `spawn gh ENOENT` and left issues unread and pull request and unreleased-merge data incomplete. The repository's requirements, design and decisions documents have also been reworded to drop pointers to a private notes vault that readers cannot open.

### Features

- Ask Scrinotia to reveal an opened matter in its file tree (#86)

### Bug fixes

- Find gh when Luxprax is started at login on macOS (#85)

### Docs

- Refer to no file outside the repository's readers' reach (#84)

## [v0.10.2] - 2026-12-13

### Highlights

`--agent-setup` now works on Linux machines with no display, such as over SSH: previously it aborted with "Missing X server or $DISPLAY" and printed no JSON line. On Linux the command now restarts itself with `--ozone-platform=headless` unless an `--ozone-platform` argument is already given, and exits with that run's status; macOS and Windows behaviour is unchanged. Clean-up during the copy step also no longer deletes temporary files belonging to another running process, while those left behind by ended processes are still removed.

### Bug fixes

- --agent-setup runs on Linux with no display (#82)

## [v0.10.1] - 2026-12-13

### Highlights

`--agent-setup` now exits 0 only when every step succeeded and the plugin ends up at the app's version or newer; otherwise it exits 1 and reports which step failed. The practical change from the previous release is that a failed copy of the plugin to `<userData>/claude-plugin` now exits 1 even when the installed plugin was already current. Plugins that are turned off continue to be updated and remain off.

### Bug fixes

- --agent-setup exits 1 when any step fails, a failed copy included (#79)

## [v0.10.0] - 2026-12-12

### Highlights

Luxprax can now be run with `--agent-setup`, which performs the same install-or-update of the Claude Code plugin as the Install or Update button in Help, Agent Set-up…, but without opening a window. It takes no single-instance lock, so it runs alongside an already-open copy and leaves it untouched, and it prints a single line of JSON describing the plugin version before and after, the commands run and whether each succeeded. It exits 0 when the plugin ends up at the app's version or newer and 1 otherwise, with an `error` field carrying the first line of stderr from any failed command. Hand registration of the plugin remains available.

### Features

- --agent-setup installs or updates the plugin without a window (#78)

## [v0.9.0] - 2026-12-12

### Highlights

Luxprax now ships its MCP server's registration as a Claude Code plugin, `luxprax@luxprax`, which carries only the `.mcp.json` pointing at the local server — no hooks, skills or rules text — and is copied into the app's user data folder at each start, stamped with the app's version. A new Help, Agent Set-up… window reports whether Claude Code was found and where, the plugin's state against the current version and whether it is disabled, which configuration folder was read, and whether an old hand registration of the server is still present, offering the removal command to copy rather than running it; an Install or Update button appears when it applies and drives Claude Code's own commands. Runs from source now use a separate `luxprax-dev` user data folder, so a source build and the installed app keep their own plugin copies while still excluding each other through the single-instance lock. Note that tool names become `mcp__plugin_luxprax_luxprax__…` once the plugin is in use.

### Features

- Help, Agent Set-up… installs Luxprax's Claude Code plugin (#75)

### Docs

- Luxprax carries its agents' route as a Claude Code plugin (#74)
- Describe the agents' plugin as released in 0.9.0 (#76)

## [v0.8.0] - 2026-12-10

### Highlights

This release adds a search across waiting matters: a search box in the bar, reachable with Command-F or Control-F, matches a literal string against each matter's title, provenance and text from the second character typed, and shows the results in the right column as a tree grouped by kind, newest first within a kind, each result stating why it matched. The search can be dismissed with Escape, the cross, the "← Spotlighted" foot or a row of Everything, and kinds that have never been read are named so it is clear what was not searched. Agents gain a fifth, read-only `search` tool over the same results, which reports a matter's kind, match reason and day raised but never its text. The README and the design documentation were updated to cover the search, to link the documentation and download pages, and to state that Luxprax is made for ParkviewLab developers.

### Features

- The search over a reading, and what each reader gives it (#68)
- A search box in the bar, its answer a tree in the right column (#69)
- A search tool for agents over the window's search (#70)

### Docs

- Link the documentation site and the download page (#64)
- Say that Luxprax is made for ParkviewLab developers (#65)
- Add the idea of a search across the waiting matters (#66)
- Add requirement 22, a search across the waiting matters (#67)
- Describe the search in the status paragraph (#71)
- Describe the search as released in 0.8.0, and list its tool (#72)

## [v0.7.0] - 2026-12-09

### Highlights

This release publishes a documentation site, with an introduction page and a downloads page listing the macOS, Ubuntu and AppImage installers for the release along with install steps. Luxprax now ships with no address for the Engineering Dashboard: a fresh install has the Dashboard control disabled with a tooltip explaining that no address is set, and reads ParkviewLab's pull requests and unreleased merges through `gh` until an address is entered in the settings; existing settings files that already hold an address are unaffected. The northstar page's footer now names its CC-BY-4.0 licence as plain text rather than a link that returned 404 on the published site, and the package metadata now records the project homepage.

### Features

- A documentation site with an introduction and a download page (#60)
- Ship with no address for the Engineering Dashboard (#62)

### Docs

- Name the licence in the footer without linking its file (#61)

### Maintenance

- Name the project's homepage in package.json (#59)

## [v0.6.1] - 2026-12-08

### Highlights

The Linux package now installs the application icon at the sizes the hicolor theme actually lists (16 through 512 px), so GNOME's Dock and app switcher should show the app's own icon instead of the generic one. The remaining changes are documentation: a record of the first measure of the weekly check's accuracy, in which both "Not as recorded" findings from the 7 December 2026 run were confirmed correct, and a sketch of a possible post-run review flow for stepping through a report's findings one at a time.

### Bug fixes

- Install the icon in the sizes the Linux icon theme lists (#57)

### Docs

- Record the first measure of the weekly check's findings, two right of two (#55)
- Add the idea of a review of the check's findings when a run ends (#56)

## [v0.6.0] - 2026-12-07

### Highlights

This release adds the weekly check: a "Run the check now" control starts a single Claude Code run against the Library, which examines waiting matters category by category and writes one dated report into `Luxprax/Weekly checks`, with the bar showing and opening the newest report, a red glow on the control when the last check is more than seven days old or missing, a marker that keeps a second computer from starting a check whilst one is running, and only the newest eight reports kept. Checks run only when the button is pressed; there is no schedule, and a run is started only once Claude Code is confirmed signed in. The opened row of in-flight ideas is now grouped as a tree by repository, and the application icon is sky blue with a white eye in place of teal and yellow.

### Features

- Add the weekly check's prompt as the luxprax-weekly-check task's source (#40)
- The weekly check started by the button, the last report in the bar, and reports marked opened (#41)
- Show the opened row of in-flight ideas as a tree by repository (#44)
- Run the weekly check on Friday at 18:00 from Luxprax itself (#47)
- Start the check by the button alone, mark it in the Library, keep the newest eight reports (#50)

### Bug fixes

- Check Claude Code's sign-in before a run, light the running control, and correct the run's options after the first trial (#42)
- Let the weekly check reach every category: list_waiting in pages, and a prompt that goes on past refused commands (#43)
- Run the weekly check at high effort (#45)
- Let the weekly check run git in the clones, and deny --output (#46)
- Correct the review's four defects and six stale statements before 0.6.0 (#48)
- Recolour the application's icon, sky blue with a white eye (#49)
- Give a later page of list_waiting from the reading its first page named (#51)

### Docs

- The 0.5.0 release run confirmed that the macOS build is signed and notarized (#39)
- Record the run's options as confirmed by the watched run (#52)
- Describe the weekly check as released in 0.6.0 (#53)

## [v0.5.0] - 2026-12-06

### Highlights

The bar now shows the application's version immediately after the name, for example "Luxprax 0.4.0", so the running version can be read without opening About. Apple signing secrets are now shared with the repository, so the existing release workflow is expected to produce a signed and notarized macOS build for the first time; earlier unsigned builds could fail to reach the Dashboard on the local network, though this has yet to be confirmed from an actual release run. The weekly check remains unimplemented and has moved to the next release, with its disabled control's tooltip now reading "Run the check now (from 0.6.0)".

### Features

- Show the application's version after the name in the bar (#36)

### Docs

- Release the version in the bar as 0.5.0, with the Apple secrets shared for a signed macOS build; the weekly check becomes 0.6.0 (#37)

## [v0.4.0] - 2026-12-05

### Highlights

The toolbar gains a control that opens the Dashboard window directly, and its three controls — the check, the Dashboard and Settings — are now icons with the former wording kept as tooltips and accessible names. A new Appearance setting offers Light, Dark and System, defaulting to System and taking effect immediately, with a dark theme applied across the application's windows including the About and Open Source Licenses pages. The Dashboard control is disabled while no Dashboard address is configured, and the weekly check is now scheduled for a later release, as its control's label states.

### Features

- A control in the bar shows the Dashboard's window, and the bar's controls become icons (#32)
- Add an Appearance setting (Light, Dark, System) and a dark theme (#33)

### Docs

- Release the Dashboard's control, the bar's icons and the Appearance setting as 0.4.0; the weekly check becomes 0.5.0 (#34)

## [v0.3.0] - 2026-12-05

### Highlights

This release adds an MCP server inside Luxprax at `http://127.0.0.1:35870/mcp`, bound to the loopback address only, offering four read-and-add tools: `counts` for the nine rows as the window shows them, `list_waiting` and `list_spotlighted` for the underlying matters and entries, and `spotlight` for adding an entry; every answer is read at the moment of asking, and nothing else can be changed through it. If the port cannot be bound, Luxprax starts as before and logs a line. Windows installers are no longer built, leaving macOS and Linux, and the README, design and requirements documents have been corrected where the code or later decisions had overtaken them.

### Features

- The server for agents, with its four tools (#29)

### Docs

- The handbook no longer prescribes a Windows installer (#28)
- Correct stale and wrong statements ahead of 0.3.0 (#30)

### Maintenance

- Stop building the Windows installer (#27)

## [v0.2.0] - 2026-12-05

### Highlights

Luxprax now lives in the menu bar or top bar as an eye icon showing the count of what is due, with optional notifications for matters falling due and reports arriving, a settings view in the window, start at login, and, on Ubuntu, a top-bar menu that keeps the app running after its window closes. A Spotlighted list in the right column, backed by `Luxprax/Spotlighted.md` in the Library, lets you mark and remove matters, and merges not yet released for ParkviewLab repositories open the Engineering Dashboard in a window of their own, falling back to GitHub's comparison page. Luxprax now opens every matter in its home and changes nothing but the `due` property: the Done, Take it up now, Look again and Drop answers are gone, replaced by a "Set due date" control on tangents, proposals and plans, with each matter's own state shown in its kind's terms. The third row is now Near-term Plans, drawn from the Library collection of that name, as `~/dev/plans` is no longer read, and an opened list keeps its scroll position when you return to the window.

### Features

- The application's icon is the menu-bar eye, with a glint (#15)
- Merges not yet released open at the Dashboard's row, in a window of its own (#16)
- Write answers back to tangents and plans, refusing a changed note (#17)
- The menu-bar figure, notifications and the settings view (#18)
- The Spotlighted note, its list and the control to spotlight a matter (#19)
- Near-term Plans row in place of Plans; ~/dev/plans no longer read (#23)

### Bug fixes

- Keep how far an opened list was scrolled across a redraw (#22)
- The faults the review of 0.2.0 found (#24)

### Docs

- Luxprax finds and opens matters and writes only their reassessment date (#21)
- Bring the documents current before 0.2.0 (#25)

### Other changes

- Luxprax finds and opens matters and changes none but their due date (#20)

## [v0.1.0] - 2026-12-04

### Highlights

This first release is a desktop application that gathers what is due from nine sources — tangents, proposals and ideas, reports of scheduled runs, in-flight ideas, plans, runbook items, pull requests, issues and unreleased merges — and shows them in a single window with a total due, per-category rows, and an opened row listing individual matters, refreshed at startup, on focus and every fifteen minutes, with the last good readings kept when a source fails. Clicking a matter opens it where it belongs: Markdown in Scrinotia (at a runbook item's own line, and with the Find bar pre-filled when Scrinotia 0.30.0 or later is installed), pull requests and issues on GitHub, unreleased merges on GitHub's comparison page, and scheduled runs in the Claude app. Rows sourced from the Engineering Dashboard show the age of their answer and mark approximate figures as such, and Help offers Open Source Licenses and About windows; an `npm run counts` command prints the nine rows from the command line.

### Features

- Scaffold the Luxprax Electron app from Scrinotia's skeleton (#1)
- The nine readers, the settings and npm run counts (#4)
- The window, with Everything, Spotlighted and an opened row, reading every fifteen minutes (#5)
- Open a matter in its right place (#6)
- Help → Open Source Licenses and About windows (#8)
- A runbook's item opens at its own line (#10)
- Show the Dashboard's age and "approximate"; open merges on GitHub; bring the documents current before 0.1.0 (#11)
- Find a runbook item or an in-flight idea in Scrinotia (#13)

### Docs

- The documents of record (northstar, requirements, design, decisions) (#2)
- The fourth intent says no count when nothing is due (#3)
- The northstar's HTML twin (#7)
- State what 0.1.0 does (#9)
- Open matters with Scrinotia's find (#12)
