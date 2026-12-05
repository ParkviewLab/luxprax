// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The four answers of requirement 2, and for each kind of home whether
// Luxprax can write it yet and what it asks for. Plain data, with no file
// system in it, so that the window and the main process read the same table.
//
// Written so far are only the answers whose form the homes' own rules
// already give: a tangent closed as the `tangent` skill's "Close one" says,
// and a plan file completed or withdrawn as the approved rule for a plan's
// status says. The others wait on a ruling, and the window shows them with
// what they wait on.

/** The four answers, in the order the opened row shows them. */
export const ANSWERS = [
  { id: 'done', label: 'Done' },
  { id: 'take-up', label: 'Take up now' },
  { id: 'look-again', label: 'Look again…' },
  { id: 'drop', label: 'Drop' },
]

/**
 * The kind of home a matter lives in, for writing: a tangent's note, a plan's
 * file in the plans folder, the description note of a book in Near-term Plans,
 * or the description note of a proposal or idea; null for the six kinds that
 * take no answers (requirement 7).
 * @returns {'tangent'|'plan-file'|'plan-book'|'proposal'|null}
 */
export function homeOf(matter) {
  if (matter?.category === 'tangents' && matter.where?.kind === 'file') return 'tangent'
  if (matter?.category === 'plans') return matter.where?.kind === 'file' ? 'plan-file' : matter.where?.kind === 'book' ? 'plan-book' : null
  if (matter?.category === 'proposals' && matter.where?.kind === 'book') return 'proposal'
  return null
}

const RECORD_UNSETTLED = 'Not yet written by Luxprax: where the answer and its date are recorded in the note is still to be settled.'
const STATUS_UNSETTLED = 'Not yet written by Luxprax: which of the Library’s statuses this answer sets is still to be settled.'

/**
 * @typedef {Object} Form
 * @property {boolean} can          Luxprax writes this answer to this home
 * @property {string|null} asks     the words asked for, as a label, where the answer needs them
 * @property {string|null} waits    why it cannot yet be given, where it cannot
 */

const FORMS = {
  tangent: {
    done: { can: true, asks: 'What finished it' },
    drop: { can: true, asks: 'Why it is dropped' },
  },
  'plan-file': {
    done: { can: true, asks: null },
    drop: { can: true, asks: 'Why it is withdrawn' },
  },
}

/** @returns {Form} */
export function formOf(matter, answer) {
  const home = homeOf(matter)
  if (!home) return { can: false, asks: null, waits: 'This kind of matter is answered where it lives.' }
  const form = FORMS[home]?.[answer]
  if (form) return { ...form, waits: null }
  const waits = (answer === 'done' || answer === 'drop') ? STATUS_UNSETTLED : RECORD_UNSETTLED
  return { can: false, asks: null, waits }
}
