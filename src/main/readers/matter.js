// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The contract every reader keeps (design section 2; requirement 1).
// Readers are plain modules with no Electron in them.

/** The nine categories, in the order the window shows them. */
export const CATEGORIES = [
  { id: 'tangents', label: 'Tangents', canBeDue: true },
  { id: 'inflight', label: 'In-flight ideas', canBeDue: false },
  { id: 'nearTermPlans', label: 'Near-term Plans', canBeDue: true },
  { id: 'proposals', label: 'Proposals and ideas', canBeDue: true },
  { id: 'runbooks', label: "Runbooks' open items", canBeDue: false },
  { id: 'pullRequests', label: 'GitHub pull requests', canBeDue: false },
  { id: 'scheduledRuns', label: 'Reports of scheduled runs', canBeDue: false },
  { id: 'issues', label: 'GitHub issues', canBeDue: false },
  { id: 'unreleased', label: 'Merges not yet released', canBeDue: false },
]

/**
 * One waiting thing, with the five facts of requirement 1 so far as its home
 * states them.
 * @typedef {Object} Matter
 * @property {string} category  a CATEGORIES id
 * @property {string} id        stable within its category: a path (with #heading or
 *                              :line where a file holds several), or owner/repo#number
 * @property {string} what      what it is, a line or two, readable without opening anything
 * @property {Where} where      where it lives, enough to open it and, for a due date, to write back
 * @property {string|null} why  why it waits, as recorded where it lives
 * @property {string|null} due  'YYYY-MM-DD', or null where none is set or none can be
 * @property {string} [fingerprint]  tangents, proposals and near-term plans: the fingerprint of the
 *           note that carries its properties, as read (./fingerprint.js), by which the
 *           writing of a due date is refused if the note has changed since
 * @property {Object<string, string|number|null>} [facts]  further facts for the opened
 *           row, by name (e.g. project, discovered, repository, status)
 * @property {import('../search.js').Searchable} search  what the search matches it on,
 *           besides its title, and the day it was raised
 */

/**
 * @typedef {Object} Where
 * @property {'file'|'book'|'url'|'repository'|'run'} kind
 * @property {string} [path]     absolute path of the file, or of the book's folder
 * @property {number} [line]     1-based line where the matter starts, for a matter within a file
 * @property {string} [heading]  the heading text, for an in-flight idea
 * @property {string} [find]     the words to find in Scrinotia, as they read on the page, for a runbook's item
 * @property {string} [url]      for a pull request, an issue, a repository or a run
 */

/**
 * What one reader returns. A reader throws when it cannot read at all; the
 * caller then keeps the last good reading and marks it not current.
 * @typedef {Object} Reading
 * @property {Matter[]} matters          the outstanding matters
 * @property {boolean} [notCurrent]      some of the figure could not be gathered
 * @property {'files'|'dashboard'|'gh'} [source]
 * @property {boolean} [approximate]     a figure gh can give only approximately
 * @property {string|null} [gatheredAt]  ISO time the source gathered it, where it says
 * @property {string[]} [problems]       short plain statements for the owner
 */

/**
 * A matter's provenance for the search, in the order given, a fact whose
 * value is null or empty being left out.
 * @param {...{value: string|null, says: string}} facts
 * @returns {import('../search.js').Provenance[]}
 */
export function provenance(...facts) {
  return facts.filter((f) => f.value != null && f.value !== '')
}

/** A repository's provenance, `account/name` and the bare name, each telling `in <account/name>`. */
export function repositoryProvenance(repository) {
  if (!repository) return []
  const says = `in ${repository}`
  return provenance({ value: repository, says }, { value: repository.split('/').pop(), says })
}

/** A matter is due when it has a date and the date is today or past. */
export function isDue(matter, today) {
  return matter.due != null && matter.due <= today
}

/** Today as 'YYYY-MM-DD' in local time. */
export function localDate(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
