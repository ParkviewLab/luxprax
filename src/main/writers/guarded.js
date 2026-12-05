// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Writing a note only if it is as it was read (plan step 8). Each reader gives
// every matter that can be given a due date the fingerprint of its file's text as it
// read it; the window shows that reading, and the request carries the
// fingerprint back. Before anything is written the file is read again and its
// fingerprint compared: a file that has changed since (by Scrinotia, by an
// agent, by Syncthing from another machine), or that is no longer there, is
// refused and left untouched, so that a date is never written to a note the
// owner has not seen. Modification times are not used: Syncthing sets them,
// and their resolution varies from one file system to another.
//
// A new text is written to a hidden file beside the note and renamed over it,
// so that the note is at every moment either wholly as it was or wholly as it
// is to be; the hidden name begins with a dot, which every reader passes over.

import { readFile, writeFile, rename, rm, lstat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { Refusal } from './note-text.js'
import { fingerprint } from '../readers/fingerprint.js'

export { fingerprint }

export const NOT_UTF8 = 'The note is not plain UTF-8 text, so it cannot be changed without altering other lines.'

export const SYMLINK = 'The note is a symbolic link, and replacing it would leave an ordinary file in its place, so nothing was written.'

const CHANGED = 'The note has changed since Luxprax read it, so nothing was written. Look at it again once the row has been read afresh.'

/**
 * The note's text, if its fingerprint is the one expected.
 * @param {string} path
 * @param {string} expected  the fingerprint given with the matter
 * @returns {Promise<string>}
 */
export async function readExpecting(path, expected) {
  let bytes
  try {
    bytes = await readFile(path)
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') throw new Refusal('The note is no longer where Luxprax read it, so nothing was written.')
    throw e
  }
  const text = bytes.toString('utf-8')
  if (!Buffer.from(text, 'utf-8').equals(bytes)) throw new Refusal(NOT_UTF8)
  if (!expected || fingerprint(text) !== expected) throw new Refusal(CHANGED)
  return text
}

/**
 * Replaces the note's text, if it is still as expected.
 * @returns {Promise<string>} the fingerprint of the new text
 */
export async function replaceExpecting(path, expected, text) {
  await readExpecting(path, expected)
  // A rename would put an ordinary file where a link stood.
  const own = await lstat(path)
  if (own.isSymbolicLink()) throw new Refusal(SYMLINK)
  const { mode } = own
  const temp = join(dirname(path), `.${basename(path)}.luxprax-${process.pid}-${Date.now()}`)
  await writeFile(temp, text, { mode, flag: 'wx' })
  try {
    // Read once more at the last moment, so that the window for a change to
    // slip in unseen is the rename alone.
    await readExpecting(path, expected)
    await rename(temp, path)
  } catch (e) {
    await rm(temp, { force: true })
    throw e
  }
  return fingerprint(text)
}
