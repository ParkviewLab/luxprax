// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The About window and the Open Source Licenses window, which lists the
// bundled packages from the generated legal/ bundle (`npm run legal`; see the
// handbook's electron-tooling.md, "License notices + in-app viewer"). Their
// pages are built in licencePages.js; nothing here reaches the network.

import { app, BrowserWindow, nativeTheme, shell } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import themeCss from '../renderer/src/theme.css?raw'
import michroma from '../renderer/src/fonts/michroma-latin.woff2?asset'
import pkg from '../../package.json'
import { aboutPage, licencesPage } from './licencePages.js'
import { ground } from './theme-values.js'

function fontBase64() {
  try {
    return readFileSync(michroma).toString('base64')
  } catch {
    return ''
  }
}

// Links open in the system's browser or application, never inside the app.
function lockDown(win) {
  const open = (url) => (url.startsWith('file:') ? shell.openPath(fileURLToPath(url)) : shell.openExternal(url))
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|file):/i.test(url)) open(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    e.preventDefault()
    if (/^(https?|file):/i.test(url)) open(url)
  })
}

const auxiliary = new Set()

/** Whether a window is the About or the licences window, not the main one. */
export function isAuxiliaryWindow(win) {
  return auxiliary.has(win)
}

/** Opens a window on a page, or brings forward the one already open. */
function openPage(current, options, html) {
  if (current && !current.isDestroyed()) {
    current.focus()
    return current
  }
  const win = new BrowserWindow({
    ...options,
    useContentSize: true,
    backgroundColor: ground(themeCss, nativeTheme.shouldUseDarkColors),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  auxiliary.add(win)
  win.on('closed', () => auxiliary.delete(win))
  win.setMenuBarVisibility(false)
  lockDown(win)
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  return win
}

let aboutWin = null
export function openAboutWindow() {
  aboutWin = openPage(
    aboutWin,
    { width: 460, height: 190, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, title: 'About Luxprax' },
    aboutPage({ version: app.getVersion(), description: pkg.description, themeCss, fontBase64: fontBase64() }),
  )
}

// The legal/ bundle: in development the repository root's legal/, in the
// packaged app resourcesPath/legal.
function legalDir() {
  return app.isPackaged ? join(process.resourcesPath, 'legal') : join(__dirname, '../../legal')
}

let licWin = null
export function openLicencesWindow() {
  const dir = legalDir()
  const listPath = join(dir, 'oss-licenses.json')
  const list = existsSync(listPath) ? JSON.parse(readFileSync(listPath, 'utf8')) : null
  licWin = openPage(
    licWin,
    { width: 760, height: 600, minWidth: 520, minHeight: 360, title: 'Open Source Licenses' },
    licencesPage({ list, href: (f) => pathToFileURL(join(dir, f)).href, themeCss, fontBase64: fontBase64() }),
  )
}
