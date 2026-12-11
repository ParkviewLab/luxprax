// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Runbooks' open items (requirements 3, 6 and 7; design sections 2 and 8).
//
// Read from: the released worktree of the repository named by
// settings.runbooksRepository (first value Development-Lab), found amongst
// the repositories in settings.repositoryFolders as files-repos.js finds
// them. Every Markdown file in that worktree is looked at, hidden folders and
// node_modules apart; a runbook, for this reader, is a file with a section
// headed "Open items" (any level, any case). The section runs to the next
// heading of the same or a shallower level.
//
// One matter is one top-level item of that section's lists, with its
// continuation lines and nested items as part of it. Outstanding whilst the
// item is present. Cannot be due (requirement 6): `due` is always null.
// Luxprax writes nothing here (requirement 7). An
// item is its own record and has no field for why it waits, so `why` is
// null: `what` is the item's first sentence and the fact `detail` the rest,
// as written. A date with which an item opens (`2026-12-03: …`) is given as
// the fact `noted`.
//
// Opened at the item's line, its first sentence found there (design section 8).
//
// For the search (../search.js): the provenance is the repository, by its
// name and as `account/name`, and the runbook's file name without its folder;
// the body is the item's text with its continuation lines and nested items;
// the day raised is `noted`, where the item states one, else null.

import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { parseNote } from './frontmatter.js'
import { findRepositories } from './files-repos.js'
import { lines, headings, listItems, plain, firstSentence, findText, sentence } from './files-markdown.js'
import { provenance } from './matter.js'

const OPEN_ITEMS = /^open items$/i

function markdownFiles(dir) {
  const out = []
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...markdownFiles(p))
    else if (e.isFile() && e.name.endsWith('.md')) out.push(p)
  }
  return out.sort()
}

/**
 * The open items of one runbook's text.
 * @returns {{line: number, text: string, heading: string}[]}
 */
export function openItems(text) {
  const note = parseNote(text)
  const ls = lines(note.body, note.bodyLine)
  const hs = headings(ls)
  const out = []
  hs.forEach((h, i) => {
    if (!OPEN_ITEMS.test(plain(h.text))) return
    const next = hs.slice(i + 1).find((n) => n.level <= h.level)
    const end = next ? next.line : Infinity
    for (const item of listItems(ls, h.line + 1, end)) out.push({ ...item, heading: h.text })
  })
  return out
}

/**
 * @param {Object} settings  uses repositoryFolders and runbooksRepository
 * @param {Object} deps      unused: the files are read from the paths the settings give
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) { // eslint-disable-line no-unused-vars
  if (!Array.isArray(settings?.repositoryFolders)) throw new Error('no folders of repositories are set')
  if (!settings?.runbooksRepository) throw new Error('no repository of runbooks is set')
  const repo = findRepositories(settings.repositoryFolders).find((r) => r.name === settings.runbooksRepository)
  if (!repo) throw new Error(`the repository ${settings.runbooksRepository} was not found in the folders of repositories`)
  const repository = `${repo.account}/${repo.name}`
  const says = `in ${repo.name}'s runbooks`
  const matters = []
  const problems = []
  for (const path of markdownFiles(repo.released)) {
    let text
    try {
      text = readFileSync(path, 'utf-8')
    } catch (e) {
      problems.push(`${relative(repo.released, path)} could not be read (${e.code ?? e.message})`)
      continue
    }
    const file = relative(repo.released, path)
    const fileName = basename(path)
    for (const item of openItems(text)) {
      const words = plain(item.text)
      const noted = /^(\d{4}-\d{2}-\d{2}):\s*/.exec(words)
      const body = noted ? words.slice(noted[0].length) : words
      const what = firstSentence(body)
      const detail = body.slice(firstSentence(body, Infinity).length).trim()
      matters.push({
        category: 'runbooks',
        id: `${path}:${item.line}`,
        what,
        where: { kind: 'file', path, line: item.line, heading: item.heading, find: sentence(findText(item.text)) || null },
        why: null,
        due: null,
        facts: { project: repo.name, repository, runbook: file, noted: noted ? noted[1] : null, detail: detail || null, line: item.line },
        search: {
          provenance: provenance({ value: repo.name, says }, { value: repository, says }, { value: fileName, says: `in the runbook ${fileName}` }),
          body: item.text,
          raised: noted ? noted[1] : null,
        },
      })
    }
  }
  return { matters, source: 'files', problems }
}
