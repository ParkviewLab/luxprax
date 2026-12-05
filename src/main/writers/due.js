// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Setting or moving a matter's due date (requirements 5 and 6), the one
// thing Luxprax writes into a matter (decisions, 5 December 2026): `due` is a
// property that exists for Luxprax, and no kind of matter has a rule of its
// own for it. Its status, its place and its text are left to the matter's
// home. Plain Node, no Electron: the matter comes from the last reading and
// the path is the one its reader recorded, so that tests run against copies
// of fixtures.
//
// The date is written in the head of the note that carries the matter's
// properties (the tangent's note, the plan's file, a book's description note),
// changing only that line (note-text.js), and is refused if the note has
// changed since it was read (guarded.js).

import { Refusal, setProperties, bareDate } from './note-text.js'
import { readExpecting, replaceExpecting } from './guarded.js'

/**
 * The note in which a matter's properties are written: the file itself of a
 * tangent or of a plan in the plans folder, or the description note of a book
 * (a plan in Near-term Plans, a proposal or an idea); null for any other kind.
 */
export function noteOf(matter) {
  const kind = matter?.where?.kind
  const home = matter?.category
  if ((home === 'tangents' || home === 'plans') && kind === 'file') return matter.where.path ?? null
  if ((home === 'plans' || home === 'proposals') && kind === 'book') return matter.facts?.note ?? null
  return null
}

/**
 * Sets or moves a matter's due date.
 * @param {import('../readers/matter.js').Matter} matter  as last read, with its fingerprint
 * @param {string} due  'YYYY-MM-DD'
 * @param {{expected: string}} o  the fingerprint of the note as the window showed it
 * @returns {Promise<{message: string}>}
 * @throws {Refusal} where nothing was written, with the reason
 */
export async function setDue(matter, due, { expected }) {
  const path = noteOf(matter)
  if (!path) throw new Refusal('This kind of matter cannot be given a due date.')
  const day = bareDate(due)
  const text = await readExpecting(path, expected)
  await replaceExpecting(path, expected, setProperties(text, [['due', day]]))
  return { message: `Due ${day}.` }
}
