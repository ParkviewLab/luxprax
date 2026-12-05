// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The main process: one window, and Luxprax running as one copy.

import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'
import appIcon from '../../build/icon.png?asset'

function createWindow() {
  const win = new BrowserWindow({
    width: 960,
    height: 640,
    title: 'Luxprax',
    backgroundColor: '#17181a',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
    // Linux takes the window icon from here; macOS and Windows from the package.
    ...(process.platform === 'linux' ? { icon: appIcon } : {}),
  })
  // No page may open windows of its own.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

function focusWindow(win) {
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

// Luxprax runs as one copy: a second launch brings the running copy's window
// forward and quits.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()
let windowsReady = false

app.on('second-instance', () => {
  if (!windowsReady) return
  focusWindow(BrowserWindow.getAllWindows()[0] ?? createWindow())
})

app.whenReady().then(() => {
  if (!gotLock) return
  // A packaged app carries its icon; running from source, the Dock shows it too.
  if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(appIcon)
  createWindow()
  windowsReady = true
  // macOS keeps the app running without windows; a click on its Dock icon
  // opens the window again.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
