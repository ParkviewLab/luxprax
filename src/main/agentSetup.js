// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Agent Set-up (requirement 23): the copy of Luxprax's Claude Code plugin made
// at each start, and the Help window that shows whether Claude Code and the
// plugin are there, whether a hand registration of the server is still
// present, and runs Claude Code's own commands to install or update the
// plugin, only on the person's click or when Luxprax is run with
// --agent-setup (runAgentSetup). The logic is in agentPlugin.js and the
// page in agentSetupPage.js; this file joins them to Electron.

import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import themeCss from '../renderer/src/theme.css?raw'
import michroma from '../renderer/src/fonts/michroma-latin.woff2?asset'
import { agentSetupPage } from './agentSetupPage.js'
import { ground } from './theme-values.js'
import { findClaude, runEnvironment } from './weeklyCheck.js'
import {
  writeMarketplace,
  pluginStatus,
  marketplaceStatus,
  handRegistration,
  isExecutable,
  commandPlan,
  commandTexts,
  actionFor,
  runCommands,
  claudeConfigDir,
  claudeUserFile,
  setupReport,
} from './agentPlugin.js'

// The plugin's folder of its own, in the app's data folder.
const marketFolder = () => join(app.getPath('userData'), 'claude-plugin')
// The shipped plugin: among the app's resources when packaged, the
// repository's plugin/ folder in development.
const shippedPlugin = () => (app.isPackaged ? join(process.resourcesPath, 'plugin') : join(app.getAppPath(), 'plugin'))

// Copies the plugin at the app's version. Called at each start; Install runs
// it again if the copy at start failed.
let copied = Promise.resolve()
export function installAgentPlugin() {
  copied = (async () => writeMarketplace(shippedPlugin(), app.getVersion(), marketFolder()))()
  copied.catch((err) => console.error('Luxprax: the Claude Code plugin was not copied:', err))
  return copied
}

/** What the window shows: Claude Code, the plugin, the marketplace, a hand registration, and the commands. */
export async function currentState() {
  const home = homedir()
  const folder = marketFolder()
  const configDir = claudeConfigDir(process.env, home)
  const path = await findClaude({ env: process.env, home, isExecutable })
  const plugin = await pluginStatus(app.getVersion(), configDir)
  const marketplace = await marketplaceStatus(folder, configDir)
  return {
    folder,
    configDir,
    texts: commandTexts(folder, plugin.disabled),
    plugin,
    marketplace,
    hand: await handRegistration(claudeUserFile(process.env, home)),
    action: actionFor(plugin.state, marketplace.state),
    claude: path ? { path } : null,
  }
}

let win = null
let running = false

/** Whether a window is Agent Set-up's, not the main one. */
export const isAgentSetupWindow = (w) => w != null && w === win

// Runs the commands for the button, and for --agent-setup with the state it
// has read; the state is re-read afterwards.
export async function performInstall(read = null) {
  const before = read ?? (await currentState())
  if (!before.action || !before.claude) return { ok: false, output: 'Nothing to run.\n', state: before }
  try {
    await copied
  } catch {
    try {
      await installAgentPlugin()
    } catch (err) {
      return { ok: false, output: `The plugin could not be copied to ${before.folder}: ${err.message}\n`, state: before }
    }
  }
  const env = runEnvironment({ env: process.env, home: homedir(), claude: before.claude.path })
  const result = await runCommands(before.claude.path, commandPlan(before.action, before.folder, before.marketplace.state, before.plugin.disabled), { env })
  return { ...result, state: await currentState() }
}

/**
 * --agent-setup (requirement 23): the button's action without a window. Copies
 * the plugin, reads the state, and runs the button's commands where there is
 * something to run; returns setupReport's object for the line printed.
 */
export async function runAgentSetup() {
  const appVersion = app.getVersion()
  let error = null
  try {
    await installAgentPlugin()
  } catch (err) {
    error = `the plugin could not be copied to ${marketFolder()}: ${err.message}`
  }
  const before = await currentState()
  // A failed copy matters only where there is something to run: a plugin
  // already at the app's version is current whatever the copy did.
  if (!before.action) return setupReport({ appVersion, before, after: before })
  if (error) return setupReport({ appVersion, before, after: before, error })
  if (!before.claude) return setupReport({ appVersion, before, after: before, error: 'Claude Code was not found' })
  const result = await performInstall(before)
  return setupReport({ appVersion, before, after: result.state, result })
}

async function install(e) {
  if (!win || e.sender !== win.webContents) throw new Error('not from the Agent Set-up window')
  if (running) throw new Error('already running')
  running = true
  try {
    return await performInstall()
  } finally {
    running = false
  }
}

export function registerAgentIpc() {
  ipcMain.handle('agent:state', (e) => {
    if (!win || e.sender !== win.webContents) throw new Error('not from the Agent Set-up window')
    return currentState()
  })
  ipcMain.handle('agent:run', install)
}

function fontBase64() {
  try {
    return readFileSync(michroma).toString('base64')
  } catch {
    return ''
  }
}

export function openAgentSetup() {
  if (win && !win.isDestroyed()) return win.focus()
  win = new BrowserWindow({
    width: 680,
    height: 680,
    minWidth: 520,
    minHeight: 400,
    useContentSize: true,
    title: 'Agent Set-up',
    backgroundColor: ground(themeCss, nativeTheme.shouldUseDarkColors),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: join(__dirname, '../preload/agentSetup.js') },
  })
  win.setMenuBarVisibility(false)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(agentSetupPage({ themeCss, fontBase64: fontBase64() })))
  win.on('closed', () => {
    win = null
  })
}
