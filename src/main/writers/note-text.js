// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Edits to the text of a note that change only the lines they must: a
// property of the head set in its own line, or added as a new line at the
// head's end. Everything else is kept byte for byte, the line endings included. The head is never
// parsed and written out again, which would reorder and requote it.
//
// Each edit checks its own result, by reading it back as the readers do, and
// refuses where the note's shape would make the edit unsafe.

import { parseNote } from '../readers/frontmatter.js'

/** A write that is refused, with a plain statement of why, for the owner. */
export class Refusal extends Error {
  constructor(message) {
    super(message)
    this.name = 'Refusal'
  }
}

// The head as parseNote finds it: YAML between '---' lines at the top.
const HEAD = /^---(\r?\n)([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

/** The line ending the text uses, by its first line break; '\n' where it has none. */
export function eolOf(text) {
  const m = /\r?\n/.exec(text)
  return m ? m[0] : '\n'
}

/** A date property's value, written bare. */
export function bareDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) throw new Refusal(`"${d}" is not a date of the form YYYY-MM-DD.`)
  return String(d)
}

/**
 * Sets properties in the head of a note. A property already present on one
 * line of its own is replaced on that line; one absent is added as a new line
 * at the end of the head, in the order given. Refused where the note has no
 * head, where a property appears twice, or where its value runs over more
 * than one line (a list or a block of text), since that cannot be changed by
 * replacing one line, or where its line ends with a comment, which replacing
 * the line would drop. A value left empty is one line where no indented line
 * or list item follows.
 * @param {string} text
 * @param {[string, string][]} props  name and value as it is to be written (see bareDate)
 * @returns {string}
 */
export function setProperties(text, props) {
  const m = HEAD.exec(text)
  if (!m) throw new Refusal('The note has no head (properties between --- lines at its top), so nothing can be set in it.')
  const start = 3 + m[1].length
  const end = start + m[2].length
  const eol = m[1]
  // The head's lines, with the separators between them kept as they are.
  const parts = m[2].split(/(\r?\n)/)
  for (const [name, value] of props) {
    const at = []
    for (let i = 0; i < parts.length; i += 2) {
      if (new RegExp(`^${escapeRe(name)}[ \\t]*:(?:[ \\t]|$)`).test(parts[i])) at.push(i)
    }
    if (at.length > 1) throw new Refusal(`The head gives "${name}" more than once, so it is not clear which to change.`)
    if (at.length === 1) {
      const i = at[0]
      const own = /^[^:]*:[ \t]*(.*)$/.exec(parts[i])[1]
      const next = parts[i + 2]
      // An empty value (what Obsidian writes for a cleared property) is one line unless a list or an indented block follows.
      if (/^[|>]/.test(own.trim()) || (next !== undefined && /^[ \t-]/.test(next))) {
        throw new Refusal(`"${name}" in the head runs over more than one line, so it cannot be changed by replacing one line.`)
      }
      if (hasComment(own)) {
        throw new Refusal(`"${name}" in the head has a comment on its line, which would be lost, so it cannot be changed by replacing the line.`)
      }
      parts[i] = `${name}: ${value}`
    } else {
      parts.push(eol, `${name}: ${value}`)
    }
  }
  const out = text.slice(0, start) + parts.join('') + text.slice(end)
  check(text, out, props)
  return out
}

/**
 * Removes properties from the head of a note: each one on a line of its own is
 * deleted with its line break, and one absent is left absent, so that removing
 * what `setProperties` added as new lines restores the note byte for byte.
 * Refused on the same grounds as setProperties: no head, a property given
 * twice, or a value that runs over more than one line.
 * @param {string} text
 * @param {string[]} names
 * @returns {string}
 */
export function removeProperties(text, names) {
  const m = HEAD.exec(text)
  if (!m) throw new Refusal('The note has no head (properties between --- lines at its top), so nothing can be removed from it.')
  const start = 3 + m[1].length
  const end = start + m[2].length
  const parts = m[2].split(/(\r?\n)/)
  const drop = new Set()
  for (const name of names) {
    const at = []
    for (let i = 0; i < parts.length; i += 2) {
      if (new RegExp(`^${escapeRe(name)}[ \\t]*:(?:[ \\t]|$)`).test(parts[i])) at.push(i)
    }
    if (at.length > 1) throw new Refusal(`The head gives "${name}" more than once, so it is not clear which to remove.`)
    if (at.length === 0) continue
    const i = at[0]
    const own = /^[^:]*:[ \t]*(.*)$/.exec(parts[i])[1]
    const next = parts[i + 2]
    if (/^[|>]/.test(own.trim()) || (next !== undefined && /^[ \t-]/.test(next))) {
      throw new Refusal(`"${name}" in the head runs over more than one line, so it cannot be removed by deleting one line.`)
    }
    drop.add(i)
  }
  if (!drop.size) return text
  // A line goes with the break after it; the head's last line, with the break before it.
  const kept = []
  for (let i = 0; i < parts.length; i += 2) {
    if (drop.has(i)) continue
    if (kept.length) kept.push(parts[i - 1])
    kept.push(parts[i])
  }
  const out = text.slice(0, start) + kept.join('') + text.slice(end)
  const was = parseNote(text)
  const now = parseNote(out)
  if (now.error || !now.hasHead) throw new Refusal(`The head would not read correctly after the change: ${now.error ?? 'no head'}.`)
  if (now.body !== was.body) throw new Refusal('The change would have altered the body of the note.')
  for (const name of names) if (name in now.data) throw new Refusal(`"${name}" would still be in the head after the change.`)
  return out
}

/** Whether a property's value, as written on its line, is followed by a comment: a # that begins it or follows a space, outside a quoted value. */
function hasComment(own) {
  const quoted = /^"(?:[^"\\]|\\.)*"|^'(?:[^']|'')*'/.exec(own.trim())
  const rest = quoted ? own.trim().slice(quoted[0].length) : own
  return /(^|[ \t])#/.test(rest)
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The edited head reads back with the values set and the body unchanged. */
function check(before, after, props) {
  const was = parseNote(before)
  const now = parseNote(after)
  if (now.error || !now.hasHead) throw new Refusal(`The head would not read correctly after the change: ${now.error ?? 'no head'}.`)
  if (now.body !== was.body) throw new Refusal('The change would have altered the body of the note.')
  for (const [name, value] of props) {
    const read = now.data[name]
    const got = read instanceof Date ? read.toISOString().slice(0, 10) : String(read)
    const want = value.startsWith('"') ? JSON.parse(value) : value
    if (got !== want) throw new Refusal(`"${name}" would not read back as written.`)
  }
}
