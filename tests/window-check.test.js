// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkControl, clock, lastReportCell, RUN_TITLE, SIGNED_OUT_SAID, SIGNED_OUT_TITLE } from '../src/renderer/src/check.js'

const read = (file) => readFileSync(join(__dirname, '..', file), 'utf-8')
const at = (h, m) => new Date(2026, 11, 6, h, m).toISOString()

describe('the control "Run the check now"', () => {
  it('can be pressed when no run is in progress, and says nothing', () => {
    expect(checkControl({ state: 'idle' })).toEqual({ disabled: false, running: false, title: RUN_TITLE, said: '', saidTitle: '' })
    expect(checkControl(null)).toEqual({ disabled: false, running: false, title: RUN_TITLE, said: '', saidTitle: '' })
    expect(RUN_TITLE).toBe('Run the check now')
  })

  it('whilst running is pressed and disabled, and says since when', () => {
    const c = checkControl({ state: 'running', since: at(18, 4), limitMinutes: 20 })
    expect(c).toMatchObject({ disabled: true, running: true, said: 'Check running since 18:04' })
    expect(c.title).toMatch(/running, since 18:04/)
  })

  it('from the press, before the run has started, is pressed and disabled, and says it is starting', () => {
    const c = checkControl({ state: 'starting', at: at(18, 4) })
    expect(c).toEqual({ disabled: true, running: true, title: 'The check is starting, and cannot be started again until it ends', said: 'Check starting', saidTitle: 'Check starting' })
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
    for (const [state, said] of ended) expect(checkControl(state)).toEqual({ disabled: false, running: false, title: RUN_TITLE, said, saidTitle: said })
  })

  it('where Claude Code is not signed in, says how to sign in, gives the longer sentence on pointing, and can be pressed again', () => {
    expect(checkControl({ state: 'signedOut', at: at(18, 0) })).toEqual({ disabled: false, running: false, title: RUN_TITLE, said: SIGNED_OUT_SAID, saidTitle: SIGNED_OUT_TITLE })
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
    expect(lastReportCell({ path: '/l/2026-11-27 (2).md', date: '2026-11-27', opened: false })).toEqual({
      text: 'Last report 27 Nov',
      title: 'Open the last report, of 27 Nov (not yet opened)',
    })
    expect(lastReportCell({ path: '/l/2026-11-20.md', date: '2026-11-20', opened: true }).title).toBe('Open the last report, of 20 Nov')
  })

  it('is not shown where there is no report', () => {
    expect(lastReportCell(null)).toBeNull()
    expect(lastReportCell(undefined)).toBeNull()
    expect(lastReportCell({ path: '/l/x.md', date: null, opened: false })).toBeNull()
  })
})
