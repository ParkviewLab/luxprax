// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The mark of a check in progress (the owner's ruling of 7 December 2026;
// design section 7). The Library is synchronised among computers, each with
// its own Luxprax, so that a run on one is to be seen by the others. Luxprax,
// never the run, marks it in the head of the book's note,
// `Luxprax/Weekly checks/00 - Weekly checks.md`, with three properties:
//
//   check_running_on     this computer's name, its host name without a trailing `.local`
//   check_running_since  the moment the run was started, ISO time with the local offset
//   check_running_until  since, plus the run's limit, plus 15 minutes, in the same form
//
// All three are written immediately before the run is spawned and removed,
// however it ends. Nothing else in the note is changed: a property is added
// as a new line at the head's end and removed with its line, so that a note
// returns byte for byte to what it was (writers/note-text.js), and the note
// is replaced atomically, only where it is still the text that was read
// (writers/guarded.js, which keeps the pattern of spotlightNote.js: a hidden
// file beside it, read again at the last moment, then renamed over it).
//
// A mark naming another computer, whose `until` is later than now, is a check
// running there. One naming this computer, or past its `until`, is ignored
// (and overwritten by the next run's). A failure of any step is the caller's
// to log: it never stops a run.
//
// No Electron here: the host name is given.

import { readFile } from 'node:fs/promises'
import { parseNote } from './readers/frontmatter.js'
import { fingerprint } from './readers/fingerprint.js'
import { replaceExpecting, NOT_UTF8 } from './writers/guarded.js'
import { Refusal, removeProperties, setProperties } from './writers/note-text.js'

/** The book's note, in the reports' folder, whose head carries the mark. */
export const BOOK_NOTE = '00 - Weekly checks.md'

/** The three properties of the mark. */
export const ON = 'check_running_on'
export const SINCE = 'check_running_since'
export const UNTIL = 'check_running_until'

/** How long past the run's limit the mark holds, in milliseconds. */
export const MARGIN_MS = 15 * 60 * 1000

/** A computer's name: its host name without a trailing `.local`. */
export const computerName = (hostname) => String(hostname ?? '').trim().replace(/\.local$/i, '')

const same = (a, b) => computerName(a).toLowerCase() === computerName(b).toLowerCase()

/** A moment as ISO time with the local offset, to the second: 2026-12-07T18:04:00+01:00. */
export function isoWithOffset(date) {
  const p = (n, width = 2) => String(Math.abs(n)).padStart(width, '0')
  const offset = -date.getTimezoneOffset()
  const sign = offset < 0 ? '-' : '+'
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T` +
    `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}` +
    `${sign}${p(Math.trunc(Math.abs(offset) / 60))}:${p(Math.abs(offset) % 60)}`
  )
}

/** A property's text where it is one, else null (a date a reader parsed is given back as ISO text). */
function textOf(v) {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString()
  if (typeof v !== 'string') return null
  return v.trim() === '' ? null : v.trim()
}

/** The text of a note, which must be plain UTF-8. */
async function readPlain(path) {
  const bytes = await readFile(path)
  const text = bytes.toString('utf-8')
  if (!Buffer.from(text, 'utf-8').equals(bytes)) throw new Refusal(NOT_UTF8)
  return text
}

/**
 * The mark in a note's text: null where the note names no computer.
 * @returns {{on: string, since: string|null, until: string|null}|null}
 */
export function markerIn(text) {
  const { data } = parseNote(text)
  const on = textOf(data[ON])
  return on ? { on, since: textOf(data[SINCE]), until: textOf(data[UNTIL]) } : null
}

/**
 * The mark of another computer that is still in force at a moment: it names
 * a computer other than this, and its `until` is later than the moment.
 * @param {{on: string, since: string|null, until: string|null}|null} marker
 * @param {string} host
 * @param {Date} now
 * @returns {{on: string, since: string|null}|null}
 */
export function runningElsewhere(marker, host, now) {
  if (!marker || same(marker.on, host)) return null
  const until = Date.parse(marker.until ?? '')
  if (!Number.isFinite(until) || until <= now.getTime()) return null
  return { on: marker.on, since: marker.since }
}

/**
 * The mark, over the book's note, for a computer.
 * @param {{hostname: string, afterRead?: () => Promise<void>}} o  this computer's host name, as os.hostname gives it;
 *        afterRead, for tests, is awaited between a note's being read and the guarded write, where a change can slip in
 */
export function createMarker({ hostname, afterRead = async () => {} }) {
  const host = computerName(hostname)
  return {
    host,

    /**
     * Whether a check is running on another computer, by the note as it is at
     * this moment. A missing note or one with no head is no mark.
     * @returns {Promise<{on: string, since: string|null}|null>}
     */
    async elsewhere(path, now) {
      let text
      try {
        text = await readPlain(path)
      } catch (e) {
        if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
        throw e
      }
      return runningElsewhere(markerIn(text), host, now)
    },

    /**
     * Marks a run that is about to start. The note is read once more here, and
     * where it then carries the mark of another computer still in force (one
     * that arrived since the press was answered) nothing is written and that
     * mark is given back; a mark of this computer, or past its `until`, is
     * overwritten. Refused, with nothing written, where the note has changed
     * between being read and being written.
     * @param {string} path
     * @param {{since: Date, limitMinutes: number}} o
     * @returns {Promise<{written: true}|{elsewhere: {on: string, since: string|null}}>}
     */
    async set(path, { since, limitMinutes }) {
      const until = new Date(since.getTime() + limitMinutes * 60 * 1000 + MARGIN_MS)
      const text = await readPlain(path)
      const there = runningElsewhere(markerIn(text), host, since)
      if (there) return { elsewhere: there }
      await afterRead()
      const next = setProperties(text, [
        [ON, JSON.stringify(host)],
        [SINCE, JSON.stringify(isoWithOffset(since))],
        [UNTIL, JSON.stringify(isoWithOffset(until))],
      ])
      if (next !== text) await replaceExpecting(path, fingerprint(text), next)
      return { written: true }
    },

    /**
     * Removes the mark, where it names this computer: another computer's is
     * not this one's to remove. Nothing is written where there is none.
     * @returns {Promise<boolean>} whether the note was changed
     */
    async clear(path) {
      const text = await readPlain(path)
      const mark = markerIn(text)
      if (!mark || !same(mark.on, host)) return false
      await afterRead()
      const next = removeProperties(text, [ON, SINCE, UNTIL])
      if (next === text) return false
      await replaceExpecting(path, fingerprint(text), next)
      return true
    },
  }
}
