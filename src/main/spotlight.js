// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Spotlighted note (design section 5; requirements 12, 13 and 15): its
// form, read and written as text. Plain functions with no Electron and no
// files, so that every rule can be tested alone; spotlightNote.js reads and
// writes the file.
//
// The note is `Luxprax/Spotlighted.md` in the Library. Its sections are found
// by their headings: "Removed", and "Spotlighted" at the same level before it
// (the note's title may also read "Spotlighted"). A section runs to the next
// heading of the same or a shallower level. Each top-level list item of a
// section is one entry, which owns the indented lines that follow it
// (continuation lines and nested items; a nested item is not an entry), in the
// form
//
//   - <link> · project: <name> · added <YYYY-MM-DD> by <who> · why: <words>
//
// and in "Removed", newest first,
//
//   - <YYYY-MM-DD> · <the entry as it stood> · removed by <who>
//
// The fields after the link are read by their labels, not by their places, so
// that a line written by hand with a field left out or moved is still read;
// a part after "why:" with no label of its own is taken as more of the why.
//
// The link at the head names the matter (design section 5, and the choices of
// means of 4 December 2026 in docs/decisions.md):
//
//   a matter in the Library      [[<path in the Library, without .md>|<title>]]
//                                (a book by its description note)
//   a file in a repository       [<heading, or a runbook item's first sentence>](<~/<path>#<heading>>)
//   anything with an address     [<label>](<address>): GitHub's page for a
//                                pull request, an issue or unreleased merges;
//                                claude:// for a run of a scheduled task
//
// An entry is matched to a matter by its link: a Library link by its path (or
// by its bare name where one matter alone has it); a file link by its path and
// heading, and for a runbook's item by its text as well; an address by the
// whole address. An entry that matches no matter is then
//
//   - 'gone', no longer outstanding, where its link has a form Luxprax writes
//     (a Library link, a file link, or an address of a kind a reader gives);
//   - 'notCurrent', where it might be gone but a category that could hold it
//     was not read, or not wholly, at the last reading (axiom 5: an unread
//     figure is never stated as a fact);
//   - 'asWritten', a line written by hand with a link Luxprax does not know,
//     or with none: shown as written, under its project, opening its link.
//
// Writing changes only the lines it must: an addition inserts one line after
// the section's last entry, and its indented lines; a removal moves the entry,
// with its indented lines, to the head of "Removed". Line endings and the
// final newline are kept as found.

import { join, relative, isAbsolute, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { parseNote } from './readers/frontmatter.js'

/** The note's place in the Library. */
export const notePath = (library) => join(library, 'Luxprax', 'Spotlighted.md')

/** Syncthing's conflict copies of the note: `Spotlighted.sync-conflict-<date>-<time>-<device>.md`. */
export const isNoteConflictCopy = (name) => /^Spotlighted\.sync-conflict-.*\.md$/.test(name)

/** What a write is checked against: the note's text as it was read. */
export const versionOf = (text) => createHash('sha256').update(text).digest('hex')

const SEP = ' · '

/** The note's lines, with its line ending and whether it ends with one. */
export function splitLines(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(eol)
  const trailing = lines.length > 1 && lines[lines.length - 1] === ''
  if (trailing) lines.pop()
  return { lines, eol, trailing }
}

export function joinLines({ lines, eol, trailing }) {
  return lines.join(eol) + (trailing ? eol : '')
}

/** The headings below the note's head, code fences skipped. */
function headings(lines, start) {
  const out = []
  let fence = null
  for (let i = start; i < lines.length; i++) {
    const f = /^ {0,3}(`{3,}|~{3,})/.exec(lines[i])
    if (f) {
      if (!fence) fence = f[1][0]
      else if (f[1][0] === fence) fence = null
      continue
    }
    if (fence) continue
    const m = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(lines[i])
    if (m) out.push({ index: i, level: m[1].length, text: m[2].trim() })
  }
  return out
}

/** A section's span: from the line after its heading to the next heading of its level or shallower. */
function span(hs, h, end) {
  const next = hs.find((x) => x.index > h.index && x.level <= h.level)
  return { heading: h.index, start: h.index + 1, end: next ? next.index : end }
}

/**
 * The two sections of the note, or null for one that is not there.
 * @returns {{spotlighted: {heading: number, start: number, end: number}|null, removed: Object|null}}
 */
export function sections(lines, bodyStart = 0) {
  const hs = headings(lines, bodyStart)
  const removedH = hs.find((h) => /^removed$/i.test(h.text)) ?? null
  const named = hs.filter((h) => /^spotlighted$/i.test(h.text))
  let spotH = null
  if (removedH) {
    spotH = named.filter((h) => h.level === removedH.level && h.index < removedH.index).pop()
      ?? named.filter((h) => h.level === removedH.level).pop() ?? null
  } else if (named.length) {
    const deepest = Math.max(...named.map((h) => h.level))
    spotH = named.filter((h) => h.level === deepest).pop()
  }
  return {
    spotlighted: spotH ? span(hs, spotH, lines.length) : null,
    removed: removedH ? span(hs, removedH, lines.length) : null,
  }
}

const ITEM = /^( {0,3}[-*+][ \t]+)(.*?)[ \t]*$/

/** The width of a line's leading whitespace, a tab counting as four. */
function indentOf(line) {
  let w = 0
  for (const c of line) {
    if (c === ' ') w++
    else if (c === '\t') w += 4
    else break
  }
  return w
}

/**
 * Where the entry that begins on line `i` ends (exclusive): after the last of
 * the lines that follow it indented more than its marker, a blank line being
 * carried over only where such a line follows it. An item that is indented
 * less than the entry's text begins is the next entry and not nested in it.
 */
function blockEnd(lines, i, end, prefix) {
  const indent = indentOf(prefix)
  const content = prefix.length
  let last = i
  for (let j = i + 1; j < end; j++) {
    if (lines[j].trim() === '') continue
    const w = indentOf(lines[j])
    if (w <= indent || (ITEM.test(lines[j]) && w < content)) break
    last = j
  }
  return last + 1
}

/** The top-level list items of a section: their line, prefix, text and the line after their block. */
function items(lines, section) {
  const out = []
  if (!section) return out
  for (let i = section.start; i < section.end; i++) {
    const m = ITEM.exec(lines[i])
    if (m && m[2]) {
      const end = blockEnd(lines, i, section.end, m[1])
      out.push({ index: i, end, prefix: m[1], text: m[2] })
      i = end - 1
    }
  }
  return out
}

/** A Markdown link's text, its backslash escapes undone. */
const unescapeLabel = (s) => s.replace(/\\([\\[\]])/g, '$1')
/** A link's text, made safe to write between [ and ]. */
const escapeLabel = (s) => String(s).replace(/[\\[\]]/g, (c) => '\\' + c).replace(/\s+/g, ' ').trim()

function decode(s) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

const SCHEME = /^[a-z][a-z0-9+.-]*:/i

/**
 * The link at the head of an entry's text, and the text after it.
 * @returns {{link: {type: 'wiki'|'url'|'file', target: string, heading: string|null, label: string, raw: string}, rest: string}|null}
 */
export function headLink(text) {
  const wiki = /^\[\[([^\]|]+?)(?:\|([^\]]*))?\]\]/.exec(text)
  if (wiki) {
    const [target, ...h] = wiki[1].trim().split('#')
    const name = target.trim().replace(/\.md$/i, '')
    const heading = h.length ? h.join('#').trim() || null : null
    const label = (wiki[2] ?? '').trim() || heading || name.split('/').pop()
    return { link: { type: 'wiki', target: name, heading, label, raw: wiki[0] }, rest: text.slice(wiki[0].length) }
  }
  if (text.startsWith('[')) {
    let i = 1
    while (i < text.length && text[i] !== ']') i += text[i] === '\\' ? 2 : 1
    if (text[i] === ']' && text[i + 1] === '(') {
      const label = unescapeLabel(text.slice(1, i))
      let dest, end
      if (text[i + 2] === '<') {
        end = text.indexOf('>', i + 3)
        if (end < 0 || text[end + 1] !== ')') return null
        dest = text.slice(i + 3, end)
        end += 2
      } else {
        let depth = 0
        let j = i + 2
        for (; j < text.length; j++) {
          if (text[j] === '(') depth++
          else if (text[j] === ')') {
            if (depth === 0) break
            depth--
          } else if (/\s/.test(text[j])) break
        }
        if (text[j] !== ')') return null
        dest = decode(text.slice(i + 2, j))
        end = j + 1
      }
      return { link: destLink(dest.trim(), label, text.slice(0, end)), rest: text.slice(end) }
    }
    return null
  }
  const bare = /^<?([a-z][a-z0-9+.-]*:\/\/[^\s>]+)>?/i.exec(text)
  if (bare) return { link: { type: 'url', target: bare[1], heading: null, label: bare[1], raw: bare[0] }, rest: text.slice(bare[0].length) }
  return null
}

function destLink(dest, label, raw) {
  if (SCHEME.test(dest) && !/^[a-z]:[\\/]/i.test(dest)) return { type: 'url', target: dest, heading: null, label: label || dest, raw }
  const hash = dest.indexOf('#')
  const path = hash < 0 ? dest : dest.slice(0, hash)
  const heading = hash < 0 ? null : dest.slice(hash + 1).trim() || null
  return { type: 'file', target: path, heading, label: label || heading || path, raw }
}

/**
 * One entry's text (after the list marker), read.
 * @returns {{link: Object|null, title: string, project: string|null, added: string|null, by: string|null, why: string|null}}
 */
export function parseEntry(text) {
  const head = headLink(text)
  let title, parts
  if (head) {
    title = head.link.label
    parts = head.rest.replace(/^\s*·\s*/, '').split(/\s+·\s+/)
  } else {
    const all = text.split(/\s+·\s+/)
    title = all.shift()
    parts = all
  }
  const out = { link: head ? head.link : null, title, project: null, added: null, by: null, why: null }
  let inWhy = false
  for (const raw of parts) {
    const part = raw.trim()
    if (!part) continue
    let m
    if ((m = /^project:\s*(.*)$/i.exec(part))) {
      out.project = m[1].trim() || null
      inWhy = false
    } else if ((m = /^added\s+(\d{4}-\d{2}-\d{2})(?:\s+by\s+(.+))?$/i.exec(part))) {
      out.added = m[1]
      out.by = m[2]?.trim() || null
      inWhy = false
    } else if ((m = /^why:\s*(.*)$/i.exec(part))) {
      out.why = m[1].trim() || null
      inWhy = true
    } else if (inWhy) {
      out.why = out.why ? `${out.why}${SEP}${part}` : part
    }
  }
  return out
}

/**
 * The note, read: its entries in force, and whether each section is there.
 * @returns {{entries: Object[], hasSpotlighted: boolean, hasRemoved: boolean}}
 */
export function readNoteText(text) {
  const { lines } = splitLines(text)
  const note = parseNote(text)
  const secs = sections(lines, note.bodyLine - 1)
  const entries = items(lines, secs.spotlighted).map((it) => ({ index: it.index, end: it.end, line: lines[it.index], text: it.text, ...parseEntry(it.text) }))
  return { entries, hasSpotlighted: !!secs.spotlighted, hasRemoved: !!secs.removed }
}

// ---- links and matters ----

const lower = (s) => s.toLowerCase()
const normUrl = (u) => lower(u.trim()).replace(/\/+$/, '')
const stripMd = (p) => p.replace(/\.md$/i, '')

/** A path under home as `~/…`; another stays as it is. */
export function tildePath(path, home) {
  if (home && (path === home || path.startsWith(home + sep))) return '~' + path.slice(home.length).split(sep).join('/')
  return path
}

/** A `~/…` path made absolute against home. */
export function expandPath(path, home) {
  if (path === '~') return home
  if (path.startsWith('~/')) return join(home, path.slice(2))
  return path
}

function inLibrary(path, library) {
  if (!path || !library) return null
  const rel = relative(library, path)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
  return rel.split(sep).join('/')
}

/** The Library note that stands for a matter of the Library: the note itself, or a book's description note. */
function libraryNote(matter, library) {
  const w = matter.where ?? {}
  if (w.kind === 'file') return inLibrary(w.path, library)
  if (w.kind === 'book' && typeof matter.facts?.note === 'string') return inLibrary(matter.facts.note, library)
  return null
}

/** The label for an address: `repo#14` for a pull request or an issue, the repository's name for merges, else the title. */
function urlLabel(matter) {
  if (matter.category === 'pullRequests' || matter.category === 'issues') return String(matter.id).split('/').pop()
  if (matter.category === 'unreleased') return `${String(matter.id).split('/').pop()}: merges not yet released`
  return matter.what
}

/** The text of a file link: a runbook item's first sentence as found on the page, else the title. */
const fileText = (matter) => (matter.category === 'runbooks' && matter.where?.find) || matter.what

/**
 * The link that names a matter at the head of its line, or null where the
 * reading gives nothing to name it by.
 * @param {Object} matter
 * @param {{library: string, home: string}} ctx
 */
export function linkFor(matter, { library, home }) {
  const w = matter?.where ?? {}
  const note = libraryNote(matter, library)
  if (note) {
    const alias = String(matter.what).replace(/[|[\]]/g, ' ').replace(/\s+/g, ' ').trim()
    return `[[${stripMd(note)}|${alias}]]`
  }
  if (w.url) return `[${escapeLabel(urlLabel(matter))}](${w.url})`
  if (w.kind === 'file' && w.path) {
    const dest = tildePath(w.path, home) + (w.heading ? `#${w.heading}` : '')
    if (/[<>\r\n]/.test(dest)) return null
    return `[${escapeLabel(fileText(matter))}](<${dest}>)`
  }
  return null
}

/** The keys by which a matter is found from a link. */
function matterKeys(matter, { library, home }) {
  const keys = []
  const w = matter.where ?? {}
  const note = libraryNote(matter, library)
  if (note) {
    keys.push(`wiki:${lower(stripMd(note))}`)
    if (w.kind === 'book') {
      const folder = inLibrary(w.path, library)
      if (folder) keys.push(`wiki:${lower(folder)}`)
    }
  } else if (w.url) {
    keys.push(`url:${normUrl(w.url)}`)
  } else if (w.kind === 'file' && w.path) {
    const base = `file:${expandPath(w.path, home)}#${w.heading ?? ''}`
    keys.push(matter.category === 'runbooks' ? `${base}\n${fileText(matter)}` : base)
  }
  return keys
}

/** The categories that could hold a matter named by a link of this form, or null for a form Luxprax does not know. */
function homesOf(link) {
  if (!link) return null
  if (link.type === 'wiki') return ['tangents', 'nearTermPlans', 'proposals', 'scheduledRuns']
  // Luxprax writes a file link with a heading, for an in-flight idea or a runbook's item; any other file, a plan in the plans folder (no longer read) among them, is shown as written.
  if (link.type === 'file') return /\.md$/i.test(link.target) && link.heading ? ['inflight', 'runbooks'] : null
  const u = link.target
  if (/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/i.test(u)) return ['pullRequests']
  if (/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/\d+\/?$/i.test(u)) return ['issues']
  if (/^https:\/\/github\.com\/[^/]+\/[^/]+\/compare\//i.test(u)) return ['unreleased']
  if (/^claude:\/\//i.test(u)) return ['scheduledRuns']
  return null
}

/** The keys an entry's link is looked up by, most exact first. */
function linkKeys(link, home) {
  if (link.type === 'wiki') return [`wiki:${lower(link.target)}`]
  if (link.type === 'url') return [`url:${normUrl(link.target)}`]
  const base = `file:${expandPath(link.target, home)}#${link.heading ?? ''}`
  return [`${base}\n${link.label}`, base]
}

/**
 * An index of the reading's matters by the keys their links give.
 * @param {{rows: Object[]}|null} reading  the latest reading (readers/index.js readAll)
 */
export function indexMatters(reading, ctx) {
  const byKey = new Map()
  const byName = new Map()
  for (const row of reading?.rows ?? []) {
    for (const m of row.reading?.matters ?? []) {
      for (const k of matterKeys(m, ctx)) {
        if (!byKey.has(k)) byKey.set(k, m)
        if (k.startsWith('wiki:')) {
          const name = k.slice(k.lastIndexOf('/') + 1).replace(/^wiki:/, '')
          byName.set(name, byName.has(name) && byName.get(name) !== m ? null : m)
        }
      }
    }
  }
  const rows = new Map((reading?.rows ?? []).map((r) => [r.id, r]))
  return { byKey, byName, rows }
}

/** The matter an entry's link names in the reading, or null. */
export function findMatter(link, index, home) {
  if (!link) return null
  for (const k of linkKeys(link, home)) if (index.byKey.has(k)) return index.byKey.get(k)
  if (link.type === 'wiki' && !link.target.includes('/')) return index.byName.get(lower(link.target)) ?? null
  return null
}

/**
 * Each entry with its state against the reading (see the head of this file).
 * @returns {Object[]} the entries, each with state 'outstanding'|'gone'|'notCurrent'|'asWritten'
 *   and, where matched, `matter: {category, id}` and the matter's title
 */
export function matchEntries(entries, reading, ctx) {
  const index = indexMatters(reading, ctx)
  return entries.map((e) => {
    const m = findMatter(e.link, index, ctx.home)
    if (m) return { ...e, state: 'outstanding', matter: { category: m.category, id: m.id }, title: m.what || e.title }
    const homes = homesOf(e.link)
    if (!homes) return { ...e, state: 'asWritten' }
    const unread = homes.some((id) => {
      const row = index.rows.get(id)
      return !row || !row.reading || row.notCurrent || row.error
    })
    return { ...e, state: unread ? 'notCurrent' : 'gone' }
  })
}

/** Whether an entry names this matter, for refusing an entry already in the list. */
export function sameMatter(entry, matter, ctx) {
  if (!entry.link) return false
  const keys = new Set(matterKeys(matter, ctx))
  if (linkKeys(entry.link, ctx.home).some((k) => keys.has(k))) return true
  if (entry.link.type === 'wiki' && !entry.link.target.includes('/')) {
    return [...keys].some((k) => k.startsWith('wiki:') && k.slice(k.lastIndexOf('/') + 1).replace(/^wiki:/, '') === lower(entry.link.target))
  }
  return false
}

/**
 * The entries in groups by project, the projects in alphabetical order and the
 * entries with no project last (requirement 13).
 * @returns {{project: string|null, entries: Object[]}[]}
 */
export function groupByProject(entries) {
  const groups = new Map()
  for (const e of entries) {
    const key = e.project ?? null
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(e)
  }
  const named = [...groups.keys()].filter((k) => k != null).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
  const out = named.map((project) => ({ project, entries: groups.get(project) }))
  if (groups.has(null)) out.push({ project: null, entries: groups.get(null) })
  return out
}

// ---- writing ----

/** A field's words on one line, with no separator of its own. */
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/**
 * The line for a new entry.
 * @param {{link: string, project?: string|null, date: string, by: string, why: string}} e
 */
export function entryLine({ link, project, date, by, why }) {
  const parts = [link]
  const p = oneLine(project).replace(/·/g, '-')
  if (p) parts.push(`project: ${p}`)
  parts.push(`added ${date} by ${oneLine(by)}`)
  parts.push(`why: ${oneLine(why)}`)
  return `- ${parts.join(SEP)}`
}

/**
 * Where the first line (with any lines of its own) of a section with no items goes: after its heading,
 * with a blank line between them and before any heading that follows.
 */
function insertIntoEmpty(lines, section, block) {
  let at = section.start
  const add = [...block]
  if (at < lines.length && lines[at].trim() === '') at++
  else add.unshift('')
  if (at < lines.length && lines[at].trim() !== '') add.push('')
  lines.splice(at, 0, ...add)
}

export class NoteFormError extends Error {}

/** The note's text with one line added after the last entry of "Spotlighted", and its indented lines. */
export function addLine(text, line) {
  const parts = splitLines(text)
  const secs = sections(parts.lines, parseNote(text).bodyLine - 1)
  if (!secs.spotlighted) throw new NoteFormError('The note has no "Spotlighted" section, so nothing was added.')
  const its = items(parts.lines, secs.spotlighted)
  if (its.length) parts.lines.splice(its[its.length - 1].end, 0, line)
  else insertIntoEmpty(parts.lines, secs.spotlighted, [line])
  return joinLines(parts)
}

/**
 * The note's text with the entry on line `index`, and the indented lines it
 * owns, moved to the head of "Removed", the date before it and who removed it
 * after (on the entry's first line).
 * @param {string} text
 * @param {number} index  0-based line of the entry, as readNoteText gave it
 * @param {{date: string, by: string}} o
 */
export function removeLine(text, index, { date, by }) {
  const parts = splitLines(text)
  const secs = sections(parts.lines, parseNote(text).bodyLine - 1)
  if (!secs.removed) throw new NoteFormError('The note has no "Removed" section, so nothing was moved.')
  const entry = items(parts.lines, secs.spotlighted).find((it) => it.index === index)
  if (!entry) throw new NoteFormError('That entry is not in the "Spotlighted" section.')
  const moved = `${entry.prefix}${date}${SEP}${entry.text}${SEP}removed by ${oneLine(by)}`
  const block = [moved, ...parts.lines.slice(index + 1, entry.end)]
  parts.lines.splice(index, entry.end - index)
  const after = sections(parts.lines, parseNote(joinLines(parts)).bodyLine - 1).removed
  const first = items(parts.lines, after)[0]
  if (first) parts.lines.splice(first.index, 0, ...block)
  else insertIntoEmpty(parts.lines, after, block)
  return joinLines(parts)
}
