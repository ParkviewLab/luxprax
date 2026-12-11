<!--
SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
SPDX-License-Identifier: CC-BY-4.0
-->

# In-flight ideas

*Candidates under consideration for Luxprax. Each is a question, not a commitment: to research, weigh against the northstar, and either promote to a plan or drop. Nothing here is acted on silently.*

## A merge mark with GitHub's mark in its corner, for the bar's Dashboard control

Set aside on 5 December 2026, when the owner chose GitHub's mark with eyes for the control that shows the Dashboard, and kept by the owner as a possibility ("put it on the maybe list"): the merge mark drawn large, with GitHub's mark in its lower right corner, its lines drawing themselves in whilst the pointer is over the control. The question is whether it says "the Dashboard of the repositories" better than the mark alone does (decisions, 5 December 2026, on the bar's icons).

## A review of the check's findings when a run ends

Raised on 7 December 2026, after the first run made with the owner watching. Its report found two matters already done, under "Not as recorded"; both were right, but they were not noticed in the report, standing among its other sections, until a session took them out and put them to the owner one at a time, checked each against GitHub, and closed each on the owner's word. The report itself was judged fine as it is; the question is how Luxprax could bring its findings forward and help correct the record.

The idea: when a run ends, Luxprax opens a review that steps through the report's findings one at a time, each with its evidence and a few actions. Of the report's four sections only two ask anything of the owner. "Still as recorded" gives counts and "Examined" is the runs' memory. "Not as recorded" and "Could not tell" hold four kinds of step:

- **Findings to confirm and close:** a matter found already done or overtaken (the run of 7 December: the jonobones gate-job tangent, conception-space#9). Actions: open the matter in its home; spotlight it, with the reason filled in (for example "Weekly check of 7 December: already done; confirm and close it"), so that a session investigates and corrects the record with the owner's word; or mark the finding not right, which also keeps requirement 9's measure of the check's findings without a session.
- **Questions only the owner can answer:** facts a read-only run cannot reach, such as the state of the lab server's stacks (`docker ps`) or anything behind a sign-in. The review asks the question the run left; the answer, or an agent with the access the run lacks, settles the matter either way.
- **Things worth a second look:** gaps in what the run could see, such as files missing from a local clone. Actions: have an agent look again, or leave it to the next run.
- **Faults in Luxprax's own reading:** a category not wholly read, such as a proposal with no description note or a limit on the commits read. These concern no matter; the action is to open what needs fixing.

Ways it could look, drawn for the owner that day, besides a review opened at the run's end: a tenth row, "Not as recorded", under Everything (set aside in discussion, since it counts a matter twice, under its own category and under the new row); a mark on each matter found done, inside its own row, with the row noting how many; and a notice in the bar beside "Last report" ("2 found done") that steps through the findings when pressed. The marks and the notice together were recommended in discussion, before the review at a run's end was raised; none is chosen.

Open questions:

- **Where a review's progress is kept.** Luxprax runs on three or more computers, so what has been reviewed must live in the Library, beside the report, and not on one machine; otherwise the same review comes up again on each. This differs from the `opened` flag dropped on 7 December, which recorded a viewing: a review records decisions.
- **When it opens.** At the run's end on the computer that ran it, or on any computer when the next reading finds a report with findings not yet reviewed; and whether it opens by itself or waits to be asked.
- **How a finding is tied to its matter.** Each entry in the report carries the link `list_waiting` gave, which is how the matter is found again; a finding whose matter has since been closed drops out.
- **Whether the run should check its own findings further,** naming the pull request that did the work, checking every part of the record, and proposing the closing, so that the review has less for an agent to do. The report's form was judged fine as it is; this would change what the run examines, not how it reports.

To be weighed after some days of using 0.6.0, which may show what else the check's reports call for.


## A search across the waiting matters

Raised by the owner on 10 December 2026: a search box, so that a search for "Luxprax" fills the left pane with every waiting matter related to that string. Discussed the same day, and the points below ruled by the owner one at a time. Nothing is designed.

What a search matches:

- **A literal string,** against three things: a matter's title, its provenance, and its body. No model judges meaning; a matter that concerns the subject without containing the string in any of the three is not found. A search by meaning would cost a paid run of Claude Code for each search and was set aside.
- **Provenance counts as part of the matter.** The owner's example: an in-flight idea of project XYZ may not name XYZ in its title, but it is read from XYZ's in-flight ideas, so a search for XYZ returns all of that project's in-flight ideas. By kind, provenance is the repository (in-flight ideas, pull requests, issues, merges not yet released); `target`, `origin` and `keywords` (tangents); the book's folder name, `subject` and `keywords` (proposals, ideas and near-term plans); the runbook's file name (runbooks' open items); and the task's name (reports of scheduled runs).
- **Waiting matters only,** read afresh, with no store kept (northstar, "What it is"). A handled tangent or a merged pull request is not found, because Luxprax does not read them.

How the results are shown:

- **Grouped by kind,** as the rows are now, and not as one list across kinds.
- **Newest first within each group,** by the date the matter was raised (its creation, not its last change). No ranking by where the match was found.
- **Home order for the kinds that carry no date.** As read from the readers on 10 December 2026, tangents carry `discovered`, pull requests and issues `opened`, and reports of scheduled runs the day the run finished; in-flight ideas and merges not yet released carry no date, and a runbook's open item carries `noted` only where the item states one. Those groups keep the order their home gives (the file's order; by repository). A date recovered from git history, the commit that added the entry, is a later improvement if the order proves a nuisance; its cost is not measured.
- **Each result says why it matched,** for example "in luxprax's in-flight ideas", "target: luxprax" or "mentioned in the text", so that a result whose title says nothing of the search is not a puzzle.

Proposed in discussion and not ruled: the same search offered to agents as a tool on the server.

To be found out before any design:

- **What date the readers for near-term plans and for proposals and ideas carry.** Not read on 10 December.
- **How the bodies of pull requests and issues are best fetched:** with the listing Luxprax already makes, or by GitHub's own search. The bodies of the kinds kept in files are on the machine and cheap to read.
- **Whether a search reads every body each time,** or only at a refresh, and what that costs across the Library and the clones.
