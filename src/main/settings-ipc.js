// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The settings view's way to the main process (design section 4, "The
// settings take the place of both columns"): the settings in force, a change
// to one of them, and a folder chosen with the system's own dialog. A change
// takes effect when it is made: staying above other windows at once, starting
// at login at once, a setting that alters what is read by a reading at once,
// the appearance at once, and the notifications' switches at the next reading.
//
// The appearance is given to Electron's nativeTheme as its themeSource, when
// the handlers are set up and on every change: every window's page then
// takes the dark or the light values of its stylesheet by
// prefers-color-scheme, and "system" follows the machine as it changes. Every
// window is told, the Dashboard's included (design section 4, "The look").

import { app, BrowserWindow, dialog } from 'electron'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { APPEARANCES } from './settings-choices.js'
import { READ_SETTINGS } from './settings-store.js'
import { setStartAtLogin, startCommand } from './login-item.js'

/** Sets starting at login on this system. */
function startAtLogin(on) {
  setStartAtLogin(on, {
    platform: process.platform,
    setLoginItemSettings: (s) => app.setLoginItemSettings(s),
    autostartDir: join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart'),
    command: startCommand({ execPath: process.execPath, appImage: process.env.APPIMAGE, packaged: app.isPackaged, appPath: app.getAppPath() }),
  })
}

/** The appearance to give nativeTheme: the setting's, or the machine's where the file holds one it cannot take. */
const appearance = (settings) => (APPEARANCES.includes(settings?.appearance) ? settings.appearance : 'system')

/**
 * @param {Object} o
 * @param {Object} o.ipcMain                       Electron's ipcMain, given so that this can be tested with a fake
 * @param {{themeSource: string}} o.nativeTheme     Electron's nativeTheme, given likewise
 * @param {ReturnType<import('./settings-store.js').createSettingsStore>} o.store
 * @param {(settings: Object) => void} o.onChange  takes the settings in force after a change
 * @param {() => void} o.readAgain                 reads afresh
 * @param {() => BrowserWindow[]} o.windows         the main windows
 */
export function handleSettings({ ipcMain, nativeTheme, store, onChange, readAgain, windows }) {
  nativeTheme.themeSource = appearance(store.get())
  ipcMain.handle('settings:get', () => store.get())
  ipcMain.handle('settings:set', (_event, key, value) => {
    key = String(key)
    try {
      if (key === 'startAtLogin' && typeof value === 'boolean') startAtLogin(value)
      const settings = store.set(key, value)
      onChange(settings)
      if (key === 'appearance') nativeTheme.themeSource = appearance(settings)
      if (key === 'stayAbove') for (const w of windows()) w.setAlwaysOnTop(settings.stayAbove)
      if (READ_SETTINGS.has(key)) readAgain()
      return { settings }
    } catch (err) {
      return { settings: store.get(), error: err?.message ?? String(err) }
    }
  })
  ipcMain.handle('settings:chooseFolder', async (event, current) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = { properties: ['openDirectory', 'createDirectory'], ...(typeof current === 'string' && current ? { defaultPath: current } : {}) }
    const chosen = await dialog.showOpenDialog(win, options)
    return chosen.canceled ? null : (chosen.filePaths[0] ?? null)
  })
}
