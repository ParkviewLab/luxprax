// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Reports of scheduled runs (requirement 3, category 7; requirement 9 as
// altered on 29 November 2026; design section 2). Never due (requirement 6).
//
// Two kinds of matter, both outstanding until the owner has opened them:
//
// 1. A weekly check's report: one note in the Library's `Luxprax/Weekly
//    checks` (design section 7), outstanding unless its head says
//    `opened: true`, the property Luxprax is to write when the owner opens
//    it (design section 2), from 0.6.0; nothing writes it before then. A
//    report with no `opened` property, or no head, is outstanding. The
//    book does not exist until the weekly check, planned for release
//    0.6.0, makes it, and a missing book gives no matters.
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
//    `luxprax-weekly-check`, are left out, its reports being counted as
//    notes. The records are the app's private store and may change without
//    notice; where no record carries `lastFocusedAt` at all, the store is
//    taken to have changed, and runs are shown for fourteen days after they
//    finish (design section 2), with a line in `problems`. A record that is
//    not valid JSON is skipped and named.
//
// The facts: a report's date; a run's task, the day it finished and its
// closing summary, which design section 8 shows where the app's link
// fails. Neither records why it waits or what was last said of it.

import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { asDate } from './frontmatter.js'
import { localDate } from './matter.js'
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
  const reports = await readReports(settings.library, problems)
  const runs = await readRuns(deps, problems)
  return { matters: [...reports, ...runs], source: 'files', problems }
}

async function readReports(library, problems) {
  const folder = join(library, 'Luxprax', 'Weekly checks')
  const matters = []
  for (const name of await listNotes(folder, problems)) {
    const path = join(folder, name)
    const { data } = await readNote(path, problems)
    if (data.opened === true) continue
    const title = name.slice(0, -'.md'.length)
    matters.push({
      category: 'scheduledRuns',
      id: path,
      what: `Weekly check, ${title}`,
      where: { kind: 'file', path },
      why: null,
      due: null,
      facts: { kind: 'weekly check', date: asDate(title.slice(0, 10)), model: text(data.model) },
    })
  }
  return matters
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
        summary: text(record.turnWrapUp?.description) ?? text(record.postTurnSummary?.status_detail),
      },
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
