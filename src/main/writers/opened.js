// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Marking a weekly check's report opened (design sections 2 and 7): when the
// owner opens a report through Luxprax, its head's `opened` is set to `true`,
// on its own line or as a new line at the head's end, and nothing else in
// the note changes (note-text.js). A report is one of Luxprax's own files and
// not a matter's home, so this is not a change to a matter (decisions,
// 5 December 2026).
//
// The note is read at the moment of opening and written by the guarded
// writer against that reading (guarded.js): the owner is shown the report as
// it is then, and a change that slips in between that reading and the write
// is refused, never overwritten.

import { readFile } from 'node:fs/promises'
import { parseNote } from '../readers/frontmatter.js'
import { fingerprint } from '../readers/fingerprint.js'
import { replaceExpecting } from './guarded.js'
import { setProperties } from './note-text.js'

/**
 * Sets `opened: true` in a report's head, unless it says so already.
 * @param {string} path  the report's note
 * @returns {Promise<{marked: boolean}>}  marked false where it was opened already
 * @throws {import('./note-text.js').Refusal} where nothing was written, with the reason
 */
export async function markOpened(path) {
  const text = await readFile(path, 'utf-8')
  if (parseNote(text).data.opened === true) return { marked: false }
  await replaceExpecting(path, fingerprint(text), setProperties(text, [['opened', 'true']]))
  return { marked: true }
}
