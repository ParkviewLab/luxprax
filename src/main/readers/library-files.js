// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Small helpers shared by the readers of the Library (tangents, proposals,
// scheduled runs). Plain Node, no Electron.
//
// A folder that does not exist gives an empty listing, not an error: design
// section 2 has a missing place give no matters (the book `Luxprax/Weekly
// checks`, for one, does not exist until the weekly check, planned for release 0.4.0, makes it).

import { readdir, readFile } from 'node:fs/promises'
import { parseNote } from './frontmatter.js'
import { fingerprint } from './fingerprint.js'

/** Syncthing's name for a conflict copy: `<name>.sync-conflict-<date>-<time>-<device>.<ext>`. */
export const isConflictCopy = (name) => /\.sync-conflict-/.test(name)

/** A book's description note is `00 - <name>.md`; it is not itself a matter. */
export const isDescriptionNote = (name) => name.startsWith('00 - ')

/**
 * The entries of a folder, or none where it does not exist.
 * @returns {Promise<import('node:fs').Dirent[]>}
 */
export async function listFolder(path) {
  try {
    return await readdir(path, { withFileTypes: true })
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return []
    throw e
  }
}

/**
 * The Markdown notes of a folder that can be matters: not hidden, not a
 * description note, not a Syncthing conflict copy. Conflict copies are left
 * out so that a matter is not counted twice; each is named in `problems`.
 * @returns {Promise<string[]>} file names, sorted
 */
export async function listNotes(path, problems) {
  const names = []
  for (const e of await listFolder(path)) {
    if (!e.isFile() || e.name.startsWith('.') || !e.name.endsWith('.md') || isDescriptionNote(e.name)) continue
    if (isConflictCopy(e.name)) {
      problems.push(`A conflict copy left by Syncthing is not counted: ${e.name}`)
      continue
    }
    names.push(e.name)
  }
  return names.sort((a, b) => a.localeCompare(b))
}

/**
 * Reads and parses a note, with the fingerprint of its text; a head that is
 * not valid YAML is named in `problems`.
 */
export async function readNote(path, problems) {
  const text = await readFile(path, 'utf-8')
  const note = { ...parseNote(text), fingerprint: fingerprint(text) }
  if (note.error) problems.push(`The head of ${path} could not be read: ${note.error}`)
  return note
}

/** A property's text, or null where it is absent or empty. */
export function text(v) {
  if (v == null) return null
  const s = String(v).trim()
  return s === '' ? null : s
}
