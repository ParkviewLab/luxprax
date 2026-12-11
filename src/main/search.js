// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The search across the waiting matters (requirement 22; design section 4,
// "The search"). It reads nothing: it takes the latest reading, as readAll
// gives it, and a string, and returns the matching matters grouped by kind.
// Kept free of Electron so that it can be tested alone, and so that the window
// and the server for agents give the same answer for the same string.
//
// What a matter offers to the search is its `search` property, which each
// reader fills in (see Searchable below). A matter without it is matched on
// its title (`what`) alone.

import { CATEGORIES } from './readers/matter.js'

/** The fewest characters, after trimming, for which a search is made. */
export const MIN_LENGTH = 2

/**
 * What a reader gives a matter for the search, as its `search` property.
 * @typedef {Object} Searchable
 * @property {Provenance[]} provenance  where the matter comes from, in the order its reason should be told
 * @property {string|null} body         the matter's own text, or null where it has none
 * @property {string|null} raised       'YYYY-MM-DD', the day the matter was raised, or null where its home gives none
 */

/**
 * One fact of a matter's provenance.
 * @typedef {Object} Provenance
 * @property {string} value  the text matched, such as "luxprax" or "ParkviewLab/luxprax"
 * @property {string} says   the reason shown when it matches, such as "in luxprax's in-flight ideas" or "target: luxprax"
 */

/**
 * Why a matter matched.
 * @typedef {Object} Reason
 * @property {'title'|'provenance'|'body'} kind
 * @property {string} says  the words shown beside the matter
 */

/**
 * @typedef {Object} Group
 * @property {string} id      a CATEGORIES id
 * @property {string} label   the category's label, as the row has it
 * @property {{matter: Object, reason: Reason}[]} matches  in the order of decisions 5 and 6
 */

/**
 * @typedef {Object} Result
 * @property {string} query   the string as searched, trimmed
 * @property {boolean} made   false where the string is shorter than MIN_LENGTH; groups is then empty
 * @property {number} total   the matches in all groups
 * @property {Group[]} groups the categories with at least one match, in the window's order of rows
 */

/** The trimmed string, folded for comparison. */
function fold(s) {
  return String(s ?? '').toLowerCase()
}

/**
 * Why the matter matches the folded needle, or null where it does not: the
 * title first, then each fact of its provenance in its order, then its body.
 * @returns {Reason|null}
 */
export function reasonFor(matter, needle) {
  if (fold(matter.what).includes(needle)) return { kind: 'title', says: 'in the title' }
  const s = matter.search
  for (const p of s?.provenance ?? []) {
    if (fold(p.value).includes(needle)) return { kind: 'provenance', says: p.says }
  }
  if (s?.body != null && fold(s.body).includes(needle)) return { kind: 'body', says: 'mentioned in the text' }
  return null
}

/**
 * Newest first by the day raised; the matters with no such day after them,
 * in the order their home gives. The sort is stable, so matters raised on the
 * same day, and the undated ones, keep the reading's order.
 */
function byRaised(a, b) {
  const ra = a.matter.search?.raised ?? null
  const rb = b.matter.search?.raised ?? null
  if (ra === rb) return 0
  if (ra == null) return 1
  if (rb == null) return -1
  return ra < rb ? 1 : -1
}

/**
 * @param {{id: string, reading: {matters: Object[]}|null}[]} rows  the rows of the latest reading, as readAll gives them
 * @param {string} query
 * @returns {Result}
 */
export function search(rows, query) {
  const trimmed = String(query ?? '').trim()
  if (trimmed.length < MIN_LENGTH) return { query: trimmed, made: false, total: 0, groups: [] }
  const needle = fold(trimmed)
  const byId = new Map((rows ?? []).map((r) => [r.id, r]))
  const groups = []
  for (const c of CATEGORIES) {
    const matters = byId.get(c.id)?.reading?.matters ?? []
    const matches = []
    for (const matter of matters) {
      const reason = reasonFor(matter, needle)
      if (reason) matches.push({ matter, reason })
    }
    if (!matches.length) continue
    matches.sort(byRaised)
    groups.push({ id: c.id, label: c.label, matches })
  }
  return { query: trimmed, made: true, total: groups.reduce((n, g) => n + g.matches.length, 0), groups }
}

/**
 * The rows with each matter's `search` property taken off, for a reading sent
 * to the window: what the search reads is kept in the main process (design
 * section 2, amended 10 December 2026). The rows given are not changed.
 */
export function withoutSearch(rows) {
  return (rows ?? []).map((row) => (row.reading
    ? { ...row, reading: { ...row.reading, matters: row.reading.matters.map(({ search: _search, ...matter }) => matter) } } // eslint-disable-line no-unused-vars
    : row))
}
