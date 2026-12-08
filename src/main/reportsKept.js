// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The weekly reports kept (the owner's ruling of 7 December 2026): after a run
// of this Luxprax has finished, the newest eight reports of `Luxprax/Weekly
// checks` are kept, in the order newestReport takes the newest (date, then run
// number), and every other is moved to the system's trash, so that the folder
// does not grow with each press of the button. The run reads the last eight
// (the task file), so what is kept is what it reads.
//
// Only files whose names are report names, `YYYY-MM-DD.md` or `YYYY-MM-DD
// (n).md`, are ever touched: never the book's note, a Syncthing conflict copy,
// a folder or any other file. A failure is told to onProblem and changes no
// state; the rest are still tried.
//
// No Electron here: the listing and the trash are given (`shell.trashItem`).

import { join } from 'node:path'
import { reportsNewestFirst } from './readers/scheduledRuns.js'

/** How many of the newest reports are kept. */
export const KEEP_REPORTS = 8

/**
 * The names of the reports beyond the newest `keep`, newest of them first.
 * @param {string[]} names  the names of the files in the reports' folder
 * @param {number} [keep]
 * @returns {string[]}
 */
export function reportsToTrash(names, keep = KEEP_REPORTS) {
  return reportsNewestFirst(names.map((name) => ({ name })))
    .slice(keep)
    .map((r) => r.name)
}

/**
 * Moves the reports beyond the newest eight to the trash.
 * @param {Object} o
 * @param {string} o.folder  the reports' folder
 * @param {(folder: string) => Promise<string[]>} o.list  the names of the regular files in a folder
 * @param {(path: string) => Promise<void>} o.trash  moves a file to the system's trash (shell.trashItem)
 * @param {(what: string, err: unknown) => void} [o.onProblem]
 * @param {number} [o.keep]
 * @returns {Promise<{trashed: string[], failed: string[]}>}  the names
 */
export async function pruneReports({ folder, list, trash, onProblem = () => {}, keep = KEEP_REPORTS }) {
  const trashed = []
  const failed = []
  for (const name of reportsToTrash(await list(folder), keep)) {
    try {
      await trash(join(folder, name))
      trashed.push(name)
    } catch (err) {
      failed.push(name)
      onProblem(`The old report ${name} could not be moved to the trash`, err)
    }
  }
  return { trashed, failed }
}
