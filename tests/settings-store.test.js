// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, loadSettings } from '../src/main/settings.js'
import { createSettingsStore, READ_SETTINGS, readKey } from '../src/main/settings-store.js'
import { MACHINE } from '../src/renderer/src/settings-format.js'
import { DESKTOP_FILE, desktopEntry, setStartAtLogin, startCommand } from '../src/main/login-item.js'

let dir
let file
const defaults = () => defaultSettings({ env: {}, home: '/home/someone' })

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'luxprax-settings-'))
  file = join(dir, 'userData', 'settings.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('the settings, changed from the window', () => {
  it('has no address for the Dashboard after a fresh install, naming no machine', () => {
    expect(createSettingsStore(file, defaults()).get().dashboardAddress).toBe('')
  })

  it('has both kinds of notification off after a fresh install', () => {
    const s = createSettingsStore(file, defaults()).get()
    expect(s.notifyFallingDue).toBe(false)
    expect(s.notifyReportArriving).toBe(false)
    expect(existsSync(file)).toBe(false)
  })

  it('keeps every setting changed across a restart', () => {
    const changes = {
      repositoryFolders: ['/home/someone/dev/github/ParkviewLab'],
      library: '/home/someone/Library',
      runbooksRepository: 'Runbooks',
      githubAccounts: ['someone'],
      notifyFallingDue: true,
      notifyReportArriving: true,
      startAtLogin: true,
      dashboardAddress: 'http://localhost:35850',
      stayAbove: true,
      weeklyCheckModel: 'opus',
      weeklyCheckLimitMinutes: 30,
      appearance: 'dark',
    }
    const store = createSettingsStore(file, defaults())
    for (const [key, value] of Object.entries(changes)) store.set(key, value)
    // A restart: the store and the main process's loading, afresh from the file.
    expect(createSettingsStore(file, defaults()).get()).toEqual({ ...defaults(), ...changes })
    expect(loadSettings(file, defaults())).toEqual({ ...defaults(), ...changes })
  })

  it('ignores a plans folder kept by an earlier version, and no longer offers it', () => {
    mkdirSync(join(dir, 'userData'))
    writeFileSync(file, JSON.stringify({ plansFolder: '/home/someone/plans', stayAbove: true }))
    const store = createSettingsStore(file, defaults())
    expect(store.get().stayAbove).toBe(true)
    expect(() => store.set('plansFolder', '/elsewhere')).toThrow(/no setting/)
    expect(defaults()).not.toHaveProperty('plansFolder')
    expect(MACHINE.map((m) => m.key)).not.toContain('plansFolder')
    expect(READ_SETTINGS.has('plansFolder')).toBe(false)
  })

  it('follows the system’s appearance where the file holds none, and takes light, dark or system and nothing else', () => {
    mkdirSync(join(dir, 'userData'))
    writeFileSync(file, JSON.stringify({ stayAbove: true }))
    const store = createSettingsStore(file, defaults())
    expect(defaults().appearance).toBe('system')
    expect(store.get().appearance).toBe('system')
    for (const appearance of ['light', 'dark', 'system']) expect(store.set('appearance', appearance).appearance).toBe(appearance)
    for (const bad of ['Dark', 'auto', '', null, true]) expect(() => store.set('appearance', bad)).toThrow('This setting takes light, dark, system.')
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual({ stayAbove: true, appearance: 'system' })
  })

  it('writes only what was changed, so that an unchanged setting follows its first value', () => {
    createSettingsStore(file, defaults()).set('stayAbove', true)
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual({ stayAbove: true })
    const later = defaultSettings({ env: { PARKVIEWLAB_LIBRARY: '/elsewhere' }, home: '/home/someone' })
    expect(createSettingsStore(file, later).get().library).toBe('/elsewhere')
    expect(readdirSync(join(dir, 'userData'))).toEqual(['settings.json'])
  })

  it('returns the settings in force after a change', () => {
    const after = createSettingsStore(file, defaults()).set('notifyFallingDue', true)
    expect(after).toEqual({ ...defaults(), notifyFallingDue: true })
  })

  it('tidies text and lists', () => {
    const store = createSettingsStore(file, defaults())
    expect(store.set('githubAccounts', [' someone ', '', 'someone', 'ParkviewLab']).githubAccounts).toEqual(['someone', 'ParkviewLab'])
    expect(store.set('runbooksRepository', '  Development-Lab ').runbooksRepository).toBe('Development-Lab')
  })

  it('refuses an unknown setting and a value a setting cannot take, and keeps the file as it was', () => {
    const store = createSettingsStore(file, defaults())
    store.set('stayAbove', true)
    expect(() => store.set('readEveryMinutes', 1)).toThrow('There is no setting "readEveryMinutes".')
    expect(() => store.set('__proto__', {})).toThrow(/no setting/)
    expect(() => store.set('notifyFallingDue', 'yes')).toThrow('This setting takes on or off.')
    expect(() => store.set('library', '  ')).toThrow('This setting takes a folder.')
    expect(() => store.set('githubAccounts', [])).toThrow(/one account or more/)
    expect(() => store.set('dashboardAddress', 'dashboard.example')).toThrow(/http/)
    expect(() => store.set('weeklyCheckModel', 'gpt')).toThrow(/sonnet, opus, haiku/)
    expect(() => store.set('weeklyCheckLimitMinutes', 0)).toThrow(/whole minutes/)
    expect(() => store.set('weeklyCheckLimitMinutes', 2.5)).toThrow(/whole minutes/)
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual({ stayAbove: true })
  })

  it('starts afresh from the first values where the file cannot be read', () => {
    createSettingsStore(file, defaults()).set('stayAbove', true)
    rmSync(file)
    expect(createSettingsStore(file, defaults()).get()).toEqual(defaults())
  })
})

describe('starting at login', () => {
  it('writes a desktop entry to the autostart folder on Ubuntu, and removes it', () => {
    const autostartDir = join(dir, 'autostart')
    const command = ['/opt/Luxprax/luxprax']
    setStartAtLogin(true, { platform: 'linux', autostartDir, command })
    const entry = readFileSync(join(autostartDir, DESKTOP_FILE), 'utf-8')
    expect(entry).toContain('Exec="/opt/Luxprax/luxprax"')
    expect(entry.startsWith('[Desktop Entry]\n')).toBe(true)
    setStartAtLogin(false, { platform: 'linux', autostartDir, command })
    expect(existsSync(join(autostartDir, DESKTOP_FILE))).toBe(false)
    setStartAtLogin(false, { platform: 'linux', autostartDir, command })
  })

  it('sets the login item on macOS', () => {
    const calls = []
    setStartAtLogin(true, { platform: 'darwin', setLoginItemSettings: (s) => calls.push(s) })
    setStartAtLogin(false, { platform: 'darwin', setLoginItemSettings: (s) => calls.push(s) })
    expect(calls).toEqual([{ openAtLogin: true }, { openAtLogin: false }])
  })

  it('starts the AppImage where it runs from one, and the source with its folder', () => {
    expect(startCommand({ execPath: '/tmp/.mount/luxprax', appImage: '/home/a/Luxprax.AppImage', packaged: true, appPath: '/x' })).toEqual(['/home/a/Luxprax.AppImage'])
    expect(startCommand({ execPath: '/opt/Luxprax/luxprax', packaged: true, appPath: '/x' })).toEqual(['/opt/Luxprax/luxprax'])
    expect(startCommand({ execPath: '/n/electron', packaged: false, appPath: '/src/luxprax' })).toEqual(['/n/electron', '/src/luxprax'])
  })

  it('quotes each part of the command', () => {
    expect(desktopEntry(['/a b/lux"prax'])).toContain('Exec="/a b/lux\\"prax"')
  })
})

describe('the key of what is read', () => {
  it('changes with a setting that alters what is read, and with no other', () => {
    const base = { library: '/a', repositoryFolders: ['/r'], stayAbove: false }
    expect(readKey({ ...base, library: '/b' })).not.toBe(readKey(base))
    expect(readKey({ ...base, repositoryFolders: ['/r', '/s'] })).not.toBe(readKey(base))
    expect(readKey({ ...base, stayAbove: true })).toBe(readKey(base))
  })
})
