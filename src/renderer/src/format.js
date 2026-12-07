// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What the window says of a row and of a matter (design section 4), kept
// apart from the page so that it can be tested alone. Dates are the readers'
// 'YYYY-MM-DD' strings; `today` is the main process's local day.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const isDate = (v) => typeof v === 'string' && DATE.test(v)

/** '2026-11-22' as '22 Nov'. */
export function shortDate(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

/** Whole days from a to b, both 'YYYY-MM-DD'. */
export function daysBetween(a, b) {
  return Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 86400000)
}

function ymd(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return [y, m - 1, d]
}

/** The due figure of a row: a dash where the category cannot be due, '?' where never read. */
export function dueCell(row) {
  if (!row.canBeDue) return { text: '–', marked: false, muted: true }
  if (row.due == null) return { text: '?', marked: false, muted: true }
  return { text: String(row.due), marked: row.due > 0, muted: false }
}

/** The outstanding figure of a row: '?' where never read. */
export function outstandingCell(row) {
  if (row.outstanding == null) return { text: '?', muted: true }
  return { text: String(row.outstanding), muted: false }
}

/**
 * How old a gathered answer is, shortly enough to sit beside a row's name:
 * '<1 min old', '4 min old', '2 h old', '3 d old'. A time ahead of `now` (the
 * Dashboard's clock running ahead of this machine's) counts as nought; null
 * where the time is missing or cannot be read.
 * @param {string|null|undefined} gatheredAt  ISO time
 * @param {number} now                        milliseconds
 */
export function ageText(gatheredAt, now) {
  const at = gatheredAt ? Date.parse(gatheredAt) : NaN
  if (Number.isNaN(at)) return null
  const minutes = Math.floor(Math.max(0, now - at) / 60000)
  if (minutes < 1) return '<1 min old'
  if (minutes < 60) return `${minutes} min old`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours} h old`
  return `${Math.floor(hours / 24)} d old`
}

/**
 * The notes that sit beside a row's name, in the order in which they matter:
 * that the row is not current; that gh's figure is approximate; and the age of the Dashboard's answer (design section 2).
 * Where the column has no room the last are cut short first.
 * @param {Object} row
 * @param {number} [now]  milliseconds, against which the age is taken
 */
export function rowNotes(row, now = Date.now()) {
  const notes = []
  const reading = row.reading
  if (row.notCurrent) notes.push('not current')
  if (reading?.approximate) notes.push('approximate')
  if (reading?.source === 'dashboard') {
    const age = ageText(reading.gatheredAt, now)
    if (age) notes.push(age)
  }
  return notes
}

/**
 * The total due on the Everything heading; marked only above nought. Where a
 * category that can be due has never been read, the total is not known, and
 * says so rather than counting that category as nought.
 */
export function totalCell(totalDue, rows = []) {
  if (rows.some((r) => r.canBeDue && r.due == null)) return { text: '? due', marked: false }
  return { text: `${totalDue} due`, marked: totalDue > 0 }
}

/** 'due 22 Nov, 7 days ago', 'due 29 Nov, today', 'due 4 Dec, in 5 days'. */
export function dueText(due, today) {
  const n = daysBetween(due, today)
  const when = n === 0 ? 'today' : n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} ago` : `in ${-n} ${n === -1 ? 'day' : 'days'}`
  return `reassess on ${shortDate(due)}, ${when}`
}

/**
 * The earliest date a matter carries among its facts, taken as its age for
 * "oldest first"; null where it carries none. The readers' contract names no
 * common date for a matter's age, so this takes the earliest of whatever
 * dates each reader gives.
 */
export function ageDate(matter) {
  const dates = Object.values(matter.facts ?? {}).filter(isDate).sort()
  return dates[0] ?? null
}

/** Oldest first; matters with no date last, in the order the reader gave them. */
export function oldestFirst(matters) {
  return matters
    .map((m, i) => ({ m, i, age: ageDate(m) }))
    .sort((a, b) => (a.age === b.age ? a.i - b.i : a.age == null ? 1 : b.age == null ? -1 : a.age < b.age ? -1 : 1))
    .map(({ m }) => m)
}

/**
 * The matters of an opened row. For the kinds that can be due: those due,
 * most overdue first, and the rest (not due or undated), oldest first. For the
 * others: every outstanding matter, oldest first, as `rest`.
 */
export function openedMatters(row, today) {
  const matters = row.reading?.matters ?? []
  if (!row.canBeDue) return { due: [], rest: oldestFirst(matters) }
  const due = matters.filter((m) => m.due != null && m.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
  return { due, rest: oldestFirst(matters.filter((m) => !(m.due != null && m.due <= today))) }
}

/**
 * The in-flight ideas of an opened row as a tree by repository (design
 * section 4, amended 6 December 2026): one group for each repository that has
 * an idea, named by the repository's name alone, or by owner and name where
 * two accounts' repositories share a name; in alphabetical order ignoring
 * case; each with its count and its ideas in the order given. Ideas with no
 * repository form a last group, "No repository", whose key is null.
 * @param {Object[]} matters  the row's matters, in the order they are shown
 * @returns {{ key: string|null, name: string, count: number, matters: Object[] }[]}
 */
export function ideasByRepository(matters) {
  const byKey = new Map()
  for (const m of matters) {
    const repository = m.facts?.repository ? String(m.facts.repository) : null
    if (!byKey.has(repository)) byKey.set(repository, [])
    byKey.get(repository).push(m)
  }
  const bare = (key) => key.split('/').pop()
  const shared = new Map()
  for (const key of byKey.keys()) if (key != null) shared.set(bare(key), (shared.get(bare(key)) ?? 0) + 1)
  const groups = []
  for (const [key, ms] of byKey) {
    if (key == null) continue
    groups.push({ key, name: shared.get(bare(key)) > 1 ? key : bare(key), count: ms.length, matters: ms })
  }
  const lower = (s) => s.toLowerCase()
  groups.sort((a, b) => (lower(a.name) < lower(b.name) ? -1 : lower(a.name) > lower(b.name) ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  if (byKey.has(null)) groups.push({ key: null, name: 'No repository', count: byKey.get(null).length, matters: byKey.get(null) })
  return groups
}

/** A fact's name as words: 'gatheredAt' as 'gathered at'. */
export function words(key) {
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
}

/**
 * The line of facts beneath a matter's title: its facts other than the
 * project (shown as a label block) and any named in `leaveOut`, dates made
 * short, then its due date.
 */
export function factLine(matter, today, leaveOut = []) {
  const parts = []
  for (const [key, value] of Object.entries(matter.facts ?? {})) {
    if (key === 'project' || leaveOut.includes(key) || value == null || value === '') continue
    parts.push(`${words(key)} ${isDate(value) ? shortDate(value) : value}`)
  }
  if (matter.due) parts.push(dueText(matter.due, today))
  return parts.join('  ·  ')
}

/** The project a matter belongs to, or null. */
export const projectOf = (matter) => matter.facts?.project || null

/** A project to prefill when the matter is spotlighted: the matter's own, or its repository's name; '' where neither is known. */
export function projectFor(m) {
  const f = m.facts ?? {}
  if (f.project) return String(f.project)
  const repo = f.repository ?? (m.category === 'pullRequests' || m.category === 'issues' ? String(m.id).split('#')[0] : null)
  return repo ? String(repo).split('/').pop() : ''
}

/**
 * The state of a tangent, a proposal or a plan in its kind's own terms: the
 * value its home records (a tangent's or proposal's `status`, a Library plan's
 * `status`, a plan file's status line), given as it is written there.
 */
export const stateText = (matter) => matter.facts?.status || 'not recorded'

/** Why a matter waits, as recorded where it lives. */
export const whyText = (why) => why || 'not recorded'

/** Where a matter lives, shortly: a URL without its scheme, a path from home. */
export function whereText(where, home) {
  if (!where) return ''
  if (where.url) return where.url.replace(/^https?:\/\//, '')
  if (!where.path) return ''
  let path = where.path
  if (home && (path === home || path.startsWith(home + '/'))) path = '~' + path.slice(home.length)
  if (where.heading) return `${path} › ${where.heading}`
  if (where.line) return `${path}:${where.line}`
  return path
}

/** The figure on an opened category's heading. */
export function openedHeadingCell(row) {
  if (row.canBeDue && row.due != null) return { text: `${row.due} due`, marked: row.due > 0 }
  return { text: row.outstanding == null ? '?' : String(row.outstanding), marked: false }
}
