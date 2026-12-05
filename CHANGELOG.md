# Changelog

All notable changes to this project are recorded here.

## [Unreleased]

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
