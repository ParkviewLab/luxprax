// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

// The Claude Code plugin (requirement 23): what is shipped, the copy made at
// each start, the state read from Claude Code's files, a hand registration of
// the server, the commands, and how they are run.

import { describe, it, expect, vi } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, readdir, stat, chmod } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  writeMarketplace,
  pluginStatus,
  marketplaceStatus,
  handRegistration,
  commandPlan,
  commandTexts,
  actionFor,
  runCommands,
  setupReport,
  headlessRerun,
  rerunOutcome,
  claudeConfigDir,
  claudeUserFile,
  compareVersions,
  isExecutable,
  PLUGIN_ID,
  HAND_REMOVE,
} from '../src/main/agentPlugin.js'
import { AGENT_HOST, AGENT_PORT } from '../src/main/agentServer.js'

// The file system's writes, in order, so that the atomicity test can see how
// a file reaches its place. Everything passes through to the real functions.
const fsCalls = vi.hoisted(() => [])
vi.mock('node:fs/promises', async (importOriginal) => {
  const fs = await importOriginal()
  return {
    ...fs,
    writeFile: (f, ...rest) => (fsCalls.push(['write', String(f)]), fs.writeFile(f, ...rest)),
    rename: (a, b) => (fsCalls.push(['rename', String(a), String(b)]), fs.rename(a, b)),
  }
})

const shipped = join(__dirname, '..', 'plugin')
const tmp = () => mkdtemp(join(tmpdir(), 'luxprax-agent-'))
const json = async (file) => JSON.parse(await readFile(file, 'utf8'))
const MCP = join('luxprax', '.mcp.json')

// Every file under a folder with its modification time and bytes.
async function snapshot(dir) {
  const out = {}
  for (const d of await readdir(dir, { withFileTypes: true, recursive: true }))
    if (d.isFile()) {
      const f = join(d.parentPath, d.name)
      out[f] = `${(await stat(f)).mtimeMs}:${await readFile(f, 'utf8')}`
    }
  return out
}

describe('the shipped plugin', () => {
  it('is a marketplace and a plugin both named luxprax, with no version typed in', async () => {
    const market = await json(join(shipped, '.claude-plugin', 'marketplace.json'))
    const plugin = await json(join(shipped, 'luxprax', '.claude-plugin', 'plugin.json'))
    expect(market).toMatchObject({ name: 'luxprax', plugins: [{ name: 'luxprax', source: './luxprax' }] })
    expect(plugin.name).toBe('luxprax')
    expect(plugin.version).toBeUndefined()
    expect(market.plugins[0].version).toBeUndefined()
  })

  it('registers the server for agents at the address it answers on', async () => {
    expect(await json(join(shipped, MCP))).toEqual({ mcpServers: { luxprax: { type: 'http', url: `http://${AGENT_HOST}:${AGENT_PORT}/mcp` } } })
  })

  it('carries the registration alone: no hook, no skill, no rules, no command', async () => {
    const files = (await readdir(shipped, { recursive: true, withFileTypes: true })).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(shipped.length + 1))
    expect(files.sort()).toEqual([join('.claude-plugin', 'marketplace.json'), join('luxprax', '.claude-plugin', 'plugin.json'), MCP].sort())
  })
})

describe('writeMarketplace', () => {
  it('writes the plugin and the marketplace at the given version', async () => {
    const to = await tmp()
    await writeMarketplace(shipped, '9.8.7', to)
    expect((await json(join(to, 'luxprax', '.claude-plugin', 'plugin.json'))).version).toBe('9.8.7')
    expect((await json(join(to, '.claude-plugin', 'marketplace.json'))).plugins[0]).toMatchObject({ name: 'luxprax', source: './luxprax', version: '9.8.7' })
    expect(await readFile(join(to, MCP), 'utf8')).toBe(await readFile(join(shipped, MCP), 'utf8'))
  })

  it('takes the version of the app: package.json, not a typed one', async () => {
    const to = await tmp()
    const { version } = await json(join(__dirname, '..', 'package.json'))
    await writeMarketplace(shipped, version, to)
    expect((await json(join(to, 'luxprax', '.claude-plugin', 'plugin.json'))).version).toBe(version)
  })

  it('is idempotent: a second copy rewrites nothing, and a new version rewrites the manifests only', async () => {
    const to = await tmp()
    await writeMarketplace(shipped, '1.0.0', to)
    const first = await snapshot(to)
    await new Promise((r) => setTimeout(r, 20))
    await writeMarketplace(shipped, '1.0.0', to)
    expect(await snapshot(to)).toEqual(first)
    await writeMarketplace(shipped, '1.1.0', to)
    const second = await snapshot(to)
    const changed = Object.keys(first).filter((f) => second[f] !== first[f])
    expect(changed.map((f) => f.slice(to.length + 1)).sort()).toEqual([join('.claude-plugin', 'marketplace.json'), join('luxprax', '.claude-plugin', 'plugin.json')])
  })

  it('removes a file no longer shipped and leaves no temporary file', async () => {
    const to = await tmp()
    await mkdir(join(to, 'luxprax', 'skills', 'old'), { recursive: true })
    await writeFile(join(to, 'luxprax', 'skills', 'old', 'SKILL.md'), 'x')
    // Left by a process that has ended (no process has this id).
    await writeFile(join(to, 'luxprax', 'stale.tmp-2147483646'), 'x')
    await writeMarketplace(shipped, '1.0.0', to)
    const left = Object.keys(await snapshot(to)).map((f) => f.slice(to.length + 1))
    expect(left.some((f) => f.includes('old'))).toBe(false)
    expect(left.some((f) => f.includes('.tmp-'))).toBe(false)
  })

  it("leaves another running process's temporary file, so that two copies at once do not break each other", async () => {
    const to = await tmp()
    await mkdir(join(to, 'luxprax'), { recursive: true })
    const theirs = join('luxprax', `.mcp.json.tmp-${process.ppid}`)
    await writeFile(join(to, theirs), 'x')
    await writeMarketplace(shipped, '1.0.0', to)
    expect(Object.keys(await snapshot(to)).map((f) => f.slice(to.length + 1))).toContain(theirs)
  })

  it('is atomic: every file is written under a temporary name and moved into place', async () => {
    const to = await tmp()
    await writeMarketplace(shipped, '1.0.0', to)
    fsCalls.length = 0
    await writeMarketplace(shipped, '2.0.0', to) // over an existing copy
    const writes = fsCalls.filter((c) => c[0] === 'write').map((c) => c[1])
    expect(writes.length).toBeGreaterThan(0) // the two manifests changed, so something was written
    for (const w of writes) {
      expect(w).toMatch(/\.tmp-/) // never straight onto the file a reader opens
      const at = fsCalls.findIndex((c) => c[0] === 'write' && c[1] === w)
      const moved = fsCalls.slice(at + 1).find((c) => c[0] === 'rename' && c[1] === w)
      expect(moved, `${w} is moved into place`).toBeTruthy()
      expect(moved[2]).not.toMatch(/\.tmp-/)
    }
  })

  it("keeps each shipped file's mode, so that an executable file stays executable, also over an existing copy", async () => {
    const from = await tmp()
    await writeMarketplace(shipped, '1.0.0', from) // a shipped tree of our own, with a script in it
    await writeFile(join(from, 'luxprax', 'run.sh'), '#!/bin/sh\n')
    await chmod(join(from, 'luxprax', 'run.sh'), 0o755)
    await chmod(join(from, MCP), 0o640)
    const to = await tmp()
    await writeMarketplace(from, '1.0.0', to)
    expect((await stat(join(to, 'luxprax', 'run.sh'))).mode & 0o777).toBe(0o755)
    expect((await stat(join(to, MCP))).mode & 0o777).toBe(0o640)
    await chmod(join(to, 'luxprax', 'run.sh'), 0o644) // the same bytes, a lost mode
    await writeMarketplace(from, '1.0.0', to)
    expect((await stat(join(to, 'luxprax', 'run.sh'))).mode & 0o777).toBe(0o755)
  })

  it('removes the folders it leaves empty, but not the target itself', async () => {
    const to = await tmp()
    await mkdir(join(to, 'luxprax', 'skills', 'old', 'deeper'), { recursive: true })
    await writeFile(join(to, 'luxprax', 'skills', 'old', 'deeper', 'SKILL.md'), 'x')
    await writeMarketplace(shipped, '1.0.0', to)
    const dirs = (await readdir(to, { withFileTypes: true, recursive: true })).filter((d) => d.isDirectory()).map((d) => join(d.parentPath, d.name).slice(to.length + 1))
    expect(dirs).not.toContain(join('luxprax', 'skills'))
    expect(dirs).not.toContain(join('luxprax', 'skills', 'old', 'deeper'))
    expect(dirs).toContain(join('luxprax', '.claude-plugin'))
    expect((await stat(to)).isDirectory()).toBe(true)
  })
})

describe('compareVersions', () => {
  it('orders releases, and a dev version below the release it works toward', () => {
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0)
    expect(compareVersions('1.2.1', '1.2.0')).toBe(1)
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1)
    expect(compareVersions('0.8.1-dev0', '0.8.1')).toBe(-1)
    expect(compareVersions('0.8.1-dev0', '0.8.0')).toBe(1)
    expect(compareVersions('0.8.1-dev.2', '0.8.1-dev.10')).toBe(-1) // semver: numeric identifiers numerically
  })
  it('gives null for what it cannot read', () => {
    expect(compareVersions('x', '1.0.0')).toBeNull()
    expect(compareVersions(undefined, '1.0.0')).toBeNull()
  })
})

async function claudeDir({ installed, settings, scope = 'user', marketplaces } = {}) {
  const d = await tmp()
  await mkdir(join(d, 'plugins'), { recursive: true })
  if (installed) await writeFile(join(d, 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { [PLUGIN_ID]: [{ scope, version: installed }] } }))
  if (settings) await writeFile(join(d, 'settings.json'), JSON.stringify(settings))
  if (marketplaces) await writeFile(join(d, 'plugins', 'known_marketplaces.json'), JSON.stringify(marketplaces))
  return d
}

describe('pluginStatus', () => {
  it('is ok when the app version is installed', async () => {
    expect(await pluginStatus('1.2.0', await claudeDir({ installed: '1.2.0', settings: {} }))).toEqual({ state: 'ok', disabled: false, installedVersion: '1.2.0', version: '1.2.0' })
  })
  it('is missing when nothing is installed, with no file at all, or with an unreadable one', async () => {
    expect((await pluginStatus('1.2.0', await claudeDir())).state).toBe('missing')
    expect((await pluginStatus('1.2.0', join(await tmp(), 'absent'))).state).toBe('missing')
    const d = await claudeDir()
    await writeFile(join(d, 'plugins', 'installed_plugins.json'), '{not json')
    expect((await pluginStatus('1.2.0', d)).state).toBe('missing')
  })
  it('is version when installed at an older version', async () => {
    expect(await pluginStatus('1.2.0', await claudeDir({ installed: '1.1.0' }))).toEqual({ state: 'version', disabled: false, installedVersion: '1.1.0', version: '1.2.0' })
  })
  it("is newer, not version, when installed at a later version than the app's", async () => {
    expect((await pluginStatus('1.2.0', await claudeDir({ installed: '1.3.0' }))).state).toBe('newer')
    expect((await pluginStatus('1.2.0', await claudeDir({ installed: '1.2.1' }))).state).toBe('newer')
    expect((await pluginStatus('1.2.1-dev0', await claudeDir({ installed: '1.2.0' }))).state).toBe('version')
  })
  it('is disabled, besides its version, when settings.json turns it off', async () => {
    const off = { enabledPlugins: { [PLUGIN_ID]: false } }
    expect(await pluginStatus('1.2.0', await claudeDir({ installed: '1.2.0', settings: off }))).toMatchObject({ state: 'ok', disabled: true })
    expect(await pluginStatus('1.2.0', await claudeDir({ installed: '1.1.0', settings: off }))).toMatchObject({ state: 'version', disabled: true })
  })
  it('counts only an install for the user: a project or local one alone is missing', async () => {
    expect((await pluginStatus('1.2.0', await claudeDir({ installed: '1.2.0', scope: 'project' }))).state).toBe('missing')
    expect((await pluginStatus('1.2.0', await claudeDir({ installed: '1.2.0', scope: 'local' }))).state).toBe('missing')
  })
})

describe('marketplaceStatus', () => {
  const folder = join('/data', 'claude-plugin')
  const entry = (path) => ({ luxprax: { source: { source: 'directory', path }, installLocation: path } })
  it('is absent when Claude Code has no marketplace of the name, or no file', async () => {
    expect((await marketplaceStatus(folder, await claudeDir())).state).toBe('absent')
    expect((await marketplaceStatus(folder, await claudeDir({ marketplaces: { other: { source: { path: folder } } } }))).state).toBe('absent')
    expect((await marketplaceStatus(folder, join(await tmp(), 'nowhere'))).state).toBe('absent')
  })
  it('is same when it points at the folder, however the path is written', async () => {
    expect(await marketplaceStatus(folder, await claudeDir({ marketplaces: entry(folder) }))).toEqual({ state: 'same', path: folder })
    expect((await marketplaceStatus(folder, await claudeDir({ marketplaces: entry(folder + '/') }))).state).toBe('same')
  })
  it('is elsewhere when it points at another folder, or at a source that is not a folder', async () => {
    expect(await marketplaceStatus(folder, await claudeDir({ marketplaces: entry('/old/place') }))).toEqual({ state: 'elsewhere', path: '/old/place' })
    const github = { luxprax: { source: { source: 'github', repo: 'a/b' } } }
    expect(await marketplaceStatus(folder, await claudeDir({ marketplaces: github }))).toEqual({ state: 'elsewhere', path: null })
  })
})

describe("Claude Code's folder and user file", () => {
  it('the folder is CLAUDE_CONFIG_DIR where set, else .claude in the home folder', () => {
    expect(claudeConfigDir({ CLAUDE_CONFIG_DIR: '/x/cfg' }, '/home/a')).toBe('/x/cfg')
    expect(claudeConfigDir({}, '/home/a')).toBe(join('/home/a', '.claude'))
  })
  it('the user file is .claude.json in the home folder, beside the folder and not in it; with CLAUDE_CONFIG_DIR, in that folder', () => {
    expect(claudeUserFile({}, '/home/a')).toBe(join('/home/a', '.claude.json'))
    expect(claudeUserFile({ CLAUDE_CONFIG_DIR: '/x/cfg' }, '/home/a')).toBe(join('/x/cfg', '.claude.json'))
  })
})

describe('handRegistration', () => {
  const userFile = async (content) => {
    const file = join(await tmp(), '.claude.json')
    if (content !== undefined) await writeFile(file, typeof content === 'string' ? content : JSON.stringify(content))
    return file
  }
  it('is present where the user file registers the server at its top level', async () => {
    const file = await userFile({ mcpServers: { luxprax: { type: 'http', url: 'http://127.0.0.1:35870/mcp' }, other: {} } })
    expect(await handRegistration(file)).toEqual({ present: true, file })
  })
  it('is not present where only other servers are registered, or a project registers it', async () => {
    expect((await handRegistration(await userFile({ mcpServers: { other: {} } }))).present).toBe(false)
    expect((await handRegistration(await userFile({ projects: { '/a': { mcpServers: { luxprax: {} } } } }))).present).toBe(false)
  })
  it('is not present where the file is missing or cannot be read', async () => {
    expect((await handRegistration(await userFile())).present).toBe(false)
    expect((await handRegistration(await userFile('{not json'))).present).toBe(false)
    expect((await handRegistration(await userFile('null'))).present).toBe(false)
  })
  it('reads only: the file is left as it was', async () => {
    const file = await userFile({ mcpServers: { luxprax: {} } })
    const before = `${(await stat(file)).mtimeMs}:${await readFile(file, 'utf8')}`
    await handRegistration(file)
    expect(`${(await stat(file)).mtimeMs}:${await readFile(file, 'utf8')}`).toBe(before)
  })
})

describe('the commands', () => {
  const add = ['plugin', 'marketplace', 'add', '/data/claude-plugin']
  const refresh = ['plugin', 'marketplace', 'update', 'luxprax']
  const remove = ['plugin', 'marketplace', 'remove', 'luxprax']
  const install = ['plugin', 'install', 'luxprax@luxprax']
  const update = ['plugin', 'update', 'luxprax@luxprax']
  it('install: add the folder where Claude Code has no such marketplace, refresh it where it points at the folder, move it where it points elsewhere', () => {
    expect(commandPlan('install', '/data/claude-plugin', 'absent')).toEqual([add, install])
    expect(commandPlan('install', '/data/claude-plugin', 'same')).toEqual([refresh, install])
    expect(commandPlan('install', '/data/claude-plugin', 'elsewhere')).toEqual([remove, add, install])
  })
  it('update: refresh from the folder Luxprax keeps; after a remove, install, never update', () => {
    expect(commandPlan('update', '/data/claude-plugin', 'same')).toEqual([refresh, update])
    expect(commandPlan('update', '/data/claude-plugin', 'absent')).toEqual([add, update])
    expect(commandPlan('update', '/data/claude-plugin', 'elsewhere')).toEqual([remove, add, install])
  })
  it('a move turns off again a plugin that was turned off, since the fresh install turns it on; nothing else disables it', () => {
    const disable = ['plugin', 'disable', 'luxprax@luxprax']
    expect(commandPlan('install', '/data/claude-plugin', 'elsewhere', true)).toEqual([remove, add, install, disable])
    expect(commandPlan('update', '/data/claude-plugin', 'elsewhere', true)).toEqual([remove, add, install, disable])
    expect(commandPlan('update', '/data/claude-plugin', 'same', true)).toEqual([refresh, update])
    expect(commandPlan('install', '/data/claude-plugin', 'absent', true)).toEqual([add, install])
    expect(commandPlan('update', '/data/claude-plugin', 'elsewhere', false)).toEqual([remove, add, install])
  })
  it('are listed as text, with the move and the removal of a hand registration', () => {
    expect(commandTexts('/data/claude-plugin')).toEqual({
      install: 'claude plugin marketplace add /data/claude-plugin\nclaude plugin install luxprax@luxprax',
      update: 'claude plugin marketplace update luxprax\nclaude plugin update luxprax@luxprax',
      move: 'claude plugin marketplace remove luxprax\nclaude plugin marketplace add /data/claude-plugin\nclaude plugin install luxprax@luxprax',
      hand: 'claude mcp remove --scope user luxprax',
    })
    expect(HAND_REMOVE).toBe('claude mcp remove --scope user luxprax')
  })
  it('turn a plugin that was off off again at the end of the move', () => {
    expect(commandTexts('/data/claude-plugin', true).move).toBe(
      'claude plugin marketplace remove luxprax\nclaude plugin marketplace add /data/claude-plugin\nclaude plugin install luxprax@luxprax\nclaude plugin disable luxprax@luxprax',
    )
  })
  it("quote a folder whose name has a space, as macOS's Application Support does", () => {
    expect(commandTexts('/Users/a/Library/Application Support/Luxprax/claude-plugin').install.split('\n')[0]).toBe("claude plugin marketplace add '/Users/a/Library/Application Support/Luxprax/claude-plugin'")
  })
  it('quote what a POSIX shell reads specially: a backslash, a dollar, a quote', () => {
    const first = (folder) => commandTexts(folder).install.split('\n')[0]
    expect(first('/a/b\\c')).toBe("claude plugin marketplace add '/a/b\\c'")
    expect(first('/a/$HOME')).toBe("claude plugin marketplace add '/a/$HOME'")
    expect(first("/a/it's")).toBe("claude plugin marketplace add '/a/it'\\''s'")
  })
  it("are chosen by the plugin's state: install when missing, update when older, nothing else", () => {
    expect(['missing', 'version', 'ok', 'newer'].map((st) => actionFor(st, 'same'))).toEqual(['install', 'update', null, null])
    expect(['missing', 'version', 'ok', 'newer'].map((st) => actionFor(st, 'elsewhere'))).toEqual(['install', 'update', 'update', null])
  })
})

describe('isExecutable', () => {
  it('is true for a file that can be run, false for one that cannot, a folder, or nothing', async () => {
    const dir = await tmp()
    await writeFile(join(dir, 'run'), '#!/bin/sh\n')
    await chmod(join(dir, 'run'), 0o755)
    await writeFile(join(dir, 'plain'), 'x')
    await chmod(join(dir, 'plain'), 0o644)
    expect(await isExecutable(join(dir, 'run'))).toBe(true)
    expect(await isExecutable(join(dir, 'plain'))).toBe(false)
    expect(await isExecutable(dir)).toBe(false)
    expect(await isExecutable(join(dir, 'none'))).toBe(false)
  })
})

describe('runCommands', () => {
  it('runs each command in turn without a shell, in the environment given, and returns what they print', async () => {
    const calls = []
    const runCommand = async (file, args, opts) => (calls.push({ file, args, opts }), { err: null, stdout: `ran ${args[1]}\n`, stderr: '' })
    const env = { PATH: '/x/bin:/bin' }
    const r = await runCommands('/x/bin/claude', commandPlan('install', '/f', 'absent'), { runCommand, env })
    expect(r.ok).toBe(true)
    expect(r.output).toBe('$ claude plugin marketplace add /f\nran marketplace\n$ claude plugin install luxprax@luxprax\nran install\n')
    expect(calls.map((c) => c.file)).toEqual(['/x/bin/claude', '/x/bin/claude'])
    expect(calls[0].opts.shell).toBeUndefined()
    expect(calls[0].opts.env).toBe(env)
  })
  it('stops at the first command that fails and says so', async () => {
    const calls = []
    const runCommand = async (file, args) => (calls.push(args), { err: new Error('exit 1'), stdout: '', stderr: 'no such marketplace\n' })
    const r = await runCommands('/x/claude', commandPlan('update', '/f', 'same'), { runCommand })
    expect(r.ok).toBe(false)
    expect(calls).toHaveLength(1)
    expect(r.output).toContain('no such marketplace')
    expect(r.output).toContain('Failed: exit 1')
    expect(r.commands).toEqual([{ args: 'plugin marketplace update luxprax', ok: false, error: 'no such marketplace' }])
  })
  it('lists each command run, as one string, and whether it succeeded', async () => {
    const runCommand = async (file, args) => (args[1] === 'install' ? { err: new Error('Command failed: claude plugin install\nmore'), stdout: '', stderr: '' } : { err: null, stdout: '', stderr: '' })
    const r = await runCommands('/x/claude', commandPlan('install', '/f', 'absent'), { runCommand })
    expect(r.commands).toEqual([
      { args: 'plugin marketplace add /f', ok: true },
      { args: 'plugin install luxprax@luxprax', ok: false, error: 'Command failed: claude plugin install' },
    ])
  })
  it("closes the command's standard input, so that a prompt reads end-of-file and cannot hang it", async () => {
    const dir = await tmp()
    const claude = join(dir, 'claude')
    // Reads its input to the end before answering: with an open input it would wait for ever.
    await writeFile(claude, '#!/bin/sh\ncat >/dev/null\necho "read to the end"\n')
    await chmod(claude, 0o755)
    const r = await runCommands(claude, [['plugin', 'update', 'x']])
    expect(r).toEqual({ ok: true, output: '$ claude plugin update x\nread to the end\n', commands: [{ args: 'plugin update x', ok: true }] })
  })
})

describe('setupReport', () => {
  const state = (s, installedVersion, { disabled = false, marketplace = 'same', action = null } = {}) => ({ plugin: { state: s, installedVersion, disabled }, marketplace: { state: marketplace }, action })
  it('gives the fields of the line, with ok where the plugin is now at the version', () => {
    const before = state('version', '0.9.0', { action: 'update' })
    const result = { ok: true, commands: [{ args: 'plugin marketplace update luxprax', ok: true }, { args: 'plugin update luxprax@luxprax', ok: true }] }
    expect(setupReport({ appVersion: '0.10.0', before, after: state('ok', '0.10.0'), result })).toEqual({
      app: 'luxprax',
      appVersion: '0.10.0',
      pluginBefore: '0.9.0',
      pluginAfter: '0.10.0',
      state: 'version',
      disabled: false,
      marketplace: 'same',
      action: 'update',
      commands: result.commands,
      ok: true,
    })
  })
  it('is ok with nothing run where the plugin is at the version or newer, turned off or not', () => {
    const ok = state('ok', '0.10.0', { disabled: true })
    expect(setupReport({ appVersion: '0.10.0', before: ok, after: ok })).toMatchObject({ ok: true, action: null, commands: [], disabled: true, pluginBefore: '0.10.0', pluginAfter: '0.10.0' })
    const newer = state('newer', '0.11.0')
    expect(setupReport({ appVersion: '0.10.0', before: newer, after: newer })).toMatchObject({ ok: true, state: 'newer' })
    expect(setupReport({ appVersion: '0.10.0', before: ok, after: ok }).error).toBeUndefined()
  })
  it('is not ok, with an error, where a command failed, a run was stopped, or the plugin is still not at the version', () => {
    const before = state('missing', null, { marketplace: 'absent', action: 'install' })
    const result = { ok: false, commands: [{ args: 'plugin marketplace add /f', ok: false, error: 'boom' }] }
    expect(setupReport({ appVersion: '0.10.0', before, after: before, result })).toMatchObject({ ok: false, pluginAfter: null, error: 'claude plugin marketplace add /f failed: boom' })
    expect(setupReport({ appVersion: '0.10.0', before, after: before, error: 'Claude Code was not found' })).toMatchObject({ ok: false, commands: [], error: 'Claude Code was not found' })
    expect(setupReport({ appVersion: '0.10.0', before, after: before, result: { ok: true, commands: [] } })).toMatchObject({ ok: false, error: 'the plugin is at no version, not 0.10.0' })
    // A move whose closing disable failed: the plugin is at the version, but a step failed.
    const moved = state('ok', '0.10.0', { disabled: false })
    const disableFailed = { ok: false, commands: [{ args: 'plugin marketplace remove luxprax', ok: true }, { args: 'plugin disable luxprax@luxprax', ok: false, error: 'no' }] }
    expect(setupReport({ appVersion: '0.10.0', before: state('ok', '0.10.0', { marketplace: 'elsewhere', action: 'update', disabled: true }), after: moved, result: disableFailed })).toMatchObject({ ok: false, error: 'claude plugin disable luxprax@luxprax failed: no' })
  })
})

describe('headlessRerun', () => {
  it('on Linux, runs again with the headless platform added, keeping every argument', () => {
    expect(headlessRerun(['/opt/Luxprax/luxprax', '--no-sandbox', '--agent-setup'], 'linux')).toEqual(['--no-sandbox', '--agent-setup', '--ozone-platform=headless'])
  })
  it('does not run again where a platform is already named, so the run made by it does not repeat', () => {
    expect(headlessRerun(['/x/luxprax', '--agent-setup', '--ozone-platform=headless'], 'linux')).toBeNull()
    expect(headlessRerun(['/x/luxprax', '--ozone-platform', 'x11', '--agent-setup'], 'linux')).toBeNull()
  })
  it('runs again where only a platform hint is given, which chooses no platform', () => {
    expect(headlessRerun(['/x/luxprax', '--ozone-platform-hint=auto', '--agent-setup'], 'linux')).toEqual(['--ozone-platform-hint=auto', '--agent-setup', '--ozone-platform=headless'])
  })
  it('does nothing on macOS or Windows', () => {
    expect(headlessRerun(['/x/Luxprax', '--agent-setup'], 'darwin')).toBeNull()
    expect(headlessRerun(['/x/Luxprax', '--agent-setup'], 'win32')).toBeNull()
  })
})

describe('rerunOutcome', () => {
  it("passes on the run's line and its exit code, 0 or 1", () => {
    expect(rerunOutcome({ status: 0, stdout: '{"ok":true}\n' }, '1.0.0')).toEqual({ line: '{"ok":true}\n', code: 0 })
    expect(rerunOutcome({ status: 1, stdout: '{"ok":false}\n' }, '1.0.0')).toEqual({ line: '{"ok":false}\n', code: 1 })
    expect(rerunOutcome({ status: 133, stdout: '{"ok":false}' }, '1.0.0')).toEqual({ line: '{"ok":false}\n', code: 1 })
  })
  it('reports a failure where the run printed nothing: not started, or ended by a signal', () => {
    const notStarted = rerunOutcome({ status: null, stdout: null, error: new Error('spawn EAGAIN') }, '1.0.0')
    expect(notStarted.code).toBe(1)
    expect(JSON.parse(notStarted.line)).toMatchObject({ app: 'luxprax', appVersion: '1.0.0', ok: false, commands: [], error: 'the headless run could not be started: spawn EAGAIN' })
    const killed = rerunOutcome({ status: null, signal: 'SIGKILL', stdout: '' }, '1.0.0')
    expect(JSON.parse(killed.line).error).toBe('the headless run ended without a line (signal SIGKILL)')
    expect(killed.line.endsWith('\n')).toBe(true)
  })
})
