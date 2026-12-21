// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Reads the nine places. One reader's failure leaves the other eight shown
// (design section 2): a failed category keeps its last good reading, marked
// not current, or shows none if it has never been read.

import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { runEnvironment } from '../weeklyCheck.js'
import { CATEGORIES, isDue, localDate } from './matter.js'
import * as tangents from './tangents.js'
import * as inflight from './inflight.js'
import * as nearTermPlans from './nearTermPlans.js'
import * as proposals from './proposals.js'
import * as runbooks from './runbooks.js'
import * as pullRequests from './pullRequests.js'
import * as scheduledRuns from './scheduledRuns.js'
import * as issues from './issues.js'
import * as unreleased from './unreleased.js'

export const READERS = { tangents, inflight, nearTermPlans, proposals, runbooks, pullRequests, scheduledRuns, issues, unreleased }

/**
 * What readers may use from the world, so that tests can replace each.
 * @typedef {Object} Deps
 * @property {() => Date} now
 * @property {string} home
 * @property {Object} env
 * @property {(args: string[]) => Promise<string>} gh   runs gh, resolves stdout, rejects on failure
 * @property {typeof fetch} fetch
 */

/** @returns {Deps} */
export function realDeps() {
  return {
    now: () => new Date(),
    home: homedir(),
    env: process.env,
    gh: (args) => new Promise((resolve, reject) =>
      execFile('gh', args, { env: runEnvironment({ env: process.env, home: homedir() }), timeout: 30000, maxBuffer: 32 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(out)))),
    fetch: globalThis.fetch,
  }
}

/**
 * @typedef {Object} Row
 * @property {string} id
 * @property {string} label
 * @property {boolean} canBeDue
 * @property {import('./matter.js').Reading|null} reading
 * @property {number|null} due          null where the category cannot be due
 * @property {number|null} outstanding  null where never read
 * @property {boolean} notCurrent
 * @property {string|null} error
 */

/**
 * @param {Object} settings
 * @param {Deps} deps
 * @param {Object<string, import('./matter.js').Reading>} [last]  the last good readings
 * @returns {Promise<{rows: Row[], totalDue: number, last: Object}>}
 */
export async function readAll(settings, deps, last = {}) {
  const today = localDate(deps.now())
  const results = await Promise.allSettled(CATEGORIES.map((c) => READERS[c.id].read(settings, deps)))
  const nextLast = { ...last }
  const rows = CATEGORIES.map((c, i) => {
    const r = results[i]
    let reading, notCurrent, error = null
    if (r.status === 'fulfilled') {
      reading = r.value
      nextLast[c.id] = reading
      notCurrent = !!reading.notCurrent
    } else {
      error = String(r.reason?.message ?? r.reason)
      reading = last[c.id] ?? null
      notCurrent = true
    }
    const due = c.canBeDue && reading ? reading.matters.filter((m) => isDue(m, today)).length : null
    return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading, due, outstanding: reading ? reading.matters.length : null, notCurrent, error }
  })
  const totalDue = rows.reduce((n, r) => n + (r.due ?? 0), 0)
  return { rows, totalDue, last: nextLast }
}
