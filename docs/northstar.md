<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# Luxprax: northstar

This northstar is the canonical statement of Luxprax's purpose. It is here to guide every design decision and feature proposal, and each is weighed against it. Where it and any other document disagree, this one is the authority and the other is the thing to fix; where it and the code disagree, the code is wrong. A change of intent is therefore made here first, in the same pull request as the code that follows it, so that no disagreement is ever left standing by accident.

## What it is

Luxprax ("See what's due and what matters now.", pronounced LUKS-praks) is a small desktop application for macOS and Ubuntu that shows, for ParkviewLab's kinds of waiting matter, how many are due and how many outstanding; holds a shared list, Spotlighted, of what matters to the work in hand; serves agents; and has a check, started by the owner and meant to be made weekly, that compares the record with the world. A matter is one waiting thing, whatever its kind and wherever it lives, such as a near-term plan in the Library not yet carried out, a runbook's open item, an entry in Discovered Tangents, an entry in an in-flight ideas file, an undecided proposal or idea in the Library, a pull request awaiting the owner, a report of a scheduled run, an issue, or merges not yet released. Each matter stays in its own home; Luxprax reads the homes and keeps no store of matters ([requirements](requirements.md) 1, 3 and 8).

## Why it exists

On 28 November 2026 the plan for the Library vault was found to hold a step, the retirement of BookStack after a seven-day soak, that had fallen due about 24 October and had not been carried out. It was found by accident, whilst another plan was being written that touched the same service. Nothing had been lost: the step was recorded, with its condition and the decision it was to open with. What failed was that nothing brought it back when it fell due.

Three distinct failures are at issue. A date passes and nothing happens (the BookStack step). A backlog grows and is never gone through (the backlog of Discovered Tangents). A matter bearing on the work in hand goes unseen by whoever works near it. About three hundred matters waited in six kinds of place on the day they were counted (three more kinds were found later; requirement 3); almost none stated when it should be looked at again, and a plan's state was prose that a program cannot read.

## Intents

Luxprax serves six complementary intents: facets of one purpose, presented as peers rather than as one primary and the rest secondary, and mutually reinforcing.

1. **What is set aside comes back.** A waiting matter given a date returns before the owner when that date comes, and never by accident; one with no date stays in view in its count. Setting a thing aside is then a deferral, not a disappearance.

2. **What is set aside is easily reviewed.** Every waiting matter is listed in Luxprax, where the list can be reviewed at any time. Luxprax also makes it easy to go from a listed matter to its home, where it can be fully understood and dealt with.

3. **The record is checked against the world.** What the plans, runbooks and registers say is pending is compared, at intervals, with what is actually so: whether the service still runs, whether the work was in fact done, whether another change has overtaken it. The difference is reported. A matter that is already done or no longer applies is as much a finding as one that is overdue.

4. **Review is small, and done together.** The owner and an agent go through what is due, a few matters at a sitting, and each receives a deliberate answer: done; reassess on a stated date, with the reason; or dropped, with the reason. The answer and its grounds are recorded with the matter, in its own home and by the rules of its kind; Luxprax finds the matter and opens it there. This is the working principle "Decisions and their grounds" applied to what waits: the grounds for waiting are what say when the matter is due for another look.

5. **What bears on the work in hand is kept in view.** A matter that a person or an agent judges to matter to the work now is placed in the spotlight, on a shared list by project, so that whoever works near it sees it. Agents may add to the list; only a person removes from it.

6. **The owner's attention is spent sparingly.** Attention is the scarce thing the tool exists to protect. Everything is tracked and little is shown unasked: what is due now, most pressing first, and no count when nothing is due.

The list above says what each intent is; the sections below say how Luxprax meets each one, and which requirements do so.

### 1. What is set aside comes back

A reassessment date is set by the owner, on a tangent, a proposal or idea, or a near-term plan, and is kept as a `due` property in the matter's own note; no rule gives a matter a date, and a matter with no date is outstanding and never due (requirements 5 and 6). When a date comes, the matter is counted as due in its row, the menu-bar figure shows the total due, and, where the owner has turned it on, one notification says so (requirement 10). The other six kinds cannot be given a date and are never due; they are kept in view by their outstanding counts.

### 2. What is set aside is easily reviewed

Opening a row lists its matters: those due first, then every other outstanding matter of the kind, oldest first, each with what it is, where it lives and, for a tangent, a proposal or a near-term plan, its state in its kind's own terms (requirements 4 and 7). Selecting a matter opens it in its home: a note or file in Scrinotia, at the matter's own place; a pull request or issue in the browser; a scheduled run in its session; merges not yet released in the Dashboard or on GitHub (design section 8). The list is read afresh each time, so it is never behind the homes (requirement 8).

### 3. The record is checked against the world

A program can count what a note says; it cannot tell that a plan's step was quietly done, that a tangent was overtaken, or that a service slated for retirement still runs. A session of Claude Code, started by the owner with a button, therefore examines matters in every category against the world they concern and says of each that it is still as recorded, already done, overtaken, or cannot be told; it changes nothing but its own report, a dated note in the Library. Luxprax shows when the last check was made, and draws the owner's eye to the button once that is more than a week ago (requirements 9 and 11). Its findings are advice, and the owner decides.

### 4. Review is small, and done together

Luxprax gives no answers. For every kind it shows the matter, with its state in its kind's own terms, and opens it where it lives, to be answered there by that kind's own rules: the tangent procedure, the Library's vocabulary, a pull request or an issue (requirements 2 and 7). For a tangent, a proposal or a near-term plan it also sets or moves the date on which the matter is to be reassessed; that is the one thing it writes into a matter, because the `due` property exists only for Luxprax and no kind has its own rule for it. The limit was set on 5 December 2026 "for now", to be judged again once the owner has used Luxprax for a while ([decisions](decisions.md), 5 December 2026).

### 5. What bears on the work in hand is kept in view

This answers the third failure named above, a matter that goes unseen by whoever works near it. The Spotlighted list is a note in the Library, shown in its own column by project; each entry links to a matter where it lives, with who added it, when, and why it needs attention now. Any matter of any kind may be spotlighted from the window, and an agent may add one through Luxprax's server, so that what a session finds bearing on the work is not lost; only a person removes an entry, and a removed entry leaves a dated trace, since the Library keeps no history (requirements 12, 13 and 15; design section 5).

### 6. The owner's attention is spent sparingly

At rest the window shows the nine rows, each with how many are due and how many outstanding, so that every outstanding count is always in view, with a total due at their head; the menu bar shows the eye symbol alone when nothing is due, and the total due beside it whilst anything is; opening a row lists the matters due first, since a list that can be finished is one that gets reviewed (requirement 4). Nothing judges: no trend, no target, no colour for the size of a backlog. Notifications are off until turned on, and each event is announced once.

### How the intents reinforce each other

A matter comes back only if it has a date or a count that keeps it in view (the first intent); it can be dealt with only if the list leads straight to its home (the second); what comes back is worth the owner's time only if the record has been checked against the world (the third); the answer given when it comes back carries the grounds that decide when it next returns (the fourth); and what bears on the work in hand is seen whilst the work is done, not only when its date comes (the fifth). The sixth bounds the other five: the matters put first for review are only those due, so that review stays small, and the rest are listed only when asked for, whilst the window at rest shows the nine rows with their outstanding counts and the menu bar shows the eye symbol alone when nothing is due. Where the first two and the sixth pull against each other, completeness against brevity, the choice made is that nothing is left untracked and very little is displayed.

## Axioms

The same axioms support all the intents, from different angles.

1. **A matter stays in its own home.** Every answer is given where the matter lives, the reassessment date is written there, and Luxprax keeps no file of dates or matters of its own; the Spotlighted list holds references to matters, not the matters (requirements 6, 8 and 12).

2. **Read the homes afresh each time.** Luxprax builds its rows from what it finds at each reading, so it cannot disagree with the homes, and a matter dealt with where it lives is gone at the next reading with nothing told to Luxprax (requirements 7 and 8).

3. **The answer is the owner's, and its grounds are recorded.** Luxprax, and the agents that use it, report and propose; an answer is a person's act in the matter's home; a date or a removal from the spotlight is likewise a person's act; and an agent can raise a matter but never quietly lower one (requirements 2, 5 and 12).

4. **Each kind is answered by its own means.** Every kind of matter has its own way of having its state changed (a tangent's procedure, the Library's vocabulary, a pull request, an issue, a file in a repository); Luxprax opens the matter there, uses that kind's own terms for its state, and does not provide a second and worse way (requirements 2 and 7).

5. **The counts state what is so.** Due and outstanding figures, and nothing that judges; a figure that could not be read is marked as not current and never shown as nought (requirement 4; design section 2).

## Guiding questions

Every proposed feature or design decision is tested against these questions. Each should be answered yes; one answered no is changed until it is yes, or is not made.

- Does it bring a matter back, rather than only store it?
- Does it lead from the list to the matter's home?
- Does it leave the matter in its own home?
- Does it keep the record true to the world?
- Does it cost the owner less attention than it saves?
- Is the answer the owner's, and are its grounds recorded?
- Does it put what bears on the work in hand before whoever is doing it?
- Is it silent when nothing is due?

## What Luxprax is not, and does not do

- **It does not own the matters.** Each stays in its one home (its plan, its runbook, its tangent, its in-flight file), and every answer is given there, by that kind's own rules. The tool is not another place that owns matters; it only finds and points out matters.
- **It does not act.** It reports and proposes. It never closes a tangent, retires a service or reschedules a plan of its own accord; those are done by the owner and an agent together.
- **It does not turn a date into a deadline.** "Reassess on" means reassess. A matter looked at and deferred once more, for a reason, has been dealt with properly.
- **It does not treat an earlier answer as fixed.** A matter dropped or deferred may be taken up again when something new bears on it.
- **It does not nag.** A matter is brought forward when it is due and waits to be answered; it is not announced again and again.
- **It is not a planner.** Work that has an order belongs in the tool made for that (PensaGrex today, PensaForma when it replaces it).
- **It is not the view of a session.** What a running session is waiting on is garnet-scoping's to show.

---
<sub>© 2026 Gary Frattarola · Licensed under [CC-BY-4.0](../LICENSES/CC-BY-4.0.txt)</sub>
