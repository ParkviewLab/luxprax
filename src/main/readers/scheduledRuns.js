// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Reports of scheduled runs (requirement 3, category 7; requirement 9 as
// altered on 29 November 2026; design section 2). Never due (requirement 6).
//
// Since 7 December 2026 the row's matters are the runs of other scheduled
// tasks alone; the weekly check's reports are not matters (the owner's ruling
// of that day: the `opened` property is dropped), and are read only for the
// bar's date of the newest report and for how long ago it was made.
//
// 1. The weekly check's reports: the notes in the Library's `Luxprax/Weekly
//    checks` (design section 7) whose names are report names, `<date>.md`, a
//    later run of the same day being `<date> (2).md`, `<date> (3).md` and so
//    on. A missing book gives no report. The reading gives `lastReport`, the
//    newest report (newestReport), for the window's bar (design section 4), or
//    null where there is none: its path, the date in its name, and `madeAt`,
//    when it was made, the head's `date` and `time` (local) as an ISO time, or
//    the name's date at 00:00 local where `time` is missing or unreadable.
//
// 2. A run of any other scheduled task: one session in the Claude desktop
//    app's own records, `claude-code-sessions/<account>/<organisation>/
//    local_<id>.json` under the app's folder (`~/Library/Application
//    Support/Claude` on macOS, `~/.config/Claude` on Ubuntu; both are tried),
//    whose record carries `scheduledTaskId`. Design section 2: "a run looked
//    at after it finished counts as opened", read here as `lastFocusedAt`
//    later than the run's last activity (`lastActivityAt`, `lastTurnEdgeAt`).
//    An archived session (`isArchived: true`) counts as opened, archiving
//    being the owner's own act on it. Runs of the weekly check's own task,
//    `luxprax-weekly-check`, are left out, its reports being read as notes.
//    The records are the app's private store and may change without
//    notice; where no record carries `lastFocusedAt` at all, the store is
//    taken to have changed, and runs are shown for fourteen days after they
//    finish (design section 2), with a line in `problems`. A record that is
//    not valid JSON is skipped and named.
//
// The facts: a run's task, the day it finished and its closing summary, which
// design section 8 shows where the app's link fails. Neither records why it
// waits or what was last said of it.
//
// For the search (../search.js): the provenance is the task's name; the body
// is the report's text as the record holds it, which is the run's closing
// summary (the record does not hold the session's transcript); the day raised
// is the day the run finished.

import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { asDate } from './frontmatter.js'
import { localDate, provenance } from './matter.js'
import { listFolder, listNotes, readNote, text } from './library-files.js'

/** The scheduled task whose runs are the weekly check's reports, counted as notes. */
export const WEEKLY_CHECK_TASK = 'luxprax-weekly-check'

/** Days a run is shown after it finished, where the app no longer says whether it was opened. */
export const FALLBACK_DAYS = 14

/** Where the Claude desktop app keeps its records of sessions, on macOS and on Ubuntu. */
export function sessionStores(home) {
  return [
    join(home, 'Library', 'Application Support', 'Claude', 'claude-code-sessions'),
    join(home, '.config', 'Claude', 'claude-code-sessions'),
  ]
}

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) {
  const problems = []
  const lastReport = await readLastReport(settings.library, problems)
  const runs = await readRuns(deps, problems)
  return { matters: runs, source: 'files', problems, lastReport }
}

/**
 * A report's place in the order of reports, from its file name: its date and
 * its run number on that day, a name without a number being the first; null
 * for a name that is not a report's, `<date>.md` or `<date> (n).md` with a real calendar date.
 * @returns {{date: string, run: number}|null}
 */
export function reportOrder(name) {
  const m = /^(\d{4}-\d{2}-\d{2})(?: \((\d+)\))?\.md$/.exec(name)
  if (!m) return null
  // A real calendar date: 2026-13-45 and 2026-02-30 are not.
  const day = new Date(`${m[1]}T00:00:00Z`)
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== m[1]) return null
  return { date: m[1], run: m[2] ? Number(m[2]) : 1 }
}

/** The newest of reports given as {name, ...}: by date, then by run number; null where none has a date. */
export function newestReport(reports) {
  let best = null
  for (const r of reports) {
    const o = reportOrder(r.name)
    if (!o) continue
    if (!best || o.date > best.o.date || (o.date === best.o.date && o.run > best.o.run)) best = { r, o }
  }
  return best ? best.r : null
}

/**
 * The reports among those given as {name, ...}, newest first, in the order
 * newestReport takes the newest by (date, then run number): anything whose
 * name is not a report's is left out. Reports of one date and run number (a
 * name with `(1)` and one with no number) keep the order they were given in.
 */
export function reportsNewestFirst(reports) {
  return reports
    .map((r) => ({ r, o: reportOrder(r.name) }))
    .filter((x) => x.o)
    .sort((a, b) => (a.o.date === b.o.date ? b.o.run - a.o.run : a.o.date < b.o.date ? 1 : -1))
    .map((x) => x.r)
}

/** The moment a report was made, as an ISO time: the head's `date` and `time` (local), or the name's date at 00:00 local; null for a name that is not a report's. */
export function madeAt(name, data) {
  const order = reportOrder(name)
  if (!order) return null
  const time = typeof data?.time === 'string' ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(data.time.trim()) : null
  const day = (time ? asDate(data.date) : null) ?? order.date
  const [y, m, d] = day.split('-').map(Number)
  const at = new Date(y, m - 1, d, time ? Number(time[1]) : 0, time ? Number(time[2]) : 0)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}

async function readLastReport(library, problems) {
  const folder = join(library, 'Luxprax', 'Weekly checks')
  const newest = newestReport((await listNotes(folder, problems)).map((name) => ({ name })))
  if (!newest) return null
  const path = join(folder, newest.name)
  const { data } = await readNote(path, problems)
  return { path, date: reportOrder(newest.name).date, madeAt: madeAt(newest.name, data) }
}

async function readRuns(deps, problems) {
  const records = []
  for (const store of sessionStores(deps.home)) {
    for (const account of await subfolders(store)) {
      for (const org of await subfolders(account)) {
        const names = await taskNames(org)
        for (const e of await listFolder(org)) {
          if (!e.isFile() || !/^local_.*\.json$/.test(e.name)) continue
          const path = join(org, e.name)
          try {
            records.push({ record: JSON.parse(await readFile(path, 'utf-8')), names })
          } catch {
            problems.push(`A session record of the Claude app could not be read: ${path}`)
          }
        }
      }
    }
  }
  const appSaysOpened = records.some(({ record }) => 'lastFocusedAt' in record)
  if (records.length && !appSaysOpened) {
    problems.push(`The Claude app's records no longer say whether a run was opened; runs are shown for ${FALLBACK_DAYS} days after they finish`)
  }
  const since = deps.now().getTime() - FALLBACK_DAYS * 24 * 60 * 60 * 1000
  const found = []
  for (const { record, names } of records) {
    const task = text(record.scheduledTaskId)
    if (!task || task === WEEKLY_CHECK_TASK || typeof record.sessionId !== 'string') continue
    const finished = lastActivity(record)
    const outstanding = appSaysOpened ? !wasOpened(record, finished) : finished != null && finished >= since
    if (!outstanding) continue
    const name = names.get(task) ?? text(record.title) ?? task
    const day = finished != null ? localDate(new Date(finished)) : null
    const summary = text(record.turnWrapUp?.description) ?? text(record.postTurnSummary?.status_detail)
    found.push({ at: finished ?? 0, matter: {
      category: 'scheduledRuns',
      id: record.sessionId,
      what: day ? `${name} (run of ${day})` : name,
      where: { kind: 'run', url: `claude://claude.ai/epitaxy/${record.sessionId}` },
      why: null,
      due: null,
      facts: {
        kind: 'scheduled run',
        task,
        finished: day,
        summary,
      },
      search: { provenance: provenance({ value: name, says: `report of ${name}` }), body: summary, raised: day },
    } })
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.matter)
}

/** When the run last did anything, in milliseconds, or null where the record does not say. */
function lastActivity(r) {
  const times = [r.lastActivityAt, r.lastTurnEdgeAt, r.createdAt].filter((t) => typeof t === 'number')
  return times.length ? Math.max(...times) : null
}

function wasOpened(r, finished) {
  if (r.isArchived === true) return true
  return typeof r.lastFocusedAt === 'number' && finished != null && r.lastFocusedAt > finished
}

async function subfolders(path) {
  return (await listFolder(path)).filter((e) => e.isDirectory()).map((e) => join(path, e.name))
}

/** The tasks' display names, from the app's `scheduled-tasks.json` beside the records. */
async function taskNames(folder) {
  const names = new Map()
  try {
    const { scheduledTasks } = JSON.parse(await readFile(join(folder, 'scheduled-tasks.json'), 'utf-8'))
    for (const t of scheduledTasks ?? []) if (t?.id && t.displayName) names.set(t.id, String(t.displayName))
  } catch {}
  return names
}
