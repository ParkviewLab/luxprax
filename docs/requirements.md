<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# Luxprax: requirements

The requirements of the attention tool, taken one at a time with the owner, each put with a recommendation and its reasons. Each is recorded with the date it was settled and the ground it rests on, so that it can be looked at again when more is learned. They follow from the approved "Purposes" and from "What the record shows", both in the Library's `Ideas/Luxprax/`. Nothing here is a design.

## 1. The tool deals in one unit, a matter

Settled 28 November 2026, "for now".

A matter is one waiting thing, whatever its kind and wherever it lives: a near-term plan in the Library not yet carried out, a runbook's open item, an entry in Discovered Tangents, an entry in an in-flight ideas file, an undecided proposal or idea in the Library, a pull request awaiting the owner. Five things are known of a matter, and nothing else:

- **What it is:** a line or two, in words that can be read without opening anything.
- **Where it lives:** the file and the place in it, or the pull request, so that it can be opened and an answer written back.
- **Why it waits:** the reason it was set aside, as recorded where it lives.
- **When it is due for another look:** a date, or the plain statement that none has been set.
- **What was last said of it:** the most recent answer, with its date and its reason, if there has been one.

**Ground.** These five are what a person needs to decide what to do with a waiting thing. The second keeps the matter in its own home, as the purposes require. The third and the fifth carry the grounds, so that a matter looked at again is judged against why it was waiting. The fourth makes honest room for the three hundred or so matters that have no date today.

**Left out on purpose:** priority, an owner, labels, estimates. Each is something a task manager has and each would need keeping up to date. One is added only on evidence that it is needed; the owner's "for now" leaves that open.

**Altered 5 December 2026.** The second fact no longer serves to write an answer back, and the fifth, what was last said, is not shown: the answer is given in the matter's home, by its kind's own rules (requirement 2, as altered). An opened tangent, proposal or plan shows its state in its kind's own terms in its place.

*Altered again 5 December 2026, on the owner's word ("Yes, that wording"): in the list of kinds above, "an unfinished step of a plan" became "a near-term plan in the Library not yet carried out", as in the northstar.*

## 2. A matter can be given one of four answers

Settled 28 November 2026.

- **Done:** it has been dealt with; the matter is closed where it lives, with what finished it.
- **Take it up now:** it is ripe; work on it begins, in a session, and the matter stays open until that work finishes.
- **Look again on a date:** it still waits; the owner gives the date and the reason, and it stays out of sight until then.
- **Drop:** it will not be done; the matter is closed where it lives, with the reason.

Whichever is chosen is written back to the matter's own home, in a form the next reading of it will understand.

**Ground.** The purposes named three of these. "Take it up now" was added because the commonest thing to say of an overdue matter is neither "done" nor "later" but "let us do this", and without it the tool would force the owner to defer a thing about to be started. Each answer corresponds to something the homes already have (a tangent moved to Handled with its account, a plan's step marked, an open item struck). Two of the four require a reason, which is how grounds come to be recorded without separate effort.

**A consequence.** "Look again on a date" is never a failure. A matter deferred several times, each for a stated reason, has been attended to each time; the tool shows how many times and why, and does not count it against the owner.

**Left out:** "not mine to decide" or "ask someone else". The owner works alone with agents, so there is no present need of it.

**Altered 5 December 2026.** The tool gives no answers. The owner ruled, on being asked what status Done and Drop should set on a proposal: "why are we forcing luxprax term into matters that already have their own? we should never do that. if a type of matter has its own possible states then luxprax should use those. and if a matter has its own way of having its state changed, then luxprax should not change its state. the user should follow the rules for that type of matter. luxprax is a way to find these things, not a way to control them." The four answers remain a description of what the owner may decide of a matter; each is given in the matter's home, by that kind's own rules (the tangent procedure, a plan's status rule, the Library's vocabulary), and the tool shows each matter's state in that kind's own terms. Ground: every kind that takes a date also has its own rules for changing its state, so a second way of changing it in the tool would go round those rules, as requirement 7 already said of the other six; and the purposes say the tool does not own the matters and does not act. The answering built in step 8 of the build (ParkviewLab/luxprax#17) is taken out. Whether the tool may still set a `due` date (requirements 5 and 6) is put to the owner separately. (Answered the same day under requirement 6, "Altered again 5 December 2026": the tool sets and moves a `due` date and writes nothing else into a matter; pointer added 5 December 2026.)

## 3. The tool looks at nine categories of waiting matter

Settled 28 November 2026 ("All nine"), after each had been put to the owner with its figures and its dates.

*Altered 5 December 2026: the plans in `~/dev/plans` are set aside for now and the books of the Library's `Near-term Plans` are a category of their own, in the third place; the categories remain nine (requirement 21).*

1. Tangents, in the Library's Discovered Tangents.
2. In-flight ideas, in each repository's `docs/in-flight_ideas.md` and its topic files.
3. Plans with unfinished steps, in `~/dev/plans`, and the plans kept as books in the Library's `Near-term Plans` (added 4 December 2026; requirement 21). *Altered 5 December 2026: this category is the Library's Near-term Plans alone, named so; `~/dev/plans` is not read (requirement 21).*
4. Proposals and ideas, in the Library's Proposals and Ideas collections.
5. Runbooks' open items, in the Development-Lab repository's runbooks.
6. Pull requests awaiting the owner, on GitHub.
7. Reports of scheduled runs: the weekly check's reports, in the Library, and the runs of other scheduled tasks, in the desktop app's list of sessions (as altered on 29 November 2026; see requirement 9). *Altered 7 December 2026, by the owner's ruling: the weekly check's reports are no longer listed as matters; the row keeps the runs of other scheduled tasks (design section 2).*
8. Issues on the owner's repositories, on GitHub.
9. Merges not yet released, where a repository's `develop` is ahead of its `main`.

The figures, the dates each kind carries, and how each was counted are in "Categories of waiting matter" (in the Library's `Ideas/Luxprax/`).

**Ground.** Each is a place where something waits on the owner and nothing at present brings it back. The first six were counted when the idea arose; the last three were found on looking again.

**What the choice leaves to be worked out,** each a matter for a later requirement or for design: what one entry is in an in-flight file, where nothing marks where one idea ends; which files in `~/dev/plans` are plans, and which of those are finished, their state being prose; how a proposal in hand is told from one parked (see "Noted in discussion"); and whether a report of a scheduled run has been seen. (All four are settled: the in-flight idea by requirement 19, the plans by requirement 21, `~/dev/plans` not being read, the proposal by requirement 18, and the report in section 2 of [the design](design.md); pointer added 5 December 2026.)

**Kept out,** as the purposes say: what a running session is waiting on, and the tasks of work in hand.

## 4. What the tool shows

Settled 28 November 2026 ("Yes, a row each").

- **Always visible: a row for each category,** nine rows, each giving the category's name, how many of its matters are due now, and how many are outstanding in all, with a total of what is due at their head. A category with nothing due still shows its row, with a nought, so that its outstanding figure is always to be seen.
- **Shown when a category, or the total, is opened: the matters due now,** most overdue first, each with its five facts and the four answers ready to give.
- **Reachable when the owner chooses: the matters not yet due,** and those with no date for another look, by category and by age.

**Ground.** Nine short rows are still a glance, and they answer at once the two things the owner wants to know: whether anything needs attention, and how much is waiting where. A row for each category shows where a backlog is building, which a single total would hide; the in-flight ideas, at a median age of 131 days, would have shown as a large outstanding figure long ago. The second level is kept to what is due because a list that can be finished is one that gets reviewed.

**How it was reached.** The agent first recommended that one number, the count due, be all that is always visible, and argued that totals reproach. The owner judged that "too bare" and asked for the outstanding count as well. The requirement is the owner's correction, applied to every category.

**Left out:** anything that judges. No trend, no target, no measure of how fast matters are answered. The counts state what is so.

**Altered 5 December 2026.** The matters due are shown with their facts and the control to set the date on which each is to be reassessed, not with the four answers (requirement 2, as altered).

## 5. A due date is set by the owner, on any outstanding matter

Settled 28 November 2026, in the owner's words: "we are showing the outstanding counts. the due counts are for things that do have a set due date. we should make it possible for the user to set a due date for any of the outstanding things. that of course may mean adding the ability for all of these to contain a due date where they live."

- **Outstanding** counts every waiting matter in a category, dated or not.
- **Due** counts only the matters that have a due date set, and whose date has come.
- **The owner can set a due date on any outstanding matter,** through the tool. (Narrowed the same day by requirement 6: only tangents, proposals and plans take a date; pointer added 5 December 2026.)
- **The date is kept where the matter lives,** which may mean giving each kind of home the means to hold one.

No rule gives a matter a date. A matter with no date is outstanding and never due, until the owner gives it one.

**Ground.** The outstanding count already keeps the whole backlog in view, so nothing needs to be pushed forward by a rule in order to be seen. A date the owner set means something; a date a rule handed out does not. And it keeps the tool simple and honest: what is due is exactly what the owner said should be due.

**What was set aside.** The agent had recommended a provisional date by rule (oldest first, a few each week, audit findings grouped by repository), so that the existing backlog would come forward of itself. The owner chose otherwise.

**What it leaves to be worked out.** Where a due date is held for each of the nine kinds: some homes can take a property easily, some are files in repositories where a change means a commit, and some matters have no file of their own at all. (Settled the same day by requirement 6: three kinds hold a date, as a `due` property in their own note, and the other six none; pointer added 5 December 2026.)

## 6. Three kinds of matter can be given a due date; the rest cannot

Settled 28 November 2026, in the owner's words: "the simple answer is that some things can not and do not have due dates. tangents, proposals, and plans can be given due dates, the rest can not. simple."

- **Can be given a due date:** tangents; proposals and ideas; plans. Each is a note with properties, and the date is a `due` property in it. *Altered 5 December 2026: the plans are the books of the Library's Near-term Plans, whose description note takes the date; `~/dev/plans` is not read (requirement 21).*
- **Cannot:** in-flight ideas, runbooks' open items, pull requests, reports of scheduled runs, issues, merges not yet released. For these the tool shows the outstanding count and no due count; a matter of these kinds is never due.

The tool keeps no file of dates of its own.

**Ground.** Simplicity, and fidelity to the purposes: a date is held only where a matter lives and only where its home can hold one, so the tool owns nothing. The three kinds that take a date are the ones that are notes with properties, and they are most of what waits.

**What was set aside.** The agent had laid out where each of the nine kinds might hold a date and recommended a small file of the tool's own, for dates only, for the kinds with no home that can hold one, and had raised whether in-flight ideas and runbooks' items should use it to be spared a commit for each date. The owner chose the simpler course.

**What follows from it.**

- In the display of requirement 4, six of the nine rows show an outstanding count only.
- The fourth of a matter's five facts (requirement 1), when it is due for another look, applies to three kinds; for the other six it is always "none".
- The answer "look again on a date" (requirement 2) can be given only to a matter of the three kinds. What can be said of a matter of the other six is yet to be settled. (Settled by requirement 7: the other six take no answers in the tool; pointer added 4 December 2026.)
- The entry shape of a tangent, the description note of a proposal, and the head of a plan each gain a `due` property; the first and the third are written down in the handbook's skills, which will need the property added. (Done: the handbook's `tangent` and `write-plan` skills carry `due` from handbook 6.2.0; pointer added 5 December 2026.)

**Altered 5 December 2026.** The tool reads a `due` date but no longer sets one; requirement 5's "through the tool" no longer holds. The date is set in the matter's home, by that kind's own rules. The owner: "let's limit luxprax to being a tool to find and goto matters, not to change them. each matter should already have its own way to change its status. Luxprax is a new tool so lets limit it in this way for now. after i've used it for a while then I'll be better able to judge if it should be allowed to participate in changing the states of some types of matters or not." Ground: the same as the alteration under requirement 2; and, Luxprax being new, the owner will judge from use whether it should change any kind's state. The limit is to be looked at again once the owner has used Luxprax for a while.

**Altered again 5 December 2026.** The tool does set and move a `due` date after all; the paragraph above holds for everything else. The owner, asked whether the date counts as changing a matter: "yes, keep due dates". Ground: the `due` property exists only for the tool, and no kind of matter has its own rule for it ("A rule for dated deferrals" is a draft), so setting it goes round no kind's rules. It is the one thing the tool writes into a matter.

## 7. For the six kinds without due dates, the tool shows and opens

Settled 28 November 2026 ("Yes, show and open").

For a tangent, a proposal or a plan, the tool shows the matter and takes one of the four answers, writing it back to the note. For in-flight ideas, runbooks' open items, pull requests, reports of scheduled runs, issues and merges not yet released, the tool lists the outstanding matters of each kind, with what each is and where it lives, and opening one goes to it: the file at its line, the pull request or issue in the browser, the session of the report, the repository with the unreleased work. The answer is given there, by the means that place already has. The tool writes nothing to these.

*Altered 5 December 2026: the first sentence above is overtaken. For a tangent, a proposal or a near-term plan the tool takes no answer and writes none back; it shows the matter's state in its kind's own terms, opens it in its home, and sets only its reassessment date (requirement 2, altered the same day).*

When the matter is dealt with where it lives (the pull request merged, the issue closed, the release made, the entry removed), it is no longer outstanding and the row's figure falls at the next reading, with nothing told to the tool.

**Ground.** Each of those places has its own proper way of being answered, and the tool repeating it would be a second and worse way of doing the same thing. Writing to a repository from the tool would go round the pull request the handbook requires. And it keeps the tool small: for three kinds it is where the owner decides, and for six it is where the owner sees.

**Set aside:** the tool starting a session to take a matter up, and the tool giving answers for some of the six.

**Altered 5 December 2026.** Show and open now applies to all nine kinds: tangents, proposals and plans are shown and opened like the rest, and the tool writes no answer to them. See the alteration under requirement 2 for the owner's words and the ground.

## 8. The tool reads the nine places itself and keeps no store of matters

Settled 28 November 2026 ("Yes, reads them itself").

When it starts, when the owner brings it forward, and at a regular interval whilst it runs, the tool looks at each of the nine places and builds its rows from what it finds at that moment.

- **Files on the machine:** the tangents, the proposals and ideas, the plans, the in-flight files, the runbooks. *(Altered 5 December 2026: `~/dev/plans` is not read for now; the plans read are the books of the Library's Near-term Plans. See requirement 21.)*
- **GitHub, through `gh`:** pull requests and issues. Merges not yet released are read from the repositories' own clones. (Altered 29 November 2026: for the ParkviewLab organisation these three are read from the Engineering Dashboard's endpoints where it can be reached, and through `gh` otherwise; see section 2 of [the design](design.md).) Altered 4 December 2026: issues are read through `gh` for both accounts (see [decisions.md](decisions.md)); merges not yet released are read from the Dashboard and `gh`, not from the clones (design section 2).
- **The desktop app:** the reports of scheduled runs.
- **Nothing is remembered between readings** but the last result, kept for speed and thrown away at the next reading.

**Ground.** A tool that reads the homes each time cannot disagree with them: there is nothing to reconcile and nothing to drift, and a matter dealt with where it lives is gone from its row at the next reading, as requirement 7 expects. It follows the rule PensaGrex gives to agents, that anything read may be stale the moment after, by reading again. It is the purpose "the tool does not own the matters" in its plainest form.

**Limits.**

- The figures for plans and for in-flight ideas will be rough until two things are dealt with: plans carrying a status a program can read (the draft rule gives it to new plans, not to the 64 that exist), and an agreed way of telling where one in-flight idea ends. *(Altered 5 December 2026: `~/dev/plans` is not read for now; the plans read are the books of the Library's Near-term Plans. See requirement 21.)* *(Where an in-flight idea ends was settled on 29 November 2026 by requirement 19: one heading at the file's entry level; pointer added 5 December 2026.)*
- The GitHub figures need the network; offline, those rows show their last known figure, marked as such.
- This covers what a program can read. Checking the record against the world, the second purpose, needs an agent and is a separate requirement.

**Set aside:** a separate program gathering the matters into one list file on a timetable, for the tool to read.

## 9. A weekly session checks the record against the world, across every category

Settled 28 November 2026, in the owner's words: "A weekly scheduled session, read-only, one category a run, its report appearing among the reports of scheduled runs. but covering every category in each run." The last clause governs: each run covers all nine categories.

- **It is a scheduled task of the desktop app,** run once a week. *Altered 7 December 2026, by the owner's ruling (decisions, "the check started by the button alone"): it runs on no schedule, a run is started only by the button of requirement 11, and what follows about Friday is superseded; the ground is that Luxprax will be installed on several of the lab's computers, each of which would have run the Friday check from its own record.* *Altered 6 December 2026: Luxprax runs it itself, on Friday at 18:00, and at its next start where that hour passed whilst it was closed; the owner ruled "Yes, Luxprax runs it", on the grounds that the desktop app's scheduled task gives no means of setting the run's effort, allowed tools, denied commands, repository folders or disabled hooks, and keeps its timetable in that app's private registry (design section 7).*
- **It changes nothing.** It reads the notes and files, looks at the state of things where a matter concerns them (a repository, a service on the lab's server), and reports. It gives no answers and sets no dates.
- **Its model is fixed and named in the task,** never Fable, under the owner's dispatch rule. To begin with Sonnet, raised only if its findings prove unreliable. *Altered 6 December 2026: the run Luxprax starts on Friday is fixed at Opus at medium effort, by the owner's ruling ("Friday task: use Opus at medium effort"); a run started by the button takes the settings' model at high effort; the task names no model, Luxprax giving it to the run (fixed in its code for the timetable's run, the setting for the button's).* *Altered 7 December 2026: there is no timetable's run; the run the button starts takes the settings' model at high effort.*
- **Each run covers every category.**
- **Of each matter it examines it says one of four things:** still as recorded; already done, with the evidence; overtaken, with what overtook it; or cannot tell, with what would settle it.
- **Its report is written as a dated note in the Library,** one note for each run (altered 29 November 2026; see below). A report is a matter outstanding until the owner has opened it. *Altered 7 December 2026, by the owner's ruling: a report is not a matter; the `opened` property is dropped and weekly reports are not listed as waiting matters. Luxprax keeps the newest eight reports, and moves the others to the system's trash after a run that finished.*
- **A run reads the last report first,** and examines what is new or changed since it, what it could not settle, and what has gone longest unexamined.
- **The report lists only what is not as recorded** (already done, overtaken, cannot tell), each with its evidence, and gives a bare count of what is still as recorded.

**Altered 29 November 2026.** As first settled, the report appeared among the desktop app's reports of scheduled runs. The owner ruled ("Yes, in the Library") that it is written as a dated note in the Library instead. The new ground, from "Found out before design" (in the Library's `Ideas/Luxprax/`): a run started by the button of requirement 11 does not appear among the app's scheduled runs at all, so the two ways of starting a check would have left their reports in different places, and one of them nowhere. A note in the Library also gives the check a memory without the tool keeping a store, bounds each run's work, reaches every machine through Syncthing, and opens in Scrinotia like any other Markdown matter. The rule that the check changes nothing now has this one exception: it writes its own report and nothing else.

**Ground.** A program can count what a note says; it cannot tell that a plan's step was quietly done, that a tangent was overtaken, or that a service slated for retirement still runs. Weekly is the rhythm of the one such task the owner already keeps, which has run seven times. Read-only keeps to the purpose that the tool does not act.

**How it was reached.** The agent recommended one category a run, in rotation, to bound each run's cost and the length of its report. The owner chose every category in each run.

**What it leaves to be worked out.**

- Whether an unattended run can write there was tried on 29 November 2026 and it can (see "Found out before design").
- Where the reports are kept was settled on 29 November 2026 ("Yes, as proposed"): in a book of their own, `Luxprax/Weekly checks`, one note for each run named by its date, all of them kept (*altered 7 December 2026: the newest eight are kept*). Ground: a report is short and a year of them is 52 small notes; the run of them is the record of how the backlog moved; and they are kept apart from `Ideas/Luxprax` because that book is the proposal, which will one day be closed, whereas the reports go on.
- Whether the runs of other scheduled tasks still count under category 7 of requirement 3 was settled on 29 November 2026 ("Yes, keep both"): the row counts the weekly check's reports, which are notes in the Library, and the runs of every other scheduled task, which are sessions in the desktop app. Ground: the draft rule for dated deferrals brings a deferred step back by a one-time scheduled task, so a run of such a task left unread is a matter of exactly the kind the tool exists to catch. Not yet known: whether the tool can read from outside the app that a run's session has been opened; if it cannot, such runs are shown for a fixed period after they finish. (Settled in section 2 of [the design](design.md), 29 November 2026: it can, from the app's own record of the session.)
- Whether its findings are good enough to act on. An agent judging "already done" from the state of a repository will sometimes be wrong; that is why it reports and the owner decides, and it is to be measured in the first weeks.

## 10. A system notification, once, for a matter falling due and for a report arriving

Settled 28 November 2026 ("Yes, once each"), to the first of the options put: a notification once when a matter falls due and once when a report arrives, off until turned on.

- **When a matter falls due:** a tangent, a proposal or a plan whose due date has come.
- **When a report of a scheduled run arrives,** the weekly check's among them. *Altered 7 December 2026, by the owner's ruling: the weekly check's reports are no longer listed as matters, so, as built, a notification of this kind arises only for a run of another scheduled task.*
- **Each is announced once.** A matter that stays due is not announced again; it waits in its row. Where several fall due together, one notification says how many.
- **Selecting the notification** brings the tool forward at that matter.
- **Off until the owner turns them on,** each of the two kinds separately, as speech is in garnet-scoping.

**Ground.** These two are the events that come from a clock and not from the owner's own action, so they are the ones that would otherwise be missed. A due date is set by the owner, so being told when it arrives is the tool keeping a promise. Announcing each once keeps to the purpose that the tool does not nag.

**Left out:** any notification about the outstanding counts or about the six kinds without due dates. GitHub already announces a new pull request or issue, and a backlog growing by one is not news.

## 11. A button runs the weekly check on demand

Asked for by the owner on 28 November 2026: "can we add a button to the attention tool UI that will force run the weekly scheduled session on demand?"

The tool has a control that starts the check of requirement 9 at once, without waiting for its day. The run is the same check, read-only, and its report arrives as any other.

**Ground.** After a stretch of work that closed many matters, or before a sitting, the owner will want the record checked now and not next Monday. *(Altered 6 December 2026: the timetable's day is Friday since 29 November 2026, and since 6 December the timetable is Luxprax's own; see design section 7.)* *(Altered 7 December 2026, by the owner's ruling: there is no timetable; the button is the only way a run is started, and the control glows where the last check is more than seven days old or there is none; see design section 4.)*

**Established since** (see "Found out before design"; the paragraph after this one is kept as first written). No way was found for a separate program to ask the app to run a scheduled task, so the tool starts Claude Code itself for one run with the task's own prompt, under a limit of time. The report goes to the Library as requirement 9 now says, so nothing is lost by the run's absence from the app's list.

**To be established before design.** How the tool starts it. The desktop app can run a scheduled task at once ("Run now", and the same from a session); whether a separate program can ask the app to do so is not known. Failing that, the tool can start Claude Code itself for one run with the task's own prompt, in which case the report would not appear among the app's scheduled runs and would need to be shown by the tool in some other way, which touches requirement 9's arrangement for reports. (Settled in section 7 of [the design](design.md); pointer added 4 December 2026.)

## 12. Agents read the tool's lists, and a list of what needs immediate attention is shared

Settled 28 November 2026, in the owner's words: "the read only as you said, but also let's have another list of things that need immediate attention. this is a list to which the agents may add things (from this reported lists) and humans may also add things. see, when working on a project, both agents and humans might look up what currently outstanding things are important to their current project and then add them to this 'Needs Immediate Attention' list. only a human can remove things from this list."

- **Agents read.** Through a server of the tool's own, a session can ask what is outstanding and what is due, for everything or for the repository it is working in. An agent gives no answer and sets no due date through the tool.
- **A further list, first called "Needs Immediate Attention" and renamed "Spotlighted" by requirement 15.** It holds matters, drawn from the outstanding lists, that someone has judged important to the work in hand now.
- **Agents may add to it,** from the lists the tool reports.
- **People may add to it.**
- **Agents may also search** the matters, through a tool that changes nothing (added 10 December 2026; requirement 22).
- **Only a person can remove from it.**

**Ground.** Whoever is working on a project, a person or an agent, is the one who sees which of the outstanding matters bear on it now, and that judgement is worth capturing at the moment it is made. Letting an agent add but not remove means an agent can raise a matter and can never quietly lower one: what has been called to the owner's attention stays there until the owner has seen to it.

**It is the spotlight.** The owner's word for it, the same day: "it's a spotlight". The idea began with the wish to keep things "in the spotlight so that they do not go unaddressed for too long"; this list is that. The nine rows of requirement 4 are the inventory of what waits; this list is what is lit.

**How it was reached.** The agent recommended that agents read and write nothing. The owner kept the reading and added the list, which gives agents one thing they may write: an addition to it.

**What it changes in what was settled before.** Requirement 8 says the tool keeps no store of matters, and the purposes say it does not own them. This list is something kept that is not in any of the nine homes. It holds references to matters and not the matters themselves, so the purpose stands; but where the list is kept, and in what form, needs settling so that it stays so.

**To be settled.**

- Where the list is kept.
- What an entry holds beyond the matter it points to: who added it, when, and why it needs attention now.
- Whether a person may add something that is not among the nine kinds of matter.
- How the list appears beside the nine rows of requirement 4.

These are settled in section 5 of [the design](design.md) (pointer added 4 December 2026).
- What "only a person can remove" rests on, since the list will be a file that an agent could edit. (Answered by requirement 13's Limits and section 6 of [the design](design.md): the server offers agents a way to add and none to remove; pointer added 5 December 2026.)

## 13. The Spotlighted list is a note in the Library, shown by project

Settled 28 November 2026, in the owner's words: "Yes, in the library. also, for every item on the list, allow the setting of a project name for it. and show the list sorted by project name. a scrollable list with a count above it. click on the thing in the list and it opens in the right place (we need to define what that means for our 9 categories)."

- **Where it is kept:** a note of its own in the Library, which the tool reads and writes. Each entry is one line: a link to the matter where it lives, who added it, when, and a few words on why it needs attention now. *(Altered 5 December 2026, after the review of 0.2.0: an entry written by hand also owns the indented lines that follow it; design section 5.)*
- **A project name can be set for every entry.**
- **The list is shown sorted by project name,** as a scrollable list with a count above it.
- **Selecting an entry opens the matter in the right place.** What that place is for each of the nine categories is defined by requirement 14 (first "is to be defined"; pointer added 5 December 2026).

**Ground.** A note in the Library gives the list a home that is not the tool, so the tool still owns nothing; the Library is carried to every machine by Syncthing, so the spotlight is the same on each; agents reach it through the tool's server and the owner through the tool or in the vault directly; and "why now" is recorded with each entry, so that the grounds are there when the owner comes to remove it. The project name serves the use the owner described: someone working on a project gathers what bears on it, and the list sorted by project shows each project's share together.

**Limits.**

- The Library has no history. Requirement 15 settles that a removed entry is moved to a record in the same note and not deleted.
- "Only a person can remove" cannot be enforced by a file. The tool's server offers agents a way to add and none to remove, and the rule is stated where sessions read their rules.

**Proposed by the agent, and confirmed by the owner on 29 November 2026 ("Yes, both").** Ground: a free-text name costs nothing to keep and does not confine the owner to repositories, some projects having none; prefilling saves typing where the matter already names its repository; and unnamed entries shown together at the end stay visible without being mixed into the named groups.

- The project name is free text, offered from the names of the repositories, and filled in to begin with from what the matter already says where it can be known (a tangent's `target`, the repository of an in-flight idea or an issue). The owner may change it.
- Entries with no project name are shown last, together.

**Set aside:** a file kept by the tool outside the Library; a property on each matter where it lives, which would have confined the spotlight to tangents, proposals and plans.

## 14. What "the right place" is, for each category

Settled 28 November 2026 ("Yes, as revised"). It governs opening a matter from the Spotlighted list (requirement 13) and from the rows (requirement 7).

| Category | The right place | Opened in |
|---|---|---|
| Tangent | the tangent's note | Scrinotia, the Library vault |
| Proposal or idea | the folder's description note, which lists its pages | Scrinotia, the Library vault |
| Plan | the plan's file; for a book in `Near-term Plans`, its description note | Scrinotia, with `~/dev/plans` opened as a vault; the Library vault for a book (altered 5 December 2026: only the book is a matter now) |
| In-flight idea | the ideas file, at that entry's heading | Scrinotia, with the repositories' folder opened as a vault |
| Runbook's open item | the runbook, at that item's line | Scrinotia, likewise |
| Pull request | the pull request's page | the browser |
| Issue | the issue's page | the browser |
| Merge not yet released | the page comparing `main` with `develop`, which lists what is unreleased | the browser |
| Report of a scheduled run | the session that made the report | the Claude desktop app |

Every Markdown matter opens in Scrinotia, and the tool needs to know three applications only.

- **Which copy of a file in a repository:** the one in the `main` worktree, which is the released state and always present.
- **Which folders are vaults:** 34 of the 37 ideas files are under `~/dev/github/ParkviewLab`; the other three, and the Development-Lab runbooks with every open item, are under `~/dev/github/garycoding`. Both are to be vaults Scrinotia knows, or one vault over `~/dev/github`.
- **Plans:** read and opened where they are, in `~/dev/plans`, on the assumption that Scrinotia can open that folder as a vault. Should the proposal to move the plans into the Library be approved, the plan's row becomes "the Library vault". *(Altered 5 December 2026: `~/dev/plans` is not read for now; the plans read are the books of the Library's Near-term Plans. See requirement 21.)*

**Ground.** Scrinotia is the owner's vault client and a requirement of every workstation, and the owner observed that it can open the repositories' folder as a vault and so show the Markdown files of every repository. The description note is where a proposal is entered, since it says what the proposal is and lists its pages. A merge not yet released has no file, and the comparison page is the nearest thing to the matter itself.

**Altered 29 November 2026** ("Yes, amend them"), for two rows. A merge not yet released in a repository of the ParkviewLab organisation opens the lab's Engineering Dashboard and not GitHub's comparison page; for a repository the Dashboard does not cover, the comparison page stands. And a weekly check's report, now a note in the Library (requirement 9), opens in Scrinotia. New ground for the first: the Dashboard, to which the owner is adding endpoints for other programs, shows whether a repository is ready to release and what fails, which the comparison page does not. The particulars are in section 8 of [the design](design.md). Altered 4 December 2026: merges not yet released now open GitHub's comparison page for every repository (design section 8, amended 4 December 2026). Altered again, built 4 December 2026 for 0.2.0: a ParkviewLab repository opens at its row in the Dashboard, in a window of Luxprax's own (design section 8).

**How it was reached.** The agent first proposed an editor for files in repositories and the owner's Markdown application for plans. The owner's observation about Scrinotia removed the editor; the owner's thought of moving the plans into the Library was ruled to be no part of this work.

**To be established before design.**

- Whether another program can ask Scrinotia to open a given note, at a given heading, in a given vault. If it cannot today, that is a requirement on Scrinotia arising from this tool.
- Whether Scrinotia can open `~/dev/plans` as a vault. *(Altered 5 December 2026: `~/dev/plans` is not read for now; the plans read are the books of the Library's Near-term Plans. See requirement 21.)*
- Whether the Claude desktop app can be asked to show a given session. If it cannot, the tool shows the report's text itself and says which session it came from.

These are settled in section 8 of [the design](design.md) (pointer added 4 December 2026).

## 15. An entry removed from the list leaves a dated trace, and the list is called "Spotlighted"

Settled 28 November 2026, in the owner's words: "Yes, okay, keep a trace. and, rather than 'Need Immediate Attention', let's call the list 'Spotlighted'".

- **The list's name is "Spotlighted".** It replaces "Needs Immediate Attention", the name first given in requirement 12.
- **The note has two parts:** the list, and below it a record of what has left the list.
- **Removing an entry moves its line** from the first part to the second, with the date and, where the owner gives one, a word on why (seen to, no longer pressing, added by mistake).
- **The tool shows only the first part.** The record is read in the note.

**Ground.** The Library keeps no history, and this list is the one thing the tool keeps that exists nowhere else, so it is the one place the tool must supply its own record. The record answers "did I deal with that, or did it fall off?" It also makes plain that a person removed an entry an agent had raised, since every departure has its date. It costs the owner nothing: removal is done as it would be in any case, and the tool does the moving.

**Cost accepted.** The note grows, perhaps by a few hundred lines in a year; the owner may clear the record at any time.

**Set aside:** deleting a removed entry outright; keeping the record in a second note.

## 16. The tool is a small desktop app for macOS and Ubuntu, with a server for agents and its weekly task

Settled 28 November 2026 ("Yes, both systems").

- **A desktop app the owner keeps running,** small enough to sit at the side of the screen, showing the Spotlighted list with its count and the nine rows with their due and outstanding counts.
- **For macOS and for Ubuntu,** the owner's two kinds of workstation, built the same way for both.
- **With a server for agents,** through which a session reads the figures and adds to the Spotlighted list, and nothing more.
- **And a weekly scheduled task** that belongs to it, which the app's button can also start. *Altered 6 December 2026: the weekly run is started by the app itself, not by a scheduled task of the desktop app (requirement 9, as altered).* *Altered 7 December 2026: the run is started by the app's button alone, on no schedule.*

**Ground.** A thing that is to hold the owner's attention must be on the screen, which a file or a skill cannot be. Both systems, because a tool on one workstation only leaves the other without its spotlight, and the Spotlighted list already reaches both through the Library. It is the shape the owner has built twice, in garnet-scoping and in PensaGrex: an app for the person with a server for the agents.

**What follows.**

- It becomes a requirement of a workstation, to be added to the workstation runbook's applications when it exists, with its server registered in Claude Code like the others. (Recorded as the Discovered Tangent "Add Luxprax to the applications the workstation set-up installs", of 29 November 2026, which also carries the server's registration; design section 6; pointer added 5 December 2026.) *Altered 12 December 2026: the server is registered by Luxprax's own Claude Code plugin (requirement 23).*
- Reports of scheduled runs live in the Claude desktop app on the machine where the task was made. The tool on another workstation sees the tangents, proposals and plans through the Library and GitHub's three categories from anywhere, but sees only the reports of tasks made on that machine. Not to be solved now. *Altered 6 December 2026: this holds for the runs of other scheduled tasks; the weekly check's reports are notes in the Library (requirement 9, as altered 29 November 2026), and Luxprax runs the check itself.*

**Left for design:** what it is built with, the size of its window, how it looks.

**Left for the owner:** its name, since given (requirement 17).

**Set aside:** macOS only to begin with; a panel in garnet-scoping and not an app of its own.

## 17. The tool is called Luxprax

Named by the owner on 28 November 2026: "Luxprax (LUKS-praks). Lux gives you the spotlight, and praxis gives you action." With the line: "Luxprax · See what's due and what matters now."

- **The name:** Luxprax, said LUKS-praks. From the Latin *lux*, light, and the Greek *praxis*, action.
- **Its line:** "See what's due and what matters now." The two halves are the tool's two parts: what is due, in the nine rows; and what matters now, in the Spotlighted list.

"The attention tool", used throughout these notes until now, was a working label for it.

**Ground.** The owner's applications take coined names of their own (Scrinotia, PensaGrex, PensaForma, phonorheos, graptostream), and this is an application kept on the screen. The name says what the purposes say: it lights what waits, and it ends in an answer.

## 18. A proposal or idea is outstanding whilst its status is proposal, ruled or deferred

Settled 29 November 2026, in the owner's words: "count those with a status of: proposal or ruled or deferred".

- **One matter for each proposal or idea,** the whole folder, read from the `status` of its description note.
- **Outstanding** under the statuses `proposal`, `ruled` and `deferred`. Not outstanding under `built`; a `completed` or `withdrawn` one has been removed from the Library and is not there to count.
- **No mark tells one in hand from one parked.** A proposal the owner wants brought back is given a due date, as requirement 5 provides.

On the day of the ruling the count is 19: eighteen with status `proposal`, one `deferred`, none `ruled`; one more is `built` and not counted.

**Ground.** The Library's status cannot tell a proposal being worked on from one that is parked, and a further mark kept by hand would go stale, hiding a parked proposal as though it were in hand. Counting by the three statuses needs nothing kept up to date and no new term in the Library's vocabulary. Its cost, accepted: a proposal in hand is counted although it waits on nothing.

**Set aside:** a new status term such as "parked" or "in hand"; one matter for each open question inside a proposal.

## 19. One in-flight idea is one heading at the file's entry level

Settled 29 November 2026 ("Yes, each heading").

In a repository's `docs/in-flight_ideas.md` and its topic files, each heading at the level the file uses for its ideas is one matter. That level is usually the second.

**Ground.** It is the only rule a program can apply without judgement, and it is how the figure of 91 in "Categories of waiting matter" was reached.

**Limit.** The files are not uniform. A file that groups its ideas under section headings is miscounted until it is tidied, and how the entry level of a given file is found is for design to state.

**Set aside:** one matter for each in-flight file, however many ideas it holds.

## 20. The existing plans are classified by an agent alone, and "not known" is an answer

Settled 29 November 2026, in the owner's words: "An agent alone. And be ready for me to sometimes say I also do not know."

**Altered 5 December 2026: set aside with the row,** on the owner's word, "ok, let's drop ~/dev/plans from Luxprax for now". The one-time pass over `~/dev/plans`, the figure for files with no head, and the status `unknown` of a file there are not needed whilst the folder is not read, and the pass is not to be begun. It is to be taken up again, in whatever form is then settled, when the folder returns (requirement 21).

- **A one-time pass over the documents in `~/dev/plans`.** An agent reads each and writes its kind and status into the head of the file, as "A rule for a plan's status (draft)" (in the Library's `Ideas/Luxprax/`) describes. The files are edited in place and none is moved.
- **The owner is asked only about those the agent cannot settle.** No list of the whole is put to the owner for confirmation.
- **Where the owner does not know either,** the plan takes the status `unknown`. A plan so marked stays outstanding and is shown as such, so that it is not hidden, and it is the weekly check's to look into.
- **Until the pass is made,** a file with no head is counted under a figure of its own, unclassified.

**Ground.** A program cannot read a plan's state from prose, and the draft rule gives a readable status only to plans written after it. A wrong status is one line in a file and cheap to correct, and the weekly check, whose business is comparing the record with the world, reports any that disagree with what it finds. An honest "not known" is better than a guess written down as fact.

**How it was reached.** The agent first recommended that the owner confirm each of the 64. The owner refused: "I am not going to go through a list of 64 items for me to confirm."

**Depends on:** the draft rule's wording being approved, since the pass writes what the rule describes. The pass is not yet begun, and its agent, model and effort are to be named to the owner when it is.

**Set aside:** counting only plans written under the rule, so that the 64 never appear; judging each old plan's state from its prose with no change to the files.

## 21. The Library's Near-term Plans are counted in a row of their own

Settled 4 December 2026, in the owner's words: "Yes, in the Plans row".

**Altered 5 December 2026, in two steps,** after the owner tried a development build. First: "i expected to see plans and near-term plans in the left list", and then "split them into two rows". Near-term Plans became a category of its own, directly after Plans. Then, the same day: "ok, let's drop ~/dev/plans from Luxprax for now". The Plans category, the files of `~/dev/plans`, is removed altogether, together with its setting, and Near-term Plans takes its place in the order, third, so that the rows stay nine. Every rule below holds for the Near-term Plans row as it did for the books within the Plans row; the heading, which first read "counted in the Plans row", was retitled on 5 December 2026.

*Ground.* The owner looked for the two kinds apart and did not find them; they live in different homes and carry different statuses, which each kind shows in its own terms, and the single row had hidden how little of the folder is classified. Then, as to the folder: of the 71 files in the folder, one carries a head that a program can read; most of the rest are finished work or are not plans at all; and how the folder is to be handled has to be worked out first. The row returns when that is settled.

*What follows.* No reader of the plans folder, no figure for unclassified files, no Plans row and no setting for the folder; a value stored for it by an earlier build is ignored. A due date is written for tangents, proposals and Near-term Plans books only. A Spotlighted entry that links to a file in `~/dev/plans` is shown as written and opens its link, as does any entry that Luxprax cannot match to a matter (design section 5).

- **One matter** is one book in the Library's `Near-term Plans`, entered by its description note (`00 - <name>.md`).
- **Outstanding** whilst that note's `status` is `proposal`, `ruled` or `deferred`, the rule of requirement 18, since these are the Library's statuses and not those of a file in `~/dev/plans`.
- **Due** by `due` in that note, as for proposals.
- **Opened** at the description note, in Scrinotia, in the Library vault.

**Ground.** Luxprax's purpose is that nothing set aside goes unseen. On 3 December 2026 two plans were written as books in that collection (then named `Plans`, renamed `Near-term Plans` on 4 December), and Luxprax as designed would not have seen them. They are plans, so they belong in the Plans row; the reader differs only in where it looks and which statuses it reads. No setting is added, the Library's folder being one already.

**Set aside:** a tenth row, "Near-term plans", which would keep the two kinds of status apart at the cost of a row for two matters.

## 22. A search across the waiting matters

Settled 10 December 2026 by the owner, each point in turn, after the owner asked: "Could we add a search feature to Luxprax. So that I could search for "Luxprax" and it would fill the left pane with the search results: all matter related to that search string?" The layout was settled against four drawings shown that day.

- **A literal string is matched** against three things of each matter: its title; where it comes from (its provenance); and its own text. Case is ignored. No model judges meaning, so a matter that concerns the subject without containing the string in any of the three is not found.
- **Where a matter comes from counts as part of it.** The owner's example: "an in-flight idea fro a project might not contain that project name in its title, but we know we are reading the in-flight ideas for project XYZ so if the search was for XYZ then we should include all of it's in-flight ideas whether or not XYZ is in their titles."
- **Only waiting matters are searched,** from what Luxprax already reads (requirement 8). A handled tangent or a merged pull request is not found, since Luxprax does not read it.
- **The results are grouped by kind,** as the rows are, and not given as one list across kinds.
- **Within a kind, newest first by the day the matter was raised,** its creation and not its last change; no ranking by where the match was found. The owner: "I'd rather they be sorted by date, newest first", and "when the matter was raised; creation dates".
- **The kinds that carry no such day keep the order their home gives,** in this release: "keep home order for the undated kinds in this work". On 10 December only tangents (`discovered`), issues and reports of scheduled runs always carry one; pull requests carry it only where they are read through `gh`; runbooks' open items carry one only where the item states it (`noted`); in-flight ideas, near-term plans, proposals and ideas, and merges not yet released carry none. A pull request read through the Engineering Dashboard also has no text of its own to match, since the Dashboard does not give it, so it is matched on its title and repository alone. The owner kept the ruling with these facts in view. Giving them a day is set aside for later (design section 4, "The search").
- **Each result says why it matched,** for example "target: luxprax", "in luxprax's in-flight ideas" or "mentioned in the text", so that a result whose title says nothing of the search is not a puzzle.
- **The layout.** "Everything" stays as it is, with its full counts. The results take the right column, where an opened row is shown, as a tree in the form the in-flight ideas have (design section 4, amended 6 December 2026), the kinds as its folders, closed at first. The list scrolls within the column and never makes the window grow; the column ends with "← Spotlighted", as an opened row does, by which the search is dismissed. The owner, on a drawing that lacked it: "how do we dismiss that search list? the other temp left panes have "<- Spotlighted" at the bottom of the column"; and "the list should not force the window to grow it should be scrollable, right?" The owner: "keep the right side as EVERYTHING and use the left side for the search pane list after a serach", meaning the present arrangement, which the drawing showed; and "yes, the layout is settled".
- **The search runs as the owner types.** The owner: "as you type".
- **Agents can search too,** through one tool on the server that changes nothing (requirement 12). The owner: "yes, add the search tool for agents".

**Ground.** The owner's purpose: to search for a subject, such as a project, and see "all matter related to that search string", without opening each row in turn.

**Set aside:** a search by meaning, which would need a paid run of Claude Code for each search; one list across kinds, in favour of groups by kind; ordering by where the match was found, in favour of the day raised; giving the undated kinds a day in this release; and the results in place of Everything, in favour of the column an opened row uses.

## 23. Luxprax carries its agents' route as a Claude Code plugin

Settled 12 December 2026, from the working principle "Apps for people and agents alike": an agent's route into an app ships with the app, at its version, and is installed at the person's word.

- **The plugin carries only the server's registration.** It replaces the hand-run `claude mcp add` of requirement 16 and design section 6. It adds no hook, no skill and no rules text, so a session's prompt gains nothing it does not have today: the server's instructions, unchanged, and the names of its five tools. The owner: "leave it as it is".
- **It is versioned with the app.** The repository's plugin files carry no version; the app's version is stamped in when they are copied.
- **Where the copy lives.** At each start Luxprax copies the plugin to `claude-plugin` in its own folder on the machine (Electron's userData), so that its path stays the same across updates and on Ubuntu's AppImage. The marketplace and the plugin are both named `luxprax`.
- **Help, Agent Set-up…** shows the same things, in the same place and to the same behaviour, as in the owner's other apps that carry a plugin:
  - whether Claude Code is found, and where;
  - whether the plugin is installed, turned off, or at a version other than the app's, read from Claude Code's own files without changing them;
  - a button, shown only when it applies, that runs Claude Code's own commands to install or update the plugin, and shows what they print;
  - the same commands as text, for running by hand.
- **The same action from the command line (added 12 December 2026).** Run as `luxprax --agent-setup` (on macOS, `/Applications/Luxprax.app/Contents/MacOS/Luxprax --agent-setup`), Luxprax does what the Install or Update button does, by the same code, and opens no window: it copies the plugin to `claude-plugin` in its folder, reads Claude Code's files, and runs the commands the button would run, or none when the plugin is at the app's version or newer (one at the app's version whose marketplace is in another folder is moved to Luxprax's, as the button moves it). It shows nothing in the menu bar, keeps out of the Dock where the system allows, and quits when done. On Linux it needs no display, so that it runs over SSH or wherever neither `DISPLAY` nor `WAYLAND_DISPLAY` is set (added 13 December 2026, on the owner's ruling "Fix in the apps"). It works whether or not Luxprax is open: it neither takes nor waits for the lock by which Luxprax runs as one copy, and leaves the open copy alone. It uses the same folder as the app it is run from (a run from source keeps its own). It prints one line of JSON and exits with 0 only when every step succeeded and the plugin is afterwards at the app's version or newer, and with 1 otherwise: as when the plugin could not be copied, even where the installed plugin was already current; when Claude Code is not found and there is something to run; or when a command fails, a move's closing `claude plugin disable` among them. A plugin the person has turned off is updated like any other and stays off. The line gives:
  - `app`, the plugin's name, `luxprax`, and `appVersion`, the version of the Luxprax that ran;
  - `pluginBefore` and `pluginAfter`, the plugin's version installed for the user before and after, or null where there is none;
  - `state`, as read before acting (missing, version, ok or newer), `disabled`, whether the person has turned the plugin off, and `marketplace`, where Claude Code has the marketplace from (absent, same or elsewhere);
  - `action`, install, update or null;
  - `commands`, each command run, its arguments as one string and whether it succeeded, with a short `error` where it failed;
  - `ok`, by the same rule as the exit, and, where `ok` is false, `error`, which names the step that failed.

  Example: `{"app":"luxprax","appVersion":"0.10.0","pluginBefore":"0.9.0","pluginAfter":"0.10.0","state":"version","disabled":false,"marketplace":"same","action":"update","commands":[{"args":"plugin marketplace update luxprax","ok":true},{"args":"plugin update luxprax@luxprax","ok":true}],"ok":true}`

  It removes no hand registration, as the button does not. The owner: "for all 4 of these app, the setup and update programs need to also install their plugins, not make the user do it, do it automatically"; and, of this design, "yes, go ahead with the switch and JSON".
- **Luxprax never writes, moves or deletes anything in Claude Code's configuration folder.** Only Claude Code's own commands do, and only on the person's click or when the switch is run, by the person or by a program run at the person's word, such as a workstation's set-up.
- **The tools' names change.** Claude Code names a plugin's tools after the plugin, so `mcp__luxprax__counts` becomes `mcp__plugin_luxprax_luxprax__counts`, and likewise for the other four.
- **One registration at a time.** Once the plugin is installed, the hand registration is removed (`claude mcp remove --scope user luxprax`), so that the tools are not listed twice. Agent Set-up says when a hand registration is still present and lists that command, but does not run it. On the owner's workstations their set-up does this; elsewhere the person does.

**Ground.** The registration lived only as a command in the README, run by hand on each machine. Shipped with the app, it arrives at the right version and is installed from the app. The switch lets a workstation's set-up and update install or update the plugin without a click and without knowing how, so that the plugin's logic stays in Luxprax alone.

**Set aside:** a session-start hook that showed the Spotlighted list. The owner rejected it, because every session's context would carry it.

## Noted in discussion, not settled

- **A proposal in the Library, as a matter (28 November 2026).** A proposal is a folder in the Library's Proposals or Ideas collection whose description note carries `status: "proposal"`. The status says only "under consideration; not built", and under it lie four conditions: in hand, awaiting the owner's decisions, parked, and overtaken by other work. Only the second and third are waiting matters, and the status cannot tell them apart from the others. The agent's reading, not yet put to the owner as a requirement: a proposal is one matter for the whole folder, the question being whether and when to take it up, and not one matter for each open question inside it; and what tells a parked proposal from one in hand is whether it has a date to be looked at again. Of the neighbouring statuses, "ruled" (decided, not built) and "deferred" (decided against for now) both describe things that wait; the one deferred proposal states no date for another look. Three of the seventeen carrying the status are ideas and not proposals, given it for want of a nearer term. (Settled 29 November 2026 by requirement 18: outstanding under `proposal`, `ruled` or `deferred`, and no mark tells one in hand from one parked; pointer added 5 December 2026.)
- **Moving `~/dev/plans` into the Library (28 November 2026; raised by the owner, and ruled the same day to be no part of the attention tool).** The owner: "Moving the plans into the Library should not be a part of this plan." It is written up as a proposal of its own in the Library, `Proposals/Moving the plans into the Library`, by an agent dispatched for it. For the attention tool, plans are read where they are, in `~/dev/plans`, until that proposal is ruled. The owner added a condition for the move itself, the same day: "I fear that Moving the plans into the Library will be hugely impactful to everything and therefore must be carefully planned and should be executed as its own project when NOTHING else is being worked on." The condition was passed to the agent writing the proposal, to be recorded there as a precondition of the work. Nothing in the attention tool is to depend on the move having been made. What was found: the folder holds 64 Markdown files, eight scripts and a data file, and five folders of supporting material, 21 MB in all; about 90 references among the plans and the scheduled tasks name files in it by the path `~/dev/plans/...`; the owner's global instruction file names that path, and nothing in the handbook does. In favour: the plans would reach every machine, where today they exist only on the owner's Mac; they would open in Scrinotia with the other notes; they would take properties as the Library's notes do, which the draft rule for a plan's status asks for; and the tool would read them from the vault. Against, or to be dealt with: the references by path, which a link at `~/dev/plans` pointing into the vault would keep working on each machine; the scripts and supporting folders, which are not notes; the Library's shape, in which a collection holds books and collection notes, so that plans would need a collection of their own and a ruling on whether each plan is a note or a book; and that the Library, like the present folder, keeps no history. The proposal was written on 28 November 2026 and is at `Proposals/Moving the plans into the Library`; it carries the owner's condition as a precondition of the work and lists thirteen open questions. *(Altered 5 December 2026: `~/dev/plans` is not read for now; the plans read are the books of the Library's Near-term Plans. See requirement 21.)*
