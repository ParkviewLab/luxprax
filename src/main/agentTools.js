// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The five tools of the server for agents (design section 6; requirement 12):
// counts, list_waiting, list_spotlighted, spotlight and search, and nothing
// else. No tool removes a Spotlighted entry, sets or moves a due date, starts the
// weekly check, or changes a matter in any way.
//
// Every answer is made from a reading taken at the moment of asking, by the
// same readers the window uses, and is put in the window's own order and words
// (the helpers of src/renderer/src/format.js), so that an agent sees the same
// lists the owner sees (the owner, 5 December 2026: "an agent needs to be able
// to see the same lists from Luxprax that the user sees"). Each matter carries
// where it lives in a form an agent can use directly, and the link that names
// it in the form `spotlight` accepts. An addition goes through the window's own
// path (spotlightNote.js addEntry: its atomic write and its refusals).
//
// No Electron here: what the tools use from the application is given to
// registerTools, so that they can be tested alone.

import { z } from 'zod'
import { CATEGORIES } from './readers/matter.js'
import { notePath, headLink, matchEntries, linkFor } from './spotlight.js'
import { spotlightState, addEntry } from './spotlightNote.js'
import { search, MIN_LENGTH } from './search.js'
import { rowNotes, openedMatters, stateText, projectFor, words } from '../renderer/src/format.js'

/**
 * What the tools use from the application.
 * @typedef {Object} ToolDeps
 * @property {() => Promise<{rows: Object[], totalDue: number}|null>} read  a reading begun now, never one already running
 * @property {() => {library: string}} settings   the settings in force
 * @property {string} home
 * @property {() => string} today                 'YYYY-MM-DD', local
 * @property {() => number} [now]                 milliseconds, for the age of the Dashboard's answers
 * @property {() => void} [afterSpotlight]        called after an entry has been added, so that the window shows it
 */

const IDS = CATEGORIES.map((c) => c.id)

/** What the window says of an entry's state (src/renderer/src/spotlight.js), in words an agent can read alone. */
const ENTRY_STATE = {
  outstanding: 'outstanding',
  gone: 'no longer outstanding',
  notCurrent: 'not current: a category that could hold its matter was not wholly read',
  asWritten: 'shown as written: its link names no kind of matter Luxprax reads',
}

const OFFSET_ALONE = 'offset is taken only with category: name one category, and ask again with offset set to the next_offset of its last answer.'

const NOT_READ = 'Luxprax has not yet finished a reading of the nine places, so nothing can be given. Try again in a minute.'

const READING_WANTED = 'A later page (offset above 0) is given only with reading: the reading that the answer for offset 0 gave. Ask again from offset 0, and give its reading with each later page.'

/** How many of the readings it has given list_waiting and search holds, for their later pages. */
export const KEPT_READINGS = 10

const TOO_SHORT = `Nothing was searched: a search needs at least ${MIN_LENGTH} characters, not counting spaces at either end. Give a longer query.`

const READING_GONE = `Luxprax no longer holds the reading of the first page: it keeps the last ${KEPT_READINGS} readings it has given, and has given more since, or has started again. Ask again from offset 0, and give the reading of that answer with each later page.`

// ---- the answers, as plain functions of a reading ----

/** A row's problems, as the window shows them above an opened row. */
function rowProblems(row) {
  const problems = [row.error && `Not read: ${row.error}`, ...(row.reading?.problems ?? [])].filter(Boolean)
  if (row.notCurrent && !problems.length) problems.push('Not current: part of this could not be read.')
  return problems
}

/**
 * The nine rows in the window's order, with the total due. A category that
 * cannot be due has no due figure; a figure never read is null, never nought;
 * and the total is null where a category that can be due has not been read.
 */
export function countsOf(result, now = Date.now()) {
  const rows = result.rows.map((row) => ({
    category: row.id,
    label: row.label,
    can_be_due: row.canBeDue,
    due: row.canBeDue ? row.due : null,
    outstanding: row.outstanding,
    notes: rowNotes(row, now),
    problems: rowProblems(row),
  }))
  const unknown = result.rows.some((r) => r.canBeDue && r.due == null)
  return {
    total_due: unknown ? null : result.totalDue,
    total_due_note: unknown ? 'Not known: a category whose matters can be due has not been read.' : null,
    rows,
  }
}

/** Where a matter lives, in a form an agent can use directly: an absolute path, with its line and heading, or an address. */
function whereOf(m) {
  const w = m.where ?? {}
  if (w.url) return { url: w.url }
  if (w.kind === 'book') return { path: m.facts?.note ?? w.path, book_folder: w.path }
  const out = { path: w.path ?? null }
  if (w.line != null) out.line = w.line
  if (w.heading) out.heading = w.heading
  return out
}

/** The further facts the window shows of a matter, by the names it shows them under; the project and a due kind's state are given apart. */
function factsOf(m, row) {
  const out = {}
  for (const [key, value] of Object.entries(m.facts ?? {})) {
    if (key === 'project' || key === 'note' || (row.canBeDue && key === 'status') || value == null || value === '') continue
    out[words(key)] = value
  }
  return out
}

/** One matter, as an opened row shows it, with the link that names it. */
function matterOf(m, row, today, ctx) {
  const isDue = m.due != null && m.due <= today
  return {
    what: m.what,
    project: projectFor(m) || null,
    why: m.why ?? null,
    due: m.due ?? null,
    is_due: row.canBeDue ? isDue : false,
    state: row.canBeDue ? stateText(m) : null,
    facts: factsOf(m, row),
    where: whereOf(m),
    link: linkFor(m, ctx),
  }
}

/** Whether a matter is of the project or repository named: its project, its repository (owner/name), or that repository's name. */
export function ofProject(m, name) {
  const want = String(name).trim().toLowerCase()
  if (!want) return true
  const names = [projectFor(m), m.facts?.repository].filter(Boolean).map((s) => String(s).toLowerCase())
  return names.some((n) => n === want || n.split('/').pop() === want)
}

// The most of one category's matters a single answer of list_waiting carries,
// in characters of the matters' JSON as the tool serialises it (each matter by
// JSON.stringify with an indent of two, summed). Ground, the runs of the
// weekly check started by the button on 6 December 2026: an answer of 16.6 KB
// (the proposals, 20 matters) reached a run whole, whilst one of 59.6 KB (the
// runbooks' open items, 41 matters) was saved by Claude Code to a file and only
// a preview given. 12,000 leaves room under the first for the category's
// other fields and for the indentation the answer's nesting adds to every line.
export const PAGE_BUDGET = 12000

/**
 * One page of a list: the items from `offset` on, in order, as many as fit in
 * the budget by `size`, and always at least one where any is left. `offset` is
 * the position of the page's first item; `next_offset` the position to ask for
 * next, or null where this page reaches the end. An offset at or beyond the end
 * gives no items and `next_offset` null.
 * @template T
 * @param {T[]} items
 * @param {number} offset
 * @param {(item: T) => number} size
 * @param {number} [budget]
 * @returns {{items: T[], offset: number, next_offset: number|null}}
 */
export function pageOf(items, offset, size, budget = PAGE_BUDGET) {
  const page = []
  let used = 0
  for (let i = offset; i < items.length; i++) {
    const n = size(items[i])
    if (page.length && used + n > budget) break
    page.push(items[i])
    used += n
  }
  const end = offset + page.length
  return { items: page, offset, next_offset: end < items.length ? end : null }
}

/** A matter's size as the tool serialises it, for the page's budget. */
const matterSize = (m) => JSON.stringify(m, null, 2).length

/**
 * The matters of one category or of all, in the order the window lists them:
 * for a kind that can be due, those due (most overdue first) and then the rest
 * (oldest first); for the others, all of them, oldest first. With a category,
 * the answer is one page from `offset` (pageOf, PAGE_BUDGET); without one, all
 * nine whole. `count` is the category's total after the filters either way.
 * @param {{category?: string, only_due?: boolean, project?: string, offset?: number}} args
 */
export function waitingOf(result, args, { today, ctx, budget = PAGE_BUDGET }) {
  const rows = result.rows.filter((r) => !args.category || r.id === args.category)
  return {
    categories: rows.map((row) => {
      const { due, rest } = openedMatters(row, today)
      let list = args.only_due ? due : [...due, ...rest]
      if (args.project) list = list.filter((m) => ofProject(m, args.project))
      const all = list.map((m) => matterOf(m, row, today, ctx))
      const page = args.category ? pageOf(all, args.offset ?? 0, matterSize, budget) : { items: all, offset: 0, next_offset: null }
      return {
        category: row.id,
        label: row.label,
        can_be_due: row.canBeDue,
        not_current: !!row.notCurrent,
        problems: rowProblems(row),
        count: list.length,
        offset: page.offset,
        next_offset: page.next_offset,
        matters: page.items,
      }
    }),
  }
}

/**
 * The matters the window's search shows for a query (search.js), grouped by
 * category in the window's order, each in list_waiting's form with its kind,
 * the reason it matched and the day it was raised; never its body. With a
 * category, that group alone, in one page from `offset` (pageOf, PAGE_BUDGET),
 * and given with a count of 0 where nothing in it matches; without one, every
 * group with a match, whole, and every category never read or whose reading
 * is not current, with a count of 0, its not-current mark and its problems,
 * as list_waiting gives it, so that a category not read, or searched only
 * from an old reading, is not taken for one in which nothing matched.
 * `total` is the matches in all categories.
 * @param {{query: string, category?: string, offset?: number}} args
 */
export function searchOf(result, args, { today, ctx, budget = PAGE_BUDGET }) {
  const found = search(result.rows, args.query)
  const empty = (c) => ({ id: c.id, label: c.label, matches: [] })
  let groups
  if (args.category) {
    const c = CATEGORIES.find((x) => x.id === args.category)
    groups = [found.groups.find((g) => g.id === c.id) ?? empty(c)]
  } else {
    const notCurrent = (c) => result.rows.some((r) => r.id === c.id && (r.reading == null || r.notCurrent))
    groups = CATEGORIES.map((c) => found.groups.find((g) => g.id === c.id) ?? (notCurrent(c) ? empty(c) : null)).filter(Boolean)
  }
  return {
    query: found.query,
    total: found.total,
    groups: groups.map((g) => {
      const row = result.rows.find((r) => r.id === g.id) ?? { id: g.id }
      const all = g.matches.map(({ matter, reason }) => ({
        ...matterOf(matter, row, today, ctx),
        kind: g.id,
        reason: reason.says,
        raised: matter.search?.raised ?? null,
      }))
      const page = args.category ? pageOf(all, args.offset ?? 0, matterSize, budget) : { items: all, offset: 0, next_offset: null }
      return {
        id: g.id,
        label: g.label,
        not_current: !!row.notCurrent,
        problems: rowProblems(row),
        count: all.length,
        offset: page.offset,
        next_offset: page.next_offset,
        matches: page.items,
      }
    }),
  }
}

/** The Spotlighted entries as the window shows them (by project, unnamed last), optionally of one project. */
export function spotlightedOf(path, result, ctx, project) {
  const state = spotlightState(path, result, ctx)
  const want = project ? String(project).trim().toLowerCase() : null
  const entries = []
  for (const g of state.groups) {
    if (want && (g.project ?? '').toLowerCase() !== want) continue
    for (const e of g.entries) {
      const row = e.matter ? result.rows.find((r) => r.id === e.matter.category) : null
      entries.push({
        title: e.title,
        link: e.link,
        project: e.project ?? null,
        why: e.why ?? null,
        added: e.added ?? null,
        by: e.by ?? null,
        state: ENTRY_STATE[e.state] ?? e.state,
        gone: e.state === 'gone',
        category: row ? row.label : null,
      })
    }
  }
  return { note: path, exists: state.exists, count: entries.length, entries, problems: state.problems }
}

/** A session's title made safe to stand in the "by" part of a line: on one line, with no separator and no double quote. */
export function sessionTitle(title) {
  return String(title ?? '').replace(/·/g, '-').replace(/"/g, "'").replace(/\s+/g, ' ').trim()
}

/**
 * Adds one entry for the matter a link names, through the window's own path.
 * Refuses, saying which: a link that names no outstanding matter (or whose
 * category could not be read just now, so that it cannot be told), and an
 * entry already in the list (addEntry's own refusal).
 * @returns {{ok: boolean, message: string}}
 */
export function spotlightIn(path, result, { link, project, why, session }, { today, ctx }) {
  const head = headLink(String(link ?? '').trim())
  if (!head) return { ok: false, message: 'That is not a link Luxprax can read. Give the link exactly as list_waiting gave it.' }
  const [found] = matchEntries([{ link: head.link }], result, ctx)
  if (found.state === 'notCurrent') {
    return { ok: false, message: `Nothing was added: whether ${head.link.raw} names an outstanding matter cannot be told, because a category that could hold it was not wholly read just now. Try again later.` }
  }
  if (found.state !== 'outstanding') return { ok: false, message: `Nothing was added: ${head.link.raw} names no outstanding matter. Give a link from list_waiting.` }
  const row = result.rows.find((r) => r.id === found.matter.category)
  const matter = row.reading.matters.find((m) => m.id === found.matter.id)
  const name = sessionTitle(session)
  if (!name) return { ok: false, message: "Nothing was added: give the title of the session adding it." }
  const named = String(project ?? '').trim() || projectFor(matter) || null
  const version = spotlightState(path, result, ctx).version
  const done = addEntry(path, { matter, project: named, why: String(why ?? ''), by: `an agent (session "${name}")`, date: today, version: version ?? '', ctx })
  if (!done.ok) return { ok: false, message: done.message }
  return { ok: true, message: `Spotlighted: ${matter.what}${named ? `, under the project ${named}` : ', with no project'}.` }
}

// ---- the tools ----

// Each reading list_waiting or search answers from is given a number, which the answer
// gives as `reading`, and the last KEPT_READINGS of them are held, so that a
// later page is given from the reading of its first page even where other
// calls have read again in between (the owner's ruling of 7 December 2026,
// after the watched run, in which a call for another category between two
// pages of proposals had the second refused). Kept here and not in
// registerTools, which the server calls afresh for each request.
const held = []
let numbered = 0
function numberOf(result) {
  const found = held.find((h) => h.result === result)
  if (found) return found.number
  held.push({ number: ++numbered, result })
  if (held.length > KEPT_READINGS) held.shift()
  return numbered
}
function heldReading(number) {
  return held.find((h) => h.number === number)?.result ?? null
}

function json(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] }
}

function refusal(message) {
  return { content: [{ type: 'text', text: message }], isError: true }
}

/** A tool body that reads first, and turns a failure into a plain refusal rather than a broken answer. */
function withReading(deps, body) {
  return async (args) => {
    try {
      const result = await deps.read()
      if (!result?.rows) return refusal(NOT_READ)
      const ctx = { library: deps.settings().library, home: deps.home }
      return await body(result, args ?? {}, ctx)
    } catch (err) {
      return refusal(`Luxprax could not answer: ${err?.message ?? err}`)
    }
  }
}

const categoryList = CATEGORIES.map((c) => `${c.id} ("${c.label}")`).join(', ')

/** The names of the tools, exactly five. */
export const TOOL_NAMES = ['counts', 'list_waiting', 'list_spotlighted', 'spotlight', 'search']

/**
 * Registers the five tools on an McpServer.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {ToolDeps} deps
 */
export function registerTools(server, deps) {
  const now = deps.now ?? Date.now
  const waiting = (result, args, ctx) => json({ reading: numberOf(result), ...waitingOf(result, args, { today: deps.today(), ctx }) })
  const listWaiting = withReading(deps, waiting)
  const searching = (result, args, ctx) => {
    const { query, total, groups } = searchOf(result, args, { today: deps.today(), ctx })
    return json({ query, reading: numberOf(result), total, groups })
  }
  const searchNow = withReading(deps, searching)
  // A later page (offset above 0) is given from the reading of its first
  // page, whose number the agent gives back, so that no matter is skipped or
  // given twice. Where that reading is no longer held, the page is refused
  // and the agent asks again from offset 0 (the owner's ruling of 7 December
  // 2026, "Yes, refuse it"). The search pages in the same way, from the same
  // held readings.
  const onHeldReading = (body) => async (args, extra) => {
    if (args.reading === undefined) return refusal(READING_WANTED)
    const result = heldReading(args.reading)
    if (!result?.rows) return refusal(READING_GONE)
    return withReading({ ...deps, read: async () => result }, body)(args, extra)
  }
  const listWaitingOn = onHeldReading(waiting)
  const searchOn = onHeldReading(searching)

  server.registerTool(
    'counts',
    {
      title: 'Counts of the nine rows',
      description:
        "The nine rows of Luxprax's window, in the window's order and with its labels: for each category, how many matters are due and how many are outstanding, " +
        'with the notes the window shows beside the row (for example "not current"), and the total due. A category whose matters cannot be due has no due figure (null). ' +
        'A figure never read is null, never nought; one that could not be read just now is the last one read, marked not current.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    withReading(deps, (result) => json(countsOf(result, now()))),
  )

  server.registerTool(
    'list_waiting',
    {
      title: 'The waiting matters',
      description:
        'The outstanding matters of one category, or of all, in the order the window lists them: for tangents, near-term plans and proposals, those due first (most overdue first) and then the rest (oldest first); for the other kinds, all of them, oldest first. ' +
        'Name one category: its answer comes in pages, each small enough to be read whole. Each category in an answer gives count (all its matters after the filters), offset (the position of the first matter in this answer) and next_offset (the position to ask for next, or null where this answer reaches the end). ' +
        'To have all of a category, call again with the same category and filters, offset set to next_offset and reading set to the reading of the first answer, and go on until next_offset is null; the first page (offset 0) is read afresh, and the later pages are given from that same reading, even where other calls have been made in between. Luxprax holds only its last ' + KEPT_READINGS + ' readings; where the first page\'s is no longer held, a later page is refused, and the category is asked for again from offset 0. Without a category the answer gives all nine whole, unpaged, and may be too large to be read whole. ' +
        'Each matter gives what it is; its project; why it waits; its reassessment date (due); for the three kinds that can be due, its state in its own kind\'s terms; the further facts the window shows; ' +
        'where it lives (the absolute path of its file with the line and heading; or, for a proposal or near-term plan, its description note and the book\'s folder; or the address of its pull request, issue, comparison of trunks, or run); and the link that names it, which is what the spotlight tool takes. ' +
        `The categories are ${categoryList}.`,
      inputSchema: {
        category: z.enum(IDS).optional().describe('One category, whose matters are then given in pages; left out, all nine are given whole, which may be too large to be read whole.'),
        offset: z.number().int().min(0).optional().describe('With category only: the position of the first matter to give, 0 for the first page; for the next page, the next_offset of the last answer. Ask until next_offset is null.'),
        reading: z.number().int().min(1).optional().describe('With an offset above 0: the reading that the answer for offset 0 gave. A later page is refused without it, or where that reading is no longer held.'),
        only_due: z.boolean().optional().describe('Only the matters that are due today or earlier. Only tangents, near-term plans and proposals can be due.'),
        project: z.string().optional().describe('Only the matters of this project or repository, given as its name ("luxprax") or as owner and name ("ParkviewLab/luxprax"); case is ignored.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, extra) => {
      if (args?.offset !== undefined && !args?.category) return refusal(OFFSET_ALONE)
      return (args?.offset > 0 ? listWaitingOn : listWaiting)(args, extra)
    },
  )

  server.registerTool(
    'list_spotlighted',
    {
      title: 'The Spotlighted list',
      description:
        'The entries of the Spotlighted list, as the window shows them: grouped by project in alphabetical order, the entries with no project last. ' +
        "Each gives its matter's link and title, the project, why it needs attention now, when and by whom it was added, and whether its matter is gone (no longer outstanding where it lives). " +
        'An entry stays in the list until a person removes it in the window.',
      inputSchema: {
        project: z.string().optional().describe('Only the entries of this project; case is ignored.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    withReading(deps, (result, args, ctx) => json(spotlightedOf(notePath(ctx.library), result, ctx, args.project))),
  )

  server.registerTool(
    'spotlight',
    {
      title: 'Spotlight a matter',
      description:
        'Adds one entry to the Spotlighted list, for a matter that bears on the work in hand now; it is not for drawing attention to your own work. ' +
        'Give the link exactly as list_waiting gave it, the reason it needs attention now, and the title of your session; the project may be left out, and is then taken from the matter where it can be. ' +
        'Refused, with the reason, where the link names no outstanding matter, or where the matter is already in the list. Nothing can be removed through this server: only a person removes an entry.',
      inputSchema: {
        link: z.string().describe('The link that names the matter, exactly as list_waiting gave it.'),
        why: z.string().describe('Why it needs attention now, in a few words.'),
        session: z.string().describe('The title of the session adding it.'),
        project: z.string().optional().describe('The project to list it under; left out, the matter\'s own project or repository is used where known.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    withReading(deps, (result, args, ctx) => {
      const done = spotlightIn(notePath(ctx.library), result, args, { today: deps.today(), ctx })
      if (!done.ok) return refusal(done.message)
      deps.afterSpotlight?.()
      return { content: [{ type: 'text', text: done.message }] }
    }),
  )
  server.registerTool(
    'search',
    {
      title: 'Search the waiting matters',
      description:
        'The waiting matters that match a query, as the search in Luxprax\'s window shows them for the same string: only the waiting matters of the nine categories are searched. ' +
        'The query is a literal string, case ignored, of at least ' + MIN_LENGTH + ' characters not counting spaces at either end; a shorter one is refused. ' +
        'A matter matches where the string is in its title, in where it comes from (such as its project or its repository), or in its own text; reason says which, in the words the window shows beside it (such as "in the title" or "mentioned in the text"). ' +
        'A pull request read through the Engineering Dashboard is matched on its title and its repository alone. ' +
        'The answer gives query (as searched, trimmed), total (the matches in all categories) and the categories with a match, in the window\'s order, each with its id, label and count. ' +
        'A category never read is given too, with a count of 0, not_current true and its problems ("Not read: ..."), as list_waiting gives it: its matters were not searched. ' +
        'So is a category with no match whose reading is not current, with a count of 0, not_current true and its problems: it was searched only as last read. ' +
        'Within a category the matches come newest first by the day each was raised, and those with no such day after them, in the order their home gives. ' +
        'Each match gives the matter exactly as list_waiting gives it (what it is, its project, why it waits, its date, its state, its facts, where it lives, and the link that names it, which is what the spotlight tool takes), with kind (its category\'s id), reason, and raised (the day it was raised, or null), and nothing more than these. ' +
        'Name one category to have its matches alone, in pages, as list_waiting gives them: each answer gives offset and next_offset, and reading; ask again with offset set to next_offset and reading set to the reading of the first answer until next_offset is null. Luxprax holds only its last ' + KEPT_READINGS + ' readings; where the first page\'s is no longer held, a later page is refused, and the search is asked for again from offset 0. ' +
        `The categories are ${categoryList}.`,
      inputSchema: {
        query: z.string().describe(`The string to search for, taken literally, case ignored; at least ${MIN_LENGTH} characters not counting spaces at either end.`),
        category: z.enum(IDS).optional().describe('One category, whose matches are then given in pages; left out, every category with a match is given whole.'),
        offset: z.number().int().min(0).optional().describe('With category only: the position of the first match to give, 0 for the first page; for the next page, the next_offset of the last answer. Ask until next_offset is null.'),
        reading: z.number().int().min(1).optional().describe('With an offset above 0: the reading that the answer for offset 0 gave. A later page is refused without it, or where that reading is no longer held.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, extra) => {
      if (String(args?.query ?? '').trim().length < MIN_LENGTH) return refusal(TOO_SHORT)
      if (args?.offset !== undefined && !args?.category) return refusal(OFFSET_ALONE)
      return (args?.offset > 0 ? searchOn : searchNow)(args, extra)
    },
  )
}
