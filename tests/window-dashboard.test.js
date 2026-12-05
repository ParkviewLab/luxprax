// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { createDashboardOpener, dashboardUrl, hashScript, isDashboardRepository } from '../src/main/dashboardWindow.js'

const ADDRESS = 'http://trixie.local:35850'
const at = (repository) => dashboardUrl(ADDRESS, repository)

/** Electron's parts, faked: each window records what is asked of it. */
function fakeElectron({ fail = null, status = 200, hang = false } = {}) {
  const windows = []
  const external = []
  const appEvents = {}
  class BrowserWindow {
    constructor(options) {
      this.options = options
      this.calls = []
      this.events = {}
      this.destroyed = false
      this.url = ''
      const contentsEvents = {}
      this.contentsEvents = contentsEvents
      const self = this
      this.webContents = {
        session: {
          setPermissionRequestHandler: (fn) => (self.permissionRequest = fn),
          setPermissionCheckHandler: (fn) => (self.permissionCheck = fn),
        },
        on: (name, fn) => (contentsEvents[name] = fn),
        setWindowOpenHandler: (fn) => (self.openHandler = fn),
        getURL: () => self.url,
        executeJavaScript: async (script) => {
          self.calls.push(['script', script])
        },
      }
      windows.push(this)
    }
    on(name, fn) {
      this.events[name] = fn
    }
    loadURL(url) {
      this.calls.push(['load', url])
      if (hang) return new Promise(() => {})
      if (fail) return Promise.reject(new Error(fail))
      this.url = url
      this.contentsEvents['did-navigate']?.({}, url, status)
      return Promise.resolve()
    }
    isDestroyed() {
      return this.destroyed
    }
    destroy() {
      this.destroyed = true
      this.events.closed?.()
    }
    isMinimized() {
      return false
    }
    restore() {}
    show() {
      this.calls.push(['show'])
    }
    focus() {
      this.calls.push(['focus'])
    }
    hide() {
      this.calls.push(['hide'])
    }
    /** What a click on the window's close button does. */
    close() {
      let prevented = false
      this.events.close?.({ preventDefault: () => (prevented = true) })
      if (!prevented) this.destroy()
    }
  }
  return {
    windows,
    external,
    quit: () => appEvents['before-quit']?.(),
    electron: {
      BrowserWindow,
      app: { on: (name, fn) => (appEvents[name] = fn) },
      shell: { openExternal: async (u) => external.push(u) },
    },
  }
}

describe('the Dashboard’s address', () => {
  it('is the address with the fragment that selects the repository’s row', () => {
    expect(dashboardUrl(ADDRESS, 'ParkviewLab/luxprax')).toBe('http://trixie.local:35850/#repo=ParkviewLab/luxprax')
    expect(dashboardUrl(`${ADDRESS}/`, 'ParkviewLab/luxprax')).toBe('http://trixie.local:35850/#repo=ParkviewLab/luxprax')
  })
  it('is none for an address that is not http or https', () => {
    expect(dashboardUrl('file:///etc/passwd', 'ParkviewLab/x')).toBeNull()
    expect(dashboardUrl('not an address', 'ParkviewLab/x')).toBeNull()
  })
  it('is taken for ParkviewLab’s repositories alone', () => {
    expect(isDashboardRepository('ParkviewLab/luxprax')).toBe(true)
    expect(isDashboardRepository('parkviewlab/luxprax')).toBe(true)
    expect(isDashboardRepository('garycoding/Development-Lab')).toBe(false)
    expect(isDashboardRepository('ParkviewLab')).toBe(false)
    expect(isDashboardRepository("ParkviewLab/x';alert(1)//")).toBe(false)
  })
  it('brings the same row back by setting "#" first', () => {
    const script = hashScript('#repo=ParkviewLab/x')
    const location = { hash: '#repo=ParkviewLab/x' }
    const set = []
    const tracked = new Proxy(location, { set: (o, k, v) => (set.push(v), (o[k] = v), true) })
    new Function('location', script)(tracked)
    expect(set).toEqual(['#', '#repo=ParkviewLab/x'])
  })
  it('sets the fragment alone where the page has another', () => {
    const set = []
    const location = new Proxy({ hash: '#repo=ParkviewLab/y' }, { set: (o, k, v) => (set.push(v), (o[k] = v), true) })
    new Function('location', hashScript('#repo=ParkviewLab/x'))(location)
    expect(set).toEqual(['#repo=ParkviewLab/x'])
  })
})

describe('the Dashboard’s window', () => {
  it('is made on first use, sandboxed and hidden until loaded, then shown at the row', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    expect(f.windows).toHaveLength(1)
    const [w] = f.windows
    expect(w.options).toMatchObject({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
    expect(w.options.webPreferences.preload).toBeUndefined()
    expect(w.calls).toEqual([['load', 'http://trixie.local:35850/#repo=ParkviewLab/luxprax'], ['show'], ['focus']])
    expect(d.isWindow(w)).toBe(true)
  })
  it('changes only the fragment on a later opening, without loading again', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    await d.open(at('ParkviewLab/handbook'))
    expect(f.windows).toHaveLength(1)
    const calls = f.windows[0].calls.slice(3)
    expect(calls).toEqual([['script', hashScript('#repo=ParkviewLab/handbook')], ['show'], ['focus']])
  })
  it('is hidden, not closed, and found again by the next opening', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    w.close()
    expect(w.destroyed).toBe(false)
    expect(w.calls.at(-1)).toEqual(['hide'])
    await d.open(at('ParkviewLab/luxprax'))
    expect(f.windows).toHaveLength(1)
    expect(w.calls.filter(([c]) => c === 'load')).toHaveLength(1)
  })
  it('closes when the application quits', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    f.quit()
    f.windows[0].close()
    expect(f.windows[0].destroyed).toBe(true)
    expect(d.isWindow(f.windows[0])).toBe(false)
  })
  it('loads again where the Dashboard’s address has changed', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    await d.open(dashboardUrl('http://pacific.local:35850', 'ParkviewLab/luxprax'))
    expect(f.windows).toHaveLength(2)
    expect(f.windows[0].destroyed).toBe(true)
    expect(f.windows[1].calls[0]).toEqual(['load', 'http://pacific.local:35850/#repo=ParkviewLab/luxprax'])
  })
  it('fails, and lets the window go, where the Dashboard cannot be reached', async () => {
    const f = fakeElectron({ fail: 'ERR_CONNECTION_REFUSED (-102)' })
    const d = createDashboardOpener(f.electron)
    await expect(d.open(at('ParkviewLab/luxprax'))).rejects.toThrow('ERR_CONNECTION_REFUSED')
    expect(f.windows[0].destroyed).toBe(true)
    expect(f.windows[0].calls).not.toContainEqual(['show'])
    await expect(d.open(at('ParkviewLab/luxprax'))).rejects.toThrow()
    expect(f.windows).toHaveLength(2)
  })
  it('fails where the Dashboard answers with an error', async () => {
    const f = fakeElectron({ status: 502 })
    const d = createDashboardOpener(f.electron)
    await expect(d.open(at('ParkviewLab/luxprax'))).rejects.toThrow('502')
    expect(f.windows[0].destroyed).toBe(true)
  })
  it('fails where the first load takes longer than it is allowed', async () => {
    const f = fakeElectron({ hang: true })
    const d = createDashboardOpener(f.electron, { loadMs: 10 })
    await expect(d.open(at('ParkviewLab/luxprax'))).rejects.toThrow('no answer')
    expect(f.windows[0].destroyed).toBe(true)
  })
  it('makes one window for two openings asked at once', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await Promise.all([d.open(at('ParkviewLab/a')), d.open(at('ParkviewLab/b'))])
    expect(f.windows).toHaveLength(1)
    expect(f.windows[0].calls).toContainEqual(['script', hashScript('#repo=ParkviewLab/b')])
  })
  it('hands any other address to the system and opens no window of its own', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    expect(w.openHandler({ url: 'https://github.com/ParkviewLab/luxprax' })).toEqual({ action: 'deny' })
    let prevented = false
    w.contentsEvents['will-navigate']({ preventDefault: () => (prevented = true) }, 'https://github.com/ParkviewLab')
    expect(prevented).toBe(true)
    prevented = false
    w.contentsEvents['will-navigate']({ preventDefault: () => (prevented = true) }, 'http://trixie.local:35850/other')
    expect(prevented).toBe(false)
    expect(f.external).toEqual(['https://github.com/ParkviewLab/luxprax', 'https://github.com/ParkviewLab'])
  })
  it('refuses every permission request, in a session of its own', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    expect(w.options.webPreferences.partition).toMatch(/^persist:/)
    for (const permission of ['media', 'geolocation', 'notifications', 'clipboard-read']) {
      let granted = null
      w.permissionRequest({}, permission, (ok) => (granted = ok))
      expect(granted).toBe(false)
      expect(w.permissionCheck({}, permission)).toBe(false)
    }
  })
  it('stops a redirect to another origin, and follows one within its own', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    let prevented = false
    w.contentsEvents['will-redirect']({ preventDefault: () => (prevented = true), url: 'https://elsewhere.example/login' })
    expect(prevented).toBe(true)
    prevented = false
    w.contentsEvents['will-redirect']({ preventDefault: () => (prevented = true), url: 'http://trixie.local:35850/other' })
    expect(prevented).toBe(false)
    expect(f.external).toEqual([])
  })
})
