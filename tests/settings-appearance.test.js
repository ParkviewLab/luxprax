// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings } from '../src/main/settings.js'
import { createSettingsStore } from '../src/main/settings-store.js'
import { handleSettings } from '../src/main/settings-ipc.js'

let dir
let file

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'luxprax-appearance-'))
  file = join(dir, 'userData', 'settings.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** The settings' handlers set up with Electron's parts faked: ipcMain keeps each handler, nativeTheme its themeSource. */
function setUp(stored) {
  if (stored) {
    mkdirSync(join(dir, 'userData'))
    writeFileSync(file, JSON.stringify(stored))
  }
  const handlers = {}
  const ipcMain = { handle: (channel, fn) => (handlers[channel] = fn) }
  const nativeTheme = { themeSource: 'unset' }
  const store = createSettingsStore(file, defaultSettings({ env: {}, home: '/home/someone' }))
  handleSettings({ ipcMain, nativeTheme, store, onChange: () => {}, readAgain: () => {}, windows: () => [] })
  return { nativeTheme, set: (key, value) => handlers['settings:set'](null, key, value) }
}

describe('the appearance', () => {
  it('is given to nativeTheme at start: the system’s where none is kept', () => {
    expect(setUp().nativeTheme.themeSource).toBe('system')
  })

  it('is given to nativeTheme at start as kept', () => {
    expect(setUp({ appearance: 'dark' }).nativeTheme.themeSource).toBe('dark')
  })

  it('follows the system where the file holds a value it cannot take', () => {
    expect(setUp({ appearance: 'purple' }).nativeTheme.themeSource).toBe('system')
  })

  it('is given to nativeTheme at once on every change, and not on a change refused', async () => {
    const { nativeTheme, set } = setUp()
    expect((await set('appearance', 'light')).settings.appearance).toBe('light')
    expect(nativeTheme.themeSource).toBe('light')
    await set('appearance', 'dark')
    expect(nativeTheme.themeSource).toBe('dark')
    expect((await set('appearance', 'sepia')).error).toMatch(/light, dark, system/)
    expect(nativeTheme.themeSource).toBe('dark')
    await set('appearance', 'system')
    expect(nativeTheme.themeSource).toBe('system')
  })
})
