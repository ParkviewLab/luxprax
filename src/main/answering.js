// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// An answer asked for by the window (plan step 8), named by the matter's
// category and id and the fingerprint of the note as the window showed it.
// The matter, and so every path, is taken from the main process's own last
// reading and never from the window. Kept free of Electron so that it can be
// tested alone.

import { localDate } from './readers/matter.js'
import { giveAnswer } from './writers/answers.js'
import { Refusal } from './writers/note-text.js'

/**
 * @param {{latest: () => Object|null, readNow: () => Promise<unknown>}} readings
 * @param {string} category
 * @param {string} id
 * @param {string} shown   the fingerprint the window was given with the matter
 * @param {{answer: string, words?: string}} given
 * @param {string} [today] the owner's local day, 'YYYY-MM-DD'
 * @returns {Promise<{written: boolean, message: string}>}
 */
export async function answerById(readings, category, id, shown, given, today = localDate(new Date())) {
  const row = readings?.latest()?.rows.find((r) => r.id === category)
  const matter = row?.reading?.matters.find((m) => m.id === id)
  if (!matter) return { written: false, message: 'This matter is no longer in the reading, so nothing was written.' }
  if (!matter.fingerprint || matter.fingerprint !== shown) {
    return { written: false, message: 'Luxprax has read this note again since it was shown, so nothing was written. Look at it again before answering.' }
  }
  const answer = { answer: String(given?.answer ?? ''), words: given?.words == null ? '' : String(given.words) }
  try {
    const { message } = await giveAnswer(matter, answer, { today, expected: shown })
    return { written: true, message }
  } catch (err) {
    if (err instanceof Refusal) return { written: false, message: err.message }
    return { written: false, message: `The answer could not be completed (${err?.message ?? err}); look at the note before answering again.` }
  } finally {
    readings.readNow()
  }
}
