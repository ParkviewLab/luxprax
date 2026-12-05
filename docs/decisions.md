<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# Luxprax: decisions

This is the record of Luxprax's decisions: dated entries that describe what was decided and why, kept as history. Entries stand in the order of their dates, oldest first, and an entry is not rewritten when a later decision changes it; the later entry records the change. Each entry names the decision, the reason as it was recorded, and the alternatives set aside; where the record gives no reason or names no alternative, the entry says so rather than supplying one.

The entries of 2026-11-29 record the decisions of the plan by which Luxprax is built, written that day. The rulings on what Luxprax does are recorded, each with its date and ground, in [`requirements.md`](requirements.md) and [`design.md`](design.md). Questions still open are in the carried documents themselves: the design's "What remains open" and the requirements' passages headed "To be settled" and "Not yet known".

## 2026-11-29: the repository, public, and its licensing

Decided: the repository is `ParkviewLab/luxprax`, public, licensed as Scrinotia and garnet-scoping are. Code, build scripts, configuration and lock files under `AGPL-3.0-or-later`; documentation under `CC-BY-4.0`; the icon and brand assets all rights reserved; a commercial licence available on inquiry; the copyright the owner's; the name and icon treated as unregistered trademarks; REUSE-compliant, checked by `reuse lint`. The Michroma typeface shipped with the application is recorded under `OFL-1.1` with its notice. Reason: Scrinotia and garnet-scoping are public on these terms (read in their `LICENSING.md` on the day), and Scrinotia's licence files, legal-notices scripts and release workflow, which Luxprax copies, assume them. Set aside: none recorded.

## 2026-11-29: four releases, each installable and usable

Decided: Luxprax is built in four releases, each installable and usable.

- **0.1.0, seeing:** the repository set up from Scrinotia's skeleton; the nine readers, with tests; the window in the approved look, with the rows, an opened row, and opening a matter in its right place. It writes nothing anywhere.
- **0.2.0, answering:** the four answers and due dates written back to tangents, proposals and plans; the Spotlighted note and list; the menu-bar figure; notifications; the settings.
- **0.3.0, agents:** the server with its four tools, and its registration on a workstation.
- **0.4.0, checking:** the weekly check's task and prompt, the button, and the reports.

Reason: the readers are the foundation and the part most likely to need correcting against the owner's real files, so they are built and tried before anything writes; each later release adds one kind of risk at a time (writing to notes, serving agents, an unattended run); and the owner has a useful tool after the first, and may alter the rest in the light of using it. Set aside: none recorded.

## 2026-11-29: the documents of record move into the repository

Decided: the documents of record move into the repository's `docs/` in the first release: `docs/northstar.md`, made from the approved purposes by the handbook's northstar template, with its HTML twin; `docs/requirements.md` and `docs/design.md`, carried over with their grounds and dates; and `docs/decisions.md` for what is decided from then on. From that point a change to any of them is made in the repository by pull request. The Library's book `Ideas/Luxprax` keeps the history of how they were reached; its status becomes "ruled" with a pointer to the repository when 0.1.0 is released, and "completed" when 0.4.0 is. Reason: a single source, in the more durable place, under version control and review. Set aside: none recorded.

## 2026-11-29: the build is started in a session of its own

Decided: the owner opens the session that builds Luxprax and gives it the plan, when the owner chooses; the session that wrote the plan does not start it. Its model and effort are therefore the owner's to set when opening it, and the plan gives, as a recommendation, the model and effort the handbook's dispatch rule assigns to the work. Reason: not recorded beyond the decision. Set aside: none recorded.

## 2026-12-04: the build is carried out in the session that wrote the plan

Decided: the plan is executed in the session that wrote it, which alters the entry of 2026-11-29 above, "the build is started in a session of its own". Reason: that session already holds the design's history, and every drawing the plan refers to was settled in it. Set aside: none recorded.

## 2026-12-04: the fourth intent says "no count" when nothing is due

Decided: the fourth intent of the northstar ends "and no count when nothing is due", in place of "and nothing at all when nothing is due"; the design's ground for the menu-bar figure is worded to match. Reason: the menu-bar figure was settled to show the eye symbol at all times; the bare eye shows no number and asks for nothing, and it keeps Luxprax one click away. Set aside: hiding the eye when nothing is due, as the design first had it on 29 November 2026.

## 2026-12-04: issues are read through `gh` for both accounts

Decided: Luxprax lists the issues of both accounts, ParkviewLab's as well as the owner's own, through `gh`, and no longer asks the Engineering Dashboard for issues; the Dashboard is still asked first for pull requests and unreleased merges. Design section 2 is altered accordingly. Reason: the Dashboard gives open issues only as a count for each repository (`open_issues` in hazel-tracking's `docs/endpoints.md`), whilst one matter is one issue, which needs each issue's title and address; the owner ruled "Through gh". Set aside: adding a list of issues to the Dashboard.
