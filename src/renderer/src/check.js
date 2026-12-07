// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What the bar shows of the weekly check (design section 4): the control
// "Run the check now" in each state of a run, which the button alone starts,
// what is said beside it, and the date of the newest report. Kept apart from
// the page so that it can be tested alone.
//
// Whilst a run is in progress the control is shown lit, as a pressed control
// is, and disabled, so that it cannot be pressed again; its radar sweeps for
// as long as the run lasts, the one exception to the icons moving only under
// the pointer, and stays still where reduced motion is asked for (theme.css).
// The words beside it say since when the check has run. It is shown so from
// the press, whilst Luxprax asks whether Claude Code is signed in, with the
// words "Check starting".
//
// Where the newest report was made more than seven days ago, or there is
// none, and no run is starting or running, the control glows amber, pulsing
// slowly, or steadily where reduced motion is asked for (the owner's ruling
// of 7 December 2026); its tooltip and accessible name say how long ago the
// last check was made, or that none has been, and invite a press.

import { isDate, shortDate } from './format.js'

/** The control's words, its tooltip and accessible name, when it can be pressed. */
export const RUN_TITLE = 'Run the check now'

/** How old the newest report may be, in milliseconds, before the control glows. */
export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000

/** What is said beside the control where Claude Code is not signed in, and its tooltip. */
export const SIGNED_OUT_SAID = 'Claude Code is not signed in. Run: claude auth login'
export const SIGNED_OUT_TITLE = 'Claude Code is not signed in, so the check could not run. Run claude auth login in a terminal, then press Run the check now again.'

/** An ISO time as the local 'HH:MM'. */
export function clock(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

/** When the newest report was made, in milliseconds: its `madeAt`, else its name's date at 00:00 local; null where neither reads. */
export function madeAtMs(last) {
  const t = Date.parse(last?.madeAt)
  if (Number.isFinite(t)) return t
  if (!isDate(last?.date)) return null
  const [y, m, d] = last.date.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/**
 * How long ago the last check was made, as the reading's `lastReport` and the
 * moment give it. `undefined` is not known (the reading has not been made, or
 * not that row of it): nothing is said and nothing glows; `null` is that no
 * check has been made, which glows.
 * @param {{path: string, date: string|null, madeAt?: string|null}|null|undefined} last
 * @param {Date|number} [now]
 * @returns {{known: false}|{known: true, none: true, overdue: true}|{known: true, none: false, ago: number, overdue: boolean}}
 */
export function lastCheckAge(last, now = new Date()) {
  if (last === undefined) return { known: false }
  if (last === null) return { known: true, none: true, overdue: true }
  const made = madeAtMs(last)
  if (made == null) return { known: false }
  const ago = Math.max(0, new Date(now).getTime() - made)
  return { known: true, none: false, ago, overdue: ago > STALE_AFTER_MS }
}

/** A length of time as "less than a minute", "5 minutes", "3 hours" or "9 days", the largest whole unit. */
export function agoWords(ms) {
  const unit = (n, name) => `${n} ${name}${n === 1 ? '' : 's'}`
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return 'less than a minute'
  if (minutes < 60) return unit(minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return unit(hours, 'hour')
  return unit(Math.floor(hours / 24), 'day')
}

/**
 * The control and the words beside it for a state of the run (weeklyCheck.js),
 * with the words' tooltip, which is the words themselves unless a longer
 * sentence is given, and whether the control glows.
 * @param {{state: string, since?: string, at?: string, reason?: string, limitMinutes?: number, on?: string}|null} s
 * @param {{path: string, date: string|null, madeAt?: string|null}|null|undefined} [last]  the reading's lastReport; undefined where not known
 * @param {Date|number} [now]
 * @returns {{disabled: boolean, running: boolean, glow: boolean, title: string, said: string, saidTitle: string}}
 */
export function checkControl(s, last, now = new Date()) {
  const c = control(s, lastCheckAge(last, now))
  return { ...c, saidTitle: c.saidTitle ?? c.said }
}

/** The words of the control's tooltip and accessible name where it can be pressed. */
function pressTitle(age) {
  if (!age.known) return RUN_TITLE
  if (age.none) return `${RUN_TITLE}. No check has been made; press to run the first.`
  return `${RUN_TITLE}. The last check was made ${agoWords(age.ago)} ago; press to run another.`
}

function control(s, age) {
  const ready = { disabled: false, running: false, glow: age.overdue === true, title: pressTitle(age) }
  switch (s?.state) {
    case 'starting':
      return { disabled: true, running: true, glow: false, title: 'The check is starting, and cannot be started again until it ends', said: 'Check starting' }
    case 'running': {
      const said = `Check running since ${clock(s.since)}`
      return { disabled: true, running: true, glow: false, title: `The check is running, since ${clock(s.since)}, and cannot be started again until it ends`, said }
    }
    case 'elsewhere': {
      const said = `A check is running on ${s.on}${clock(s.since) ? ` since ${clock(s.since)}` : ''}`
      return { ...ready, said, saidTitle: `${said}. Press Run the check now to ask again.` }
    }
    case 'finished':
      return { ...ready, said: `The check finished at ${clock(s.at)}` }
    case 'limit':
      return { ...ready, said: `The check was stopped at its limit of ${s.limitMinutes} minutes, at ${clock(s.at)}` }
    case 'signedOut':
      return { ...ready, said: SIGNED_OUT_SAID, saidTitle: SIGNED_OUT_TITLE }
    case 'unstartable':
      return { ...ready, said: `The check could not be started. ${s.reason ?? ''}`.trim() }
    case 'failed':
      return { ...ready, said: `The check ended with a failure at ${clock(s.at)}. ${s.reason ?? ''}`.trim() }
    default:
      return { ...ready, said: '' }
  }
}

/**
 * The bar's date of the newest report, which opens it; null where there is
 * no report, so that nothing is shown.
 * @param {{path: string, date: string|null, madeAt?: string|null}|null|undefined} last  the reading's lastReport
 * @returns {{text: string, title: string}|null}
 */
export function lastReportCell(last) {
  if (!last || !isDate(last.date)) return null
  const day = shortDate(last.date)
  return { text: `Last report ${day}`, title: `Open the last report, of ${day}` }
}
