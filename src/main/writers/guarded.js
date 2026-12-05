// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Writing a note only if it is as it was read (plan step 8). Each reader gives
// every matter that can be answered the fingerprint of its file's text as it
// read it; the window shows that reading, and an answer carries the
// fingerprint back. Before anything is written the file is read again and its
// fingerprint compared: a file that has changed since (by Scrinotia, by an
// agent, by Syncthing from another machine), or that is no longer there, is
// refused and left untouched, so that an answer is never given to a note the
// owner has not seen. Modification times are not used: Syncthing sets them,
// and their resolution varies from one file system to another.
//
// A new text is written to a hidden file beside the note and renamed over it,
// so that the note is at every moment either wholly as it was or wholly as it
// is to be; the hidden name begins with a dot, which every reader passes over.

import { readFile, writeFile, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { Refusal } from './note-text.js'
import { fingerprint } from '../readers/fingerprint.js'

export { fingerprint }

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
  if (!Buffer.from(text, 'utf-8').equals(bytes)) throw new Refusal('The note is not plain UTF-8 text, so it cannot be changed without altering other lines.')
  if (!expected || fingerprint(text) !== expected) throw new Refusal(CHANGED)
  return text
}

/**
 * Replaces the note's text, if it is still as expected.
 * @returns {Promise<string>} the fingerprint of the new text
 */
export async function replaceExpecting(path, expected, text) {
  await readExpecting(path, expected)
  const { mode } = await stat(path)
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

/**
 * The path the note would have in another folder, refused where that folder
 * does not exist or already holds a note of the same name.
 */
export async function destinationIn(path, folder) {
  try {
    if (!(await stat(folder)).isDirectory()) throw new Error()
  } catch {
    throw new Refusal(`The folder ${basename(folder)} is not there, so the note cannot be moved into it; nothing was written.`)
  }
  const dest = join(folder, basename(path))
  if (await exists(dest)) throw new Refusal(`${basename(folder)} already holds a note named "${basename(path)}", so nothing was written.`)
  return dest
}

/** Moves the note into another folder, if it is still as expected and nothing there has its name. */
export async function moveExpecting(path, expected, folder) {
  const dest = await destinationIn(path, folder)
  await readExpecting(path, expected)
  await rename(path, dest)
  return dest
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}
