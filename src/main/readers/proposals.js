// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Proposals and ideas (requirement 3, category 4; requirement 18; design
// section 2).
//
// The rule: one matter is one folder (a book) in the Library's `Proposals`
// or `Ideas` collection, read from the `status` of its description note,
// `00 - <name>.md`; it is outstanding whilst that status is `proposal`,
// `ruled` or `deferred` (requirement 18, the owner's words of 29 November
// 2026), and not under `built` or any other. Due by the description note's
// `due` (requirements 5 and 6). A folder with no description note has no
// status to read, so it is not a matter; it is named in `problems`, so that
// it is not lost from sight. Files at the collection's top (its own
// `00 - Proposals.md`) are not books.
//
// The five facts: what it is is the folder's name; where it lives is the
// book's folder, with the description note's path among the facts, since
// that is where a proposal is opened (requirement 14) and where its status
// is recorded and its due date written (dueing.js). Why it waits is null: a
// description note records its status, not a reason for waiting, and the
// status is given among the facts. Luxprax gives no answer to a matter, so what
// was last said is null.
//
// For the search (../search.js): the provenance is the book's folder name, its
// `subject` and each of its `keywords`; the body is the text of every Markdown
// note in the book's folder and its chapters, after its head (bookText in
// ./library-files.js); the description note records no day the book was
// raised, so `raised` is null.

import { join } from 'node:path'
import { asDate } from './frontmatter.js'
import { provenance } from './matter.js'
import { listFolder, isDescriptionNote, isConflictCopy, readNote, text, keywordFacts, bookText } from './library-files.js'

/** The statuses under which a proposal or idea waits (requirement 18). */
export const OUTSTANDING = ['proposal', 'ruled', 'deferred']

const COLLECTIONS = ['Proposals', 'Ideas']

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  const problems = []
  const matters = []
  for (const collection of COLLECTIONS) {
    const root = join(settings.library, collection)
    const books = (await listFolder(root)).filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    books.sort((a, b) => a.name.localeCompare(b.name))
    for (const book of books) {
      const folder = join(root, book.name)
      const noteName = await descriptionNote(folder, book.name)
      if (!noteName) {
        problems.push(`${collection}/${book.name} has no description note, so its status cannot be read`)
        continue
      }
      const note = join(folder, noteName)
      const { data, fingerprint } = await readNote(note, problems)
      const status = text(data.status)
      if (!OUTSTANDING.includes(status)) continue
      const subject = text(data.subject)
      matters.push({
        category: 'proposals',
        id: folder,
        what: book.name,
        where: { kind: 'book', path: folder },
        why: null,
        due: asDate(data.due),
        fingerprint,
        facts: {
          collection,
          status,
          subject,
          form: text(data.form),
          note,
        },
        search: {
          provenance: provenance({ value: book.name, says: `in the book ${book.name}` }, { value: subject, says: `subject: ${subject}` }, ...keywordFacts(data)),
          body: await bookText(folder, `${collection}/${book.name}`, problems),
          raised: null,
        },
      })
    }
  }
  return { matters, source: 'files', problems }
}

/** `00 - <name>.md` where present, else the folder's one other `00 - …` note, else null. */
async function descriptionNote(folder, name) {
  const notes = (await listFolder(folder))
    .filter((e) => e.isFile() && e.name.endsWith('.md') && isDescriptionNote(e.name) && !isConflictCopy(e.name))
    .map((e) => e.name)
  if (notes.includes(`00 - ${name}.md`)) return `00 - ${name}.md`
  return notes.length === 1 ? notes[0] : null
}
