// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The bar's search box and what the right column shows of its answer (design
// section 4, "The search"), kept apart from the page so that it can be tested
// alone. The search itself is made by the main process over the latest
// reading (search.js); this holds the answer shown, the kinds opened in its
// tree, and what the window says of each. The page (main.js) draws it.

import { MIN_LENGTH } from '../../main/search.js'
import { isDate, shortDate } from './format.js'

/** Whether a string, trimmed, is long enough to be searched. */
export const searchable = (text) => String(text ?? '').trim().length >= MIN_LENGTH

/**
 * The search as the box is typed in. The answer is asked for at each change
 * of the box from its second character on; below that nothing is shown as a
 * search. The kinds opened in the tree stay open as the answer changes, with
 * further typing or a new reading, until the box is emptied.
 * @param {Object} o
 * @param {{value: string}} o.box                 the box typed in
 * @param {(query: string) => Promise<Object>} o.run  the search of the latest reading (the preload's search)
 * @param {(typed?: boolean) => void} o.onChange  draws the window again; typed is true where the change
 *   comes of typing in the box, and false or absent where it comes of a new
 *   reading or of a kind opened or closed
 */
export function createSearching({ box, run, onChange }) {
  let shown = null // the answer shown, or null where no search is shown
  let opened = new Set() // the kinds opened in the tree, by id

  /** Asks for the answer for the box as it now reads, and shows it unless the box has changed since. */
  async function input(typed = true) {
    const text = box.value
    if (!text.trim()) opened = new Set()
    if (!searchable(text)) {
      if (shown) {
        shown = null
        onChange(typed)
      }
      return
    }
    const answer = await run(text)
    // An answer for a string no longer in the box (a later keystroke, or the
    // search dismissed meanwhile) is not shown.
    if (!answer?.made || answer.query !== box.value.trim()) return
    shown = answer
    onChange(typed)
  }

  return {
    /** Asks for the answer as the box has been typed in. */
    input: () => input(true),
    /** The answer shown, or null. */
    shown: () => shown,
    /** Asks again for the answer shown, as after a new reading. */
    refresh: () => (shown ? input(false) : Promise.resolve()),
    isOpen: (id) => opened.has(id),
    /** Opens a kind in the tree, or closes it. */
    toggle(id) {
      if (opened.has(id)) opened.delete(id)
      else opened.add(id)
      onChange()
    },
    /**
     * Empties the box and shows no search; the caller draws the window again.
     * The row open beneath the search is the page's, and is left as it was.
     */
    clear() {
      box.value = ''
      shown = null
      opened = new Set()
    },
  }
}

/**
 * What the column says where the answer has no match: that nothing has been
 * read yet, where it was asked for before the first reading (search-ipc.js
 * marks it so); that nothing matches, otherwise; or null where it has matches.
 */
export function noMatchLine(answer) {
  if (answer.read === false) return 'nothing has been read yet'
  return answer.total ? null : 'nothing matches'
}

/**
 * The row marked as opened in Everything, with the pointer beside it: the
 * opened row's id, or null whilst a search is shown, since the right column
 * is then not showing that row.
 * @param {string|null} opened  the id of the opened row, or null for Spotlighted
 * @param {boolean} searchShown
 */
export const markedRow = (opened, searchShown) => (searchShown ? null : opened)

/**
 * What the cross and Escape bring back when they dismiss the search: the row
 * that was open, or Spotlighted (null) where none was or where that row has
 * since gone from the reading.
 * @param {string|null} opened  the id of the row open beneath the search, or null
 * @param {{id: string}[]} rows  the rows now drawn
 */
export const afterDismiss = (opened, rows) => (opened && rows.some((r) => r.id === opened) ? opened : null)

/**
 * The line under the heading naming the kinds never read, in the order of the
 * rows ('not yet read: Issues, Pull requests'), whose matters were therefore
 * not searched; null where every kind has been read. A kind whose last reading
 * failed but which was read before has been read, and is not named. Asked for
 * only once the first reading has arrived.
 * @param {{label: string, reading: Object|null}[]} rows
 */
export function notReadLine(rows) {
  const labels = rows.filter((r) => r.reading == null).map((r) => r.label)
  return labels.length ? `not yet read: ${labels.join(', ')}` : null
}

/** The heading over the answer: 'Search: <query>'. */
export const searchHeading = (answer) => `Search: ${answer.query}`

/**
 * The tree's folders, one for each kind with a match, in the order of the
 * rows: its id, its label, its count, and whether it is open.
 * @param {{groups: {id: string, label: string, matches: Object[]}[]}} answer
 * @param {(id: string) => boolean} isOpen
 */
export function searchFolders(answer, isOpen) {
  return answer.groups.map((g) => ({ id: g.id, label: g.label, count: g.matches.length, open: isOpen(g.id), matches: g.matches }))
}

/** The line beneath a match: why it matched, and the day it was raised where it has one ('target: luxprax  ·  raised 3 Dec'). */
export function reasonLine({ matter, reason }) {
  const raised = matter?.search?.raised
  return [reason?.says, isDate(raised) && `raised ${shortDate(raised)}`].filter(Boolean).join('  ·  ')
}

/** Whether a key puts the cursor in the box: Command-F on macOS, Control-F elsewhere, with no other modifier. */
export function isFindKey(e, mac) {
  if (String(e.key).toLowerCase() !== 'f' || e.altKey || e.shiftKey) return false
  return mac ? !!e.metaKey && !e.ctrlKey : !!e.ctrlKey && !e.metaKey
}
