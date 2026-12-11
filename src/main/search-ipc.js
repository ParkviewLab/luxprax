// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's way to the search (search.js): the string typed in the bar's
// box, searched over the rows of the latest reading. The answer is the
// search's own, with each matter copied without the text of its body, which
// the window does not show; the reading itself is left as it is, since the
// opening of a matter and the server for agents read from it.

import { search } from './search.js'

/** A matter as the window is given it: as read, less its body. */
function withoutBody(matter) {
  if (!matter?.search) return matter
  const search = { ...matter.search }
  delete search.body
  return { ...matter, search }
}

/**
 * The search's answer for the window: the same groups and matches, each
 * matter copied without its body.
 * @param {import('./search.js').Result} result
 */
export function forWindow(result) {
  return {
    ...result,
    groups: result.groups.map((g) => ({ ...g, matches: g.matches.map(({ matter, reason }) => ({ matter: withoutBody(matter), reason })) })),
  }
}

/**
 * @param {Object} o
 * @param {{handle: Function}} o.ipcMain
 * @param {() => ({rows: Object[]}|null)} o.latest  the latest reading, or null before the first
 *
 * Before the first reading the answer has no matches and carries `read: false`.
 */
export function handleSearch({ ipcMain, latest }) {
  ipcMain.handle('search:run', (_event, query) => {
    const reading = latest()
    const answer = forWindow(search(reading?.rows ?? [], String(query ?? '')))
    // Before the first reading nothing has been searched, and the answer says
    // so, so that the window does not say that nothing matches.
    return reading ? answer : { ...answer, read: false }
  })
}
