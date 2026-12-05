// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What is announced (design section 8; requirement 10): a matter that has
// fallen due, and a report that has arrived, each kind with its own switch,
// each off until turned on. "Once" is kept without a store: each reading is
// compared with the one before it, which is all that is remembered. A matter
// not due at the last reading and due at this one is announced; so is a
// report or a run not there at the last reading. What was already due or
// already there when Luxprax started, when its category was first read, or
// when a setting that alters what is read (a folder, the Library, an account)
// was changed, is not announced: a reading made from other places has nothing
// to be compared with. Several at one reading make one notification that gives the
// number. Kept free of Electron so that it can be tested alone.

import { isDue } from './readers/matter.js'

/** The category whose new matters are reports arriving. */
export const REPORTS = 'scheduledRuns'

/** Where a snapshot keeps what its reading was made from, apart from the categories. */
const FROM = Symbol('readWith')

/**
 * What one reading leaves to compare the next with: for each category read,
 * the ids of its matters, and of those due, and what the reading was made
 * from (its `readWith`, a key of the settings that alter what is read).
 * @param {{rows: Object[], readWith?: string}} result
 * @param {string} today  'YYYY-MM-DD'
 */
export function snapshot(result, today) {
  const seen = { [FROM]: result?.readWith ?? null }
  for (const row of result?.rows ?? []) {
    const matters = row.reading?.matters
    if (!matters) continue
    seen[row.id] = {
      ids: new Set(matters.map((m) => m.id)),
      due: new Set(row.canBeDue ? matters.filter((m) => isDue(m, today)).map((m) => m.id) : []),
    }
  }
  return seen
}

/**
 * The notifications a reading gives, compared with the one before it.
 * @param {Object|null} before   snapshot of the last reading; null at start
 * @param {Object} after         snapshot of this reading
 * @param {{rows: Object[]}} result  this reading, for the matters' titles
 * @param {{notifyFallingDue: boolean, notifyReportArriving: boolean}} switches
 * @returns {{kind: 'due'|'report', title: string, body: string, matters: {category: string, id: string}[]}[]}
 */
export function announcements(before, after, result, switches) {
  if (!before || before[FROM] !== after[FROM]) return []
  const byId = (category, id) => result.rows.find((r) => r.id === category)?.reading?.matters.find((m) => m.id === id)
  const out = []
  if (switches.notifyFallingDue) {
    const fallen = []
    for (const [category, now] of Object.entries(after)) {
      const then = before[category]
      if (!then) continue // first read of the category: what is due was due already
      for (const id of now.due) if (!then.due.has(id)) fallen.push({ category, id })
    }
    if (fallen.length) {
      const one = fallen.length === 1 && byId(fallen[0].category, fallen[0].id)
      out.push({
        kind: 'due',
        title: one ? 'A matter has fallen due' : `${fallen.length} matters have fallen due`,
        body: one ? one.what : 'They are in the window, in their rows.',
        matters: fallen,
      })
    }
  }
  if (switches.notifyReportArriving && after[REPORTS] && before[REPORTS]) {
    const arrived = [...after[REPORTS].ids].filter((id) => !before[REPORTS].ids.has(id)).map((id) => ({ category: REPORTS, id }))
    if (arrived.length) {
      const one = arrived.length === 1 && byId(REPORTS, arrived[0].id)
      out.push({
        kind: 'report',
        title: one ? 'A report has arrived' : `${arrived.length} reports have arrived`,
        body: one ? one.what : 'They are in the window, under Reports of scheduled runs.',
        matters: arrived,
      })
    }
  }
  return out
}

/**
 * What selecting a notification does: one report opens it; matters of one
 * category, or reports, bring the window forward with that category opened;
 * matters of several categories bring it forward with the first of them, in
 * the window's order, opened.
 * @param {{kind: string, matters: {category: string, id: string}[]}} note
 * @param {string[]} order  the categories' ids in the window's order
 * @returns {{open: {category: string, id: string}} | {category: string}}
 */
export function onSelect(note, order) {
  if (note.kind === 'report' && note.matters.length === 1) return { open: note.matters[0] }
  const categories = new Set(note.matters.map((m) => m.category))
  return { category: order.find((c) => categories.has(c)) ?? note.matters[0].category }
}

/**
 * Compares each reading with the last and hands on what is to be announced.
 * @param {{switches: () => Object, today: () => string, announce: (note: Object) => void}} o
 *        switches are read at each reading, so that a change takes effect at once
 */
export function createNotifier({ switches, today, announce }) {
  let before = null
  return {
    /** Takes one reading; returns what was announced. */
    onReading(result) {
      const after = snapshot(result, today())
      const notes = announcements(before, after, result, switches())
      before = after
      for (const note of notes) announce(note)
      return notes
    },
  }
}
