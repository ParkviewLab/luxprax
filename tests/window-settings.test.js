// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { MACHINE, PREFERENCES, accountsText, fromHome, parseAccounts, parseMinutes } from '../src/renderer/src/settings-format.js'
import { defaultSettings } from '../src/main/settings.js'

describe('the settings view', () => {
  it('offers every setting, each once, in its two groups', () => {
    const offered = [...MACHINE, ...PREFERENCES].map((s) => s.key)
    expect(new Set(offered).size).toBe(offered.length)
    expect(offered.sort()).toEqual(Object.keys(defaultSettings({ env: {}, home: '/h' })).sort())
  })

  it('shows a path from home with a tilde', () => {
    expect(fromHome('/Users/a/dev/plans', '/Users/a')).toBe('~/dev/plans')
    expect(fromHome('/Users/ab/dev', '/Users/a')).toBe('/Users/ab/dev')
    expect(fromHome('/Users/a/dev', null)).toBe('/Users/a/dev')
  })

  it('reads the accounts by commas or spaces, and shows them by commas', () => {
    expect(parseAccounts(' garycoding, ParkviewLab ,, ')).toEqual(['garycoding', 'ParkviewLab'])
    expect(parseAccounts('a b')).toEqual(['a', 'b'])
    expect(accountsText(['garycoding', 'ParkviewLab'])).toBe('garycoding, ParkviewLab')
  })

  it('reads whole minutes and nothing else', () => {
    expect(parseMinutes(' 25 ')).toBe(25)
    expect(parseMinutes('2.5')).toBeNaN()
    expect(parseMinutes('')).toBeNaN()
  })
})
