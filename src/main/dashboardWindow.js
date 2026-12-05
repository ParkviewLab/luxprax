// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Dashboard's window (design section 8, amended 4 December 2026): a matter
// under "merges not yet released" for a ParkviewLab repository opens the
// Engineering Dashboard in a Luxprax window of its own, which selects and
// marks the repository's row. The Dashboard's means, from hazel-tracking: the
// address <dashboard>/#repo=<owner>/<name>; on first load with the fragment,
// and on every later change of it (hashchange, no reload), the page shows its
// Detail tab, scrolls the row into view and marks it.
//
// The window is made on first use with the address and the fragment, and
// hidden rather than closed, so that a later opening changes only the
// fragment in the page already loaded and is immediate. It is sandboxed, has
// no preload, has a session of its own whose every permission request is
// refused, and loads only the Dashboard's address from the settings: any other
// address it is asked to go to is handed to the system, and a redirect to
// another origin is stopped. Where the page
// cannot be loaded the opening fails and the window is let go, so that the
// next opening tries again; the caller then opens GitHub's comparison page.
//
// Electron is given, not imported, so that this can be tested with fakes.

import { DASHBOARD_ORGANISATION } from './readers/github-dashboard.js'

/** How long the first load of the Dashboard is allowed. */
export const DASHBOARD_LOAD_MS = 10000

const REPOSITORY = /^[\w.-]+\/[\w.-]+$/

/** Whether a repository, as owner/name, is one the Dashboard shows. */
export function isDashboardRepository(repository) {
  if (typeof repository !== 'string' || !REPOSITORY.test(repository)) return false
  return repository.split('/')[0].toLowerCase() === DASHBOARD_ORGANISATION.toLowerCase()
}

/** The Dashboard's address with the fragment that selects a repository's row, or null for an address that is not http(s). */
export function dashboardUrl(address, repository) {
  let url
  try {
    url = new URL(address)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol)) return null
  url.hash = `repo=${repository}`
  return url.href
}

/** An address without its fragment. */
function withoutHash(href) {
  const url = new URL(href)
  url.hash = ''
  return url.href.replace(/#$/, '')
}

/**
 * The script that brings a row forward in the page already loaded. Setting the
 * fragment the page already has fires no hashchange, so the same row is
 * brought back by setting "#" first.
 */
export function hashScript(hash) {
  const h = JSON.stringify(hash)
  return `(() => { const h = ${h}; if (location.hash === h) location.hash = '#'; location.hash = h })()`
}

/**
 * The opener of the Dashboard's window.
 * @param {Object} electron
 * @param {Function} electron.BrowserWindow
 * @param {{on: Function}} electron.app
 * @param {{openExternal: (url: string) => Promise<void>}} electron.shell
 * @param {Object} [options]
 * @param {Object} [options.window]     further options for the window (an icon on Linux)
 * @param {number} [options.loadMs]     how long the first load is allowed
 * @returns {{open: (url: string) => Promise<void>, isWindow: (win: Object) => boolean, destroy: () => void}}
 */
export function createDashboardOpener({ BrowserWindow, app, shell }, { window: windowOptions = {}, loadMs = DASHBOARD_LOAD_MS } = {}) {
  let win = null
  let loaded = null // the address the window loaded, without its fragment
  let loading = null // the first load, whilst it runs
  let quitting = false
  app.on('before-quit', () => {
    quitting = true
  })

  function letGo() {
    const w = win
    win = null
    loaded = null
    if (w && !w.isDestroyed()) w.destroy()
  }

  function make(origin) {
    const w = new BrowserWindow({
      width: 1280,
      height: 860,
      show: false,
      title: 'Engineering Dashboard',
      ...windowOptions,
      // A session of its own, kept between runs (the Dashboard's sign-in), so that
      // refusing permissions here leaves the main window's untouched.
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, partition: 'persist:luxprax-dashboard' },
    })
    // Without a handler Electron grants every request, camera and location included.
    w.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    w.webContents.session.setPermissionCheckHandler(() => false)
    const outside = (url) => {
      try {
        return new URL(url).origin !== origin
      } catch {
        return true
      }
    }
    const handOut = (url) => {
      if (/^https?:/i.test(url)) shell.openExternal(url)
    }
    w.webContents.setWindowOpenHandler(({ url }) => {
      handOut(url)
      return { action: 'deny' }
    })
    w.webContents.on('will-navigate', (e, url) => {
      const to = e.url ?? url
      if (!outside(to)) return
      e.preventDefault()
      handOut(to)
    })
    // A redirect by the server to another origin is stopped, not followed; a
    // load that it stops fails, and the caller then opens GitHub's page.
    w.webContents.on('will-redirect', (e, url) => {
      if (outside(e.url ?? url)) e.preventDefault()
    })
    w.webContents.on('render-process-gone', () => {
      if (win === w) letGo()
    })
    // Hidden rather than closed, so that the next opening is immediate.
    w.on('close', (e) => {
      if (quitting || win !== w) return
      e.preventDefault()
      w.hide()
    })
    w.on('closed', () => {
      if (win === w) {
        win = null
        loaded = null
      }
    })
    return w
  }

  async function load(url) {
    letGo()
    const base = withoutHash(url)
    const w = make(new URL(url).origin)
    win = w
    let status = 0
    w.webContents.on('did-navigate', (_e, _url, code) => {
      status = code
    })
    let timer
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer within ${loadMs / 1000} seconds`)), loadMs)
    })
    try {
      await Promise.race([w.loadURL(url), limit])
      if (status >= 400) throw new Error(`the Dashboard answered ${status}`)
    } catch (err) {
      if (win === w) letGo()
      throw err
    } finally {
      clearTimeout(timer)
    }
    loaded = base
  }

  function bringForward() {
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  /**
   * Opens the Dashboard at a repository's row: the address with its fragment,
   * as dashboardUrl gives it. Rejects where the Dashboard cannot be loaded.
   */
  async function open(url) {
    const hash = new URL(url).hash
    if (loading) await loading.catch(() => {})
    const current = win && !win.isDestroyed() ? withoutHash(win.webContents.getURL() || 'about:blank') : null
    if (!win || win.isDestroyed() || !loaded || loaded !== withoutHash(url) || current !== loaded) {
      loading = load(url)
      try {
        await loading
      } finally {
        loading = null
      }
    } else {
      await win.webContents.executeJavaScript(hashScript(hash))
    }
    bringForward()
  }

  return {
    open,
    /** Whether a window is the Dashboard's. */
    isWindow: (w) => w != null && w === win,
    /** Lets the window go, where the application is to quit with its last window. */
    destroy: letGo,
  }
}
