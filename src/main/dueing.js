// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// A due date asked for by the window, named by the matter's category and id
// and the fingerprint of the note as the window showed it. The matter, and so
// every path, is taken from the main process's own last reading and never
// from the window. Kept free of Electron so that it can be tested alone.

import { setDue } from './writers/due.js'
import { Refusal } from './writers/note-text.js'

/**
 * @param {{latest: () => Object|null, readAgain: () => Promise<unknown>}} readings
 * @param {string} category
 * @param {string} id
 * @param {string} shown   the fingerprint the window was given with the matter
 * @param {string} due     'YYYY-MM-DD'
 * @returns {Promise<{written: boolean, message: string}>}
 */
export async function setDueById(readings, category, id, shown, due) {
  const row = readings?.latest()?.rows.find((r) => r.id === category)
  const matter = row?.reading?.matters.find((m) => m.id === id)
  if (!matter) return { written: false, message: 'This matter is no longer in the reading, so nothing was written.' }
  if (!matter.fingerprint || matter.fingerprint !== shown) {
    return { written: false, message: 'Luxprax has read this note again since it was shown, so nothing was written. Look at it again before setting the date.' }
  }
  try {
    const { message } = await setDue(matter, String(due ?? ''), { expected: shown })
    return { written: true, message }
  } catch (err) {
    if (err instanceof Refusal) return { written: false, message: err.message }
    return { written: false, message: `The date could not be written (${err?.message ?? err}); look at the note before trying again.` }
  } finally {
    // Not readNow, which joins a read already running; that read may have
    // begun before the write and would give the note's old text and fingerprint.
    readings.readAgain()
  }
}
