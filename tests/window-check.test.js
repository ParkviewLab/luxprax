// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { agoWords, checkControl, clock, lastCheckAge, lastReportCell, madeAtMs, RUN_TITLE, SIGNED_OUT_SAID, SIGNED_OUT_TITLE, STALE_AFTER_MS } from '../src/renderer/src/check.js'

const read = (file) => readFileSync(join(__dirname, '..', file), 'utf-8')
const at = (h, m) => new Date(2026, 11, 6, h, m).toISOString()

describe('the control "Run the check now"', () => {
  it('can be pressed when no run is in progress, and says nothing', () => {
    expect(checkControl({ state: 'idle' })).toEqual({ disabled: false, running: false, glow: false, title: RUN_TITLE, said: '', saidTitle: '' })
    expect(checkControl(null)).toEqual({ disabled: false, running: false, glow: false, title: RUN_TITLE, said: '', saidTitle: '' })
    expect(RUN_TITLE).toBe('Run the check now')
  })

  it('whilst running is pressed and disabled, and says since when', () => {
    const c = checkControl({ state: 'running', since: at(18, 4), limitMinutes: 20 })
    expect(c).toMatchObject({ disabled: true, running: true, said: 'Check running since 18:04' })
    expect(c.title).toMatch(/running, since 18:04/)
  })

  it('from the press, before the run has started, is pressed and disabled, and says it is starting', () => {
    const c = checkControl({ state: 'starting', at: at(18, 4) })
    expect(c).toEqual({ disabled: true, running: true, glow: false, title: 'The check is starting, and cannot be started again until it ends', said: 'Check starting', saidTitle: 'Check starting' })
  })

  it('whilst running is lit as a pressed control is, and its radar sweeps unless reduced motion is asked for', () => {
    const css = read('src/renderer/src/theme.css')
    const motion = css.indexOf('@media (prefers-reduced-motion: no-preference)')
    // No rule of the theme's own recolours a pressed icon control: it is lit by the rule for every pressed control.
    expect(css).not.toMatch(/\.icon-control\[aria-pressed='true'\]\s*\{/)
    expect(read('src/renderer/src/settings.css')).toMatch(/\.control\[aria-pressed='true'\][^{]*\{\s*background: var\(--ink\);\s*color: var\(--paper\);/)
    for (const part of ['sweep', 'ring', 'dot']) {
      const rule = `.icon-control[aria-pressed='true'] .${part} {\n    animation: icon-`
      expect(css.indexOf(rule)).toBeGreaterThan(motion)
    }
    expect(css.slice(0, motion)).not.toContain('animation:')
  })

  it('says how each run ended, and can be pressed again', () => {
    const ended = [
      [{ state: 'finished', since: at(18, 0), at: at(18, 12) }, 'The check finished at 18:12'],
      [{ state: 'limit', since: at(18, 0), at: at(18, 20), limitMinutes: 20 }, 'The check was stopped at its limit of 20 minutes, at 18:20'],
      [{ state: 'unstartable', at: at(18, 0), reason: 'Claude Code was not found.' }, 'The check could not be started. Claude Code was not found.'],
      [{ state: 'failed', since: at(18, 0), at: at(18, 1), reason: 'Claude Code ended with code 1.' }, 'The check ended with a failure at 18:01. Claude Code ended with code 1.'],
    ]
    for (const [state, said] of ended) expect(checkControl(state)).toEqual({ disabled: false, running: false, glow: false, title: RUN_TITLE, said, saidTitle: said })
  })

  it('where Claude Code is not signed in, says how to sign in, gives the longer sentence on pointing, and can be pressed again', () => {
    expect(checkControl({ state: 'signedOut', at: at(18, 0) })).toEqual({ disabled: false, running: false, glow: false, title: RUN_TITLE, said: SIGNED_OUT_SAID, saidTitle: SIGNED_OUT_TITLE })
    expect(SIGNED_OUT_SAID).toBe('Claude Code is not signed in. Run: claude auth login')
    expect(SIGNED_OUT_TITLE).toBe('Claude Code is not signed in, so the check could not run. Run claude auth login in a terminal, then press Run the check now again.')
    expect(checkControl({ state: 'running', since: at(18, 4) }).saidTitle).toBe('Check running since 18:04')
  })

  it('gives the words beside the control room for the signed-out sentence, cut short in a narrow window', () => {
    const rule = /#check-said \{[^}]*\}/.exec(read('src/renderer/src/theme.css'))[0]
    expect(rule).toContain('max-width: 44em;')
    expect(rule).toContain('text-overflow: ellipsis;')
    expect(read('src/renderer/src/main.js')).toContain("$('check-said').title = saidTitle")
  })

  it('gives local hours and minutes', () => {
    expect(clock(at(9, 5))).toBe('09:05')
    expect(clock('nonsense')).toBe('')
  })

  it('is enabled in the page, without the words of a release to come', () => {
    const html = read('src/renderer/index.html')
    const control = /<button[^>]*id="check-control"[^>]*>/.exec(html)[0]
    expect(control).not.toContain('aria-disabled')
    expect(control).toContain('title="Run the check now"')
    expect(control).toContain('aria-label="Run the check now"')
    expect(html).not.toContain('0.6.0')
    expect(html).toContain('class="icon radar"')
    // The dot is at the upper right, and the sweep rests opposite it, at the lower left.
    expect(html).toContain('<circle class="dot" cx="16" cy="8.5" r="2.1" />')
    expect(html).toContain('<path d="M12 12L5.64 18.36" />')
  })
})

describe('the date of the last report in the bar', () => {
  it('is the newest report\'s date, which opens it', () => {
    expect(lastReportCell({ path: '/l/2026-11-27 (2).md', date: '2026-11-27', madeAt: at(21, 0) })).toEqual({
      text: 'Last report 27 Nov',
      title: 'Open the last report, of 27 Nov',
    })
  })

  it('is not shown where there is no report', () => {
    expect(lastReportCell(null)).toBeNull()
    expect(lastReportCell(undefined)).toBeNull()
    expect(lastReportCell({ path: '/l/x.md', date: null, madeAt: null })).toBeNull()
  })
})

describe('the control where the last check is old, or there is none', () => {
  const NOW = new Date(2026, 11, 7, 12, 0)
  const made = (days, hours = 0) => ({ path: '/l/x.md', date: '2026-11-01', madeAt: new Date(NOW.getTime() - (days * 24 + hours) * 3600 * 1000).toISOString() })

  it('glows where the newest report was made more than seven days ago, and not at seven days or less', () => {
    expect(STALE_AFTER_MS).toBe(7 * 24 * 3600 * 1000)
    expect(checkControl({ state: 'idle' }, made(7, 1), NOW).glow).toBe(true)
    expect(checkControl({ state: 'idle' }, made(7), NOW).glow).toBe(false)
    expect(checkControl({ state: 'idle' }, made(0, 5), NOW).glow).toBe(false)
    expect(checkControl({ state: 'idle' }, made(30), NOW).glow).toBe(true)
  })

  it('glows where there is no report', () => {
    expect(checkControl({ state: 'idle' }, null, NOW).glow).toBe(true)
  })

  it('does not glow, nor say anything of an age, where the reading has not said (nothing is known)', () => {
    expect(checkControl({ state: 'idle' }, undefined, NOW)).toMatchObject({ glow: false, title: RUN_TITLE })
    expect(checkControl({ state: 'idle' }, { path: '/l/x.md', date: null, madeAt: null }, NOW)).toMatchObject({ glow: false, title: RUN_TITLE })
  })

  it('shows the lit, sweeping state and no glow whilst a run is starting or running', () => {
    for (const state of [{ state: 'starting', at: at(18, 0) }, { state: 'running', since: at(18, 0), limitMinutes: 20 }]) {
      expect(checkControl(state, null, NOW)).toMatchObject({ disabled: true, running: true, glow: false })
      expect(checkControl(state, made(30), NOW)).toMatchObject({ disabled: true, running: true, glow: false })
    }
  })

  it('glows again once a run has ended and the report is still old, or still wanting', () => {
    for (const state of ['finished', 'limit', 'failed', 'unstartable', 'signedOut', 'elsewhere']) {
      expect(checkControl({ state, at: at(18, 0), on: 'a-computer' }, null, NOW), state).toMatchObject({ disabled: false, running: false, glow: true })
    }
  })

  it('says in its tooltip and accessible name how long ago the last check was made, or that none has been, and invites a press', () => {
    expect(checkControl({ state: 'idle' }, made(9), NOW).title).toBe('Run the check now. The last check was made 9 days ago; press to run another.')
    expect(checkControl({ state: 'idle' }, made(1), NOW).title).toBe('Run the check now. The last check was made 1 day ago; press to run another.')
    expect(checkControl({ state: 'idle' }, made(0, 3), NOW).title).toBe('Run the check now. The last check was made 3 hours ago; press to run another.')
    expect(checkControl({ state: 'idle' }, null, NOW).title).toBe('Run the check now. No check has been made; press to run the first.')
  })

  it('measures from the name\'s date at 00:00 local where the report has no madeAt', () => {
    expect(madeAtMs({ path: 'x', date: '2026-11-27' })).toBe(new Date(2026, 10, 27).getTime())
    expect(madeAtMs({ path: 'x', date: '2026-11-27', madeAt: 'nonsense' })).toBe(new Date(2026, 10, 27).getTime())
    expect(madeAtMs({ path: 'x', date: null })).toBeNull()
    expect(lastCheckAge({ path: 'x', date: '2026-11-27' }, NOW)).toMatchObject({ known: true, none: false, overdue: true })
  })

  it('gives an age in the largest whole unit', () => {
    expect(agoWords(0)).toBe('less than a minute')
    expect(agoWords(59 * 1000)).toBe('less than a minute')
    expect(agoWords(60 * 1000)).toBe('1 minute')
    expect(agoWords(59 * 60 * 1000)).toBe('59 minutes')
    expect(agoWords(60 * 60 * 1000)).toBe('1 hour')
    expect(agoWords(23 * 3600 * 1000)).toBe('23 hours')
    expect(agoWords(24 * 3600 * 1000)).toBe('1 day')
    expect(agoWords(40 * 24 * 3600 * 1000)).toBe('40 days')
  })

  it('treats a report made in the future (a clock apart) as just made', () => {
    expect(lastCheckAge({ path: 'x', date: '2026-12-08', madeAt: new Date(NOW.getTime() + 3600 * 1000).toISOString() }, NOW)).toMatchObject({ ago: 0, overdue: false })
  })

  it('is evaluated in the page at every reading, every state of the run and every minute, from the reading\'s newest report', () => {
    const main = read('src/renderer/src/main.js')
    expect(main).toContain('checkControl(view.check, lastReport())')
    expect(main).toMatch(/function render\(\) \{\s*renderLastReport\(\)\s*renderCheck\(\)/)
    expect(main).toMatch(/function showCheck\(state\) \{\s*view\.check = state/)
    expect(main).toMatch(/setInterval\(\(\) => \{\s*renderCheck\(\)/)
  })

  it('glows by the amber from the theme\'s variable alone: steady, and pulsing only where reduced motion is not asked for', () => {
    const css = read('src/renderer/src/theme.css')
    const motion = css.indexOf('@media (prefers-reduced-motion: no-preference)')
    const steady = /\.control\[data-overdue='true'\]:not\(\[aria-pressed='true'\]\) \{\s*box-shadow: 0 0 9px 2px var\(--check-glow\);\s*\}/.exec(css)
    expect(steady).not.toBeNull()
    expect(steady.index).toBeLessThan(motion) // the steady glow is the base, with no movement
    const pulse = css.indexOf("  .control[data-overdue='true']:not([aria-pressed='true']) {\n    animation: check-glow")
    expect(pulse).toBeGreaterThan(motion)
    const keyframes = /@keyframes check-glow \{[\s\S]*?\n\}\n/.exec(css)[0]
    expect(keyframes).toContain('var(--check-glow)')
    expect(keyframes).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|transparent/i)
    expect(steady[0]).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|transparent/i)
  })

  it('is set on the control by an attribute the page removes whenever the glow does not apply', () => {
    const main = read('src/renderer/src/main.js')
    expect(main).toContain("control.dataset.overdue = 'true'")
    expect(main).toContain('delete control.dataset.overdue')
  })
})

describe('the control where a check is running on another computer', () => {
  it('says where and since when, can be pressed, and says how to ask again on pointing', () => {
    const c = checkControl({ state: 'elsewhere', on: 'workroom', since: at(18, 4) })
    expect(c).toMatchObject({ disabled: false, running: false, said: 'A check is running on workroom since 18:04' })
    expect(c.saidTitle).toBe('A check is running on workroom since 18:04. Press Run the check now to ask again.')
  })

  it('leaves out the time where it cannot be read', () => {
    expect(checkControl({ state: 'elsewhere', on: 'workroom', since: 'nonsense' }).said).toBe('A check is running on workroom')
  })
})
