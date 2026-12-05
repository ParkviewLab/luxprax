// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Near-term Plans (requirements 3, 5, 6 and 21; design section 2). The
// Library's `Near-term Plans` collection: each folder in it whose description
// note `00 - <folder>.md` carries `form: "Plan"` is one book, one matter. The
// collection's own note `00 - Near-term Plans.md` is not a book. Outstanding
// whilst `status` is `proposal`, `ruled` or `deferred`, the rule of
// requirement 18; no Library term for a plan in progress is relied on. A
// status outside the Library's vocabulary is named in `problems` and not
// counted. Due by `due` in the description note's head (requirements 5 and
// 6). `lastSaid` is null: Luxprax gives no answer to a matter.
//
// Until 5 December 2026 these books were read, with the plans folder's files,
// as the one category `plans`; a book's matter then had that category, and the
// category is no part of how the Spotlighted note names a book (spotlight.js),
// so entries written then still match. The plans folder is no longer read.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseNote, asDate } from './frontmatter.js'
import { fingerprint } from './fingerprint.js'
import { lines, headings, plain, firstParagraph } from './files-markdown.js'

export const BOOK_OUTSTANDING = ['proposal', 'ruled', 'deferred']
// The Library's terms of status (Library Catalog/The vocabulary.md).
const BOOK_STATUSES = [...BOOK_OUTSTANDING, 'built', 'completed', 'withdrawn']
const COLLECTION = 'Near-term Plans'

function str(v) {
  return v == null || v === '' ? null : String(v).trim()
}

function isFile(p) {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}

function readBooks(library, problems) {
  const matters = []
  const collection = join(library, COLLECTION)
  let names
  try {
    names = readdirSync(collection).sort()
  } catch {
    problems.push(`the Library's ${COLLECTION} could not be read`)
    return matters
  }
  for (const book of names) {
    if (book.startsWith('.')) continue
    const folder = join(collection, book)
    const notePath = join(folder, `00 - ${book}.md`)
    if (!isFile(notePath)) continue
    let note
    let text
    try {
      text = readFileSync(notePath, 'utf-8')
      note = parseNote(text)
    } catch (e) {
      problems.push(`${COLLECTION}/${book} could not be read (${e.code ?? e.message})`)
      continue
    }
    if (note.error) problems.push(`${COLLECTION}/${book}: its description note's head could not be read`)
    if (str(note.data.form) !== 'Plan') continue
    const status = str(note.data.status)
    if (!BOOK_STATUSES.includes(status)) problems.push(`${COLLECTION}/${book} gives the status "${status ?? ''}", which is not one of the Library's`)
    if (!BOOK_OUTSTANDING.includes(status)) continue
    const ls = lines(note.body, note.bodyLine)
    const title = headings(ls).find((h) => h.level === 1)
    matters.push({
      category: 'nearTermPlans',
      id: folder,
      what: title ? plain(title.text) : book,
      where: { kind: 'book', path: folder },
      why: null,
      due: asDate(note.data.due),
      lastSaid: null,
      fingerprint: fingerprint(text),
      facts: {
        status,
        subject: str(note.data.subject),
        summary: firstParagraph(ls, title ? title.line : 0),
        note: notePath,
        book: `${COLLECTION}/${book}`,
      },
    })
  }
  return matters
}

/**
 * @param {Object} settings  uses library
 * @param {Object} deps      unused: the files are read from the path the settings give
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  if (!settings?.library) throw new Error('no Library folder is set')
  const problems = []
  const matters = readBooks(settings.library, problems)
  return { matters, source: 'files', problems }
}
