// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Edits to the text of a note that change only the lines they must (plan
// step 8): a property of the head set in its own line, or added as a new line
// at the head's end; a paragraph added at the end of the body. Everything
// else is kept byte for byte, the line endings included. The head is never
// parsed and written out again, which would reorder and requote it.
//
// Each edit checks its own result, by reading it back as the readers do, and
// refuses where the note's shape would make the edit unsafe.

import { parseNote } from '../readers/frontmatter.js'
import { lines } from '../readers/files-markdown.js'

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

/** A string property's value, double-quoted as the Library's notes write them. */
export const quoted = (s) => JSON.stringify(String(s))

/** A date property's value, written bare. */
export function bareDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) throw new Refusal(`"${d}" is not a date of the form YYYY-MM-DD.`)
  return String(d)
}

/** Words given by the owner, as one paragraph: runs of white space, line breaks included, become one space. */
export function oneParagraph(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * Sets properties in the head of a note. A property already present on one
 * line of its own is replaced on that line; one absent is added as a new line
 * at the end of the head, in the order given. Refused where the note has no
 * head, where a property appears twice, or where its value runs over more
 * than one line (a list or a block of text), since that cannot be changed by
 * replacing one line.
 * @param {string} text
 * @param {[string, string][]} props  name and value as it is to be written (see quoted, bareDate)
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
      if (own.trim() === '' || /^[|>]/.test(own.trim()) || (next !== undefined && /^[ \t-]/.test(next))) {
        throw new Refusal(`"${name}" in the head runs over more than one line, so it cannot be changed by replacing one line.`)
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
 * Adds a paragraph at the end of the note, after one blank line, keeping the
 * text before it byte for byte and keeping whether the note ended with a line
 * break. Refused where the note ends inside a fenced code block, where the
 * paragraph would not be read as prose.
 * @param {string} text
 * @param {string} paragraph  one paragraph (see oneParagraph)
 * @returns {string}
 */
export function appendParagraph(text, paragraph) {
  const para = oneParagraph(paragraph)
  if (!para) throw new Refusal('There are no words to add.')
  const eol = eolOf(text)
  let out
  if (text === '') out = para + eol
  else if (!/\n$/.test(text)) out = text + eol + eol + para
  else if (/\n[ \t]*\r?\n$/.test(text)) out = text + para + eol
  else out = text + eol + para + eol
  const last = lines(out).filter((l) => l.text === para).pop()
  if (!last || last.code) throw new Refusal('The note ends inside a block of code, so a paragraph added at its end would not read as one.')
  return out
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
