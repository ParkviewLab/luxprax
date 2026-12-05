// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The settings view's way to the main process (design section 4, "The
// settings take the place of both columns"): the settings in force, a change
// to one of them, and a folder chosen with the system's own dialog. A change
// takes effect when it is made: staying above other windows at once, starting
// at login at once, a setting that alters what is read by a reading at once,
// and the notifications' switches at the next reading.

import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { homedir } from 'node:os'
import { join } from 'node:path'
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

/**
 * @param {Object} o
 * @param {ReturnType<import('./settings-store.js').createSettingsStore>} o.store
 * @param {(settings: Object) => void} o.onChange  takes the settings in force after a change
 * @param {() => void} o.readAgain                 reads afresh
 * @param {() => BrowserWindow[]} o.windows         the main windows
 */
export function handleSettings({ store, onChange, readAgain, windows }) {
  ipcMain.handle('settings:get', () => store.get())
  ipcMain.handle('settings:set', (_event, key, value) => {
    key = String(key)
    try {
      if (key === 'startAtLogin' && typeof value === 'boolean') startAtLogin(value)
      const settings = store.set(key, value)
      onChange(settings)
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
