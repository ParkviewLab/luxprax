// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Spotlighted note as a file (design section 5): read, shown against the
// latest reading, added to and removed from. The form of its lines is
// spotlight.js's. No Electron here, so that it can be tested on a copy of the
// note in a folder of its own; the path is always given by the caller, from
// the Library named in the settings.
//
// - A note that does not exist gives an empty list, says so, and is never
//   made: the note is the Library's, made there by its own rules.
// - Every write reads the note again first and is refused if its text is not
//   the text the window was shown (its version); nothing is then written, and
//   the window reads it again.
// - A conflict copy left by Syncthing beside the note is named in the
//   Spotlighted column, and whilst one is there nothing is written, since
//   writing to either copy would be choosing between them.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  readNoteText,
  matchEntries,
  groupByProject,
  versionOf,
  isNoteConflictCopy,
  linkFor,
  entryLine,
  addLine,
  removeLine,
  sameMatter,
  NoteFormError,
} from './spotlight.js'

/** The conflict copies of the note in its folder, by name. */
export function conflictCopies(path) {
  try {
    return readdirSync(dirname(path)).filter(isNoteConflictCopy).sort()
  } catch {
    return []
  }
}

/** The note's text, or null where it does not exist; another failure is thrown. */
function readText(path) {
  try {
    return readFileSync(path, 'utf-8')
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
    throw e
  }
}

/**
 * What the Spotlighted column shows.
 * @param {string} path      the note
 * @param {Object|null} reading  the latest reading of the nine places
 * @param {{library: string, home: string}} ctx
 * @returns {{exists: boolean, version: string|null, count: number, groups: Object[], conflicts: string[], problems: string[]}}
 */
export function spotlightState(path, reading, ctx) {
  const conflicts = conflictCopies(path)
  const problems = conflicts.map((name) => `Syncthing has left a conflict copy of the note: ${name}. Luxprax shows the note and writes to neither until one copy is left.`)
  let text
  try {
    text = readText(path)
  } catch (e) {
    return { exists: false, version: null, count: 0, groups: [], conflicts, problems: [...problems, `The note could not be read (${e.code ?? e.message}).`] }
  }
  if (text == null) return { exists: false, version: null, count: 0, groups: [], conflicts, problems: [...problems, `There is no Spotlighted note at ${path}.`] }
  const note = readNoteText(text)
  if (!note.hasSpotlighted) problems.push('The note has no "Spotlighted" section.')
  if (!note.hasRemoved) problems.push('The note has no "Removed" section, so an entry cannot be removed.')
  const entries = matchEntries(note.entries, reading, ctx).map(forWindow)
  return { exists: true, version: versionOf(text), count: entries.length, groups: groupByProject(entries), conflicts, problems }
}

/** An entry as the window is given it: what it shows, and the line that names it. */
function forWindow(e) {
  return {
    index: e.index,
    title: e.title,
    project: e.project,
    added: e.added,
    by: e.by,
    why: e.why,
    state: e.state,
    matter: e.matter ?? null,
    link: e.link ? e.link.raw : null,
    line: e.text,
  }
}

/**
 * Reads the note for a write, and refuses where it may not be written.
 * @returns {{text: string}|{ok: false, message: string}}
 */
function forWriting(path, version) {
  if (conflictCopies(path).length) return refused('Syncthing has left a conflict copy of the note, so nothing was written. Keep one copy, then try again.')
  const text = readText(path)
  if (text == null) return refused(`There is no Spotlighted note at ${path}, so nothing was written.`)
  if (versionOf(text) !== version) return refused('The note has changed since it was read, so nothing was written. It has been read again.')
  return { text }
}

const refused = (message) => ({ ok: false, message })

function write(path, change) {
  try {
    writeFileSync(path, change)
    return { ok: true, message: null }
  } catch (e) {
    return refused(`The note could not be written (${e.code ?? e.message}).`)
  }
}

/**
 * Adds an entry for a matter of the latest reading.
 * @param {string} path
 * @param {Object} o
 * @param {Object} o.matter   the matter, as the main process last read it
 * @param {string|null} o.project
 * @param {string} o.why
 * @param {string} o.by       who adds it
 * @param {string} o.date     'YYYY-MM-DD'
 * @param {string} o.version  the note's version as the window was shown it
 * @param {{library: string, home: string}} o.ctx
 * @returns {{ok: boolean, message: string|null}}
 */
export function addEntry(path, { matter, project, why, by, date, version, ctx }) {
  if (!String(why ?? '').trim()) return refused('Say why it needs attention now.')
  const link = linkFor(matter, ctx)
  if (!link) return refused('This matter has nothing to name it by in the note.')
  const read = forWriting(path, version)
  if (read.ok === false) return read
  const already = readNoteText(read.text).entries.find((e) => sameMatter(e, matter, ctx))
  if (already) return refused(`It is already spotlighted: ${already.title}.`)
  try {
    return write(path, addLine(read.text, entryLine({ link, project, date, by, why })))
  } catch (e) {
    if (e instanceof NoteFormError) return refused(e.message)
    throw e
  }
}

/**
 * Moves the entry on a line of the note to "Removed".
 * @param {string} path
 * @param {{index: number, by: string, date: string, version: string}} o
 */
export function removeEntry(path, { index, by, date, version }) {
  const read = forWriting(path, version)
  if (read.ok === false) return read
  try {
    return write(path, removeLine(read.text, index, { date, by }))
  } catch (e) {
    if (e instanceof NoteFormError) return refused(e.message)
    throw e
  }
}

/**
 * The entry on a line of the note as it now reads, matched against the
 * reading, for opening it; null where the note or the line is gone.
 */
export function entryAt(path, index, reading, ctx) {
  const text = readText(path)
  if (text == null) return null
  const entry = readNoteText(text).entries.find((e) => e.index === index)
  return entry ? matchEntries([entry], reading, ctx)[0] : null
}
