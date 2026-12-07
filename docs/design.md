<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# Luxprax: design

The design of Luxprax, begun on 29 November 2026 on the owner's word ("Yes, begin design"). It follows from [the requirements](requirements.md) and from "Found out before design" (in the Library's `Ideas/Luxprax/`). It is put to the owner a section at a time; each section says whether it is proposed or approved, and an approved section carries its date and ground.

**All eight sections were approved by the owner on 29 November 2026.** What remains open, none of it a decision about what Luxprax does:

- The opened row and the settings were drawn in the approved look and approved on 30 November 2026; the menu-bar figure was settled on 4 December 2026 ("let's go with this for now"). The owner expects to adjust the look.
- The Claude app's link is untried on Ubuntu; section 8 states what Luxprax does if it fails there.

## 1. What Luxprax is built with

Approved by the owner on 29 November 2026 ("Yes, Electron").

- **Electron, with electron-vite and electron-builder,** in plain JavaScript, with vitest for tests and eslint for checks. Scrinotia and garnet-scoping are both built so (read in their `package.json` on the day).
- **No interface framework.** The display is nine rows, two lists and a few controls; it is written directly, as Scrinotia's is.
- **One copy, kept running.** A second launch brings the running copy forward, by the single-instance arrangement Scrinotia gained in 0.27.0. Starting at login is offered and is off until turned on.
- **A repository of its own,** `ParkviewLab/luxprax`, in the handbook's layout, with the handbook's checks and the legal-notices scripts the two sister applications already carry.
- **Packaged for macOS and Ubuntu** as those two are, which is requirement 16. The macOS build is signed with the lab's Developer ID and notarized when the release workflow has the Apple secrets, and is built unsigned when it has not; the releases through 0.4.0 were built unsigned, the secrets not then being shared with the repository (added 6 December 2026; see `decisions.md`).
- **It reaches the network only through `gh` and the Engineering Dashboard,** for pull requests, issues and unreleased merges; everything else it reads is a file on the machine. (Corrected 4 December 2026: the Dashboard, read over HTTP since 29 November, was not named here.)

**Ground.** Two of the owner's applications already build, package and release on both systems with exactly these means, so the build, the checks and the release procedure are known and need not be worked out again; what Luxprax must do (read files, run `gh` and `git`, show a small window, post a system notification, open a link, serve agents on the same machine) is all within what those applications already do.

**Set aside** (for section 1).

- Tauri with Rust: a smaller program, but a second way of building desktop applications to keep up beside the first.
- A panel inside the Claude desktop app: it would vanish when that app is closed, and requirement 16 settles a separate application.
- A program without a window, living only in the menu bar: requirement 4 asks for rows that are always visible, and a menu bar shows a number at most. A menu-bar figure beside the window is left for the section on the display.

## 2. How each of the nine places is read

Approved by the owner on 29 November 2026 ("Yes, approved"), as amended to refer to the settings of section 3.

Luxprax reads when it starts, when it is brought forward, and every fifteen minutes whilst it runs (requirement 8). Each category has a reader, a small piece of the program that returns that category's matters and nothing else, so that one can be corrected without touching the others. Each matter a reader returns carries the five facts of requirement 1 so far as its home states them.

**Altered 5 December 2026,** on the owner's words "split them into two rows" and then "ok, let's drop ~/dev/plans from Luxprax for now" (requirement 21): the Plans row is removed, the plans folder not being read, and the books of the Library's `Near-term Plans` are a category of their own, Near-term Plans, in the third place. The places remain nine, and the table below is read with that change. Ground: of the 71 files in the folder, one carries a head that a program can read; most of the rest are finished work or are not plans at all; and how the folder is to be handled has to be worked out first. The row returns when that is settled.

**Amended 4 December 2026, in building the window:** a read for Luxprax being brought forward is made only when two minutes or more have passed since the last read began; the read at start and the read every fifteen minutes are unchanged. Ground: three of the nine readers (pull requests, issues and unreleased merges) may call `gh`, which counts against GitHub's rate limits, and switching back to the window several times a minute would otherwise read everything each time; two minutes keeps a figure seen on coming back at most that old.

| Category | Read from | One matter is | Outstanding when | Can be due |
|---|---|---|---|---|
| Tangents | the notes in the Library's `Tangents/Discovered Tangents` | one note | the note is in that folder | yes, by `due` |
| In-flight ideas | `docs/in-flight_ideas.md` and `docs/*_ideas.md` in each repository's `main` worktree | one heading at the file's entry level | the heading is present | no |
| Plans (removed 5 December 2026: not read) | the head of each Markdown file in `~/dev/plans`; and the description note of each book in the Library's `Near-term Plans` (added 4 December 2026, requirement 21; the books are the next row from 5 December 2026) | one file whose `kind` is `plan`; or one book whose description note has `form: "Plan"` (altered 4 December 2026) | for a file, `status` is anything but `complete` or `withdrawn`, a status outside the rule being named among the reading's problems (altered 4 December 2026; first, `status` is `awaiting go-ahead`, `in execution`, `waiting` or `unknown`), a file with no head being counted apart, as unclassified; for a book, `status` is `proposal`, `ruled` or `deferred` | yes, by `due` |
| Near-term Plans (5 December 2026, in the place of Plans) | the description note of each book in the Library's `Near-term Plans` | one book whose description note has `form: "Plan"`; the collection's own note is not a book | `status` is `proposal`, `ruled` or `deferred`, a status outside the Library's being named among the reading's problems and not counted | yes, by `due` |
| Proposals and ideas | the description note of each folder in the Library's `Proposals` and `Ideas` | one folder | `status` is `proposal`, `ruled` or `deferred` | yes, by `due` |
| Runbooks' open items | the "Open items" section of each runbook in Development-Lab's `main` worktree | one item of that section's list | the item is present | no |
| Pull requests | the Dashboard's endpoint for ParkviewLab; `gh` for the owner's own account, and for ParkviewLab when the Dashboard cannot be reached | one pull request | it is open | no |
| Reports of scheduled runs | the notes in the Library's `Luxprax/Weekly checks`; and the Claude app's records of sessions started by a scheduled task | one report, or one run | not yet opened by the owner | no |
| Issues | `gh`, for both accounts | one issue | it is open | no |
| Merges not yet released | the Dashboard's endpoint for ParkviewLab; `gh` otherwise, as for pull requests | one repository | by the Dashboard's rule: merged pull requests no release carries, back-merges left out | no |

**Particulars.**

- **Which repositories.** Every repository laid out as the handbook says in any of the folders listed in the settings (section 3); the list begins with `~/dev/github/ParkviewLab` and `~/dev/github/garycoding`.
- **The Library, the plans folder, the repository holding the runbooks and the GitHub accounts** named in the table are likewise settings, with the values the table gives as their first. *Altered 5 December 2026: the plans folder is no longer a setting.*
- **The entry level of an in-flight file** is the shallowest heading level below the file's title that occurs more than once. This is the rule requirement 19 left to design.
- **"The owner's repositories", for `gh`,** are those of the owner's own account and of the ParkviewLab organization. Offline, or where `gh` fails, the three rows (pull requests, issues and merges not yet released) show their last figures, marked as not current; where only part of a read fails, as when one account is read and the other is not, the row shows the partial figure, marked as not current. (Altered 4 December 2026: "the two rows", and the partial failure unstated.)
- **The Engineering Dashboard is asked first** for pull requests and unreleased merges (amended 29 November 2026, "Yes, amend them", after the owner began adding endpoints to it for other programs). Its answers state when they were gathered, and Luxprax shows that age. Its scope is the ParkviewLab organisation alone, by the owner's ruling in that work, so the owner's own account is read through `gh`; and when the Dashboard cannot be reached, `gh` reads ParkviewLab as well and the figure is marked as not from the Dashboard. The endpoints were released in hazel-tracking 0.2.0 and deployed to trixie on 29 November 2026; their authority is `docs/endpoints.md` in ParkviewLab/hazel-tracking, and what follows was confirmed against the running service the same day by the agent in the Luxprax session. Altered 4 December 2026: issues are read through `gh` for both accounts, because the Dashboard gives open issues only as a count for each repository (the owner: "Through gh").
  - **Pull requests:** `GET <the Dashboard's address>/api/v1/pull-requests`, gathered afresh on every request. `pull_requests` is a fact whose value is the list of open pull requests into the integration trunks, back-merges left out, each with its repository, number, title, address and status.
  - **Unreleased merges:** `GET <the Dashboard's address>/api/v1/repositories`, shared for up to 300 seconds whilst the last full gather was wholly successful, and otherwise gathered afresh, which takes 6 to 15 seconds. For each repository, `unreleased.pull_requests` gives the merged pull requests no release carries; a repository is a matter under "merges not yet released" when that value is above nought.
  - **Every fact has one of three forms:** `{"state": "gathered", "value": …}`; `{"state": "not_gathered"}`, which Luxprax shows as "not current" and never as nought; or `null`, where the fact does not apply.
  - **Every answer carries** `gathered_at`, `age_seconds` and `problems`. The service answers 200 for any answer, a partial one included, and 503 only where the gather itself failed, in which case Luxprax falls back to `gh`.
  - **Luxprax allows these requests 20 seconds,** since a fresh gather may take 15.
- **Merges not yet released are no longer read from the clones,** as first approved. A clone that is behind its remote would have given a figure different from the Dashboard's for the same repository, and the Dashboard's would have been the true one. Where `gh` is the source, Luxprax applies the Dashboard's written rule as nearly as `gh` allows and says that the figure is approximate.
- **Whether a weekly report has been opened** is a property in the report's own note, written when the owner opens it through Luxprax (see section 7).
- **Whether a run of another scheduled task has been opened** is read from the Claude app's own record of the session, which holds the task's name, when the run last did anything, and when the session was last looked at; a run looked at after it finished counts as opened. This was found in the app's files on the owner's Mac on the day and answers the question requirement 9 left open. It is the app's private record, which may change without notice; should it stop being readable, such runs are shown for fourteen days after they finish.

**Ground.** One reader for each category keeps a fault in one from hiding the rest, and makes each rule of counting a thing that can be read in one place and tested by itself. Every rule in the table is one already settled in the requirements; the particulars are the choices of means the requirements left open.

**Not read by Luxprax:** anything that needs judgement (whether a plan's step was quietly done, whether a tangent is overtaken). That is the weekly check's, in its own section.

## 3. Settings

Approved by the owner on 29 November 2026 ("Yes, write it in"), after the owner proposed that the folders holding repositories be a list kept in Luxprax's settings and asked what else belonged there.

A thing is a setting only if it differs from one machine to another, or is a preference the requirements or the design give the owner. There are ten. *Altered 5 December 2026: there are nine, the plans folder having been removed (requirement 21); a value stored for it by an earlier build is ignored. Altered again 5 December 2026: there are ten, the appearance having been added on the owner's word ("can we add a setting to the settings screen for choosing light mode, dark mode, or system").*

| Setting | First value |
|---|---|
| Folders that contain repositories, a list to which folders are added and from which they are removed | `~/dev/github/ParkviewLab`, `~/dev/github/garycoding` |
| The Library's folder | `$PARKVIEWLAB_LIBRARY` if set, otherwise `~/dev/ObsidianVaults/LibraryVault` |
| The plans folder (removed 5 December 2026) | `~/dev/plans` |
| The repository holding the runbooks | Development-Lab |
| GitHub accounts read through `gh` | the owner's own account, and ParkviewLab |
| Notifications: a matter falling due; a report arriving (requirement 10) | each off |
| Start at login | off |
| The Engineering Dashboard's address (added 29 November 2026) | `http://trixie.local:35850` |
| Stay above other windows (added 29 November 2026, "Yes, a setting") | off |
| The weekly check's model, and the limit of time for a run started by the button | Sonnet; twenty minutes (section 7) |
| Appearance: Light, Dark or System (added 5 December 2026); System follows the machine's appearance and changes with it | System |

**Where they are kept.** In a file on each machine, in the place the operating system gives an application for its settings, and not in the Library, since the paths differ from machine to machine. This is a store of settings and not of matters, so requirement 8 stands.

**Deliberately not settings.**

- How often Luxprax reads: fifteen minutes, fixed, until there is a reason to vary it.
- The rules of counting: they are requirements, and a setting would let two machines disagree about what is outstanding.
- Which program opens a matter: fixed by requirement 14.

**Ground.** Every setting is a thing that can be wrong and must be looked after, so there are as few as the two machines' differences and the owner's settled preferences require.

## 4. The display

The arrangement of the window at rest was approved by the owner on 29 November 2026 ("Yes, keep Everything").

One window in landscape, about twice as wide as it is tall, meant to be left open.

```
Luxprax 0.5.0                                last report 24 Nov  [radar] [mark] [gear]
---------------------------------------------------------------------------------------
Everything                        3 due | Spotlighted                                4
                      due  outstanding  |   garnet-scoping
Tangents                2          102  |     Operating-system notifications ...     x
In-flight ideas         -           91  |     Sessions as tabs ...                   x
Near-term Plans         1           12  |   handbook
Proposals and ideas     0           19  |     Whether the handling of tangents ...   x
Runbooks' open items    -            7  |   no project
Pull requests           -            2  |     Session notes kept by ...              x
Reports of scheduled runs -          1  |
Issues  not current     -           21  |
Merges not yet released -            6  |
```

The figures and entries in the sketch are illustrations, not counts.

- **One bar across the top:** the name at the left, followed by the application's version, the plain number ("Luxprax 0.5.0"), on the name's baseline, in its colour and face, at 0.8 of its size, the name's block widening only as far as the number requires (added 5 December 2026); at the right the date of the last report, which opens that report, the control "Run the check now", the control "Dashboard" (added 5 December 2026), and the settings (the report's date and the control are the weekly check's; see section 7).
- **Two columns beneath it,** each with a heading that carries its figure on the same line: "Everything" with the total due, and "Spotlighted" with its count.
- **Everything** holds the nine rows, each with the category's name, how many are due and how many outstanding. The six kinds that cannot be due show a dash and not a nought. A note that belongs to a row ("+52 unclassified", "not current"; altered 5 December 2026: the first is no more, the plans folder not being read) sits beside the row's name on the same line.
- **Spotlighted** holds the list, grouped by project in alphabetical order with the entries that have no project last, and scrolls by itself when it is longer than its space. Each entry has a control to remove it, which moves it to the dated record (requirement 15); nothing but that control removes one.
- **No label runs onto a second line.** A title too long for its space is cut short with an ellipsis and shown in full when pointed at.
- **Nothing that judges** (requirement 4): no colour for the size of a backlog, no trend, no target. A due figure above nought is marked, and that is the only emphasis; how it is marked is in "The look" below, which replaced the heavier type first written here.

**Amended 5 December 2026,** on the owner's word ("i think we should add a button to the Luxprax top chrome to show the dashboard window. sometime i just want to see the daskboard to see what's going on there."). The bar carries a control "Dashboard" immediately to the left of "Settings", drawn as the bar's other controls are. Selecting it shows the Dashboard's window (section 8). Whilst the settings hold no web address for the Dashboard, the control is shown disabled, as "Run the check now" is, and its title says that no address is set for the Dashboard in the settings; it is enabled, without a restart, once an address is set in the settings view, and disabled again should the settings cease to hold one. Where the window cannot be shown, the bar says why beside the control until the control is next selected or the settings change.

**Amended 5 December 2026,** on the owner's word ("icons only. make the gear turn on mouse over."), chosen from drawings put to the owner that day. The bar's three controls show icons and no words; in the sketch above they are `[radar]`, `[mark]` and `[gear]`. Each control keeps the theme's outline and height, and the three are of one size. "Run the check now" is a radar: a circle with a sweep and a dot; the dot is at the upper right and the sweep rests at the lower left (*altered 6 December 2026 on the owner's word: until then the dot was at the lower left and the sweep rested at the upper right*). The Dashboard's control is GitHub's mark in outline (Tabler Icons' `brand-github`), with two eyes added by this project (LICENSING.md). "Settings" is a gear (Tabler Icons' `settings`). Each moves only whilst the pointer is over it, never at rest, never whilst the control is shown disabled, and never where the system asks for reduced motion (with one exception, ruled 6 December 2026 and given below under "Covered elsewhere": the radar also sweeps for as long as a run of the check is in progress): the radar's sweep turns once in 2.6 seconds, and as its leading line passes the dot the dot swells and a ring spreads from it and fades; the eyes blink twice and pause, every 2.2 seconds; the gear turns once in 3.2 seconds. The words become each control's tooltip and its accessible name: "Run the check now" (altered 6 December 2026: until the check was built it was shown disabled, still, as "Run the check now (from 0.6.0)"); "Show Dashboard", or, whilst no address is set, "No address is set for the Dashboard in the settings"; and "Settings". The icons take every colour from the theme's variables, so that a change of the variables alone recolours them.

**How it was reached.** The agent first drew a tall, narrow window with the total at the top, the rows, the list beneath them and the controls at the foot. The owner judged it "terrible", cut the drawing into its four parts on the session's board and laid them out as above: the bar across the top, the rows at the left, the list at the right. At that width the first drawing had also let labels run onto two lines and a button's text out of its box. The owner then moved the total due onto the left column's heading line, to match the count on Spotlighted's. For that column's heading the owner had written "Everything" and asked whether a better word existed; the agent proposed "Waiting" and, asked whether it was really better, withdrew it.

**Ground for "Everything".** Beside "Spotlighted" it states the relation between the two columns at a glance, the whole and what has been picked out of it; and it cannot be read as the program's own state, as "Waiting" could.

### An opened row

Approved by the owner on 29 November 2026 ("Yes, approved"), from a drawing placed on the session's board.

![An opened row, draft 1](images/display-opened-row-draft-1.png)

- **The Everything column stays where it is,** with the opened row marked. Selecting another row opens that one; the counts are never out of sight, as requirement 4 asks.
- **The right column shows the opened category** in place of the Spotlighted list, under a heading that names the category and gives its figure.
- **For tangents, proposals and plans (from 5 December 2026, the plans being the Library's near-term plans)** the matters due come first, most overdue first. Each has its title, which opens it in its home (section 8); three lines of facts (its project and dates; why it waits; its state); a control to set its due date, labelled "Set reassessment date", the date itself reading "reassess on ..."; and a control to spotlight it, which asks for the project name, prefilled where it can be. Its state is the value its home records, in its kind's own terms and as written there: a tangent's `status`, a proposal's or a Library plan's `status`. "Set reassessment date" asks for a date only, and writes only the `due` property of the note that carries the matter's properties, refusing if that note has changed since it was read; it is also how a due date is first set or moved. Luxprax gives no answer to a matter and changes nothing else in it (decisions, 5 December 2026). *Altered 5 December 2026: the four answers as buttons, and "Look again", which asked for a date and a reason, are removed.*
- **A line beneath them gives the number not due or undated,** with a control that shows them, oldest first.
- **For the other six kinds** the outstanding matters are listed, oldest first, each with what it is, where it lives and the control to spotlight it; they have no answers and no date, as requirement 7 says.
- **A line at the foot, "Spotlighted" with its count,** returns the right column to the list.

**Amended 6 December 2026,** on the owner's word ("the list of in-flight ideas should be a tree with the repos as the 1st level and the ideas as the 2nd, so that when we show it all of the repo folders are closed, this makes it easier for me to look for something in a particular repo"), and approved by the owner against a drawing that day ("Yes, like that"). For the in-flight ideas alone, the flat list of the bullet on the other six kinds is replaced by a tree. Under the heading "In-flight ideas" with its total, each repository that has an idea has one line: a small chevron at the left, the repository's name, and its count of ideas at the right. The repositories are named by name alone (`garnet-scoping`, not `ParkviewLab/garnet-scoping`), by owner and name where two accounts' repositories share a name, in alphabetical order ignoring case; ideas with no repository, should any occur, form a last group, "No repository". Every repository is closed each time the row is opened, from another row, from Spotlighted, from a notification or at start. Selecting a repository's line, by the pointer, Enter or Space, opens it: the chevron turns a quarter, to point downwards, and the repository's ideas are shown beneath it, indented, in the order the row gave them, each drawn as a matter of the row is drawn and opened in its home as before; selecting it again closes it. Whilst the row stays open, the repositories opened stay open across a new reading, and a repository that no longer has ideas goes from the list. A repository's line is lettered in the wide face as a row is, with a thin rule beneath it as between rows and the opened row's band under the pointer; the chevron is drawn in the ink, and where the system asks for reduced motion it turns without a transition. In-flight ideas cannot be due, so the line of those not due or undated never applies to them; the other rows are shown as before.

**How it was reached.** The design first said that opening a row would replace both columns. Drawing it for the landscape window showed that the rows could stay, which keeps to requirement 4 and lets one category be left for another with one selection. Its cost, which the agent pointed out and the owner accepted: whilst a row is open the Spotlighted list is reduced to the one line at the foot.

### The figure in the menu bar

Approved by the owner on 29 November 2026 ("Yes, in the menu bar").

In the menu bar on macOS and the top bar on Ubuntu, Luxprax shows its symbol, a radiant eye, always; whilst anything is due, the total due beside it. Selecting it brings the window forward. (Until 4 December 2026 this said that nothing at all was shown at nought; the symbol replaced that, so that Luxprax can always be reached from the bar.)

**Ground.** The window will often be covered by other work, and this is the one figure that says whether anything needs the owner; showing no count when nothing is due, it adds no noise. Its cost: the two systems make this differently, so it is built and tried on each.

### The look

Approved by the owner on 29 November 2026 ("Yes, we can tweak it later"), from a drawing placed on the session's board. It is a first version and is expected to be adjusted. The colours named in this section are the light theme's; the dark theme's, added 5 December 2026, are given in their own paragraph below.

![The look, draft 2: the window at rest](images/display-look-draft-2.png)

**Red removed, 4 December 2026,** on the owner's word on the board: "I do not like red", and of the total due, "This should not be red. It is not a critical state." Red stays in the palette, reserved for more critical states (the owner, 4 December 2026: "Red did not leave, it is reserved for more critical states"); which states those are is not yet settled, and none is so marked. Draft 1, with red on the total due, is superseded.

The owner refused the agent's first recommendation (the dark base Scrinotia and garnet-scoping share, with an amber accent) and asked for the manner of the computer sequence in the film The Incredibles.

- **What is taken is the manner:** a pale aqua ground; near-black wide capitals; dark slate label blocks with white lettering; thin rules; a warm yellow, `#F1B935`, for the total due; a red reserved for more critical states (until 4 December 2026 it marked the total due).
- **Nothing of the film's own is taken:** none of its screens, figures, words or marks. A look in that style is the owner's to use; a copy of the film's artwork is not, and nothing in Luxprax is to be one.
- **The typeface is Michroma,** the lab's own brand face, openly licensed and already used on the lab's sites and its Dashboard. It is a relative of the Eurostile Extended the film is reported to use, so the look and the lab's brand agree, and no typeface is bought.
- **Titles of matters are in an ordinary sans,** since whole sentences in wide capitals are hard to read. Names of categories, headings, labels, figures and controls are in the wide face.
- **What is due is marked by blocks:** the total due as ink lettering on a warm yellow block, `#F1B935`, chosen by the owner on 4 December 2026 ("This is the one") from steps between amber and yellow; each row's due figure above nought as white lettering on a black block. The total's block was red until 4 December 2026, then briefly black, which the owner judged did not stand out enough. This replaces "heavier type" as the one emphasis. It states a fact the owner set and judges nothing, so requirement 4 stands: there is still no colour for the size of a backlog, no trend and no target.
- **Project names in the Spotlighted list** are slate label blocks.

**The dark theme, added 5 December 2026,** on the owner's word ("can we add a setting to the settings screen for choosing light mode, dark mode, or system") and the proposal the owner accepted ("Yes, build both"). The setting Appearance (section 3) chooses Light, Dark or System, and takes effect at once. The main process gives it to Electron's `nativeTheme` as its `themeSource`, at start and on every change; every window's page then takes the dark values of its stylesheet under `@media (prefers-color-scheme: dark)`, the window's native parts (scrollbars, a date's picker, a list's popup) agree with it by `color-scheme`, and System follows the machine as it changes, with no code of Luxprax's. The windows' grounds whilst their pages load are read from the stylesheet for the appearance in force.

- **The principle:** the light theme's ink and ground exchanged (`--ground` `#10181b`, `--ink` `#bdd5d6`); the slate, `#2b3a41`, behind the opened row and under the pointer (`--opened`); the amber of due, `#F1B935`, kept and lettered dark. Facts and small labels are dimmer steps below the ink (`--mid` `#a3babc`, `--muted` `#94adb0`). These are a first version, which the owner tried in a development build before its release in 0.4.0 (decisions, 5 December 2026).
- **Variables split where a meaning did not survive the exchange,** each named for its role: `--paper` is now lettering on an ink block only, and the glint in the eyes of the Dashboard's control, so on the dark theme it is dark lettering on a pale block and the eyes are pale with a dark glint; `--slate-lettering` letters the slate blocks (the name, the project labels), pale in both themes; `--due-lettering` letters the amber block, dark in both; `--field` is the ground of a field being typed in, which was the paper. The thin rules between rows are `--rule-row-colour`, the ink faded by `--rule-row-opacity`, where each rule had written the ink as a literal. No colour is written as a literal anywhere but in the two sets of definitions in `theme.css`; the figure in the menu bar keeps its own, being drawn for the menu bar and not the window.
- **The thresholds:** every pairing of lettering and its background that the window draws keeps a contrast of at least 4.5 to 1 in both themes, and the outlines of controls and the rules at least 3 to 1; a test computes each from the stylesheet's definitions (`tests/window-theme.test.js`). Meeting it changed one value of the approved light theme: `--muted`, `#5d7479`, stood at 3.2 to 1 on the ground and 4.0 on the opened band, and is darkened to `#4a5d62` (4.5 and 5.6).
- **The About and Open Source Licenses pages** take the dark block with the rest of the named values, and so follow the appearance as the main window does.
- **A consequence for the Dashboard's window:** `themeSource` applies to every window of the application, so the Dashboard's window is told the same appearance, and the Dashboard's own page shows its dark style, if it has one, whenever Luxprax's appearance is dark. Nothing counters this.

**Drawn in this manner on 30 November 2026, at the owner's request, and approved by the owner that day ("Yes, approved"):** the opened row and the settings.

![An opened row in the approved look, draft 3](images/display-opened-row-draft-3.png)

Draft 3 differs from the approved draft 2 only in having no red (4 December 2026).

![The settings in the approved look, draft 1](images/display-settings-draft-1.png)

Choices in these two drawings that were the agent's, put to the owner with the drawings and approved with them:

- **The opened row is marked** by a paler band, a black bar at its left end and a pointer on the rule between the columns; and not by a colour.
- **The opened category's due figure** is white on a black block, as a row's is.
- **The settings take the place of both columns,** beneath the same bar, with the "Settings" control shown filled whilst they are open; selecting it again returns to the two columns.
- **The ten settings (nine from 5 December 2026, ten again with the appearance the same day) are in two groups,** "This machine" (the places Luxprax reads) and "Preferences", after the two reasons section 3 gives for a thing being a setting.
- **A switch is a row of cells, "Off" and "On", or for the appearance (added 5 December 2026) "Light", "Dark" and "System",** the one in force filled.
- **A change takes effect when it is made;** there is no control to save.

**The menu-bar figure, settled by the owner on 4 December 2026 ("let's go with this for now"),** after a series of drawings on the session's board:

![The menu-bar figure, final draft 2](images/display-menu-bar-final-draft-2.png)

- **The symbol is an open eye with eight rays centred on its pupil** (draft T2): "see what's due", and the light of "lux". With nothing due it stands alone, in the bar's own colour, as macOS draws its menu-bar items.
- **Whilst anything is due, one warm yellow block, `#F1B935`, holds the eye and the count,** both in ink, on a light bar and a dark one alike. The block is 20 points high in the bar's 24, so that the eye and its rays sit wholly inside it, centred (option C of [`display-menu-bar-fit-draft-1`](images/display-menu-bar-fit-draft-1.png), chosen by the owner on 4 December 2026: "this one.").
- **The count is in a bold plain sans,** the system's own face (San Francisco on macOS), not Michroma, which is too wide to read at this size (the owner: "perhaps microma is not good for tiny text"). Above 99 it reads "99+".
- **Colour in the menu bar is a deliberate departure** from the convention that its items are monochrome; the yellow is meant to be seen.

**How it was reached.** A plain figure in a block (refused: "I do not like red", then wanting "some kind of symbol or icon, something memorable"); a beam, a light, an eye; the light and the eye combined, made rounder away from the Eye of Providence, then smiling, then opened; a magnifying lens with the figure inside, set aside as macOS's own sign for search; a corner frame with the figure inside, from a suggestion the owner brought from another assistant, in which Michroma proved too wide; and last the eye, with its pupil enlarged, its outline thinner and taller, and the count beside it on one yellow block. The drawings are in the Library's `attachments/Ideas/Luxprax/` as `display-menu-bar-*`.

**The fit, settled 4 December 2026.** In final draft 2 the top and bottom rays reached past a 16-point block and the eye sat low; of five ways of fitting them ([`display-menu-bar-fit-draft-1`](images/display-menu-bar-fit-draft-1.png)), the owner chose a taller block with the eye unchanged and centred.

**The glint, settled 4 December 2026.** The pupil carries a small round glint at its upper right, as the application's icon does ([`display-menu-bar-glint-draft-1`](images/display-menu-bar-glint-draft-1.png)): near-white (`#F4FBFB`) whilst the eye sits in the yellow block; with nothing due, a hole through which the bar shows, since the eye is then drawn in the bar's own colour. Relative to the pupil it is a little larger than the icon's, so that it can be seen at real size, where it is one or two pixels. The owner: "Yes, record it".

**Covered elsewhere.** Selecting a matter opens it in its right place, as section 8 gives it. "Run the check now" shows that the check is running and cannot be pressed again until the run has finished or reached its limit of time (section 7). *Altered 6 December 2026, when the check was built: until then the control was shown disabled.* *Altered again 6 December 2026, on the owner's word after the first trial of the check:* whilst a run is in progress the control is shown lit, filled with the theme's ink as a pressed control is, and cannot be pressed; its radar sweeps for as long as the run lasts, with the dot swelling and the ring spreading as under the pointer, and stays still where the system asks for reduced motion. Beside it, in the manner of the Dashboard's message, the bar says "Check running since 18:04". When the run ends, the same place says how: that it finished, at what time; that it was stopped at its limit; that it could not be started, with the reason; or that it ended with a failure, with the reason. *Added 6 December 2026, on the owner's word after the first trial:* where Claude Code is not signed in, no run is started and the same place says "Claude Code is not signed in. Run: claude auth login", and on pointing gives the longer sentence "Claude Code is not signed in, so the check could not run. Run claude auth login in a terminal, then press Run the check now again." (section 7). A message too long for the bar is cut short and given in full on pointing.

**The date of the last report** is that of the newest report in `Luxprax/Weekly checks`, opened or not, by the date in its name and then its run number on the day, a name without a number being the first; it reads "Last report 27 Nov". Selecting it opens that report as a report is opened from its row, which marks it opened. Where the book holds no report, nothing is shown.

## 5. The Spotlighted note

Approved by the owner on 29 November 2026 ("Yes, approved"). It gives form to requirements 12, 13 and 15.

- **Where.** One note, `Luxprax/Spotlighted.md`, in the same collection of the Library as the book of weekly reports.
- **Two sections.** "Spotlighted" holds the entries in force. "Removed" holds those taken off, newest first.
- **One entry is one line,** a list item with its parts in a fixed order, so that a person can read and write it in Scrinotia and the program can read it without guessing:

```
- [[Operating-system notifications in garnet-scoping, beside speech]] · project: garnet-scoping · added 2026-11-29 by Gary · why: wanted before the tabs work
- [pensa-grex#14](https://github.com/ParkviewLab/pensa-grex/issues/14) · project: pensa-grex · added 2026-11-30 by an agent (session "PensaForma spec") · why: blocks the importer
```

  *Altered 5 December 2026, after the review of 0.2.0:* Luxprax still writes each entry as one line, but an entry written by hand may run on: the indented lines that follow an entry, nested items included, belong to it. They are not entries of their own, they move with it when it is removed, and a new entry is never placed among them.
- **What names the matter** is the link at the head of the line: a link to the note, for a matter in the Library; the file's path with its heading, for a matter in a repository or in the plans folder (altered 5 December 2026: a file link is written only for an in-flight idea or a runbook's item, each with a heading, so that an entry written earlier for a file in the plans folder is shown as written, opens its link and is never called gone); the address on GitHub, for a pull request, an issue or unreleased merges. Luxprax matches an entry to a matter by that link.
- **"By"** is the owner's name where a person added it, and "an agent" with its session's title where an agent did.
- **Removing** moves the line to "Removed" with the date put before it and "removed by" after. Only the control in Luxprax's window does this; the server gives agents a way to add and none to remove (requirement 12).
- **An entry whose matter is no longer outstanding** (dealt with where it lives) stays in the list, marked as no longer outstanding, until a person removes it. Luxprax never removes an entry by itself.
- **An entry Luxprax cannot match to any matter** (a line written by hand with a link it does not know) is shown as written, under its project, and opens its link.
- **Writing.** Luxprax adds a line or moves one and changes nothing else in the note. Should Syncthing leave a conflict copy of the note, Luxprax says so in the Spotlighted column and does not choose between the copies.

**Ground.** A line for each entry is the smallest form that carries the five things requirement 13 asks (the link, who, when, why and the project), can be corrected by hand, and keeps the trace requirement 15 asks without a second file. Adding lines and moving lines, and nothing else, is the kind of change least likely to collide between two machines.

## 6. The server for agents

Approved by the owner on 29 November 2026 ("Yes, approved"). It gives form to requirement 12.

- **An MCP server inside the running application,** answering over HTTP on the machine itself and nowhere else, at a fixed port taken from the lab's range. PensaGrex and phonorheos, the lab's other desktop applications that serve agents, do exactly this (read in the owner's registrations on the day: `http://127.0.0.1:35899/mcp` and `http://127.0.0.1:35861/mcp`). The port is 35870 (below).
- **Registered once on each workstation** as the other servers are. When Luxprax is not running its tools are absent, which is the plain truth of the matter and is what happens with PensaGrex.
- **Four tools, and no more.**

| Tool | What it gives or does |
|---|---|
| `counts` | The nine rows: for each category, how many are due and how many outstanding, with a note where a figure is not current. |
| `list_waiting` | The matters of one category, in pages, or of all, whole, optionally only those due and optionally only those of a named project or repository; each with its five facts and the link that names it. |
| `list_spotlighted` | The Spotlighted entries, optionally of one project. |
| `spotlight` | Adds one entry: the matter's link as `list_waiting` gave it, the project, why, and the title of the session adding it. |

- **What an agent cannot do through it:** remove a Spotlighted entry, set or move a due date, or start the weekly check. There is no tool for any of these, and none that changes a matter in any way: no answer, no status, no date (decisions, 5 December 2026).
- **Every answer is read at the moment of asking,** by the same readers the window uses (section 2), so the server and the window cannot disagree.
- **The server's instructions to an agent** say what Luxprax lists (the nine kinds of matter and the Spotlighted list), and three things more: that what it reads may have changed the moment after and is to be read again before being relied on; that a waiting matter is a question for the owner and is not to be acted on silently; and that an entry is spotlighted because it bears on the work in hand, with the reason given, not to draw attention to the agent's own work.
- **`spotlight` refuses** a link that names no outstanding matter, and an entry already in the list, saying which.

**Ground.** The form follows the two applications that already serve agents on the owner's machines, so nothing new is asked of a workstation's set-up. Four tools are what requirement 12 names: reading the lists, reading the spotlight, and adding to it. Whatever a tool does not offer cannot be done by mistake, which is how "only a person removes" is kept without relying on an agent's obedience.

**Settled in building it, 5 December 2026** (for 0.3.0; [decisions](decisions.md), 5 December 2026). What the section above left open, and nothing it approved altered:

- **The port is 35870,** from the lab's 358xx block, against the ports in use elsewhere on the day (35811, 35830 to 35833, 35840 to 35843, 35850, 35851, 35860, 35861, 35899). The server answers at `http://127.0.0.1:35870/mcp` and is registered on a workstation with `claude mcp add --scope user --transport http luxprax http://127.0.0.1:35870/mcp`.
- **Bound to 127.0.0.1 only.** A request whose `Host` is not `127.0.0.1` or `localhost` at that port, or whose `Origin`, where it has one, is not one of those two, is refused with 403 before the protocol sees it, which is what a page in a browser reaching the port by DNS rebinding would send; no CORS header is sent. If the port cannot be bound, Luxprax starts and works as before, says so in one line of its log, and its tools are absent, as when it is not running.
- **Stateless, answering POST alone.** Each request is answered by a server made for it, and GET and DELETE are answered 405, as the handbook's page on MCP servers has it; PensaGrex keeps a session for each client, which nothing here needs. The protocol is the MCP SDK's Streamable HTTP transport, as PensaGrex's.
- **The same lists the owner sees** (the owner, 5 December 2026: "an agent needs to be able to see the same lists from Luxprax that the user sees"). `counts` gives the nine rows in the window's order, by the labels the window shows, each with its due and outstanding figures and the notes the window sets beside the row ("not current", "approximate", the age of the Dashboard's answer); a category that cannot be due has no due figure, a figure never read is given as unknown and never as nought, and the total due is unknown where a category that can be due has not been read. `list_waiting` gives a category's matters in the order of an opened row (those due first, most overdue first, then the rest, oldest first; for the six other kinds, all, oldest first; the in-flight ideas in that one list, though the window, from 6 December 2026, groups them by repository), each with what an opened row shows: what it is, its project, why it waits, its reassessment date, for a tangent, a proposal or a near-term plan its state in its kind's own terms, and the further facts. `list_spotlighted` gives the entries grouped as the column shows them, each with its link, title, project, why, when and by whom it was added, and its state, "no longer outstanding" being given as gone.
- **Where a matter lives, in a form an agent can use directly** (the owner, the same day: "probably with links to the matters, that might be useful to agents"): the absolute path of its file, with the line and the heading where it has them; for a proposal or a near-term plan, its description note, the book's folder beside it; or the address of its pull request, issue, comparison of trunks, or run. Each matter also carries the link that names it at the head of a Spotlighted line (section 5), which is exactly what `spotlight` takes.
- **The filters of `list_waiting`:** a category by its identifier (`tangents`, `inflight`, `nearTermPlans`, `proposals`, `runbooks`, `pullRequests`, `scheduledRuns`, `issues`, `unreleased`); only those due; and a project or repository, given as its name or as owner and name, without regard to case, matched against the matter's project, its repository, and that repository's name.
- **One category is given in pages** (added 6 December 2026; [decisions](decisions.md), "answers of `list_waiting` in pages, and the check's prompt corrected"). With `category`, `list_waiting` takes `offset`, a whole number of 0 or more, 0 where it is left out, and gives that category's matters from that position on, in the order above, as many as fit in 12,000 characters of the matters' JSON as the tool serialises it (`PAGE_BUDGET` in `src/main/agentTools.js`), and always at least one. The category in the answer gives `count`, the number of its matters after the filters, `offset`, the position of the first matter in this answer, and `next_offset`, the position to ask for next, or `null` where this answer reaches the end; an `offset` at or beyond the end gives no matters and `next_offset` `null`. Without `category` the answer is all nine, whole and unpaged, each with `offset` 0 and `next_offset` `null`, so that the form is one; an `offset` without `category` is refused. The tool's description tells an agent to name a category and to go on asking with `next_offset` until it is `null`. **Ground.** In the runs of the weekly check started by the button on 6 December 2026 an answer of 16.6 KB reached a run whole, whilst one of 59.6 KB was saved by Claude Code to a file and only a preview given; the budget leaves room under the first for the category's other fields and the answer's indentation. The first page (`offset` 0) is read afresh, as every answer is; a later page is given from the last reading made, which is the one its first page began, so that the positions hold from page to page and the nine places are not read again for every page.
- **Read at the moment of asking.** Each call makes a fresh reading of the nine places, which is not joined to a read already running, since that read may have begun before the question; the window is given the same reading. Its cost is that every call reads `gh` and the Dashboard, as a read for the window being brought forward does.
- **`spotlight`** takes the link, why, the session's title and, optionally, the project; without one, the project is the matter's own or its repository's name, as the window prefills it. "By" is written `an agent (session "<title>")`, the title kept to one line, with no `·` and no double quote, so that the line reads back as written. The entry is added by the window's own code, with its atomic write and its refusals (a conflict copy, a changed note, a note with no Spotlighted section), and the window reads the note again at once. Beside the two refusals above, it refuses a link whose matter cannot be told to be outstanding or not because the category that could hold it was not wholly read just now (axiom 5: an unread figure is never stated as a fact), and an addition without a reason or a session's title.

**For the workstation runbook, not for this design:** Luxprax becomes one more application and one more MCP registration that a workstation needs. That belongs to the workstation plan's list of requirements, and is recorded as the Discovered Tangent "Add Luxprax to the applications the workstation set-up installs" (29 November 2026), which also carries the server's registration.

## 7. The weekly check

Built on 6 December 2026 for the application (`src/main/weeklyCheck.js`, `src/main/writers/opened.js`): the button starts a run, the bar shows the date of the last report, opening a report writes its `opened` property, and the two settings of section 3, the check's model and the limit of time for a run started by the button, govern the run the button starts. The check's prompt is the task file `scheduled-tasks/luxprax-weekly-check/SKILL.md` in the repository, packaged with the application. What remains to be done is outside the code: installing the task file as the Claude desktop app's scheduled task `luxprax-weekly-check`, making that task run on Friday at 18:00, and the trial that fixes the options of a run started by the button (below).

Approved by the owner on 29 November 2026, with the day and hour changed: "yes, but not on Monday at 08:30, do it on Friday at 18:00." It gives form to requirements 9 and 11, as requirement 9 was altered on 29 November.

**How it is started.**

- **By the timetable:** a scheduled task of the Claude desktop app, `luxprax-weekly-check`, on Friday at 18:00 (the owner's choice; the agent had proposed Monday at 08:30), its file carrying `model: sonnet` from the moment it is made (the lesson of the trial in "Found out before design").
- **By the button:** Luxprax starts Claude Code for one run with the same task's prompt, the same model, the Library as its folder, and a limit of twenty minutes, after which Luxprax stops it and says so. The exact options that let such a run read freely and write only its report are fixed by a trial when it is built.

  *Built 6 December 2026.* The prompt is the task file's body, its head left out, followed after one blank line by two final lines, `Limit: <n> minutes`, the limit in force, and `Started by: the button`, the very last. The model and the limit are the settings' at the press. One run at a time: whilst one is in progress, or being started, a press starts nothing. Luxprax finds Claude Code's `claude` itself, in the folders of `PATH` and then in the places its installers use (`~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin`, `/usr/local/bin`, `~/.npm-global/bin`, `/usr/bin`), since an application started from the Finder or a launcher does not have the shell's `PATH`; where it is not found, the run could not be started and the bar says where Luxprax looked. The run is given the usual folders of `gh` and `git` in its `PATH` for the same reason. It runs as a process group of its own; at its limit, and when Luxprax quits, the group is sent a signal to end, and a forced end five seconds later if it has not ended, so that nothing it started is left running; quitting waits for that, and no longer than five seconds more. A run that ends with an error, or cannot be started (no Claude Code, no task file, no Library, a model or a limit the settings cannot take), says why; the reason of a failed run is the last line of Claude Code's standard output, or, where it wrote nothing there, of its standard error (*altered 6 December 2026 after the first trial,* in which Claude Code wrote its failure to standard output and an unrelated warning to standard error, and the warning was shown).

  *The sign-in check, added 6 December 2026 on the owner's word after the first trial* ("look to see if signed in, if not do not run check just tell user to sign in. if signed in then run check. no tokens, no extended sign-ins, no guessing at signed in status"). Once Claude Code is found and before the run is started, Luxprax runs `claude auth status` with the run's environment, a limit of fifteen seconds and no shell. Where its JSON's `loggedIn` is `true`, Claude Code is signed in and the run is started; where it is `false`, it is signed out; where the output is not such JSON, exit code 0 is signed in and exit code 1 signed out. Signed out, no run is started and the bar says "Claude Code is not signed in. Run: claude auth login", giving on pointing "Claude Code is not signed in, so the check could not run. Run claude auth login in a terminal, then press Run the check now again." Anything else (no answer within the limit, a command that could not be run, another exit code without usable JSON) starts no run, and the bar says the check could not be started: "Luxprax could not find out whether Claude Code is signed in:" followed by a short reason. Where a run that was started ends with a failure, Luxprax asks the same question again and, where Claude Code is then signed out, says the same words in place of the failure, so that a sign-in that ended between the question and the run's use of it is still answered by being told to sign in; what the failure said is not read for this. Once Luxprax is quitting, no run is started, though the questions before a start were under way. No token is used, no credential is stored, and nothing is read of when a sign-in ends; the run needs the command-line Claude Code's own sign-in, which is separate from the Claude desktop app's.

  *The options are provisional until the trial,* which is made with the owner watching. They are in one function, `claudeArguments` in `src/main/weeklyCheck.js`, so that the trial changes one place. As built, from the options `claude --help` gives (Claude Code 2.1.330): print mode (`-p`), with the prompt on standard input; `--model`; `--permission-mode dontAsk` and `--permission-prompts none`, so that nothing asks and waits and what is not permitted is refused; `--tools Read,Glob,Grep,Bash,Write,Edit`; `--strict-mcp-config` with `--mcp-config` naming Luxprax's own server, which answers whilst Luxprax runs, and no other; and `--settings` carrying the permissions: reading anywhere; `git` and `gh` through Bash for named reading subcommands only (`git log`, `git show`, `gh pr view`, `gh issue list` and the like; no `gh api`); the server's `counts`, `list_waiting` and `list_spotlighted`; the Write and Edit tools only within the Library's `Luxprax/Weekly checks/`; and `spotlight` denied. *Altered 6 December 2026 after the first trial:* the writing is permitted by one `Edit` rule on that folder, since Claude Code ignores a `Write(path)` rule and an `Edit(path)` rule covers every file-editing tool, Write among them; and `--settings` also carries `disableAllHooks: true`, since a hook of one of the owner's plugins kept the run alive after its report was written (hooks set by managed policy are not turned off by it). *Altered 6 December 2026 after the runs of that day:* the run is given `--effort high`, whatever its model, since every run at the effort Claude Code applies by itself, medium, ended its own turn after about a minute (`docs/decisions.md`, "the check's run is at high effort"). The other findings of the trial are in `docs/decisions.md`, "what the first trial of the button showed". The forms of the permission rules (the Bash patterns, the absolute path of the writing rules) are not given by `--help` and are among what the trial confirms. *Altered 6 December 2026 after probes of that day:* `git diff`, `git log` and `git show` were found to write a file with `--output=<file>`, so any command with `--output` is denied; a shell redirection was found refused. And the run is given each of the settings' repository folders by `--add-dir`, since Claude Code refuses a `cd` out of the run's folders and with it every form of `git` in a clone; with the folders added, `cd "<folder>"` in one call and `git log …` in the next run there, whilst editing, writing and `git commit` there stay refused (`docs/decisions.md`, "`git` in the clones, and `--output` denied").
- Either way the run is the same check and leaves the same kind of report in the same place.
- The prompt's source is kept in the repository as `scheduled-tasks/luxprax-weekly-check/SKILL.md`, the form in which the task's file is installed under `~/.claude/scheduled-tasks/`.

**What a run does, in order.**

1. Reads the reports of the last eight runs in `Luxprax/Weekly checks`, for what each examined and what it could not settle.
2. Asks Luxprax's server (section 6) for every waiting matter, so that the check and the window mean the same things by "a matter": each category by itself, page after page, until its `next_offset` is `null`, and every category before choosing anything. An answer saved to a file because of its size is read with the Read tool. If the server does not answer, the run writes a report saying only that, and stops.
3. Chooses what to examine, in every category: each matter that is new or has changed since the last report; each matter the last report could not settle; and then the ten in that category that have gone longest unexamined.
4. Examines each chosen matter against the world it concerns: the repository's history and state, the pull request or issue on GitHub, the service or machine a plan's step speaks of, the note itself. It reads only: files with the Read, Glob and Grep tools, one plain command to each shell call, and `git` from inside the repository's folder, never with `git -C`. A refused command is expected and ends nothing: a matter that cannot be examined without it is one that cannot be told, and the run goes on to the next. A run started by the button does not write its report before three quarters of its limit have passed unless every matter it chose has been examined (*added 6 December 2026,* [decisions](decisions.md), "answers of `list_waiting` in pages, and the check's prompt corrected").
5. Says one of four things of each (requirement 9): still as recorded; already done, with the evidence; overtaken, with what overtook it; cannot tell, with what would settle it.
6. Writes its report, and nothing else. It gives no answer to any matter, sets no date and spotlights nothing.

**The report.** One note for each run, `Luxprax/Weekly checks/<date>.md`, with a second run on the same day taking `<date> (2)`.

- **Its head:** the date and time, the model, whether the timetable or the button started it, and `opened: false`, which Luxprax changes when the owner opens the report through it. Luxprax reads of the head only `opened` and `model`, and takes the date from the first ten characters of the note's name. A report opened through Luxprax, from its row, from a notification, from a Spotlighted entry or from the bar's date, has `opened: true` written in its head after it has been opened, on its own line or as a new line at the head's end, by the guarded writing of section 4's due dates, and nothing else in the note changes; a report that cannot be so marked (one with no head, or changed in the instant of writing) is opened all the same and the window says why it was not marked.
- **"Not as recorded":** by category, each matter found already done or overtaken, with its link and the evidence in a line or two. This is the part the owner reads.
- **"Could not tell":** each such matter with what would settle it.
- **"Still as recorded":** a count for each category and no more.
- **"Examined":** at the foot, the link of every matter examined in this run, by category. It is there for the next run to read and is not meant for the owner.

**Ground.** The last eight reports give the check its memory with nothing kept by Luxprax (requirement 8). Asking the server for the matters keeps one definition of each category in one place, section 2's readers. The three rules of choosing keep to requirement 9, every category in every run, whilst bounding a run at what is new, what was left unsettled and ninety others; at that rate every matter of today's backlog is looked at within about three months, and the oldest first. A report that lists only what is not as recorded can be read in a minute.

**To be learned in the first weeks, as requirement 9 says:** how often "already done" and "overtaken" are right. Until that is known the report is advice and the owner decides.

**Fixed by this section:** the limit of time left open in section 3, twenty minutes.

## 8. Notifications, and opening a matter

Approved by the owner on 29 November 2026 ("Yes, approved"), as amended the same day for the Dashboard. It gives form to requirements 10 and 14.

**Notifications.**

- **Two kinds, each with its own switch, each off until turned on** (section 3): a matter has fallen due; a report has arrived.
- **How "once" is kept without a store.** Luxprax compares each reading with the one before it, which is all it remembers (requirement 8). A matter that was not due at the last reading and is due at this one is announced; so is a report or a run that was not there at the last reading. What was already due or already there when Luxprax started is not announced; it is in the figures and in the menu bar.
- **Several at one reading** make one notification that gives the number.
- **Selecting a notification** brings the window forward with that matter's category opened, or opens the report.
- **Nothing else is ever announced:** not a change in an outstanding count, not anything about the six kinds without due dates.

**Opening a matter,** by its kind:

| Kind | Opened with | Where it lands |
|---|---|---|
| Tangent | Scrinotia | the note |
| Proposal or idea | Scrinotia | the folder's description note |
| Plan | Scrinotia | the file, the plans folder being opened as a vault; for a book in `Near-term Plans`, its description note in the Library (altered 5 December 2026: only the book, as Near-term Plans) |
| In-flight idea | Scrinotia | the file in the repository's `main` worktree, at the idea's heading, its words found and marked (amended 4 December 2026) |
| Runbook's open item | Scrinotia | the runbook in the `main` worktree, at the item's own line (amended 4 December 2026 at the owner's wish: first at its "Open items" heading; Scrinotia goes to a heading in preference to a line, so the heading is no longer sent; its first sentence is now found and marked, amended again the same day) |
| Weekly report | Scrinotia | the report's note |
| Pull request, issue | the browser | its page on GitHub |
| Merges not yet released | the Dashboard's window; the browser | for a ParkviewLab repository, its row in the Engineering Dashboard, in a Luxprax window of its own; for any other, and where the Dashboard cannot be reached or no address is set, GitHub's comparison of the trunks (built 4 December 2026; from that morning until then GitHub's comparison for every repository, and before that the Dashboard's overview in the browser) |
| Run of another scheduled task | the Claude desktop app | the run's session |

- **Scrinotia is asked by its link,** `scrinotia://open?path=…` with `heading=…` or `line=…` where there is one, handed to the system (`open` on macOS, `xdg-open` on Ubuntu), as Scrinotia 0.27.0 provides; from Scrinotia 0.30.0, with `find=…` for a matter that is a place within a note. Where no Scrinotia of that version or later is installed, the file is handed to the system to open with whatever it uses for Markdown. On Ubuntu only whether a program takes the `scrinotia://` link is checked, not Scrinotia's version (altered 4 December 2026).
- **The Claude app is asked by its link,** `claude://claude.ai/epitaxy/<session>`, tried on macOS on 29 November and found to show the session. On Ubuntu it is untried; should it fail there, Luxprax shows the run's own closing summary, which the app's record holds, and says which task it came from.
- **A matter whose file has gone** opens its folder and says what was not found; a heading renamed since the last reading is sent as read, and Scrinotia opens the note.

**Ground.** Comparing one reading with the next gives "once" for nothing and keeps requirement 8 whole; its cost is that a matter falling due whilst Luxprax is shut is never announced, only shown, which the menu-bar figure covers. The table is requirement 14 with the two means that have since been established.

**Amended 29 November 2026** ("Yes, amend them"): unreleased merges in a ParkviewLab repository open the Dashboard, which shows whether the repository is ready to release and what fails. Pull requests and issues still open on GitHub, where they are answered. As read on the day the Dashboard is one address with three tabs, so it opens at its overview and not at the repository; landing on the repository would be a small addition to the Dashboard and is the owner's to ask for in that work.

**Amended 4 December 2026,** on the owner's word ("yes, its own window, in 0.2.0"): merges not yet released open GitHub's comparison page for every repository, ParkviewLab's included, and not the Dashboard. Ground: the Dashboard's address opened in the browser reloads the Dashboard each time, which takes seconds, and cannot point at the repository's row. Decided for 0.2.0: Luxprax opens the Dashboard in a window of its own, created on first use and hidden rather than closed, so that later openings are immediate; it asks the page to select and mark the repository's row by a means the Dashboard provides (a change to hazel-tracking, to be made for 0.2.0); and the window is sandboxed and loads only the Dashboard's address from the settings.

**Built 4 December 2026,** for 0.2.0 (`src/main/dashboardWindow.js`). The means the Dashboard provides (hazel-tracking pull request #16) is a fragment of its address, `<dashboard>/#repo=<owner>/<name>` (for example `http://trixie.local:35850/#repo=ParkviewLab/luxprax`): on the first load with it, and on every later change of it, which fires `hashchange` and does not reload, the page shows its Detail tab, scrolls the repository's row into view and marks it. A matter under merges not yet released whose repository belongs to ParkviewLab, the organisation the Dashboard gathers, opens the Dashboard's window at that address, the Dashboard's address being the setting of section 3. The window is made on first use, kept hidden until the page has loaded, and then shown; closing it hides it, and it is closed only when Luxprax quits. A later opening does not load the page again: it sets `location.hash` in the page already loaded and brings the window forward, setting `#` first where the page has that fragment already, because setting the same fragment fires no `hashchange`. The page is loaded afresh only where the setting names another address or the page has gone elsewhere within the Dashboard. The window is sandboxed, has no preload and receives no readings; an address outside the Dashboard's origin, followed or opened as a new window, is handed to the system's browser. Where the first load fails, answers 400 or above, or takes more than ten seconds, the window is let go, GitHub's comparison page is opened as before, and the main window says that the Dashboard could not be reached; the next opening tries the Dashboard again. Repositories of any other account open GitHub's comparison page, as does every repository where no web address is set for the Dashboard. **Ground.** A change of fragment is the Dashboard's own means of selecting a row, so the second opening is immediate and needs nothing of the page's layout; hiding the window keeps the loaded page for it.

**Amended 5 December 2026,** on the owner's word ("i think we should add a button to the Luxprax top chrome to show the dashboard window. sometime i just want to see the daskboard to see what's going on there."). The bar's control "Dashboard" (section 4) shows the Dashboard's window, the same one window that an opening of merges not yet released uses, never a second (`src/main/dashboardWindow.js`, `show`). Where the window holds the Dashboard's page already loaded, it is brought forward as it is: the page is not loaded again and its fragment is left alone, so a row marked by an earlier opening stays marked. Where it does not, the Dashboard's address from the settings is loaded with no `#repo=` fragment, and the window is shown once the page has loaded, by the same first load as an opening: the same limit of ten seconds, the same sandboxing, and the same handling of addresses outside the Dashboard's origin; a page gone elsewhere within the Dashboard is brought forward as it is, and only a changed address in the settings is loaded afresh. Where that load fails, answers 400 or above, or takes more than ten seconds, the window is let go and the main window says "The Dashboard could not be reached."; nothing else is opened, since no repository is in question. The window sends no address: the main process takes it from the settings in force. The server for agents gains no tool. **Ground.** The owner's words, and the window already exists, so nothing new is loaded or kept.

**Amended 4 December 2026,** on the owner's word that matters "should use the new scrinotia open-search as soon as it is available", and Scrinotia's owner's approval the same day of a text to find in its open link (Scrinotia 0.30.0, its requirement R2.11). For each kind whose matter is a place within a note, the link carries `find=` with the matter's words as they read on the page: for a runbook's open item, its first sentence, taken from the item's own Markdown by the reader (the date with which it may open included, since that too is on the page); for an in-flight idea, its heading. Scrinotia then opens the note's own Find with that text, marks every match and makes current the one nearest the line, or, with a heading, the first at or below it; the line and heading are sent as before, so that a text not found still leaves the note at the place. The words are sent without Markdown syntax (code spans keep their content, links their text; emphasis, strikethrough, highlight, comments, images, tags, escapes and a task box go; the sentence is sent whole, not shortened as the window shows it), because the preview's Find matches the rendered text exactly; a sentence with no syntax matches in the Source mode as well. Whole-note kinds (tangents, proposals, plans, books, weekly reports) send no `find`. On macOS, where the installed Scrinotia's version is read and is older than 0.30.0, no `find` is sent; where the version cannot be read, and on Ubuntu, where it is not, `find` is sent, an older Scrinotia ignoring a parameter it does not know. **Ground.** The line alone shows the place but not the matter in it; Find marks the words without Luxprax writing anything into the note. Its limit: the preview's Find does not join lines, so an item whose first sentence is wrapped across source lines is not found and opens at its line only, as before; the runbooks as read on the day keep each item on one line.
