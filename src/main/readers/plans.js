// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Plans (requirements 3, 5, 6, 20 and 21; design section 2; the Library's
// "A rule for a plan's status (draft)", wording approved 29 November 2026).
//
// Two places are read.
//
// 1. The plans folder (settings.plansFolder): each Markdown file directly in
//    it. One matter is one file whose head gives `kind: "plan"`. The rule's
//    statuses are `awaiting go-ahead`, `in execution`, `waiting`, `complete`
//    and `withdrawn`, with `unknown` for the one-time pass of requirement 20;
//    design section 2 counts a plan outstanding under the four that are not
//    `complete` or `withdrawn`. Applied here as: a plan is closed only by
//    `complete` or `withdrawn`; any other status, or none, leaves it
//    outstanding, and a status outside the rule's six is named in `problems`
//    so that it is seen and corrected where it lives rather than hidden.
//    A file with no head, a head that cannot be parsed, or a head with no
//    `kind`, cannot be told to be a plan: it is counted apart as unclassified
//    (requirement 20). A file whose `kind` is anything else (rulings, review,
//    handover, proposal, record) is not a plan and is not counted.
//
// 2. The Library's `Near-term Plans` collection (requirement 21): each folder
//    in it whose description note `00 - <folder>.md` carries `form: "Plan"`
//    is one book, one matter. The collection's own note
//    `00 - Near-term Plans.md` is not a book. Outstanding whilst `status` is
//    `proposal`, `ruled` or `deferred`, the rule of requirement 18; no
//    Library term for a plan in progress is relied on. A status outside the
//    Library's vocabulary is named in `problems` and not counted.
//
// Due by `due` in the head of either (requirements 5 and 6). `lastSaid` is
// null: no answer has yet been written back to a plan (that is release 0.2.0).

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseNote, asDate } from './frontmatter.js'
import { fingerprint } from './fingerprint.js'
import { lines, headings, plain, firstParagraph } from './files-markdown.js'

export const FILE_STATUSES = ['awaiting go-ahead', 'in execution', 'waiting', 'unknown', 'complete', 'withdrawn']
const FILE_CLOSED = ['complete', 'withdrawn']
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

/** The steps marked done and the steps in all, from `- [x]` and `- [ ]` lines. */
function steps(ls) {
  let done = 0
  let all = 0
  for (const l of ls) {
    if (l.code) continue
    const m = /^\s*[-*+]\s+\[( |x|X)\]/.exec(l.text)
    if (m) {
      all++
      if (m[1] !== ' ') done++
    }
  }
  return all ? `${done} of ${all} done` : null
}

function readFiles(folder, problems) {
  const matters = []
  let unclassified = 0
  const names = readdirSync(folder).filter((n) => n.endsWith('.md') && !n.startsWith('.')).sort()
  for (const name of names) {
    const path = join(folder, name)
    if (!isFile(path)) continue
    let text
    try {
      text = readFileSync(path, 'utf-8')
    } catch (e) {
      problems.push(`${name} could not be read (${e.code ?? e.message})`)
      continue
    }
    const note = parseNote(text)
    if (note.error) problems.push(`${name}: its head could not be read`)
    const kind = str(note.data.kind)
    if (!note.hasHead || note.error || !kind) {
      unclassified++
      continue
    }
    if (kind !== 'plan') continue
    const status = str(note.data.status)
    if (status && FILE_CLOSED.includes(status)) continue
    if (!status) problems.push(`${name} gives no status`)
    else if (!FILE_STATUSES.includes(status)) problems.push(`${name} gives the status "${status}", which is not one of the rule's`)
    const ls = lines(note.body, note.bodyLine)
    const title = headings(ls).find((h) => h.level === 1)
    const written = asDate(note.data.written) ?? (/^(\d{4}-\d{2}-\d{2})-/.exec(name)?.[1] ?? null)
    const waitingFor = str(note.data['waiting-for'])
    matters.push({
      category: 'plans',
      id: path,
      what: title ? plain(title.text) : name.replace(/\.md$/, ''),
      where: { kind: 'file', path },
      why: waitingFor ?? (status === 'awaiting go-ahead' ? 'Awaiting the go-ahead.' : null),
      due: asDate(note.data.due),
      lastSaid: null,
      fingerprint: fingerprint(text),
      facts: {
        status,
        written,
        approved: asDate(note.data.approved),
        started: asDate(note.data.started),
        steps: steps(ls),
        file: name,
      },
    })
  }
  return { matters, unclassified }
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
      category: 'plans',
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
 * @param {Object} settings  uses plansFolder and library
 * @param {Object} deps      unused: the files are read from the paths the settings give
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  if (!settings?.plansFolder) throw new Error('no plans folder is set')
  if (!settings?.library) throw new Error('no Library folder is set')
  const problems = []
  const files = readFiles(settings.plansFolder, problems)
  const books = readBooks(settings.library, problems)
  return { matters: [...files.matters, ...books], unclassified: files.unclassified, source: 'files', problems }
}
