// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Engineering Dashboard client, and the rule shared by the three GitHub
// readers (pull requests, issues, merges not yet released) for choosing
// between the Dashboard and gh.
//
// The rule (design section 2, "Particulars"; requirement 3): the Dashboard is
// asked first for the ParkviewLab organisation, whose scope is that
// organisation alone; every other account in settings.githubAccounts (the
// owner's own) is always read through gh. When the Dashboard cannot be
// reached, or answers anything but 200 (503 being its answer when the gather
// itself failed), gh reads ParkviewLab as well and the reading says
// source 'gh'. A fact the Dashboard answers as not_gathered makes the reading
// notCurrent and adds no matters; it is never read as nought, and it does not
// send the reader to gh, since the Dashboard did answer.
//
// The form of an answer is the Dashboard's own authority, docs/endpoints.md in
// ParkviewLab/hazel-tracking (hazel-tracking 0.2.0): every fact is
// {"state": "gathered", "value": …}, {"state": "not_gathered"}, or null where
// it does not apply; every answer carries gathered_at; 200 for any answer, a
// partial one included, and 503 only where the gather failed. A request is
// allowed 20 seconds, since a fresh gather of /api/v1/repositories may take 15.
// The Dashboard is reached only through deps.fetch.

/** The organisation the Dashboard gathers, by the owner's ruling in that work. */
export const DASHBOARD_ORGANISATION = 'ParkviewLab'

/** How long a request to the Dashboard is allowed. */
export const DASHBOARD_LIMIT_MS = 20000

/**
 * Asks the Dashboard for one endpoint.
 * @returns {Promise<{ok: true, body: Object} | {ok: false, problem: string}>}
 */
export async function askDashboard(settings, deps, path) {
  if (!settings.dashboardAddress) return { ok: false, problem: 'no address is set for the Dashboard' }
  let res
  try {
    res = await deps.fetch(new URL(path, settings.dashboardAddress).href, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(DASHBOARD_LIMIT_MS),
    })
  } catch (e) {
    const why = e?.name === 'TimeoutError' ? `no answer within ${DASHBOARD_LIMIT_MS / 1000} seconds` : String(e?.message ?? e)
    return { ok: false, problem: `the Dashboard could not be reached (${why})` }
  }
  if (res.status === 503) return { ok: false, problem: "the Dashboard's gather failed (503)" }
  if (res.status !== 200) return { ok: false, problem: `the Dashboard answered ${res.status}` }
  try {
    return { ok: true, body: await res.json() }
  } catch (e) {
    return { ok: false, problem: `the Dashboard's answer could not be read (${String(e?.message ?? e)})` }
  }
}

/**
 * One fact of a Dashboard answer.
 * @returns {{applies: boolean, gathered: boolean, value: any}}
 */
export function fact(f) {
  if (f == null) return { applies: false, gathered: false, value: null }
  if (f.state === 'gathered') return { applies: true, gathered: true, value: f.value }
  return { applies: true, gathered: false, value: null }
}

/** The page's words for the Dashboard's status tokens (docs/endpoints.md, "The tokens"). */
export const STATUS_WORDS = {
  draft: 'draft',
  conflicts: 'conflicts',
  checks_failing: 'checks failing',
  checks_running: 'checks running',
  behind_base: 'behind its base',
  ready_to_merge: 'ready to merge',
}

/** Whole days from an ISO time to now, or null where there is no time. */
export function ageDays(iso, now) {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now.getTime() - t) / 86400000))
}

/**
 * Reads one GitHub category: ParkviewLab from the Dashboard where it answers,
 * every other account (and ParkviewLab where the Dashboard does not answer)
 * through gh. Throws only when nothing at all could be read.
 *
 * @param {Object} settings
 * @param {Object} deps
 * @param {Object} how
 * @param {string} how.path  the Dashboard's endpoint
 * @param {(body: Object) => {matters: Object[], notCurrent?: boolean, problems?: string[]}} how.fromDashboard
 * @param {(account: string) => Promise<{matters: Object[], notCurrent?: boolean, problems?: string[], approximate?: boolean}>} how.fromGh
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function readGithub(settings, deps, { path, fromDashboard, fromGh }) {
  const accounts = settings.githubAccounts ?? []
  const isOrg = (a) => a.toLowerCase() === DASHBOARD_ORGANISATION.toLowerCase()
  const reading = { matters: [], notCurrent: false, source: 'gh', approximate: false, gatheredAt: null, problems: [] }
  let viaGh = accounts
  let anyRead = false

  if (accounts.some(isOrg)) {
    const dash = await askDashboard(settings, deps, path)
    if (dash.ok) {
      const part = fromDashboard(dash.body)
      reading.matters.push(...part.matters)
      reading.notCurrent ||= !!part.notCurrent
      reading.problems.push(...(part.problems ?? []))
      reading.source = 'dashboard'
      reading.gatheredAt = dash.body.gathered_at ?? null
      viaGh = accounts.filter((a) => !isOrg(a))
      anyRead = true
    } else {
      reading.problems.push(`${dash.problem}; ${DASHBOARD_ORGANISATION} read through gh`)
    }
  }

  const results = await Promise.allSettled(viaGh.map((a) => fromGh(a)))
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      reading.matters.push(...r.value.matters)
      reading.notCurrent ||= !!r.value.notCurrent
      reading.approximate ||= !!r.value.approximate
      reading.problems.push(...(r.value.problems ?? []))
      anyRead = true
    } else {
      reading.notCurrent = true
      reading.problems.push(`gh could not read ${viaGh[i]}: ${firstLine(r.reason)}`)
    }
  })

  if (!anyRead && (viaGh.length > 0 || accounts.length > 0)) throw new Error(reading.problems.join('; '))
  return reading
}

/**
 * One line of an error's message, for a problem stated to the owner: for a
 * failed command, gh's own first line of complaint rather than the command.
 */
export function firstLine(e) {
  const lines = String(e?.message ?? e).split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length > 1 && lines[0].startsWith('Command failed')) return lines[1]
  return lines[0] ?? 'unknown error'
}
