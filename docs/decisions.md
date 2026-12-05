<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# Luxprax: decisions

This is the record of Luxprax's decisions: dated entries that describe what was decided and why, kept as history. Entries stand in the order of their dates, oldest first, and an entry is not rewritten when a later decision changes it; the later entry records the change. Each entry names the decision, the reason as it was recorded, and the alternatives set aside; where the record gives no reason or names no alternative, the entry says so rather than supplying one.

The entries of 2026-11-29 record the decisions of the plan by which Luxprax is built, written that day. The rulings on what Luxprax does are recorded, each with its date and ground, in [`requirements.md`](requirements.md) and [`design.md`](design.md). Questions still open are in the design's "What remains open" and in [`in-flight_ideas.md`](in-flight_ideas.md).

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

## 2026-12-04: a read for being brought forward waits two minutes

Decided: a read for Luxprax being brought forward is made only when two minutes or more have passed since the last read began; the read at start and the read every fifteen minutes are unchanged. Design section 2 is amended accordingly. Reason: three of the nine readers (pull requests, issues and merges not yet released) may call `gh`, which counts against GitHub's rate limits, and switching back to the window several times a minute would otherwise read everything each time; two minutes keeps a figure seen on coming back at most that old. Set aside: none recorded.

## 2026-12-04: Windows installers are built, untried and not supported

Decided: the release builds a Windows installer beside the macOS and Linux ones, as the handbook's `docs/electron-tooling.md` prescribes for an Electron application, although the requirements name only macOS and Ubuntu (requirement 16). The Windows installer is untried and not supported. Reason: where the plan and the handbook differ, the handbook is followed. Set aside: none recorded.

## 2026-12-04: merges not yet released open GitHub's comparison page; the Dashboard gets a window of its own in 0.2.0

Decided: in 0.1.0 a matter under "merges not yet released" opens GitHub's comparison page of its repository's trunks for every repository, ParkviewLab's included, and never the Dashboard. For 0.2.0, Luxprax opens the Dashboard in a window of its own, created on first use and hidden rather than closed, so that later openings are immediate; it asks the page to select and mark the repository's row by a means the Dashboard provides (a change to hazel-tracking, to be made for 0.2.0); and the window is sandboxed and loads only the Dashboard's address from the settings. Design section 8 is amended accordingly. Reason: the Dashboard's address opened in the browser reloads the Dashboard each time, which takes seconds, and cannot point at the repository's row. Set aside: a frame inside the main window, which has no room and would reload; finding the row by searching the page's text, which breaks when the Dashboard's layout changes.

## 2026-12-04: the application's icon is the menu-bar eye

Decided: the icon in `build/` is the menu-bar figure's eye, with its eight rays, drawn large on a teal tile (#BDD5D6, the window's background); the eye is filled with the menu-bar yellow (#F1B935), its outline, pupil and rays in ink (#10181B), with a near-white glint (#F4FBFB) in the pupil. The owner approved it as the fifth draft ("Approve draft 5"); it replaces the placeholder and keeps its all-rights-reserved annotation. Reason: the icon and the menu-bar figure are then plainly the same mark, and the colours are those the window and the figure already use. Set aside: the eye on a yellow tile (drafts 1 to 3), and the thinner lines of drafts 1 to 3, which the owner asked to have thickened; the drafts are kept in the Library beside the design (`attachments/Ideas/Luxprax/app-icon-draft-*.svg`). The menu-bar figure's eye takes the same glint, recorded in `docs/design.md` beside the figure's fit (the owner: "Yes, record it").


## 2026-12-04: Luxprax keeps running on Ubuntu when its window closes

Decided, as a choice of means: on Ubuntu, as on macOS, Luxprax keeps running when its last window closes, and is quit from the menu's Quit or, on Ubuntu, from "Quit Luxprax" in the figure's own menu in the top bar, so that quitting does not need the window; selecting the figure in the top bar brings the window back. Until now it quit on Ubuntu with its last window, which took the figure out of the top bar with it. Reason: the design has the figure always shown (section 4) and one copy kept running (section 1), and the figure now gives a way back to the window, which a closed window on Ubuntu did not have before. Set aside: quitting with the last window, as before, which left the eye shown only whilst the window was open. Windows, untried and not supported, still quits with its last window.

## 2026-12-04: the person named in a Spotlighted line

Decided, as a choice of means the owner may change: the name written as "by" when a person adds an entry to the Spotlighted note, and as "removed by" when one is removed, is read from the operating-system account each time: the first word of the account's full name (`id -F` on macOS, the `passwd` entry's comment on Ubuntu), or the account's name where the full name is empty, its first letter made a capital ("gary" gives "Gary"). No setting is added. Reason: design section 5 asks for "the owner's name", which is not among the ten settings of section 3, and the account already carries it on each machine; the capital, because the full name of the owner's account on the Mac reads "gary", whilst the design's example reads "by Gary". Set aside: a new setting for the name; the fixed word "Gary".

## 2026-12-04: the link that names a matter in a repository or the plans folder

Decided, as a choice of means the owner may change: an entry for a matter in a file of a repository or of the plans folder is named by a Markdown link whose destination is the file's path from the home folder, `~/…`, with its heading after `#`, in angle brackets so that spaces need no escaping: `[<text>](<~/dev/github/<owner>/<repo>/<worktree>/<file>.md#<heading>>)`. The text is the in-flight idea's heading, the plan's title, or a runbook item's first sentence, which is also the text Luxprax sends to Scrinotia to find; the heading of a runbook item is its section, "Open items". An entry is matched by path and heading, and a runbook item by its text as well. Reason: the note is carried between macOS and Ubuntu by Syncthing, so an absolute path would hold on one machine only, whilst both keep the same layout under the home folder; and the items of a runbook share one heading, so the heading alone cannot tell them apart. Set aside: paths relative to a folder of the settings; the reader's own `path:line` id, which moves whenever a line is added above the item.

## 2026-12-04: any address may head a Spotlighted line

Decided, as a choice of means the owner may change: any address may stand at the head of a Spotlighted line, `claude://` included, so that a run of another scheduled task can be spotlighted by its link to the Claude app; an address is matched to a matter by the whole address. Reason: design section 5 names the forms for the Library and GitHub and gives every kind of matter a control to spotlight it, and a run's own address is the only stable thing that names it. Set aside: none recorded.

## 2026-12-05: Luxprax gives no answers to matters; it changes none of them except their due date

Decided, on two rulings of the owner on 5 December 2026. First: "if a type of matter has its own possible states then luxprax should use those. and if a matter has its own way of having its state changed, then luxprax should not change its state. the user should follow the rules for that type of matter. luxprax is a way to find these things, not a way to control them." Then: "let's limit luxprax to being a tool to find and goto matters, not to change them. each matter should already have its own way to change its status. Luxprax is a new tool so lets limit it in this way for now. after i've used it for a while then I'll be better able to judge if it should be allowed to participate in changing the states of some types of matters or not." The owner then corrected the second as to due dates: Luxprax may set or move the `due` property of a tangent, a proposal or a plan, because `due` exists only for Luxprax and no kind of matter has a rule of its own for it.

Consequently the four answers (done, take it up now, look again, drop) are removed from the window and from every code path that wrote them, and with them every write of a status, of an account or reason, and every move of a note; the entry of 2026-11-29, "four releases", is altered in that 0.2.0 no longer includes them. For a tangent, a proposal or a plan, an opened row shows the matter's own state in its kind's own terms (the `status` its home records, or a plan file's status line) and opens the matter in its home, as it does for the other six kinds. Each of the three also has a control "Set reassessment date" (the window says "Reassess on" for the date, since it is a date to look at the matter again and not a deadline; the property keeps the name `due`), which asks for a date and nothing else and writes only `due`, refusing if the note has changed since it was read; it replaces "Look again" as the way a due date is first set or moved. The server for agents (design section 6) has no tool that answers or changes a matter, and none that sets a date. Luxprax's own files are not matters and are unchanged: the Spotlighted note, and the weekly check's reports.

Ground: each of those kinds has its own rules for changing state (a tangent is closed by the `tangent` skill, a plan's status by the rule for plan status, a proposal's by the Library's), so a second way in Luxprax would go round them, and the Purposes say that Luxprax does not own matters and does not act. A due date is different because no home has a rule for it. Set aside: writing an answer back to the matter's note, as pull request 17 built it. Whether Luxprax should take part in changing the state of some kinds of matter is left until the owner has used it for a while, and is then to be taken as a new decision on new grounds. The requirements (2, 5, 6 and 7) and the northstar (its third intent, and its axioms on answers) still describe the four answers; their amendment is for the owner to approve and is not made here.

## 2026-12-05: the Library's Near-term Plans have the row of Plans, and ~/dev/plans is dropped

Decided, on two rulings of the owner on 5 December 2026, after trying a development build. First: "i expected to see plans and near-term plans in the left list", then "split them into two rows"; the books of the Library's `Near-term Plans`, counted with the plans folder in one Plans row by the settlement of 4 December 2026 (requirement 21), became a category of their own, `nearTermPlans`, "Near-term Plans". Then: "ok, let's drop ~/dev/plans from Luxprax for now". The Plans category is removed altogether: its reader, its figure for files with no head, its setting, the plans folder's row in the window and the fixture, and its tests. Near-term Plans stands third, in the place Plans held, and the rows stay nine. The reader of Near-term Plans keeps the rules of requirement 21 as they were: one book is one matter, outstanding whilst the description note's `status` is `proposal`, `ruled` or `deferred`, due by `due`, opened at the description note.

Ground: the owner looked for the two kinds apart and did not find them, and they live in different homes and carry different statuses; as to the folder, of the 71 files in the folder, one carries a head that a program can read; most of the rest are finished work or are not plans at all; and how the folder is to be handled has to be worked out first. The row returns when that is settled. This reopens the choice of 4 December 2026, which set aside a separate row for the cost of a row for two matters, and requirement 20's one-time pass, which is set aside with the row; the new ground is the owner's trial of the build and what it showed of the folder. Consequences of means, none of them a new decision: the Spotlighted note names a book by its description note's path and not by category, so an entry written whilst books were counted under Plans still matches; a file link is judged against the in-flight and runbook rows only when it carries a heading, so an entry for a file in `~/dev/plans` is shown as written, opens its link and is never called gone; a due date is written for tangents, proposals and Near-term Plans books only; a `plansFolder` kept in an existing settings file is ignored without error, and the settings are nine. The northstar says nine kinds of matter and nine rows, and speaks of plans among the kinds; its amendment is for the owner's approval and is not made here.
