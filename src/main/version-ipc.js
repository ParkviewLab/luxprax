// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's way to the application's own version, which the bar shows
// after the name (design section 4). The version is the application's, as
// Electron gives it in the main process; the window sends nothing.

/**
 * @param {Object} o
 * @param {{handle: Function}} o.ipcMain
 * @param {() => string} o.version   the application's version (app.getVersion)
 */
export function handleVersion({ ipcMain, version }) {
  ipcMain.handle('version:get', () => version())
}
