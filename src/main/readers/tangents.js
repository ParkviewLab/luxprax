// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Tangents (requirement 3, category 1; design section 2).
//
// The rule: one matter is one note in the Library's `Tangents/Discovered
// Tangents`, outstanding because it is in that folder, whatever its head
// says; the `tangent` skill moves a closed entry to Handled Tangents, so the
// folder holds only open ones. A note with no head still counts. The book's
// own description note (`00 - …`), files that are not notes (the `.base`
// view) and Syncthing conflict copies are not matters. Due by the note's
// `due` (requirements 5 and 6).
//
// The five facts, from the entry's shape in the `tangent` skill: what it is
// is the note's title (its file name); why it waits is the body's
// "Set aside because:" line; the opened row's facts (design section 4, "An
// opened row") are the target repository as its project, the origin, the
// date discovered and the status. Luxprax gives no answer to a matter, so
// what was last said is null.
//
// For the search (../search.js): the provenance is the target (unless it is
// `none`), the origin and each keyword, in that order; the body is the note's text after its
// head; the day raised is `discovered`.

import { join } from 'node:path'
import { asDate } from './frontmatter.js'
import { provenance } from './matter.js'
import { listNotes, readNote, text, keywordFacts } from './library-files.js'

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  const folder = join(settings.library, 'Tangents', 'Discovered Tangents')
  const problems = []
  const matters = []
  for (const name of await listNotes(folder, problems)) {
    const path = join(folder, name)
    const { data, body, fingerprint } = await readNote(path, problems)
    // A target of `none` names no repository: no project, and nothing to search by.
    const target = text(data.target) === 'none' ? null : text(data.target)
    const origin = text(data.origin)
    const discovered = asDate(data.discovered)
    matters.push({
      category: 'tangents',
      id: path,
      what: name.slice(0, -'.md'.length),
      where: { kind: 'file', path },
      why: setAsideBecause(body),
      due: asDate(data.due),
      fingerprint,
      facts: {
        project: target,
        origin,
        discovered,
        status: text(data.status),
      },
      search: {
        provenance: provenance({ value: target, says: `target: ${target}` }, { value: origin, says: `origin: ${origin}` }, ...keywordFacts(data)),
        body: body.trim(),
        raised: discovered,
      },
    })
  }
  return { matters, source: 'files', problems }
}

/** The reason from the entry's "Set aside because:" line, or null. */
export function setAsideBecause(body) {
  const m = /^Set aside because:[ \t]*(.+)$/im.exec(body)
  return m ? m[1].trim() : null
}
