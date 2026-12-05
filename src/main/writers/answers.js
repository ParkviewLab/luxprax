// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Writing an answer back to a matter's own home (requirement 2; design
// section 4, "An opened row"; plan step 8), in the form that home already
// has. Plain Node, no Electron: the matter comes from the last reading, the
// day is given by the caller (the owner's local day), and every path is the
// one the reader recorded, so that tests run against copies of fixtures.
//
// - A tangent, done or dropped: closed as the `tangent` skill's "Close one"
//   prescribes. `status` is set to "done" or "dropped", the account is
//   appended as the note's last paragraph, and the note is moved from
//   `Tangents/Discovered Tangents` to `Tangents/Handled Tangents`.
// - A plan in the plans folder, done: `status` "complete" with
//   `completed: <day>`; withdrawn: `status` "withdrawn" with
//   `withdrawn: <day>` and the reason as the plan's last paragraph, as the
//   approved rule for a plan's status gives them.
// - A due date, on any of the three kinds: `due` in the head of the note
//   that carries the matter's properties (the tangent's note, the plan's
//   file, a book's description note).
//
// Every write changes only the lines it must (note-text.js) and is refused
// if the note changed since it was read (guarded.js). See forms.js for what
// is not yet written, and why.

import { basename, dirname, join } from 'node:path'
import { Refusal, setProperties, appendParagraph, oneParagraph, quoted, bareDate } from './note-text.js'
import { readExpecting, replaceExpecting, destinationIn, moveExpecting } from './guarded.js'
import { formOf, homeOf } from './forms.js'

/**
 * The note in which a matter's properties are written: the file itself, or a
 * book's description note.
 */
export function noteOf(matter) {
  const home = homeOf(matter)
  if (home === 'tangent' || home === 'plan-file') return matter.where.path
  if (home === 'plan-book' || home === 'proposal') return matter.facts?.note ?? null
  return null
}

/**
 * Gives a matter one of the four answers.
 * @param {import('../readers/matter.js').Matter} matter  as last read, with its fingerprint
 * @param {{answer: string, words?: string}} given  an ANSWERS id, and the words asked for
 * @param {{today: string, expected: string}} o  the owner's local day, 'YYYY-MM-DD';
 *        the fingerprint of the note as the window showed it
 * @returns {Promise<{message: string}>}  what was done, for the owner
 * @throws {Refusal} where nothing was written, with the reason
 */
export async function giveAnswer(matter, given, { today, expected }) {
  const form = formOf(matter, given?.answer)
  if (!form.can) throw new Refusal(form.waits)
  const words = oneParagraph(given.words)
  if (form.asks && !words) throw new Refusal(`${form.asks} is needed for this answer.`)
  const day = bareDate(today)
  const path = noteOf(matter)
  const home = homeOf(matter)

  if (home === 'tangent') {
    const status = given.answer === 'done' ? 'done' : 'dropped'
    const handled = join(dirname(dirname(path)), 'Handled Tangents')
    // Refuse before changing anything where the note could not then be moved.
    await destinationIn(path, handled)
    const text = await readExpecting(path, expected)
    const closed = appendParagraph(setProperties(text, [['status', quoted(status)]]), `Closed on ${day}, ${status}: ${words}`)
    const now = await replaceExpecting(path, expected, closed)
    try {
      await moveExpecting(path, now, handled)
    } catch (e) {
      // The note is already closed in place: say so, rather than that nothing was written.
      throw new Error(`the note was marked ${status} but not moved to Handled Tangents (${e.message}); it is still at ${path}`, { cause: e })
    }
    return { message: `Closed as ${status} and moved to Handled Tangents.` }
  }

  if (home === 'plan-file') {
    const text = await readExpecting(path, expected)
    let out
    if (given.answer === 'done') {
      out = setProperties(text, [['status', quoted('complete')], ['completed', day]])
    } else {
      out = appendParagraph(setProperties(text, [['status', quoted('withdrawn')], ['withdrawn', day]]), `Withdrawn on ${day}: ${words}`)
    }
    await replaceExpecting(path, expected, out)
    return { message: `${basename(path)} is now ${given.answer === 'done' ? 'complete' : 'withdrawn'}.` }
  }

  throw new Refusal(form.waits ?? 'This answer cannot be written here.')
}

/**
 * Sets or moves a matter's due date (requirements 5 and 6), in the note that
 * carries its properties. Used by "Look again", whose record of the reason is
 * still to be settled (forms.js).
 * @param {import('../readers/matter.js').Matter} matter
 * @param {string} due  'YYYY-MM-DD'
 * @param {{expected: string}} o
 * @returns {Promise<{message: string}>}
 */
export async function setDue(matter, due, { expected }) {
  const path = noteOf(matter)
  if (!path) throw new Refusal('This kind of matter cannot be given a due date.')
  const text = await readExpecting(path, expected)
  await replaceExpecting(path, expected, setProperties(text, [['due', bareDate(due)]]))
  return { message: `Due ${due}.` }
}
