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
import { findText } from './readers/files-markdown.js'
import { dashboardUrl, isDashboardRepository } from './dashboardWindow.js'

/** The least Scrinotia that answers scrinotia://open (design section 8). */
export const SCRINOTIA_LEAST = '0.27.0'

/** The least Scrinotia whose open link takes a text to find (design section 8, amended 4 December 2026). */
export const SCRINOTIA_FIND = '0.30.0'

/** Whether version a is at least version b, both 'X.Y.Z' (a pre-release suffix is ignored). */
export function versionAtLeast(a, b) {
  const parts = (v) => String(v ?? '').split(/[-+]/)[0].split('.').map((n) => Number.parseInt(n, 10) || 0)
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  }
  return true
}

/**
 * What the installed Scrinotia answers, from its version: `open`, the open
 * link; `find`, a text to find in it. A version that cannot be read (null) is
 * taken to answer both, as on Linux, where it is not read: an older Scrinotia
 * ignores a `find` it does not know and still opens at the heading or line.
 * @param {string|null} version
 * @returns {{open: boolean, find: boolean}}
 */
export function scrinotiaCan(version) {
  if (version == null) return { open: true, find: true }
  return { open: versionAtLeast(version, SCRINOTIA_LEAST), find: versionAtLeast(version, SCRINOTIA_FIND) }
}

/**
 * The link that asks Scrinotia to open a file, at a heading or a line, and with
 * a text to find, where given; always with reveal=1, so that the file is also
 * shown in Scrinotia's file tree (an older Scrinotia ignores it).
 */
export function scrinotiaLink(path, { heading = null, line = null, find = null } = {}) {
  const q = new URLSearchParams({ path })
  if (heading) q.set('heading', heading)
  if (line) q.set('line', String(line))
  if (find) q.set('find', find)
  q.set('reveal', '1')
  return `scrinotia://open?${q.toString()}`
}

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
 * The words to find where the matter is a place within a note (design section
 * 8, amended 4 December 2026): a runbook's item by its first sentence, which
 * its reader gives as `where.find` from the item's own Markdown; an in-flight
 * idea by its heading; null for a kind that opens a whole note.
 */
function findFor(matter) {
  const w = matter.where ?? {}
  if (w.kind !== 'file') return null
  if (matter.category === 'runbooks') return typeof w.find === 'string' && w.find ? w.find : null
  if (matter.category === 'inflight') return typeof w.heading === 'string' ? findText(w.heading) || null : null
  return null
}

/**
 * How a matter is opened.
 * @param {Object} matter     the matter as the main process last read it
 * @param {Object} ctx
 * @param {boolean} ctx.scrinotia     whether a Scrinotia of SCRINOTIA_LEAST or later is installed
 * @param {boolean} [ctx.find]        whether that Scrinotia takes a text to find (SCRINOTIA_FIND or later)
 * @param {string} [ctx.dashboard]    the Dashboard's address, from the settings
 * @returns {{how: 'scrinotia'|'file'|'browser'|'claude'|'dashboard', target: string, place?: Object, fallback?: string}|{how: 'none', reason: string}}
 *   scrinotia: hand `target` (a scrinotia:// link) to the system; `place` is the file it names
 *   file:      hand the file `target` to the system, which opens it with its program for Markdown
 *   browser:   hand the https address `target` to the system
 *   claude:    hand the claude:// link `target` to the system; `fallback` is said where that fails
 *   dashboard: open the Dashboard's address `target` in its own window; `fallback` is the https address opened where that fails
 */
export function howToOpen(matter, { scrinotia = false, find = false, dashboard = null } = {}) {
  const w = matter?.where ?? {}
  switch (matter?.category) {
    case 'tangents':
    case 'proposals':
    case 'nearTermPlans':
    case 'inflight':
    case 'runbooks':
    case 'scheduledRuns': {
      if (matter.category === 'scheduledRuns' && w.kind === 'run') return claudeRun(matter)
      const place = markdownPlace(matter)
      if (!place) return { how: 'none', reason: 'The reading gives no file for this matter.' }
      if (scrinotia) {
        const words = find ? findFor(matter) : null
        return { how: 'scrinotia', target: scrinotiaLink(place.path, words ? { ...place, find: words } : place), place }
      }
      return { how: 'file', target: place.path, place }
    }
    case 'pullRequests':
    case 'issues':
      return https(w.url)
    case 'unreleased': {
      // A ParkviewLab repository opens at its row in the Dashboard's window,
      // GitHub's comparison of the trunks being the fallback; any other at
      // that comparison (design section 8, amended 4 December 2026).
      const page = https(w.url)
      const repository = matter.facts?.repository ?? matter.id
      const target = dashboard && page.how === 'browser' && isDashboardRepository(repository) ? dashboardUrl(dashboard, repository) : null
      return target ? { how: 'dashboard', target, fallback: page.target } : page
    }
    default:
      return { how: 'none', reason: 'This kind of matter cannot be opened.' }
  }
}

function https(url) {
  const ok = typeof url === 'string' && /^https:\/\//i.test(url)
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
 * @param {(url: string) => Promise<void>} [sys.openDashboard]   opens the Dashboard's window at that address; rejects where it cannot
 * @returns {Promise<{opened: boolean, message: string|null}>}
 */
export async function openMatter(plan, sys) {
  if (plan.how === 'none') return { opened: false, message: plan.reason }
  if (plan.how === 'dashboard') {
    try {
      await sys.openDashboard(plan.target)
      return { opened: true, message: null }
    } catch {
      await sys.openExternal(plan.fallback)
      return { opened: true, message: "The Dashboard could not be reached; GitHub's comparison page was opened." }
    }
  }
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
