// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The main process: one window, and Luxprax running as one copy. The nine
// places are read here, at start, when the window is brought forward and every
// fifteen minutes (reading.js), with the settings loaded from settings.json in
// the application's own folder for its data; each reading goes to the window
// over IPC through the preload. Nothing is written anywhere.
//
// For development only, and never in a packaged app:
//   LUXPRAX_FIXTURE=1          shows an invented reading (fixture.js) in place
//                              of the readers, so that rows with matters, and a
//                              category that failed, can be seen.
//   LUXPRAX_FIXTURE=<category> the same, with that category's row opened at
//                              start (a CATEGORIES id, e.g. tangents).

import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { homedir } from 'node:os'
import appIcon from '../../build/icon.png?asset'
import { readAll, realDeps } from './readers/index.js'
import { buildMenu } from './menu.js'
import { isAuxiliaryWindow } from './licences.js'
import { CATEGORIES, localDate } from './readers/matter.js'
import { defaultSettings, loadSettings } from './settings.js'
import { createReadings } from './reading.js'
import { fixtureReading } from './fixture.js'

// The window's least content size, at which no label runs onto a second line
// even when every row carries its notes (see theme.css).
const MIN_WIDTH = 1090
const MIN_HEIGHT = 480

const fixture = !app.isPackaged ? process.env.LUXPRAX_FIXTURE || null : null
const openAtStart = fixture && CATEGORIES.some((c) => c.id === fixture) ? fixture : null

let settings = null
let readings = null

/** What the window is given: the rows, and the day and home they are read against. */
function payload(result) {
  return result && { ...result, today: localDate(new Date()), home: homedir() }
}

function startReading() {
  const deps = realDeps()
  settings = loadSettings(join(app.getPath('userData'), 'settings.json'), defaultSettings({ env: deps.env, home: deps.home }))
  const read = fixture ? async () => fixtureReading(new Date()) : (last) => readAll(settings, deps, last)
  readings = createReadings({
    read,
    onReading: (result) => {
      for (const w of BrowserWindow.getAllWindows()) w.webContents.send('reading', payload(result))
    },
    onError: (err) => console.error('Luxprax: a reading failed:', err),
  })
  ipcMain.handle('reading:get', () => payload(readings.latest()))
  ipcMain.handle('reading:openAtStart', () => openAtStart)
  readings.start()
}

function createWindow() {
  const win = new BrowserWindow({
    width: MIN_WIDTH,
    height: 520,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    useContentSize: true,
    title: 'Luxprax',
    backgroundColor: '#bdd5d6', // the ground, --ground in theme.css
    alwaysOnTop: !!settings?.stayAbove,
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
  // Brought forward: read again (a read already running is joined).
  win.on('focus', () => readings?.readNow())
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
  focusWindow(BrowserWindow.getAllWindows().find((w) => !isAuxiliaryWindow(w)) ?? createWindow())
})

app.whenReady().then(() => {
  if (!gotLock) return
  // A packaged app carries its icon; running from source, the Dock shows it too.
  if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(appIcon)
  buildMenu()
  startReading()
  createWindow()
  windowsReady = true
  // macOS keeps the app running without windows; a click on its Dock icon
  // opens the window again (the About and licences windows aside).
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().some((w) => !isAuxiliaryWindow(w))) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => readings?.stop())
