// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What the bar shows of the weekly check (design section 4): the control
// "Run the check now" in each state of a run, started by the button or by
// the timetable, what is said beside it, and the date of the newest report.
// Kept apart from the page so that it can be tested alone.
//
// Whilst a run is in progress the control is shown lit, as a pressed control
// is, and disabled, so that it cannot be pressed again; its radar sweeps for
// as long as the run lasts, the one exception to the icons moving only under
// the pointer, and stays still where reduced motion is asked for (theme.css).
// The words beside it say since when the check has run. It is shown so from
// the press, whilst Luxprax asks whether Claude Code is signed in, with the
// words "Check starting".

import { isDate, shortDate } from './format.js'

/** The control's words, its tooltip and accessible name, when it can be pressed. */
export const RUN_TITLE = 'Run the check now'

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

/**
 * The control and the words beside it for a state of the run (weeklyCheck.js),
 * with the words' tooltip, which is the words themselves unless a longer
 * sentence is given.
 * @param {{state: string, since?: string, at?: string, reason?: string, limitMinutes?: number}|null} s
 * @returns {{disabled: boolean, running: boolean, title: string, said: string, saidTitle: string}}
 */
export function checkControl(s) {
  const c = control(s)
  return { ...c, saidTitle: c.saidTitle ?? c.said }
}

function control(s) {
  const ready = { disabled: false, running: false, title: RUN_TITLE }
  switch (s?.state) {
    case 'starting':
      return { disabled: true, running: true, title: 'The check is starting, and cannot be started again until it ends', said: 'Check starting' }
    case 'running': {
      const said = `Check running since ${clock(s.since)}`
      return { disabled: true, running: true, title: `The check is running, since ${clock(s.since)}, and cannot be started again until it ends`, said }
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
 * @param {{path: string, date: string|null, opened: boolean}|null|undefined} last  the reading's lastReport
 * @returns {{text: string, title: string}|null}
 */
export function lastReportCell(last) {
  if (!last || !isDate(last.date)) return null
  const day = shortDate(last.date)
  return { text: `Last report ${day}`, title: `Open the last report, of ${day}${last.opened ? '' : ' (not yet opened)'}` }
}
