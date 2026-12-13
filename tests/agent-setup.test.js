// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Agent Set-up as wired into the app (requirement 23), with Electron stood in
// for: the copy at start from the shipped plugin at the version package.json
// gives, the commands Install runs for each state of Claude Code's files, the
// retry of a failed copy, a hand registration read from Claude Code's user
// file, and that nothing but a command run through `claude` changes the fake
// Claude configuration folder. The stand-in `claude` is a script that logs its
// arguments and touches a file in that folder whenever it is run, so a code
// path that ran it by mistake would be caught.
//
// Every path is under a temporary HOME; PATH is cut down, and each test that
// runs commands first checks that the `claude` found is the stand-in, so that
// no real `claude` is run.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, readdir, stat, chmod } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const repo = join(__dirname, '..')
const fake = vi.hoisted(() => ({ appPath: '', userData: '', noClaude: false }))
vi.mock('electron', () => ({
  // Electron's getVersion reads the application's package.json; so does this.
  app: {
    isPackaged: false,
    getAppPath: () => fake.appPath,
    getPath: () => fake.userData,
    getVersion: () => JSON.parse(readFileSync(join(fake.appPath || process.cwd(), 'package.json'), 'utf8')).version,
  },
  BrowserWindow: class {},
  ipcMain: { handle() {} },
  nativeTheme: { shouldUseDarkColors: false },
  shell: {},
}))
// Claude Code as not found, for the tests that need it, whatever is installed
// in the system's own folders.
vi.mock('../src/main/weeklyCheck.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, findClaude: (o) => (fake.noClaude ? Promise.resolve(null) : real.findClaude(o)) }
})
// electron-vite's ?asset import, which only its build resolves.
vi.mock('../src/renderer/src/fonts/michroma-latin.woff2?asset', () => ({ default: '' }))

const { installAgentPlugin, currentState, performInstall, runAgentSetup } = await import('../src/main/agentSetup.js')
const { PLUGIN_ID } = await import('../src/main/agentPlugin.js')
const version = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).version

async function treeOf(dir) {
  const out = {}
  for (const d of await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => [])) {
    const f = join(d.parentPath, d.name)
    out[f] = d.isFile() ? `${(await stat(f)).mtimeMs}:${await readFile(f, 'utf8')}` : 'dir'
  }
  return out
}

describe('Agent Set-up', () => {
  let home, config, log, saved, stub
  const settle = async ({ installed, marketplace } = {}) => {
    await mkdir(join(config, 'plugins'), { recursive: true })
    if (installed) await writeFile(join(config, 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { [PLUGIN_ID]: [{ scope: 'user', version: installed }] } }))
    if (marketplace) await writeFile(join(config, 'plugins', 'known_marketplaces.json'), JSON.stringify({ luxprax: { source: { source: 'directory', path: marketplace } } }))
  }
  const ran = async () => (await readFile(log, 'utf8').catch(() => '')).split('\n').filter(Boolean)
  // No command is run unless the claude found is the stand-in.
  const install = async () => {
    expect((await currentState()).claude).toEqual({ path: stub })
    return performInstall()
  }

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'luxprax-home-'))
    config = join(home, '.claude')
    log = join(home, 'claude.log')
    fake.appPath = repo
    fake.userData = join(home, 'data')
    fake.noClaude = false
    await mkdir(config, { recursive: true })
    await mkdir(join(home, '.local', 'bin'), { recursive: true })
    stub = join(home, '.local', 'bin', 'claude')
    await writeFile(stub, `#!/bin/sh\ncat >/dev/null\necho "$@" >> "${log}"\ntouch "${config}/touched"\n`)
    await chmod(stub, 0o755)
    saved = { HOME: process.env.HOME, PATH: process.env.PATH, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR }
    process.env.HOME = home
    // The stand-in's folder first, so that it is found before any claude elsewhere.
    process.env.PATH = `${join(home, '.local', 'bin')}:/usr/bin:/bin`
    process.env.CLAUDE_CONFIG_DIR = config
  })
  afterEach(() => {
    for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v)
  })

  it('copies the shipped plugin at start, at the version package.json gives', async () => {
    await installAgentPlugin()
    const plugin = JSON.parse(await readFile(join(fake.userData, 'claude-plugin', 'luxprax', '.claude-plugin', 'plugin.json'), 'utf8'))
    const market = JSON.parse(await readFile(join(fake.userData, 'claude-plugin', '.claude-plugin', 'marketplace.json'), 'utf8'))
    expect(version).toMatch(/^\d+\.\d+\.\d+/)
    expect(plugin.version).toBe(version)
    expect(market.plugins[0].version).toBe(version)
    const mcp = join('luxprax', '.mcp.json')
    expect(await readFile(join(fake.userData, 'claude-plugin', mcp), 'utf8')).toBe(await readFile(join(repo, 'plugin', mcp), 'utf8'))
  })

  it("reads the state without touching Claude Code's folder, and finds the stand-in claude", async () => {
    await settle({ installed: '0.0.1' })
    const before = await treeOf(config)
    await installAgentPlugin()
    const state = await currentState()
    expect(state.claude).toEqual({ path: stub })
    expect(state.configDir).toBe(config)
    expect(state.plugin.state).toBe('version')
    expect(state.action).toBe('update')
    expect(state.folder).toBe(join(fake.userData, 'claude-plugin'))
    expect(state.folder.startsWith(config)).toBe(false)
    expect(await treeOf(config)).toEqual(before)
    expect(await ran()).toEqual([]) // finding claude does not run it
  })

  it("says whether a hand registration is present, from the user file in CLAUDE_CONFIG_DIR, or beside .claude without it", async () => {
    expect((await currentState()).hand).toEqual({ present: false, file: join(config, '.claude.json') })
    await writeFile(join(config, '.claude.json'), JSON.stringify({ mcpServers: { luxprax: { type: 'http', url: 'http://127.0.0.1:35870/mcp' } } }))
    expect((await currentState()).hand).toEqual({ present: true, file: join(config, '.claude.json') })
    delete process.env.CLAUDE_CONFIG_DIR
    expect((await currentState()).hand).toEqual({ present: false, file: join(home, '.claude.json') })
    await writeFile(join(home, '.claude.json'), JSON.stringify({ mcpServers: { luxprax: {} } }))
    const state = await currentState()
    expect(state.hand).toEqual({ present: true, file: join(home, '.claude.json') })
    expect(state.configDir).toBe(join(home, '.claude'))
    expect(state.texts.hand).toBe('claude mcp remove --scope user luxprax')
    expect(await ran()).toEqual([]) // the removal is listed, never run
  })

  it('Install: adds the folder and installs where Claude Code has no marketplace of the name', async () => {
    await settle()
    await installAgentPlugin()
    const folder = (await currentState()).folder
    const r = await install()
    expect(r.ok).toBe(true)
    expect(await ran()).toEqual([`plugin marketplace add ${folder}`, 'plugin install luxprax@luxprax'])
  })

  it('Install: refreshes the marketplace first where it already points at the folder', async () => {
    await installAgentPlugin()
    await settle({ marketplace: join(fake.userData, 'claude-plugin') })
    await install()
    expect(await ran()).toEqual(['plugin marketplace update luxprax', 'plugin install luxprax@luxprax'])
  })

  it('Install: removes and adds again a marketplace that points elsewhere', async () => {
    await installAgentPlugin()
    await settle({ marketplace: '/old/place' })
    const folder = (await currentState()).folder
    await install()
    expect(await ran()).toEqual(['plugin marketplace remove luxprax', `plugin marketplace add ${folder}`, 'plugin install luxprax@luxprax'])
  })

  it('Update: refreshes from the folder, or moves the marketplace first when it points elsewhere', async () => {
    await installAgentPlugin()
    const folder = (await currentState()).folder
    await settle({ installed: '0.0.1', marketplace: folder })
    await install()
    expect(await ran()).toEqual(['plugin marketplace update luxprax', 'plugin update luxprax@luxprax'])
    await writeFile(log, '')
    await settle({ installed: '0.0.1', marketplace: '/old/place' })
    await install()
    expect(await ran()).toEqual(['plugin marketplace remove luxprax', `plugin marketplace add ${folder}`, 'plugin install luxprax@luxprax'])
  })

  it('a move of a plugin that was turned off ends by turning it off again', async () => {
    await installAgentPlugin()
    const folder = (await currentState()).folder
    await settle({ installed: '0.0.1', marketplace: '/old/place' })
    await writeFile(join(config, 'settings.json'), JSON.stringify({ enabledPlugins: { [PLUGIN_ID]: false } }))
    await install()
    expect(await ran()).toEqual(['plugin marketplace remove luxprax', `plugin marketplace add ${folder}`, 'plugin install luxprax@luxprax', 'plugin disable luxprax@luxprax'])
  })

  it('--agent-setup: copies the plugin, installs it, and reports the line', async () => {
    await settle()
    expect((await currentState()).claude).toEqual({ path: stub })
    const folder = join(fake.userData, 'claude-plugin')
    const report = await runAgentSetup()
    expect(await ran()).toEqual([`plugin marketplace add ${folder}`, 'plugin install luxprax@luxprax'])
    expect((await stat(join(folder, '.claude-plugin', 'marketplace.json'))).isFile()).toBe(true)
    // The stand-in installs nothing, so the plugin is still missing afterwards.
    expect(report).toEqual({
      app: 'luxprax',
      appVersion: version,
      pluginBefore: null,
      pluginAfter: null,
      state: 'missing',
      disabled: false,
      marketplace: 'absent',
      action: 'install',
      commands: [{ args: `plugin marketplace add ${folder}`, ok: true }, { args: 'plugin install luxprax@luxprax', ok: true }],
      ok: false,
      error: `the plugin is at no version, not ${version}`,
    })
  })

  it('--agent-setup: ok, with nothing run, where the plugin is at the version, even without claude', async () => {
    await installAgentPlugin()
    await settle({ installed: version, marketplace: join(fake.userData, 'claude-plugin') })
    fake.noClaude = true
    const report = await runAgentSetup()
    expect(report).toMatchObject({ ok: true, state: 'ok', action: null, commands: [], pluginBefore: version, pluginAfter: version })
    expect(await ran()).toEqual([])
  })

  it('--agent-setup: not ok where there is something to run and claude is not found', async () => {
    await settle({ installed: '0.0.1' })
    fake.noClaude = true
    const report = await runAgentSetup()
    expect(report).toMatchObject({ ok: false, state: 'version', action: 'update', commands: [], error: 'Claude Code was not found', pluginBefore: '0.0.1' })
    expect(await ran()).toEqual([])
  })

  it('--agent-setup: not ok where the plugin could not be copied', async () => {
    fake.userData = '/dev/null/data'
    await settle()
    const report = await runAgentSetup()
    expect(report.ok).toBe(false)
    expect(report.error).toMatch(/^the plugin could not be copied to \/dev\/null\/data\/claude-plugin: /)
    expect(await ran()).toEqual([])
  })

  it('--agent-setup: not ok where the copy failed, even with the plugin already at the version', async () => {
    fake.userData = '/dev/null/data'
    await settle({ installed: version, marketplace: '/dev/null/data/claude-plugin' })
    const report = await runAgentSetup()
    expect(report).toMatchObject({ ok: false, state: 'ok', action: null, commands: [] })
    expect(report.error).toMatch(/^the plugin could not be copied to /)
    expect(await ran()).toEqual([])
  })

  it('runs nothing where there is nothing to do', async () => {
    await installAgentPlugin()
    await settle({ installed: version })
    const r = await install()
    expect(r.ok).toBe(false)
    expect(await ran()).toEqual([])
  })

  it('tries the copy again at Install when the copy at start failed', async () => {
    fake.appPath = join(home, 'no-such-app')
    await installAgentPlugin().catch(() => {})
    await expect(stat(join(fake.userData, 'claude-plugin'))).rejects.toThrow()
    fake.appPath = repo
    await settle()
    // The shipped plugin is read from the app's folder, whose package.json gives the version.
    const r = await install()
    expect(r.ok).toBe(true)
    expect((await stat(join(fake.userData, 'claude-plugin', '.claude-plugin', 'marketplace.json'))).isFile()).toBe(true)
    expect(await ran()).toHaveLength(2)
  })

  it("writes nothing in Claude Code's folder except through the commands it runs", async () => {
    await settle({ installed: '0.0.1', marketplace: '/old/place' })
    await writeFile(join(config, '.claude.json'), JSON.stringify({ mcpServers: { luxprax: {} } }))
    const before = await treeOf(config)
    // Every path but running claude: copying, reading, finding, and listing the commands.
    await installAgentPlugin()
    await installAgentPlugin()
    expect((await currentState()).hand.present).toBe(true)
    expect(await treeOf(config)).toEqual(before)
    expect(Object.keys(await treeOf(config))).not.toContain(join(config, 'touched'))
    // Running the commands is what reaches the folder: here the stand-in touches it,
    // which shows that the check above would have caught a run made anywhere else.
    await install()
    expect(Object.keys(await treeOf(config))).toContain(join(config, 'touched'))
    // The hand registration is left as it was: its removal is the person's.
    expect(await readFile(join(config, '.claude.json'), 'utf8')).toBe(JSON.stringify({ mcpServers: { luxprax: {} } }))
  })
})
