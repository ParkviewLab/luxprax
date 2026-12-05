// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Opening a matter in its right place (design section 8; requirement 14).
// howToOpen decides, from the matter as the main process last read it, which
// program is asked and with what; openMatter carries the decision out through
// the functions it is given, so that the decision can be tested without
// launching anything. The window names a matter only by its category and id;
// no path or address is ever taken from it.

import { dirname } from 'node:path'

/** The least Scrinotia that answers scrinotia://open (design section 8). */
export const SCRINOTIA_LEAST = '0.27.0'

/** Whether version a is at least version b, both 'X.Y.Z' (a pre-release suffix is ignored). */
export function versionAtLeast(a, b) {
  const parts = (v) => String(v ?? '').split(/[-+]/)[0].split('.').map((n) => Number.parseInt(n, 10) || 0)
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  }
  return true
}

/** The link that asks Scrinotia to open a file, at a heading or a line where one is given. */
export function scrinotiaLink(path, { heading = null, line = null } = {}) {
  const q = new URLSearchParams({ path })
  if (heading) q.set('heading', heading)
  if (line) q.set('line', String(line))
  return `scrinotia://open?${q.toString()}`
}

const DASHBOARD_ORGANISATION = 'parkviewlab'

/**
 * Where a matter of a Markdown kind lands: the file, with a heading or a line
 * where the matter is one of several in it; for a book, its description note.
 * @returns {{path: string, heading?: string, line?: number}|null}
 */
function markdownPlace(matter) {
  const w = matter.where ?? {}
  if (w.kind === 'book') {
    const note = matter.facts?.note
    return typeof note === 'string' && note ? { path: note } : null
  }
  if (w.kind !== 'file' || !w.path) return null
  const place = { path: w.path }
  // A runbook's item opens at its own line, not at the section's heading,
  // which Scrinotia would prefer if both were sent (design section 8, amended
  // 4 December 2026).
  if (w.heading && !(matter.category === 'runbooks' && w.line)) place.heading = w.heading
  if (w.line) place.line = w.line
  return place
}

/**
 * How a matter is opened.
 * @param {Object} matter     the matter as the main process last read it
 * @param {Object} ctx
 * @param {Object|null} ctx.reading   the category's reading (its `source` decides the unreleased rule)
 * @param {Object} ctx.settings       uses dashboardAddress
 * @param {boolean} ctx.scrinotia     whether a Scrinotia of SCRINOTIA_LEAST or later is installed
 * @returns {{how: 'scrinotia'|'file'|'browser'|'claude', target: string, place?: Object, fallback?: string}|{how: 'none', reason: string}}
 *   scrinotia: hand `target` (a scrinotia:// link) to the system; `place` is the file it names
 *   file:      hand the file `target` to the system, which opens it with its program for Markdown
 *   browser:   hand the https address `target` to the system
 *   claude:    hand the claude:// link `target` to the system; `fallback` is said where that fails
 */
export function howToOpen(matter, { reading = null, settings = {}, scrinotia = false } = {}) {
  const w = matter?.where ?? {}
  switch (matter?.category) {
    case 'tangents':
    case 'proposals':
    case 'plans':
    case 'inflight':
    case 'runbooks':
    case 'scheduledRuns': {
      if (matter.category === 'scheduledRuns' && w.kind === 'run') return claudeRun(matter)
      const place = markdownPlace(matter)
      if (!place) return { how: 'none', reason: 'The reading gives no file for this matter.' }
      if (scrinotia) return { how: 'scrinotia', target: scrinotiaLink(place.path, place), place }
      return { how: 'file', target: place.path, place }
    }
    case 'pullRequests':
    case 'issues':
      return https(w.url)
    case 'unreleased': {
      const repository = String(matter.facts?.repository ?? matter.id ?? '')
      const ofOrganisation = repository.toLowerCase().startsWith(`${DASHBOARD_ORGANISATION}/`)
      if (ofOrganisation && reading?.source === 'dashboard' && settings.dashboardAddress) {
        // The Dashboard opens at its overview (design section 8, amended 29 November 2026).
        return https(settings.dashboardAddress, { allowHttp: true })
      }
      return https(w.url)
    }
    default:
      return { how: 'none', reason: 'This kind of matter cannot be opened.' }
  }
}

function https(url, { allowHttp = false } = {}) {
  const ok = typeof url === 'string' && (/^https:\/\//i.test(url) || (allowHttp && /^http:\/\//i.test(url)))
  return ok ? { how: 'browser', target: url } : { how: 'none', reason: 'The reading gives no web address for this matter.' }
}

function claudeRun(matter) {
  const url = matter.where?.url
  if (typeof url !== 'string' || !url.startsWith('claude://')) return { how: 'none', reason: 'The reading gives no link to this run.' }
  const task = matter.facts?.task ? `From the scheduled task ${matter.facts.task}.` : null
  const summary = matter.facts?.summary ? String(matter.facts.summary) : 'The run left no summary.'
  return { how: 'claude', target: url, fallback: [task, summary].filter(Boolean).join(' ') }
}

/**
 * Carries out howToOpen's decision.
 * @param {ReturnType<typeof howToOpen>} plan
 * @param {Object} sys
 * @param {(url: string) => Promise<void>} sys.openExternal   hands a link to the system
 * @param {(path: string) => Promise<string>} sys.openPath    hands a file or folder to the system; resolves '' or an error
 * @param {(path: string) => boolean} sys.exists
 * @returns {Promise<{opened: boolean, message: string|null}>}
 */
export async function openMatter(plan, sys) {
  if (plan.how === 'none') return { opened: false, message: plan.reason }
  if (plan.how === 'browser') {
    await sys.openExternal(plan.target)
    return { opened: true, message: null }
  }
  if (plan.how === 'claude') {
    try {
      await sys.openExternal(plan.target)
      return { opened: true, message: null }
    } catch {
      return { opened: false, message: `The Claude app could not show the run. ${plan.fallback}` }
    }
  }
  // A Markdown matter: its place may have gone since it was read.
  const { path } = plan.place
  if (!sys.exists(path)) {
    const folder = dirname(path)
    if (sys.exists(folder)) {
      await sys.openPath(folder)
      return { opened: true, message: `Not found: ${path}. Its folder was opened.` }
    }
    return { opened: false, message: `Not found: ${path}, nor its folder.` }
  }
  if (plan.how === 'scrinotia') {
    await sys.openExternal(plan.target)
    return { opened: true, message: null }
  }
  const error = await sys.openPath(plan.target)
  return error ? { opened: false, message: error } : { opened: true, message: null }
}

/** The CFBundleShortVersionString of a macOS application's Info.plist in XML form, or null. */
export function plistVersion(text) {
  const m = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/.exec(String(text ?? ''))
  return m ? m[1].trim() : null
}
