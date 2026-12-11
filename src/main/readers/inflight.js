// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// In-flight ideas (requirements 3, 6, 7 and 19; design section 2).
//
// Read from: docs/in-flight_ideas.md and docs/*_ideas.md in the released
// worktree of each repository found in settings.repositoryFolders (see
// files-repos.js for what counts as a repository).
//
// One matter is one heading at the file's entry level (requirement 19). The
// entry level is "the shallowest heading level below the file's title that
// occurs more than once" (design section 2), applied thus:
//   1. lines inside fenced code are not headings;
//   2. the title is the file's first heading, when that is a level-1 heading;
//      a file whose first heading is deeper has no title;
//   3. over the headings after the title, the entry level is the shallowest
//      level that occurs more than once;
//   4. where no level occurs more than once, it is the shallowest level
//      present, so that a file holding one idea counts one;
//   5. a file with no heading after its title counts none.
// Ideas grouped under one section heading (`## Open`, then `### idea`) are
// counted at the deeper level by step 3; a file that groups its ideas under
// several section headings is counted by its sections, the miscount that
// requirement 19's limit accepts until the file is tidied.
//
// Outstanding whilst the heading is present. Cannot be due (requirement 6):
// `due` is always null. Luxprax writes nothing here (requirement 7). No
// field in the files records why an idea waits, so `why` is null.
//
// For the search (../search.js): the provenance is the repository, by its
// name and as `account/name`; the body is the entry's text, from its heading
// to the next heading of its level or above (fenced code being no heading);
// no day raised is recorded in the files, so `raised` is null.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseNote } from './frontmatter.js'
import { findRepositories } from './files-repos.js'
import { lines, headings, plain } from './files-markdown.js'
import { provenance } from './matter.js'

const IDEAS_FILE = /_ideas\.md$/

/**
 * The headings that are entries, each with the section heading above it.
 * @param {{level: number, text: string, line: number}[]} hs  the file's headings in order
 */
export function entries(hs) {
  const rest = hs.length && hs[0].level === 1 ? hs.slice(1) : hs
  if (!rest.length) return { level: null, entries: [] }
  const count = {}
  for (const h of rest) count[h.level] = (count[h.level] ?? 0) + 1
  const levels = Object.keys(count).map(Number).sort((a, b) => a - b)
  const level = levels.find((l) => count[l] > 1) ?? levels[0]
  const out = []
  let section = null
  for (const h of rest) {
    if (h.level < level) section = h
    else if (h.level === level) out.push({ ...h, section: section ? plain(section.text) : null })
  }
  return { level, entries: out }
}

/**
 * The text of an entry: its lines from its heading to the next heading of its
 * level or above, or to the file's end.
 * @param {import('./files-markdown.js').Line[]} ls  the file's lines
 * @param {{level: number, line: number}[]} hs      the file's headings in order
 * @param {{level: number, line: number}} entry
 */
export function entryText(ls, hs, entry) {
  const next = hs.find((h) => h.line > entry.line && h.level <= entry.level)
  const first = ls.length ? ls[0].line : 1
  return ls.slice(entry.line - first, next ? next.line - first : ls.length).map((l) => l.text).join('\n').trim()
}

/**
 * @param {Object} settings  uses repositoryFolders
 * @param {Object} deps      unused: the files are read from the paths the settings give
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  if (!Array.isArray(settings?.repositoryFolders)) throw new Error('no folders of repositories are set')
  const matters = []
  const problems = []
  for (const repo of findRepositories(settings.repositoryFolders)) {
    const docs = join(repo.released, 'docs')
    let names
    try {
      names = readdirSync(docs).filter((n) => IDEAS_FILE.test(n))
    } catch {
      continue
    }
    names.sort((a, b) => (a === 'in-flight_ideas.md' ? -1 : b === 'in-flight_ideas.md' ? 1 : a.localeCompare(b)))
    for (const name of names) {
      const path = join(docs, name)
      let text
      try {
        text = readFileSync(path, 'utf-8')
      } catch (e) {
        problems.push(`${repo.name}/docs/${name} could not be read (${e.code ?? e.message})`)
        continue
      }
      const note = parseNote(text)
      const ls = lines(note.body, note.bodyLine)
      const hs = headings(ls)
      const repository = `${repo.account}/${repo.name}`
      const says = `in ${repo.name}'s in-flight ideas`
      const seen = {}
      for (const e of entries(hs).entries) {
        seen[e.text] = (seen[e.text] ?? 0) + 1
        const suffix = seen[e.text] > 1 ? ` (${seen[e.text]})` : ''
        matters.push({
          category: 'inflight',
          id: `${path}#${e.text}${suffix}`,
          what: plain(e.text),
          where: { kind: 'file', path, line: e.line, heading: e.text },
          why: null,
          due: null,
          facts: { project: repo.name, repository, file: `docs/${name}`, section: e.section, line: e.line },
          search: {
            provenance: provenance({ value: repo.name, says }, { value: repository, says }),
            body: entryText(ls, hs, e),
            raised: null,
          },
        })
      }
    }
  }
  return { matters, source: 'files', problems }
}
