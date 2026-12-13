// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The main process: one window, and Luxprax running as one copy. The nine
// places are read here, at start, when the window is brought forward and every
// ten minutes (reading.js; a read for being brought forward waits two
// minutes from the last), with the settings loaded from settings.json in
// the application's own folder for its data; each reading goes to the window
// over IPC through the preload. A matter is opened in its right place
// (opening.js) when the window asks by its category and id alone, looked up
// in the last reading; the Dashboard's window, for merges not yet released in
// a ParkviewLab repository and for the bar's control "Dashboard", is
// dashboardWindow.js's. A due date asked for in
// the window is the one thing written into a matter (dueing.js). The settings
// are changed from the window and written to that file (settings-ipc.js);
// each reading sets the figure in the menu bar (tray.js) and is compared with
// the last for what to announce (notify.js). The Library's Spotlighted note is
// read and written by the window's controls (spotlightIpc.js). The bar's
// search is made here over the last reading (search-ipc.js). The server for
// agents (agentServer.js) answers at http://127.0.0.1:35870/mcp from readings
// made at the moment of asking, and may add to the Spotlighted note through
// the window's own path. Luxprax's Claude Code plugin, which registers that
// server, is copied to the application's own folder at each start, and Help's
// Agent Set-up installs it by Claude Code's own commands on the person's
// click (agentSetup.js). The button "Run the check now" starts one run of
// Claude Code for the weekly check (weeklyCheck.js); nothing else starts one,
// Luxprax never running the check on a schedule. The run's state is held here
// and told to the window, and the run is stopped at its limit and when
// Luxprax quits. Luxprax marks a check in progress in the head of the
// Library's book note, so that another computer's Luxprax does not start a
// second (checkMarker.js), and removes the mark when the run ends; and after
// a run that finished it moves the weekly reports beyond the newest eight to
// the system's trash (reportsKept.js).
//
// For development only, and never in a packaged app:
//   LUXPRAX_FIXTURE=1          shows an invented reading (fixture.js) in place
//                              of the readers, so that rows with matters, and a
//                              category that failed, can be seen.
//   LUXPRAX_FIXTURE=<category> the same, with that category's row opened at
//                              start (a CATEGORIES id, e.g. tangents).

import { app, BrowserWindow, ipcMain, nativeTheme, powerMonitor, shell } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { execFile, spawn, spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { homedir, hostname } from 'node:os'
import appIcon from '../../build/icon.png?asset'
import themeCss from '../renderer/src/theme.css?raw'
import { readAll, realDeps } from './readers/index.js'
import { buildMenu } from './menu.js'
import { isAuxiliaryWindow } from './licences.js'
import { installAgentPlugin, isAgentSetupWindow, registerAgentIpc, runAgentSetup } from './agentSetup.js'
import { headlessRerun, isExecutable, rerunOutcome } from './agentPlugin.js'
import { CATEGORIES, localDate } from './readers/matter.js'
import { defaultSettings } from './settings.js'
import { createSettingsStore, readKey } from './settings-store.js'
import { handleSettings } from './settings-ipc.js'
import { isFigureWindow, showFigure } from './tray.js'
import { createNotifier } from './notify.js'
import { post } from './notify-show.js'
import { createReadings } from './reading.js'
import { fixtureReading } from './fixture.js'
import { howToOpen, openMatter, plistVersion, scrinotiaCan } from './opening.js'
import { setDueById } from './dueing.js'
import { createDashboardOpener, handleDashboard } from './dashboardWindow.js'
import { registerSpotlight } from './spotlightIpc.js'
import { handleSearch } from './search-ipc.js'
import { handleVersion } from './version-ipc.js'
import { createAgentServer } from './agentServer.js'
import { ground } from './theme-values.js'
import { createMarker } from './checkMarker.js'
import { pruneReports } from './reportsKept.js'
import { askSignedIn, createCheckRunner, findClaude, handleCheck, notFoundReason, runEnvironment, taskFilePath } from './weeklyCheck.js'
import { withoutSearch } from './search.js'

// The window's least content size, at which no label runs onto a second line;
// a row's notes, or an opened row's heading name, that would not fit are cut
// short and given in full on pointing (see theme.css).
const MIN_WIDTH = 1090
const MIN_HEIGHT = 480

const fixture = !app.isPackaged ? process.env.LUXPRAX_FIXTURE || null : null
const openAtStart = fixture && CATEGORIES.some((c) => c.id === fixture) ? fixture : null

let settings = null
let readings = null
let dashboard = null
let agentServer = null
let check = null

/** Whether a window is other than the main one: About, the licences, Agent Set-up, the Dashboard, one hidden for drawing the figure. */
const isOtherWindow = (w) => isAuxiliaryWindow(w) || isAgentSetupWindow(w) || !!dashboard?.isWindow(w) || isFigureWindow(w)
const isMainWindow = (w) => !isOtherWindow(w)

// macOS and Ubuntu keep Luxprax running when its last window closes, since
// the figure in the bar brings the window back; it is quit from the menu's
// Quit, and on Ubuntu from the figure's own menu too (tray.js). Elsewhere it quits with its last window.
const keepsRunning = process.platform === 'darwin' || process.platform === 'linux'

/** What the window is given: the rows, and the day and home they are read against. */
function payload(result) {
  return result && { ...result, rows: withoutSearch(result.rows), today: localDate(new Date()), home: homedir() }
}

function startReading() {
  const deps = realDeps()
  const store = createSettingsStore(join(app.getPath('userData'), 'settings.json'), defaultSettings({ env: deps.env, home: deps.home }))
  settings = store.get()
  const notifier = createNotifier({
    switches: () => settings,
    today: () => localDate(new Date()),
    announce: (note) => post(note, { showCategory: (category) => showWindow(category), openMatter: (category, id) => openById(category, id) }),
  })
  // Each reading carries the key of the settings it was begun with, so that the
  // notifier does not compare readings of different places (notify.js).
  const read = async (last) => {
    const readWith = readKey(settings)
    return { ...(fixture ? fixtureReading(new Date()) : await readAll(settings, deps, last)), readWith }
  }
  readings = createReadings({
    read,
    onReading: (result) => {
      for (const w of BrowserWindow.getAllWindows()) if (!dashboard?.isWindow(w)) w.webContents.send('reading', payload(result))
      showFigure(result.totalDue, { onSelect: () => showWindow() })
      notifier.onReading(result)
    },
    onError: (err) => console.error('Luxprax: a reading failed:', err),
  })
  ipcMain.handle('reading:get', () => payload(readings.latest()))
  ipcMain.handle('reading:openAtStart', () => openAtStart)
  ipcMain.handle('matter:open', (_event, category, id) => openById(String(category), String(id)))
  ipcMain.handle('matter:due', (_event, category, id, shown, due) => setDueById(readings, String(category), String(id), String(shown), due))
  handleVersion({ ipcMain, version: () => app.getVersion() })
  handleSearch({ ipcMain, latest: () => readings.latest() })
  handleDashboard({ ipcMain, address: () => settings?.dashboardAddress, show: (url) => dashboard.show(url) })
  handleSettings({ ipcMain, nativeTheme, store, onChange: (next) => (settings = next), readAgain: () => readings.readAgain(), windows: () => BrowserWindow.getAllWindows().filter(isMainWindow) })
  registerSpotlight({
    ipcMain,
    settings: () => settings,
    latest: () => readings.latest(),
    home: homedir(),
    openById,
    openMatter: openThis,
    openExternal: (url) => shell.openExternal(url),
  })
  registerCheck()
  ipcMain.handle('report:openLast', () => openLastReport())
  readings.start()
  // The server for agents. Each answer is read afresh: readAgain, not readNow,
  // so that a read already running, begun before the question, is not joined.
  agentServer = createAgentServer({
    version: app.getVersion(),
    tools: {
      read: () => readings.readAgain(),
      settings: () => settings,
      home: homedir(),
      today: () => localDate(new Date()),
      afterSpotlight: () => {
        for (const w of BrowserWindow.getAllWindows()) if (isMainWindow(w)) w.webContents.send('spotlight-changed')
      },
    },
  })
  agentServer.start()
}

/** The run of the weekly check, started by the button, and the window's way to it. */
function registerCheck() {
  const home = homedir()
  check = createCheckRunner({
    settings: () => settings,
    spawn,
    // The run leads a process group of its own (detached), so the negative pid reaches all of it.
    killGroup: (pid, signal) => process.kill(-pid, signal),
    findClaude: () => findClaude({ env: process.env, home, isExecutable }),
    signedIn: (claude) => askSignedIn({ claude, env: runEnvironment({ env: process.env, home, claude }), execFile }),
    readTask: () => readFile(taskFilePath({ packaged: app.isPackaged, resourcesPath: process.resourcesPath, appPath: app.getAppPath() }), 'utf-8'),
    isFolder: async (path) => {
      try {
        return (await stat(path)).isDirectory()
      } catch {
        return false
      }
    },
    readFolder: (path) => readdir(path),
    environment: (claude) => runEnvironment({ env: process.env, home, claude }),
    notFound: notFoundReason({ home }),
    // The mark of a check in progress, in the head of the book's note (checkMarker.js).
    marker: createMarker({ hostname: hostname() }),
    // After a run that finished, the reports beyond the newest eight go to the system's trash (reportsKept.js).
    prune: (folder) =>
      pruneReports({
        folder,
        list: async (path) => (await readdir(path, { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name),
        trash: (path) => shell.trashItem(path),
        onProblem: (what, err) => console.error(`Luxprax: ${what}:`, err),
      }),
    onProblem: (what, err) => console.error(`Luxprax: ${what}:`, err),
    onState: (state) => {
      for (const w of BrowserWindow.getAllWindows()) if (isMainWindow(w)) w.webContents.send('check-state', state)
      // A run that has ended may have left a report.
      if (state.state !== 'starting' && state.state !== 'running') readings?.readAgain()
    },
  })
  handleCheck({ ipcMain, runner: check })
}

/** Opens the newest weekly report, as the bar's date asks (design section 4); says what could not be done. */
async function openLastReport() {
  const row = readings?.latest()?.rows.find((r) => r.id === 'scheduledRuns')
  const last = row?.reading?.lastReport
  if (!last) return { opened: false, message: 'There is no report.' }
  return openThis({ category: 'scheduledRuns', id: last.path, what: 'Weekly check', where: { kind: 'file', path: last.path }, facts: { kind: 'weekly check' } })
}

/**
 * What the installed Scrinotia answers: the open link, and a text to find in
 * it (opening.js, scrinotiaCan). On macOS its version is read from the
 * application's Info.plist; on Linux only whether a program takes the link can
 * be known, and that is taken as enough for both.
 * @returns {Promise<{open: boolean, find: boolean}>}
 */
async function scrinotiaInstalled() {
  const link = 'scrinotia://open'
  const none = { open: false, find: false }
  if (process.platform !== 'darwin') return app.getApplicationNameForProtocol(link) ? scrinotiaCan(null) : none
  let path
  try {
    path = (await app.getApplicationInfoForProtocol(link)).path
  } catch {
    return none
  }
  let version = null
  try {
    version = plistVersion(readFileSync(join(path, 'Contents/Info.plist'), 'utf-8'))
  } catch {
    // An unreadable Info.plist leaves the version unknown.
  }
  return scrinotiaCan(version)
}

/** Opens the matter of that category and id as last read; says what could not be done. */
async function openById(category, id) {
  const row = readings?.latest()?.rows.find((r) => r.id === category)
  const matter = row?.reading?.matters.find((m) => m.id === id)
  if (!matter) return { opened: false, message: 'This matter is no longer in the reading.' }
  return openThis(matter)
}

/** Opens a matter in its right place; says what could not be done. */
async function openThis(matter) {
  const can = await scrinotiaInstalled()
  const plan = howToOpen(matter, { scrinotia: can.open, find: can.find, dashboard: settings?.dashboardAddress })
  let result
  try {
    result = await openMatter(plan, {
      openExternal: (url) => shell.openExternal(url),
      openPath: (path) => shell.openPath(path),
      exists: (path) => existsSync(path),
      openDashboard: (url) => dashboard.open(url),
    })
  } catch (err) {
    return { opened: false, message: `It could not be opened: ${err?.message ?? err}` }
  }
  return result
}

function createWindow() {
  const win = new BrowserWindow({
    width: MIN_WIDTH,
    height: 520,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    useContentSize: true,
    title: 'Luxprax',
    // The ground of the appearance in force (set by handleSettings, before the first window), so that the window does not flash the other whilst it loads.
    backgroundColor: ground(themeCss, nativeTheme.shouldUseDarkColors),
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
  // Brought forward: read again, unless a read began in the last two minutes.
  win.on('focus', () => readings?.readOnFocus())
  // The hidden Dashboard window would keep the application running unseen
  // where it quits with its last window.
  if (!keepsRunning) win.on('closed', () => dashboard?.destroy())
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

function focusWindow(win) {
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

/**
 * Brings the main window forward, making it where there is none; with a
 * category, that row opened (a notification selected).
 */
function showWindow(category = null) {
  const win = BrowserWindow.getAllWindows().find(isMainWindow) ?? createWindow()
  // Selected from the menu bar or a notification, Luxprax is not the active
  // application on macOS, and its window comes forward only if it becomes so.
  if (process.platform === 'darwin') app.focus({ steal: true })
  focusWindow(win)
  if (!category) return
  const send = () => win.webContents.send('open-category', category)
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send)
  else send()
}

// Run with --agent-setup, Luxprax installs or updates its Claude Code plugin
// as Agent Set-up's button does, prints one line of JSON and exits, 0 only
// where every step succeeded and the plugin is now at the app's version or
// newer, and 1 otherwise (requirement 23). It opens no window, and neither takes nor waits for the
// lock below, so that it runs beside an open Luxprax and leaves it alone.
const agentSetupRun = process.argv.includes('--agent-setup')
// On Linux the switch needs no display. Chromium chooses its platform before
// app.commandLine can change it (tried 13 December 2026), so the run starts
// itself again on the headless platform and waits for that run, passing on
// its line, or one saying it failed where it printed none, and exiting 0 or 1.
const headless = agentSetupRun ? headlessRerun(process.argv, process.platform) : null
if (headless) {
  const { line, code } = rerunOutcome(spawnSync(process.execPath, headless, { stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 1024 * 1024 }), app.getVersion())
  process.stdout.write(line, () => process.exit(code))
}
// Luxprax runs as one copy: a second launch brings the running copy's window
// forward and quits.
const gotLock = !agentSetupRun && app.requestSingleInstanceLock()
if (!gotLock && !agentSetupRun) app.quit()
// A run from source keeps its own folder for its data, apart from the
// installed app's, so that the two never share the settings or the plugin's
// copy (`<userData>/claude-plugin`). It is set after the lock, which stays the
// installed app's, so that the two still never run at once (they serve one
// port). Nothing reads userData before this line.
if (!app.isPackaged) app.setPath('userData', join(app.getPath('appData'), `${app.getName()}-dev`))
let windowsReady = false

if (agentSetupRun) {
  app.disableHardwareAcceleration()
  app.dock?.hide()
  app.whenReady().then(async () => {
    let report
    try {
      report = await runAgentSetup()
    } catch (err) {
      report = { app: 'luxprax', appVersion: app.getVersion(), pluginBefore: null, pluginAfter: null, state: null, disabled: null, marketplace: null, action: null, commands: [], ok: false, error: err.message }
    }
    // A closed or broken stdout ends the run, rather than raising an error dialog.
    process.stdout.on('error', () => app.exit(1))
    process.stdout.write(JSON.stringify(report) + '\n', () => app.exit(report.ok ? 0 : 1))
  })
}

app.on('second-instance', () => {
  if (!windowsReady) return
  showWindow()
})

app.whenReady().then(() => {
  if (!gotLock) return
  // A packaged app carries its icon; running from source, the Dock shows it too.
  if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(appIcon)
  buildMenu()
  // Agent Set-up's two calls, and the copy of the plugin at the app's version;
  // no Claude Code command is run here, only on the person's click.
  registerAgentIpc()
  installAgentPlugin().catch(() => {})
  dashboard = createDashboardOpener({ BrowserWindow, app, shell }, { window: process.platform === 'linux' ? { icon: appIcon } : {} })
  startReading()
  createWindow()
  showFigure(null, { onSelect: () => showWindow() })
  windowsReady = true
  // macOS keeps the app running without windows; a click on its Dock icon
  // opens the window again (the About, licences and Dashboard windows aside).
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().some(isMainWindow)) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (!keepsRunning) app.quit()
})

// A run of the weekly check is ended, with whatever it started, before
// Luxprax quits: the quit waits for it, then goes on. When the system is
// logging out, restarting or shutting down, the run is told to stop at once
// and the quit is not held, so that Luxprax does not cancel the logout (the
// owner's ruling of 6 December 2026, "Yes, stop it"); the run is lost.
let quitAfterCheck = false
let systemEnding = false
app.whenReady().then(() => {
  powerMonitor.on('shutdown', () => {
    systemEnding = true
    check?.stop('quit')
  })
})
app.on('before-quit', (event) => {
  readings?.stop()
  agentServer?.stop()
  if (systemEnding) {
    check?.stop('quit')
    return
  }
  if (check?.running() && !quitAfterCheck) {
    event.preventDefault()
    quitAfterCheck = true
    check.stop('quit').finally(() => app.quit())
  }
})
