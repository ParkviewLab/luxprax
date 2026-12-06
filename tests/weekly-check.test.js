// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The weekly check started by the button: the options given to Claude Code,
// the finding of the executable, the prompt, and the run, with an injected
// starter of processes, so that no process is started.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import {
  claudeArguments,
  claudeCandidates,
  createCheckRunner,
  findClaude,
  handleCheck,
  notFoundReason,
  promptFrom,
  runEnvironment,
  taskFilePath,
  STARTED_BY_BUTTON,
  GRACE_MS,
} from '../src/main/weeklyCheck.js'
import { AGENT_PORT } from '../src/main/agentServer.js'

const LIBRARY = '/Users/someone/dev/ObsidianVaults/LibraryVault'
const REPORTS = `${LIBRARY}/Luxprax/Weekly checks`
const TASK = '---\nname: luxprax-weekly-check\nmodel: sonnet\ndescription: The check.\n---\n\nYou are performing one run.\n\n## Steps\n\nDo them.\n\n'

/** The value of an option in an argument list. */
const valueOf = (args, option) => args[args.indexOf(option) + 1]

describe('the options given to Claude Code', () => {
  const args = claudeArguments({ model: 'sonnet', library: LIBRARY })
  const settings = JSON.parse(valueOf(args, '--settings'))
  const { allow, deny } = settings.permissions

  it('runs in print mode with the named model, asking nothing', () => {
    expect(args[0]).toBe('-p')
    expect(valueOf(args, '--model')).toBe('sonnet')
    expect(valueOf(args, '--permission-mode')).toBe('dontAsk')
    expect(valueOf(args, '--permission-prompts')).toBe('none')
    expect(settings.permissions.defaultMode).toBe('dontAsk')
    expect(claudeArguments({ model: 'opus', library: LIBRARY })).toContain('opus')
  })

  it('never bypasses the permissions', () => {
    const all = args.join(' ')
    for (const word of ['bypassPermissions', 'acceptEdits', '--dangerously-skip-permissions', '--allow-dangerously-skip-permissions']) expect(all).not.toContain(word)
  })

  it('carries no prompt among the arguments: every argument is an option or an option\'s value', () => {
    const options = ['-p', '--model', '--permission-mode', '--permission-prompts', '--tools', '--strict-mcp-config', '--mcp-config', '--settings']
    const flags = args.filter((a) => a.startsWith('-'))
    expect(flags).toEqual(options)
    expect(args.at(-2)).toBe('--settings')
  })

  it('gives Luxprax\'s own server and no other', () => {
    expect(args).toContain('--strict-mcp-config')
    expect(JSON.parse(valueOf(args, '--mcp-config'))).toEqual({ mcpServers: { luxprax: { type: 'http', url: `http://127.0.0.1:${AGENT_PORT}/mcp` } } })
  })

  it('permits the three reading tools of the server and never spotlight', () => {
    expect(allow).toEqual(expect.arrayContaining(['mcp__luxprax__counts', 'mcp__luxprax__list_waiting', 'mcp__luxprax__list_spotlighted']))
    const server = allow.filter((r) => r.startsWith('mcp__'))
    expect(server.sort()).toEqual(['mcp__luxprax__counts', 'mcp__luxprax__list_spotlighted', 'mcp__luxprax__list_waiting'])
    expect(allow.some((r) => /spotlight(?!ed)/.test(r))).toBe(false)
    expect(deny).toContain('mcp__luxprax__spotlight')
  })

  it('gives no rule for writing a file outside the reports\' folder, and gives it by an Edit rule, which covers Write', () => {
    const writing = allow.filter((r) => /^(Write|Edit|MultiEdit|NotebookEdit)\b/.test(r))
    expect(writing).toEqual([`Edit(/${REPORTS}/**)`])
    expect(allow.some((r) => r.startsWith('Write'))).toBe(false)
  })

  it('turns hooks off, so that no hook keeps the run alive after its report', () => {
    expect(settings.disableAllHooks).toBe(true)
  })

  it('permits reading without restriction, and gh and git for reading only', () => {
    expect(allow).toEqual(expect.arrayContaining(['Read', 'Glob', 'Grep', 'Bash(git log *)', 'Bash(gh pr view *)']))
    const bash = allow.filter((r) => r.startsWith('Bash'))
    for (const rule of bash) expect(rule).toMatch(/^Bash\((git|gh) [a-z-]+( [a-z-]+)?( \*)?\)$/)
    for (const writing of ['push', 'commit', 'merge ', 'checkout', 'reset', 'tag', 'branch', 'gh api', 'pr merge', 'pr create', 'issue create', 'issue close']) {
      expect(bash.some((r) => r.includes(writing))).toBe(false)
    }
    expect(bash).not.toContain('Bash')
  })

  it('gives the built-in tools for reading, the shell and writing, and no others', () => {
    expect(valueOf(args, '--tools')).toBe('Read,Glob,Grep,Bash,Write,Edit')
  })
})

describe('finding Claude Code', () => {
  const home = '/home/someone'
  it('looks in PATH first, then in the installers\' places on macOS and Ubuntu', () => {
    const list = claudeCandidates({ env: { PATH: '/usr/bin:/custom/bin' }, home })
    expect(list.slice(0, 2)).toEqual(['/usr/bin/claude', '/custom/bin/claude'])
    expect(list).toEqual(expect.arrayContaining([join(home, '.local/bin/claude'), join(home, '.claude/local/claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude']))
    expect(new Set(list).size).toBe(list.length)
  })

  it('finds it in ~/.local/bin where PATH is the bare one an application started from the Finder has', async () => {
    const found = await findClaude({ env: { PATH: '/usr/bin:/bin' }, home, isExecutable: async (p) => p === join(home, '.local/bin/claude') })
    expect(found).toBe(join(home, '.local/bin/claude'))
  })

  it('finds nothing where no candidate can be run, and says where it looked', async () => {
    expect(await findClaude({ env: {}, home, isExecutable: async () => false })).toBeNull()
    const reason = notFoundReason({ home })
    expect(reason).toContain('Claude Code was not found')
    expect(reason).toContain(join(home, '.local/bin'))
  })

  it('gives the run a PATH with the usual folders of gh and git', () => {
    const env = runEnvironment({ env: { PATH: '/usr/bin:/bin', OTHER: 'x' }, home, claude: '/x/bin/claude' })
    expect(env.OTHER).toBe('x')
    expect(runEnvironment({ env: { CLAUDECODE: '1' }, home, claude: '/x/claude' })).not.toHaveProperty('CLAUDECODE')
    expect(env.PATH.split(':')).toEqual(['/x/bin', '/usr/bin', '/bin', '/opt/homebrew/bin', '/usr/local/bin', join(home, '.local/bin')])
  })
})

describe('the task file and the prompt', () => {
  it('is found in the repository in a development build and in the resources when packaged', () => {
    expect(taskFilePath({ packaged: false, resourcesPath: '/r', appPath: '/repo' })).toBe('/repo/scheduled-tasks/luxprax-weekly-check/SKILL.md')
    expect(taskFilePath({ packaged: true, resourcesPath: '/r', appPath: '/r/app.asar' })).toBe('/r/scheduled-tasks/luxprax-weekly-check/SKILL.md')
  })

  it('is the body, its head left out, then a blank line, the limit and who started it, in that order', () => {
    const prompt = promptFrom(TASK, 20)
    expect(prompt.startsWith('You are performing one run.')).toBe(true)
    expect(prompt).not.toContain('model: sonnet')
    const lines = prompt.replace(/\n$/, '').split('\n')
    expect(lines.slice(-4)).toEqual(['Do them.', '', 'Limit: 20 minutes', STARTED_BY_BUTTON])
    expect(lines.at(-1)).toBe('Started by: the button')
  })

  it('refuses a task file with no body', () => {
    expect(() => promptFrom('---\nname: x\n---\n\n', 20)).toThrow(/no prompt/)
  })
})

/** A child process, faked: it records its prompt and the signals sent to it. */
function fakeChild(pid = 4242) {
  const child = new EventEmitter()
  child.pid = pid
  child.stdout = new EventEmitter()
  child.stderr = new EventEmitter()
  child.stdin = { written: null, on() {}, end(text) { this.written = text } }
  return child
}

function harness(over = {}) {
  const started = []
  const signals = []
  const states = []
  let settings = { weeklyCheckModel: 'sonnet', weeklyCheckLimitMinutes: 20, library: LIBRARY, ...(over.settings ?? {}) }
  const runner = createCheckRunner({
    settings: () => settings,
    spawn: (cmd, args, options) => {
      if (over.spawnThrows) throw new Error(over.spawnThrows)
      const child = fakeChild()
      started.push({ cmd, args, options, child })
      queueMicrotask(() => (over.failsToSpawn ? child.emit('error', new Error('spawn EACCES')) : child.emit('spawn')))
      return child
    },
    killGroup: (pid, signal) => {
      signals.push([pid, signal])
      const child = started.at(-1)?.child
      if (over.neverCloses || (over.ignoresTerm && signal === 'SIGTERM')) return
      queueMicrotask(() => child.emit('close', null, signal))
    },
    findClaude: async () => ('claude' in over ? over.claude : '/home/someone/.local/bin/claude'),
    readTask: async () => {
      if (over.noTask) throw new Error('ENOENT: no such file')
      return TASK
    },
    isFolder: async () => over.library !== false,
    environment: () => ({ PATH: '/bin' }),
    notFound: 'Claude Code was not found.',
    onState: (s) => states.push(s),
  })
  return { runner, started, signals, states, set: (s) => (settings = { ...settings, ...s }) }
}

describe('the run started by the button', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T18:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('starts Claude Code in the Library, with the options, the prompt on standard input, in a group of its own', async () => {
    const h = harness()
    const state = await h.runner.start()
    expect(state).toMatchObject({ state: 'running', since: '2026-12-06T18:00:00.000Z', limitMinutes: 20 })
    expect(h.started).toHaveLength(1)
    const { cmd, args, options, child } = h.started[0]
    expect(cmd).toBe('/home/someone/.local/bin/claude')
    expect(args).toEqual(claudeArguments({ model: 'sonnet', library: LIBRARY }))
    expect(options).toMatchObject({ cwd: LIBRARY, detached: true, env: { PATH: '/bin' } })
    expect(child.stdin.written).toBe(promptFrom(TASK, 20))
  })

  it('takes the model and the limit from the settings in force', async () => {
    const h = harness({ settings: { weeklyCheckModel: 'opus', weeklyCheckLimitMinutes: 7 } })
    await h.runner.start()
    expect(valueOf(h.started[0].args, '--model')).toBe('opus')
    expect(h.started[0].child.stdin.written).toContain('Limit: 7 minutes\nStarted by: the button\n')
  })

  it('runs one at a time: a second press whilst one runs starts nothing', async () => {
    const h = harness()
    const [a, b] = await Promise.all([h.runner.start(), h.runner.start()])
    expect(h.started).toHaveLength(1)
    expect(a.state).toBe('running')
    expect(b.state).not.toBe('unstartable')
    await h.runner.start()
    expect(h.started).toHaveLength(1)
    expect(h.runner.running()).toBe(true)
  })

  it('finishes when Claude Code ends well, and can be started again', async () => {
    const h = harness()
    await h.runner.start()
    vi.setSystemTime(new Date('2026-12-06T18:12:00Z'))
    h.started[0].child.emit('close', 0, null)
    expect(h.runner.state()).toEqual({ state: 'finished', since: '2026-12-06T18:00:00.000Z', at: '2026-12-06T18:12:00.000Z' })
    expect(h.runner.running()).toBe(false)
    await h.runner.start()
    expect(h.started).toHaveLength(2)
  })

  it('ends with a failure and its reason where Claude Code ends otherwise', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.stderr.emit('data', 'something\nError: not logged in\n')
    h.started[0].child.emit('close', 1, null)
    expect(h.runner.state()).toMatchObject({ state: 'failed', reason: 'Claude Code ended with code 1. It said: Error: not logged in' })
  })

  it('takes the reason from standard output before standard error', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.stdout.emit('data', 'Failed to authenticate: the session expired\n')
    h.started[0].child.stderr.emit('data', 'Warning: an unrelated matter\n')
    h.started[0].child.emit('close', 1, null)
    expect(h.runner.state()).toMatchObject({ state: 'failed', reason: 'Claude Code ended with code 1. It said: Failed to authenticate: the session expired' })
  })

  it('stops the run and whatever it started at its limit, and says so', async () => {
    const h = harness({ settings: { weeklyCheckLimitMinutes: 20 } })
    await h.runner.start()
    await vi.advanceTimersByTimeAsync(20 * 60 * 1000 - 1)
    expect(h.signals).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(h.signals).toEqual([[4242, 'SIGTERM']])
    expect(h.runner.state()).toMatchObject({ state: 'limit', limitMinutes: 20 })
  })

  it('forces the end after the grace where the run does not end on SIGTERM', async () => {
    const h = harness({ ignoresTerm: true, settings: { weeklyCheckLimitMinutes: 1 } })
    await h.runner.start()
    await vi.advanceTimersByTimeAsync(60 * 1000)
    expect(h.signals).toEqual([[4242, 'SIGTERM']])
    expect(h.runner.state().state).toBe('running')
    await vi.advanceTimersByTimeAsync(GRACE_MS)
    expect(h.signals).toEqual([[4242, 'SIGTERM'], [4242, 'SIGKILL']])
    expect(h.runner.state().state).toBe('limit')
  })

  it('lets quitting go on where no end is reported even after SIGKILL', async () => {
    const h = harness({ neverCloses: true })
    await h.runner.start()
    let done = false
    h.runner.stop('quit').then(() => (done = true))
    await vi.advanceTimersByTimeAsync(GRACE_MS)
    expect(h.signals).toEqual([[4242, 'SIGTERM'], [4242, 'SIGKILL']])
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(GRACE_MS)
    expect(done).toBe(true)
    expect(h.runner.running()).toBe(false)
    expect(h.runner.state().state).toBe('failed')
  })

  it('stops the run when Luxprax quits, resolving once it has ended', async () => {
    const h = harness()
    await h.runner.start()
    await h.runner.stop('quit')
    expect(h.signals).toEqual([[4242, 'SIGTERM']])
    expect(h.runner.running()).toBe(false)
    expect(h.runner.state().state).toBe('failed')
    await h.runner.stop('quit') // nothing running: resolves at once
  })

  it('could not be started, with a reason, where Claude Code is not found', async () => {
    const h = harness({ claude: null })
    expect(await h.runner.start()).toMatchObject({ state: 'unstartable', reason: 'Claude Code was not found.' })
    expect(h.started).toHaveLength(0)
    expect(h.runner.running()).toBe(false)
  })

  it('could not be started where the task file, the Library, the model or the limit is wanting', async () => {
    expect((await harness({ noTask: true }).runner.start()).reason).toMatch(/task file could not be read/)
    expect((await harness({ library: false }).runner.start()).reason).toMatch(/Library's folder/)
    expect((await harness({ settings: { weeklyCheckModel: 'fable' } }).runner.start()).reason).toMatch(/model/)
    expect((await harness({ settings: { weeklyCheckLimitMinutes: 0 } }).runner.start()).reason).toMatch(/limit/)
    expect((await harness({ spawnThrows: 'EACCES' }).runner.start()).reason).toMatch(/could not be started: EACCES/)
  })

  it('could not be started where the process fails to start', async () => {
    const h = harness({ failsToSpawn: true })
    await h.runner.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(h.runner.state()).toMatchObject({ state: 'unstartable', reason: 'Claude Code could not be started: spawn EACCES' })
    expect(h.runner.running()).toBe(false)
  })

  it('tells each state as it changes', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.emit('close', 0, null)
    expect(h.states.map((s) => s.state)).toEqual(['running', 'finished'])
  })

  it('answers the window by check:get and check:run', async () => {
    const h = harness()
    const handlers = new Map()
    handleCheck({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, runner: h.runner })
    expect([...handlers.keys()]).toEqual(['check:get', 'check:run'])
    expect(handlers.get('check:get')()).toEqual({ state: 'idle' })
    expect((await handlers.get('check:run')()).state).toBe('running')
  })
})
