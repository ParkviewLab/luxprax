// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// A development-only reading made of invented matters, in the shape readAll
// returns, so that the window can be seen with rows that have matters whilst
// the readers are still being built. Used only when LUXPRAX_FIXTURE is set
// and the app is not packaged (see index.js). One category, Issues, is made
// to fail, so that the other nine can be seen shown beside it.

import { CATEGORIES, isDue, localDate } from './readers/matter.js'

/** 'YYYY-MM-DD', the given number of days from today. */
function daysFrom(today, n) {
  const d = new Date(`${today}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDate(d)
}

function matters(today) {
  const at = (n) => daysFrom(today, n)
  const file = (path, line) => ({ kind: 'file', path, line })
  const tangent = (what, project, discovered, due, why) => ({
    category: 'tangents',
    id: `/fixture/Discovered Tangents/${what}.md`,
    what,
    where: file(`/fixture/Discovered Tangents/${what}.md`),
    why,
    due,
    lastSaid: null,
    facts: { project, discovered, status: 'open' },
  })
  const book = (what, status, due, summary) => ({
    category: 'nearTermPlans',
    id: `/fixture/Library/Near-term Plans/${what}`,
    what,
    where: { kind: 'book', path: `/fixture/Library/Near-term Plans/${what}` },
    why: null,
    due,
    lastSaid: null,
    facts: { status, subject: null, summary, note: `/fixture/Library/Near-term Plans/${what}/00 - ${what}.md`, book: `Near-term Plans/${what}` },
  })
  return {
    tangents: [
      tangent('Example tangent, the more overdue of the two', 'handbook', at(-60), at(-7), 'set aside during other work'),
      tangent('Example tangent, due today', 'scrinotia', at(-17), at(0), 'needs a design decision'),
      tangent('Example tangent, not yet due', 'garnet-scoping', at(-40), at(12), 'waits on another change'),
      tangent('Example tangent with no date', null, at(-90), null, null),
    ],
    inflight: [
      { category: 'inflight', id: '/fixture/repo/docs/in-flight_ideas.md#An example idea', what: 'An example idea', where: { kind: 'file', path: '/fixture/repo/docs/in-flight_ideas.md', heading: 'An example idea' }, why: null, due: null, lastSaid: null, facts: { repository: 'example-repo' } },
    ],
    plans: [
      { category: 'plans', id: '/fixture/plans/2026-11-01-example.md', what: 'Example plan, overdue', where: file('/fixture/plans/2026-11-01-example.md'), why: 'waiting for a release', due: at(-2), lastSaid: null, facts: { status: 'in progress', written: at(-34) } },
      { category: 'plans', id: '/fixture/plans/2026-11-20-another.md', what: 'Another example plan', where: file('/fixture/plans/2026-11-20-another.md'), why: null, due: null, lastSaid: null, facts: { status: 'ready', written: at(-15) } },
    ],
    nearTermPlans: [
      book('Example near-term plan, in hand', 'proposal', at(20), 'An invented book of the Near-term Plans collection.'),
      book('Another example near-term plan', 'ruled', null, 'A second invented book, with no date.'),
    ],
    proposals: [
      { category: 'proposals', id: '/fixture/Proposals/Example proposal.md', what: 'Example proposal', where: file('/fixture/Proposals/Example proposal.md'), why: null, due: at(30), lastSaid: null, facts: { status: 'proposal' } },
    ],
    runbooks: [
      { category: 'runbooks', id: '/fixture/runbooks/example.md:12', what: 'An example open item', where: file('/fixture/runbooks/example.md', 12), why: null, due: null, lastSaid: null, facts: {} },
    ],
    pullRequests: [
      { category: 'pullRequests', id: 'ExampleOrg/example#7', what: 'An example pull request', where: { kind: 'url', url: 'https://github.com/ExampleOrg/example/pull/7' }, why: null, due: null, lastSaid: null, facts: { repository: 'ExampleOrg/example', opened: at(-3) } },
    ],
    scheduledRuns: [],
    unreleased: [
      { category: 'unreleased', id: 'ExampleOrg/example', what: 'example: develop is 4 merges ahead of main', where: { kind: 'repository', url: 'https://github.com/ExampleOrg/example' }, why: null, due: null, lastSaid: null, facts: {} },
    ],
  }
}

/** @param {Date} now */
export function fixtureReading(now) {
  const today = localDate(now)
  const all = matters(today)
  // The two rows the Dashboard answers carry its time of gathering; merges
  // not yet released, read partly through gh, are approximate as well.
  const gatheredAt = new Date(now.getTime() - 4 * 60 * 1000).toISOString()
  const github = {
    pullRequests: { source: 'dashboard', gatheredAt },
    unreleased: { source: 'dashboard', gatheredAt, approximate: true },
  }
  const rows = CATEGORIES.map((c) => {
    if (c.id === 'issues') {
      return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading: null, due: null, outstanding: null, notCurrent: true, error: 'invented failure (fixture)' }
    }
    const reading = { matters: all[c.id] ?? [], ...(c.id === 'plans' ? { unclassified: 3 } : {}), ...github[c.id] }
    const due = c.canBeDue ? reading.matters.filter((m) => isDue(m, today)).length : null
    return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading, due, outstanding: reading.matters.length, notCurrent: false, error: null }
  })
  return { rows, totalDue: rows.reduce((n, r) => n + (r.due ?? 0), 0), last: {} }
}
