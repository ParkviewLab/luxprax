// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { createDashboardOpener, dashboardHome, dashboardUrl, handleDashboard, hashScript, isDashboardRepository, DASHBOARD_NOT_REACHED, DASHBOARD_NO_ADDRESS } from '../src/main/dashboardWindow.js'

const ADDRESS = 'http://dashboard.example:35850'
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
    expect(dashboardUrl(ADDRESS, 'ParkviewLab/luxprax')).toBe('http://dashboard.example:35850/#repo=ParkviewLab/luxprax')
    expect(dashboardUrl(`${ADDRESS}/`, 'ParkviewLab/luxprax')).toBe('http://dashboard.example:35850/#repo=ParkviewLab/luxprax')
  })
  it('is none for an address that is not http or https', () => {
    expect(dashboardUrl('file:///etc/passwd', 'ParkviewLab/x')).toBeNull()
    expect(dashboardUrl('not an address', 'ParkviewLab/x')).toBeNull()
    expect(dashboardHome('file:///etc/passwd')).toBeNull()
    expect(dashboardHome('')).toBeNull()
    expect(dashboardHome(undefined)).toBeNull()
  })
  it('is the bare address, with no fragment, for the bar’s control', () => {
    expect(dashboardHome(ADDRESS)).toBe('http://dashboard.example:35850/')
    expect(dashboardHome(`${ADDRESS}/#repo=ParkviewLab/x`)).toBe('http://dashboard.example:35850/')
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
    expect(w.calls).toEqual([['load', 'http://dashboard.example:35850/#repo=ParkviewLab/luxprax'], ['show'], ['focus']])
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
    await d.open(dashboardUrl('http://other.example:35850', 'ParkviewLab/luxprax'))
    expect(f.windows).toHaveLength(2)
    expect(f.windows[0].destroyed).toBe(true)
    expect(f.windows[1].calls[0]).toEqual(['load', 'http://other.example:35850/#repo=ParkviewLab/luxprax'])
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
    w.contentsEvents['will-navigate']({ preventDefault: () => (prevented = true) }, 'http://dashboard.example:35850/other')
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
    w.contentsEvents['will-redirect']({ preventDefault: () => (prevented = true), url: 'http://dashboard.example:35850/other' })
    expect(prevented).toBe(false)
    expect(f.external).toEqual([])
  })
})

describe('the Dashboard’s window shown from the bar', () => {
  const home = dashboardHome(ADDRESS)
  it('loads the bare address where the page is not loaded, and shows the window once it has loaded', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.show(home)
    expect(f.windows).toHaveLength(1)
    const [w] = f.windows
    expect(w.options).toMatchObject({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
    expect(w.calls).toEqual([['load', 'http://dashboard.example:35850/'], ['show'], ['focus']])
  })
  it('brings a loaded page forward as it is: no load, no script, the row an opening marked left marked', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    w.close()
    await d.show(home)
    expect(f.windows).toHaveLength(1)
    expect(w.calls.slice(3)).toEqual([['hide'], ['show'], ['focus']])
    expect(w.url).toBe('http://dashboard.example:35850/#repo=ParkviewLab/luxprax')
  })
  it('brings forward a page gone elsewhere within the Dashboard as it is, which an opening loads again', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    const [w] = f.windows
    w.url = 'http://dashboard.example:35850/other'
    await d.show(home)
    expect(w.calls.slice(3)).toEqual([['show'], ['focus']])
    await d.open(at('ParkviewLab/luxprax'))
    expect(f.windows.at(-1).calls[0]).toEqual(['load', 'http://dashboard.example:35850/#repo=ParkviewLab/luxprax'])
  })
  it('is the same window a later opening uses, which changes only the fragment', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.show(home)
    await d.open(at('ParkviewLab/luxprax'))
    expect(f.windows).toHaveLength(1)
    expect(f.windows[0].calls.slice(3)).toEqual([['script', hashScript('#repo=ParkviewLab/luxprax')], ['show'], ['focus']])
  })
  it('makes one window where it is asked whilst an opening loads', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await Promise.all([d.open(at('ParkviewLab/a')), d.show(home)])
    expect(f.windows).toHaveLength(1)
    expect(f.windows[0].calls.filter(([c]) => c === 'load')).toHaveLength(1)
    expect(f.windows[0].calls).not.toContainEqual(['script', expect.anything()])
  })
  it('loads again where the Dashboard’s address has changed', async () => {
    const f = fakeElectron()
    const d = createDashboardOpener(f.electron)
    await d.open(at('ParkviewLab/luxprax'))
    await d.show(dashboardHome('http://other.example:35850'))
    expect(f.windows).toHaveLength(2)
    expect(f.windows[0].destroyed).toBe(true)
    expect(f.windows[1].calls[0]).toEqual(['load', 'http://other.example:35850/'])
  })
  it('fails, and lets the window go, where the Dashboard cannot be reached, answers with an error or takes too long', async () => {
    for (const [options, loadMs, says] of [[{ fail: 'ERR_CONNECTION_REFUSED (-102)' }, undefined, 'ERR_CONNECTION_REFUSED'], [{ status: 502 }, undefined, '502'], [{ hang: true }, 10, 'no answer']]) {
      const f = fakeElectron(options)
      const d = createDashboardOpener(f.electron, loadMs ? { loadMs } : {})
      await expect(d.show(home)).rejects.toThrow(says)
      expect(f.windows[0].destroyed).toBe(true)
      expect(f.windows[0].calls).not.toContainEqual(['show'])
      expect(f.external).toEqual([])
    }
  })
})

describe('the window’s way to the Dashboard’s window', () => {
  function register({ address = ADDRESS, show = async () => {} } = {}) {
    const handlers = new Map()
    const shown = []
    handleDashboard({
      ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
      address: () => address,
      show: async (url) => {
        shown.push(url)
        return show(url)
      },
    })
    return { call: (...args) => handlers.get('dashboard:show')({}, ...args), shown }
  }
  it('shows the window at the settings’ address, taking nothing from the window', async () => {
    const h = register()
    expect(await h.call('http://elsewhere.example/')).toEqual({ opened: true, message: null })
    expect(h.shown).toEqual(['http://dashboard.example:35850/'])
  })
  it('says that the Dashboard could not be reached, and opens nothing else', async () => {
    const h = register({ show: async () => { throw new Error('the Dashboard answered 502') } })
    expect(await h.call()).toEqual({ opened: false, message: DASHBOARD_NOT_REACHED })
    expect(DASHBOARD_NOT_REACHED).toBe('The Dashboard could not be reached.')
  })
  it('says that no address is set, and shows nothing, where the settings hold none', async () => {
    for (const address of [null, '', 'file:///etc/passwd']) {
      const h = register({ address })
      expect(await h.call()).toEqual({ opened: false, message: DASHBOARD_NO_ADDRESS })
      expect(h.shown).toEqual([])
    }
  })
})
