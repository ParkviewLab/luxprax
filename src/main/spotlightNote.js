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
// - The note is written to a hidden file beside it and renamed over it, so
//   that it is at every moment wholly as it was or wholly as it is to be (as
//   writers/guarded.js does for a matter's note, which is asynchronous and
//   compares another fingerprint, so is not used here); a note whose bytes are
//   not plain UTF-8 is never written, since that would alter other lines.
// - A conflict copy left by Syncthing beside the note is named in the
//   Spotlighted column, and whilst one is there nothing is written, since
//   writing to either copy would be choosing between them.

import { readFileSync, readdirSync, writeFileSync, lstatSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { NOT_UTF8, SYMLINK } from './writers/guarded.js'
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

/**
 * The note's text and whether it is plain UTF-8, so that writing it back
 * would change nothing but what is meant; null where it does not exist;
 * another failure is thrown.
 */
function readBytes(path) {
  let bytes
  try {
    bytes = readFileSync(path)
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
    throw e
  }
  const text = bytes.toString('utf-8')
  return { text, plain: Buffer.from(text, 'utf-8').equals(bytes) }
}

/** The note's text, or null where it does not exist; another failure is thrown. */
function readText(path) {
  return readBytes(path)?.text ?? null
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
export const CHANGED = 'The note has changed since it was read, so nothing was written. It has been read again.'
/** The same, for an entry asked to be opened. */
export const CHANGED_NOT_OPENED = 'The note has changed since it was read, so nothing was opened. It has been read again.'

function forWriting(path, version) {
  if (conflictCopies(path).length) return refused('Syncthing has left a conflict copy of the note, so nothing was written. Keep one copy, then try again.')
  const read = readBytes(path)
  if (read == null) return refused(`There is no Spotlighted note at ${path}, so nothing was written.`)
  if (!read.plain) return refused(NOT_UTF8)
  if (versionOf(read.text) !== version) return refused(CHANGED)
  return { text: read.text }
}

const refused = (message) => ({ ok: false, message })

/**
 * Replaces the note with a new text, through a hidden file beside it, if the
 * note is still the text `was` (read once more at the last moment, so that
 * the window for a change to slip in unseen is the rename alone).
 */
function write(path, was, change) {
  let temp = null
  try {
    const own = lstatSync(path)
    if (own.isSymbolicLink()) return refused(SYMLINK)
    const { mode } = own
    temp = join(dirname(path), `.${basename(path)}.luxprax-${process.pid}-${Date.now()}`)
    writeFileSync(temp, change, { mode, flag: 'wx' })
    const now = readBytes(path)
    if (now == null || !now.plain || now.text !== was) {
      rmSync(temp, { force: true })
      return refused(CHANGED)
    }
    renameSync(temp, path)
    return { ok: true, message: null }
  } catch (e) {
    if (temp) rmSync(temp, { force: true })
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
    return write(path, read.text, addLine(read.text, entryLine({ link, project, date, by, why })))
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
    return write(path, read.text, removeLine(read.text, index, { date, by }))
  } catch (e) {
    if (e instanceof NoteFormError) return refused(e.message)
    throw e
  }
}

/**
 * The entry on a line of the note as it now reads, matched against the
 * reading, for opening it; null where the note or the line is gone, and
 * `{changed: true}` where the note is no longer the version the window was
 * shown, since the line may then be another entry.
 */
export function entryAt(path, index, reading, ctx, version) {
  const text = readText(path)
  if (text == null) return null
  if (versionOf(text) !== version) return { changed: true }
  const entry = readNoteText(text).entries.find((e) => e.index === index)
  return entry ? matchEntries([entry], reading, ctx)[0] : null
}
