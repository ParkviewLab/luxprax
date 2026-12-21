// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The weekly check started by the button: the options given
// to Claude Code, the finding of the executable, the prompt, and the run,
// with an injected starter of processes, so that no process is started.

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
  reportName,
  reportsFolder,
  runEnvironment,
  signInFrom,
  askSignedIn,
  SIGN_IN_TIMEOUT_MS,
  taskFilePath,
  STARTED_BY_BUTTON,
  BUTTON_EFFORT,
  GRACE_MS,
} from '../src/main/weeklyCheck.js'
import { AGENT_PORT } from '../src/main/agentServer.js'
import { localDate } from '../src/main/readers/matter.js'

const LIBRARY = '/Users/someone/dev/ObsidianVaults/LibraryVault'
const REPORTS = `${LIBRARY}/Luxprax/Weekly checks`
const REPORT = `${REPORTS}/2026-12-06.md`
const TASK = '---\nname: luxprax-weekly-check\nmodel: sonnet\ndescription: The check.\n---\n\nYou are performing one run.\n\n## Steps\n\nDo them.\n\n'

/** The value of an option in an argument list. */
const valueOf = (args, option) => args[args.indexOf(option) + 1]

describe('the options given to Claude Code', () => {
  const args = claudeArguments({ model: 'sonnet', effort: 'high', report: REPORT })
  const settings = JSON.parse(valueOf(args, '--settings'))
  const { allow, deny } = settings.permissions

  it('runs in print mode with the named model, asking nothing', () => {
    expect(args[0]).toBe('-p')
    expect(valueOf(args, '--model')).toBe('sonnet')
    expect(valueOf(args, '--permission-mode')).toBe('dontAsk')
    expect(valueOf(args, '--permission-prompts')).toBe('none')
    expect(settings.permissions.defaultMode).toBe('dontAsk')
    expect(claudeArguments({ model: 'opus', effort: 'high', report: REPORT })).toContain('opus')
  })

  it('adds each repository folder as a working folder, and none where there are none', () => {
    const withFolders = claudeArguments({ model: 'sonnet', effort: 'high', report: REPORT, repositoryFolders: ['/r/one', '/r/two'] })
    expect(withFolders.filter((a, i) => withFolders[i - 1] === '--add-dir')).toEqual(['/r/one', '/r/two'])
    expect(withFolders.at(-2)).toBe('--settings')
    expect(args).not.toContain('--add-dir')
  })

  it('runs at the effort it is given, which it requires', () => {
    expect(valueOf(args, '--effort')).toBe('high')
    const medium = claudeArguments({ model: 'opus', effort: 'medium', report: REPORT })
    expect(valueOf(medium, '--effort')).toBe('medium')
    expect(medium.at(-2)).toBe('--settings')
    expect(() => claudeArguments({ model: 'opus', report: REPORT })).toThrow(/effort/)
  })

  it('never bypasses the permissions', () => {
    const all = args.join(' ')
    for (const word of ['bypassPermissions', 'acceptEdits', '--dangerously-skip-permissions', '--allow-dangerously-skip-permissions']) expect(all).not.toContain(word)
  })

  it('carries no prompt among the arguments: every argument is an option or an option\'s value', () => {
    const options = ['-p', '--model', '--effort', '--permission-mode', '--permission-prompts', '--tools', '--strict-mcp-config', '--mcp-config', '--settings']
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

  it('denies any command with --output, by which git writes a file', () => {
    expect(deny).toContain('Bash(*--output*)')
  })

  it('denies gh api, git branch and git tag in any position, and allows none of them', () => {
    expect(deny).toEqual(expect.arrayContaining(['Bash(*gh api*)', 'Bash(*git branch*)', 'Bash(*git tag*)']))
    for (const c of ['gh api', 'git branch', 'git tag']) expect(allow.some((r) => r.includes(c))).toBe(false)
  })

  it('permits writing the run\'s report and no other file, by an Edit rule, which covers Write', () => {
    const writing = allow.filter((r) => /^(Write|Edit|MultiEdit|NotebookEdit)\b/.test(r))
    expect(writing).toEqual(['Edit(//Users/someone/dev/ObsidianVaults/LibraryVault/Luxprax/Weekly checks/2026-12-06.md)'])
    expect(allow.some((r) => r.startsWith('Write'))).toBe(false)
    expect(allow.some((r) => r.includes('*') && !r.startsWith('Bash('))).toBe(false)
  })

  it('writes each parenthesis of a numbered report\'s name as a one-character wildcard in the rule', () => {
    const numbered = JSON.parse(valueOf(claudeArguments({ model: 'sonnet', effort: 'high', report: `${REPORTS}/2026-12-06 (2).md` }), '--settings'))
    const writing = numbered.permissions.allow.filter((r) => r.startsWith('Edit'))
    expect(writing).toEqual(['Edit(//Users/someone/dev/ObsidianVaults/LibraryVault/Luxprax/Weekly checks/2026-12-06 ?2?.md)'])
    const tenth = JSON.parse(valueOf(claudeArguments({ model: 'sonnet', effort: 'high', report: `${REPORTS}/2026-12-06 (10).md` }), '--settings'))
    expect(tenth.permissions.allow.filter((r) => r.startsWith('Edit'))).toEqual([`Edit(/${REPORTS}/2026-12-06 ?10?.md)`])
  })

  it('requires the absolute path of the report', () => {
    expect(() => claudeArguments({ model: 'opus', effort: 'high' })).toThrow(/report/)
    expect(() => claudeArguments({ model: 'opus', effort: 'high', report: 'Weekly checks/2026-12-06.md' })).toThrow(/report/)
  })

  it('turns hooks off, so that no hook keeps the run alive after its report', () => {
    expect(settings.disableAllHooks).toBe(true)
  })

  it('permits reading without restriction, and gh and git for reading only', () => {
    expect(allow).toEqual(expect.arrayContaining(['Read', 'Glob', 'Grep', 'Bash(git log *)', 'Bash(gh pr view *)']))
    const bash = allow.filter((r) => r.startsWith('Bash'))
    for (const rule of bash) expect(rule).toMatch(/^Bash\((git|gh) [a-z-]+( [a-z-]+)?( \*)?\)$/)
    // `git ls-remote --upload-pack=<program>` runs that program.
    expect(bash.some((r) => r.includes('ls-remote'))).toBe(false)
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
    expect(runEnvironment({ env: {}, home, claude: '/x/claude' }).GIT_OPTIONAL_LOCKS).toBe('0')
    expect(env.PATH.split(':')).toEqual(['/x/bin', '/usr/bin', '/bin', '/opt/homebrew/bin', '/usr/local/bin', join(home, '.local/bin')])
  })

  it('gives the readers the same PATH where no claude is given, so that a Luxprax started at login finds Homebrew\'s gh', () => {
    const env = runEnvironment({ env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin' }, home })
    expect(env.PATH.split(':')).toEqual(['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/opt/homebrew/bin', '/usr/local/bin', join(home, '.local/bin')])
  })
})

describe('whether Claude Code is signed in', () => {
  it('is decided by the JSON\'s loggedIn where it is a boolean, whatever the exit code', () => {
    expect(signInFrom({ code: 0, stdout: '{"loggedIn": true, "email": "x"}' })).toEqual({ signedIn: true })
    expect(signInFrom({ code: 1, stdout: '{"loggedIn": false}' })).toEqual({ signedIn: false })
    expect(signInFrom({ code: 0, stdout: '{"loggedIn": false}' })).toEqual({ signedIn: false })
    expect(signInFrom({ code: 1, stdout: '{"loggedIn": true}' })).toEqual({ signedIn: true })
    expect(signInFrom({ code: 2, stdout: '{"loggedIn": true}' })).toEqual({ signedIn: true })
  })

  it('is decided by the exit code where the output is not such JSON: 0 signed in, 1 signed out', () => {
    expect(signInFrom({ code: 0, stdout: 'Logged in' })).toEqual({ signedIn: true })
    expect(signInFrom({ code: 1, stdout: '' })).toEqual({ signedIn: false })
    expect(signInFrom({ code: 0, stdout: '{"loggedIn": "true"}' })).toEqual({ signedIn: true })
    expect(signInFrom({ code: 1, stdout: '{"other": 1}' })).toEqual({ signedIn: false })
  })

  it('is unknown, with a short reason that repeats none of the output, in every other case', () => {
    const cases = [
      [{ timedOut: true, stdout: '{"loggedIn": true}' }, 'claude auth status gave no answer within 15 seconds.'],
      [{ error: 'spawn /x/claude ENOENT' }, 'claude auth status could not be run: spawn /x/claude ENOENT'],
      [{ code: 2, stdout: 'someone@example.org' }, 'claude auth status ended with code 2 and did not say whether Claude Code is signed in.'],
      [{ code: null, signal: 'SIGKILL', stdout: '' }, 'claude auth status was ended by the signal SIGKILL.'],
    ]
    for (const [input, unknown] of cases) expect(signInFrom(input)).toEqual({ unknown })
  })

  it('is asked of claude auth status with the run\'s environment, a limit of 15 seconds and no shell, its standard input closed', async () => {
    const calls = []
    const stdin = { ended: false, on() {}, end() { this.ended = true } }
    const execFile = (cmd, args, options, done) => {
      calls.push({ cmd, args, options })
      queueMicrotask(() => done(null, '{"loggedIn": true}', ''))
      return { stdin }
    }
    expect(await askSignedIn({ claude: '/x/claude', env: { PATH: '/x' }, execFile })).toEqual({ signedIn: true })
    expect(calls).toEqual([{ cmd: '/x/claude', args: ['auth', 'status'], options: expect.objectContaining({ env: { PATH: '/x' }, timeout: 15000, shell: false }) }])
    expect(SIGN_IN_TIMEOUT_MS).toBe(15000)
    expect(stdin.ended).toBe(true)
  })

  it('reads node\'s errors: an exit code, a timeout, a failure to run', async () => {
    const answering = (err, stdout = '') => (cmd, args, options, done) => (queueMicrotask(() => done(err, stdout, '')), {})
    const exit = (code) => Object.assign(new Error('Command failed'), { code, killed: false, signal: null })
    expect(await askSignedIn({ claude: '/x', env: {}, execFile: answering(exit(1), '{"loggedIn": false}') })).toEqual({ signedIn: false })
    expect(await askSignedIn({ claude: '/x', env: {}, execFile: answering(exit(1), 'not json') })).toEqual({ signedIn: false })
    expect(await askSignedIn({ claude: '/x', env: {}, execFile: answering(exit(3)) })).toHaveProperty('unknown')
    const timeout = Object.assign(new Error('Command failed'), { code: null, killed: true, signal: 'SIGTERM' })
    expect((await askSignedIn({ claude: '/x', env: {}, execFile: answering(timeout, '{"loggedIn": true}') })).unknown).toMatch(/no answer within 15 seconds/)
    const missing = Object.assign(new Error('spawn /x ENOENT'), { code: 'ENOENT' })
    expect((await askSignedIn({ claude: '/x', env: {}, execFile: answering(missing) })).unknown).toBe('claude auth status could not be run: spawn /x ENOENT')
    const throws = () => {
      throw new Error('EACCES')
    }
    expect((await askSignedIn({ claude: '/x', env: {}, execFile: throws })).unknown).toMatch(/EACCES/)
  })
})

describe('the report\'s name', () => {
  const start = new Date(2026, 11, 6, 9, 30)

  it('is the local date of the run\'s start where no file of that name is in the folder', () => {
    expect(reportName(start, [])).toBe('2026-12-06.md')
    expect(reportName(start, ['2026-12-05.md', '2026-12-05 (2).md'])).toBe('2026-12-06.md')
    expect(reportName(new Date(2026, 0, 2, 23, 59), [])).toBe('2026-01-02.md')
  })

  it('takes the smallest run number not taken where the date\'s name is', () => {
    expect(reportName(start, ['2026-12-06.md'])).toBe('2026-12-06 (2).md')
    expect(reportName(start, ['2026-12-06.md', '2026-12-06 (2).md'])).toBe('2026-12-06 (3).md')
    expect(reportName(start, ['2026-12-06.md', '2026-12-06 (3).md'])).toBe('2026-12-06 (2).md')
  })

  it('counts any file in the folder as taken, the book\'s note and conflict copies among them, and nothing else', () => {
    const others = ['00 - Weekly checks.md', '2026-12-06.sync-conflict-20261206-101010-ABCDEFG.md', '2026-12-06 (2).md']
    expect(reportName(start, others)).toBe('2026-12-06.md')
    expect(reportName(start, [...others, '2026-12-06.md'])).toBe('2026-12-06 (3).md')
    expect(reportName(start, ['2026-12-06.MD'])).toBe('2026-12-06 (2).md')
  })

  it('is in the Library\'s Luxprax/Weekly checks', () => {
    expect(reportsFolder(LIBRARY)).toBe(REPORTS)
  })
})

describe('the task file and the prompt', () => {
  it('is found in the repository in a development build and in the resources when packaged', () => {
    expect(taskFilePath({ packaged: false, resourcesPath: '/r', appPath: '/repo' })).toBe('/repo/scheduled-tasks/luxprax-weekly-check/SKILL.md')
    expect(taskFilePath({ packaged: true, resourcesPath: '/r', appPath: '/r/app.asar' })).toBe('/r/scheduled-tasks/luxprax-weekly-check/SKILL.md')
  })

  it('is the body, its head left out, then a blank line, the report, the limit and who started it, in that order', () => {
    const prompt = promptFrom(TASK, REPORT, 20)
    expect(prompt.startsWith('You are performing one run.')).toBe(true)
    expect(prompt).not.toContain('model: sonnet')
    const lines = prompt.replace(/\n$/, '').split('\n')
    expect(lines.slice(-5)).toEqual(['Do them.', '', `Report: ${REPORT}`, 'Limit: 20 minutes', STARTED_BY_BUTTON])
    expect(lines.at(-1)).toBe('Started by: the button')
  })

  it('refuses a task file with no body, and a run with no report', () => {
    expect(() => promptFrom('---\nname: x\n---\n\n', REPORT, 20)).toThrow(/no prompt/)
    expect(() => promptFrom(TASK, undefined, 20)).toThrow(/report/)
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
  const asked = []
  const events = [] // the marker's, the prune's and the spawns', in the order they happened
  const problems = []
  let settings = { weeklyCheckModel: 'sonnet', weeklyCheckLimitMinutes: 20, library: LIBRARY, ...(over.settings ?? {}) }
  const runner = createCheckRunner({
    settings: () => settings,
    spawn: (cmd, args, options) => {
      events.push(['spawn'])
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
    signedIn: async (claude) => {
      asked.push(claude)
      if (over.signedInThrows) throw new Error(over.signedInThrows)
      return typeof over.signedIn === 'function' ? over.signedIn() : (over.signedIn ?? { signedIn: true })
    },
    readTask: async () => {
      if (over.noTask) throw new Error('ENOENT: no such file')
      return TASK
    },
    isFolder: async (path) => (path === REPORTS ? over.reports !== false : over.library !== false),
    readFolder: async (path) => {
      if (over.unreadable) throw new Error(over.unreadable)
      return path === REPORTS ? (over.listing ?? []) : []
    },
    environment: () => ({ PATH: '/bin' }),
    notFound: 'Claude Code was not found.',
    onState: (s) => states.push(s),
    marker: {
      elsewhere: async (path, at) => {
        events.push(['elsewhere', path, at.toISOString()])
        if (over.readFails) throw new Error(over.readFails)
        return over.elsewhere ?? null
      },
      set: async (path, o) => {
        events.push(['set', path, o.since.toISOString(), o.limitMinutes])
        if (over.setFails) throw new Error(over.setFails)
        return over.elsewhereAtSet ? { elsewhere: over.elsewhereAtSet } : { written: true }
      },
      clear: async (path) => {
        events.push(['clear', path])
        await over.clearGate
        if (over.clearFails) throw new Error(over.clearFails)
        return true
      },
    },
    prune: async (folder) => {
      events.push(['prune', folder])
      if (over.pruneFails) throw new Error(over.pruneFails)
    },
    onProblem: (what, err) => problems.push([what, err?.message]),
  })
  return { runner, started, signals, states, asked, events, problems, set: (s) => (settings = { ...settings, ...s }) }
}

/** The report's path for a run started at a moment, with no report of that day in the folder. */
const reportAt = (iso, suffix = '') => `${REPORTS}/${localDate(new Date(iso))}${suffix}.md`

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
    const report = reportAt('2026-12-06T18:00:00Z')
    expect(args).toEqual(claudeArguments({ model: 'sonnet', effort: BUTTON_EFFORT, report }))
    expect(options).toMatchObject({ cwd: LIBRARY, detached: true, env: { PATH: '/bin' } })
    expect(child.stdin.written).toBe(promptFrom(TASK, report, 20))
  })

  it('names the report before the run, after those of the folder, and permits that file alone', async () => {
    const date = localDate(new Date('2026-12-06T18:00:00Z'))
    const h = harness({ listing: ['00 - Weekly checks.md', `${date}.md`] })
    await h.runner.start()
    const { args, child } = h.started[0]
    const report = reportAt('2026-12-06T18:00:00Z', ' (2)')
    expect(child.stdin.written).toContain(`\nReport: ${report}\nLimit: 20 minutes\n`)
    const { allow } = JSON.parse(valueOf(args, '--settings')).permissions
    expect(allow.filter((r) => r.startsWith('Edit'))).toEqual([`Edit(/${REPORTS}/${date} ?2?.md)`])
  })

  it('takes the model and the limit from the settings in force', async () => {
    const h = harness({ settings: { weeklyCheckModel: 'opus', weeklyCheckLimitMinutes: 7 } })
    await h.runner.start()
    expect(valueOf(h.started[0].args, '--model')).toBe('opus')
    expect(h.started[0].child.stdin.written).toContain('Limit: 7 minutes\nStarted by: the button\n')
  })

  it('gives the run the repository folders in the settings', async () => {
    const h = harness({ settings: { repositoryFolders: ['/r/one'] } })
    await h.runner.start()
    expect(valueOf(h.started[0].args, '--add-dir')).toBe('/r/one')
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
    await vi.runAllTimersAsync()
    expect(h.runner.state()).toMatchObject({ state: 'failed', reason: 'Claude Code ended with code 1. It said: Error: not logged in' })
  })

  it('takes the reason from standard output before standard error', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.stdout.emit('data', 'Failed to authenticate: the session expired\n')
    h.started[0].child.stderr.emit('data', 'Warning: an unrelated matter\n')
    h.started[0].child.emit('close', 1, null)
    await vi.runAllTimersAsync()
    expect(h.runner.state()).toMatchObject({ state: 'failed', reason: 'Claude Code ended with code 1. It said: Failed to authenticate: the session expired' })
  })

  it('says to sign in, not the failure, where a run fails and Claude Code is then found signed out', async () => {
    let answer = { signedIn: true }
    const h = harness({ signedIn: () => answer })
    await h.runner.start()
    answer = { signedIn: false }
    vi.setSystemTime(new Date('2026-12-06T18:01:00Z'))
    h.started[0].child.stdout.emit('data', 'Failed to authenticate: the session expired\n')
    h.started[0].child.emit('close', 1, null)
    expect(h.runner.running()).toBe(true) // until the question is answered
    await vi.runAllTimersAsync()
    expect(h.runner.state()).toEqual({ state: 'signedOut', at: '2026-12-06T18:01:00.000Z' })
    expect(h.runner.running()).toBe(false)
    expect(h.asked).toHaveLength(2)
  })

  it('keeps the failure where the second question cannot be answered', async () => {
    let fail = false
    const h = harness({ signedIn: () => { if (fail) throw new Error('broken'); return { signedIn: true } } })
    await h.runner.start()
    fail = true
    h.started[0].child.emit('close', 3, null)
    await vi.runAllTimersAsync()
    expect(h.runner.state()).toMatchObject({ state: 'failed', reason: 'Claude Code ended with code 3.' })
  })

  it('starts no run once Luxprax is quitting, though the questions before it were under way', async () => {
    let release
    const h = harness({ signedIn: () => new Promise((resolve) => (release = () => resolve({ signedIn: true }))) })
    const starting = h.runner.start()
    await vi.waitFor(() => expect(h.asked).toHaveLength(1))
    await h.runner.stop('quit')
    release()
    expect(await starting).toEqual({ state: 'idle' }) // the state before the press, not "starting"
    expect(h.started).toHaveLength(0)
    expect(h.runner.running()).toBe(false)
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

  it('asks whether Claude Code is signed in, of the claude found, before starting it', async () => {
    const h = harness()
    await h.runner.start()
    expect(h.asked).toEqual(['/home/someone/.local/bin/claude'])
    expect(h.started).toHaveLength(1)
  })

  it('starts nothing where Claude Code is not signed in, says so, and starts once it is', async () => {
    let answer = { signedIn: false }
    const h = harness({ signedIn: () => answer })
    expect(await h.runner.start()).toEqual({ state: 'signedOut', at: '2026-12-06T18:00:00.000Z' })
    expect(h.started).toHaveLength(0)
    expect(h.runner.running()).toBe(false)
    answer = { signedIn: true }
    expect((await h.runner.start()).state).toBe('running')
    expect(h.started).toHaveLength(1)
  })

  it('starts nothing where it cannot be found out whether Claude Code is signed in, and says why', async () => {
    const h = harness({ signedIn: { unknown: 'it timed out.' } })
    expect(await h.runner.start()).toMatchObject({ state: 'unstartable', reason: 'Luxprax could not find out whether Claude Code is signed in: it timed out.' })
    expect(h.started).toHaveLength(0)
    expect(h.runner.running()).toBe(false)
    const thrown = harness({ signedInThrows: 'broken' })
    expect(await thrown.runner.start()).toMatchObject({ state: 'unstartable', reason: 'Luxprax could not find out whether Claude Code is signed in: broken' })
    expect(thrown.runner.running()).toBe(false)
  })

  it('could not be started where the task file, the Library, the model or the limit is wanting', async () => {
    expect((await harness({ noTask: true }).runner.start()).reason).toMatch(/task file could not be read/)
    expect((await harness({ library: false }).runner.start()).reason).toMatch(/Library's folder/)
    const noReports = harness({ reports: false })
    expect(await noReports.runner.start()).toMatchObject({ state: 'unstartable', reason: `The reports' folder was not found in the Library: ${REPORTS}.` })
    expect(noReports.asked).toHaveLength(0)
    expect((await harness({ unreadable: 'EACCES' }).runner.start()).reason).toBe('The reports\' folder could not be read: EACCES')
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
    expect(h.states.map((s) => s.state)).toEqual(['starting', 'running', 'finished'])
  })

  it('tells of the start at the press, before Claude Code has answered whether it is signed in', async () => {
    let release
    const h = harness({ signedIn: () => new Promise((resolve) => (release = () => resolve({ signedIn: false }))) })
    const starting = h.runner.start()
    expect(h.states).toEqual([{ state: 'starting', at: '2026-12-06T18:00:00.000Z' }])
    expect(h.runner.state().state).toBe('starting')
    expect(h.runner.running()).toBe(true)
    await vi.waitFor(() => expect(h.asked).toHaveLength(1))
    expect((await h.runner.start()).state).toBe('starting') // a second press does nothing
    release()
    expect((await starting).state).toBe('signedOut')
    expect(h.states.map((s) => s.state)).toEqual(['starting', 'signedOut'])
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

const BOOK = `${REPORTS}/00 - Weekly checks.md`

describe('the mark of a check in progress, and the old reports', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T18:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  const names = (h) => h.events.map((e) => e[0])

  it('reads the book\'s note afresh at the press, writes the mark immediately before the spawn, with the limit in force', async () => {
    const h = harness({ settings: { weeklyCheckLimitMinutes: 7 } })
    await h.runner.start()
    expect(h.events).toEqual([
      ['elsewhere', BOOK, '2026-12-06T18:00:00.000Z'],
      ['set', BOOK, '2026-12-06T18:00:00.000Z', 7],
      ['spawn'],
    ])
    h.started[0].child.emit('close', 0, null)
    await h.runner.settled()
    h.set({ weeklyCheckLimitMinutes: 9 })
    await h.runner.start()
    expect(h.events.filter((e) => e[0] === 'elsewhere')).toHaveLength(2)
    expect(h.events.filter((e) => e[0] === 'set').map((e) => e[3])).toEqual([7, 9])
  })

  it('removes the mark however the run ends: finished, at its limit, failed, quit, or the process failing to start', async () => {
    const ends = {
      finished: async (h) => h.started[0].child.emit('close', 0, null),
      failed: async (h) => (h.started[0].child.emit('close', 1, null), vi.runAllTimersAsync()),
      limit: async () => vi.advanceTimersByTimeAsync(20 * 60 * 1000),
      quit: async (h) => h.runner.stop('quit'),
      'process failing to start': async () => vi.advanceTimersByTimeAsync(0),
    }
    for (const [how, end] of Object.entries(ends)) {
      const h = harness({ failsToSpawn: how === 'process failing to start' })
      await h.runner.start()
      await end(h)
      await h.runner.settled()
      expect(h.events.filter((e) => e[0] === 'clear'), how).toEqual([['clear', BOOK]])
      expect(h.runner.running(), how).toBe(false)
      expect(names(h).indexOf('clear'), how).toBeGreaterThan(names(h).indexOf('set'))
    }
  })

  it('removes the mark where spawning throws', async () => {
    const h = harness({ spawnThrows: 'EACCES' })
    expect((await h.runner.start()).state).toBe('unstartable')
    expect(names(h)).toEqual(['elsewhere', 'set', 'spawn', 'clear'])
  })

  it('removes the mark where Luxprax began to quit before the spawn, and starts nothing', async () => {
    let release
    const h = harness({ signedIn: () => new Promise((resolve) => (release = () => resolve({ signedIn: true }))) })
    const starting = h.runner.start()
    await vi.waitFor(() => expect(h.asked).toHaveLength(1))
    await h.runner.stop('quit')
    release()
    await starting
    expect(h.started).toHaveLength(0)
    expect(names(h)).toEqual(['elsewhere', 'set', 'clear'])
  })

  it('writes no mark, so removes none, where no run is started for want of a sign-in or of Claude Code', async () => {
    for (const over of [{ signedIn: { signedIn: false } }, { claude: null }]) {
      const h = harness(over)
      await h.runner.start()
      await h.runner.settled()
      expect(names(h)).toEqual(['elsewhere'])
    }
  })

  it('makes a quit wait until the removal of the mark has been attempted', async () => {
    let release
    const clearGate = new Promise((resolve) => (release = resolve))
    const h = harness({ clearGate })
    await h.runner.start()
    let done = false
    h.runner.stop('quit').then(() => (done = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(h.runner.state().state).toBe('failed') // the state is told at once
    expect(done).toBe(false)
    release()
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toBe(true)
    expect(names(h).at(-1)).toBe('clear')
  })

  it('starts nothing where another computer marks a check running, says where and since when, and can be pressed again', async () => {
    const h = harness({ elsewhere: { on: 'other-room', since: '2026-12-06T17:50:00+00:00' } })
    const state = await h.runner.start()
    expect(state).toEqual({ state: 'elsewhere', on: 'other-room', since: '2026-12-06T17:50:00+00:00' })
    expect(h.runner.state()).toEqual(state)
    expect(h.runner.running()).toBe(false)
    expect(h.started).toHaveLength(0)
    expect(names(h)).toEqual(['elsewhere']) // no mark written, none removed
    expect(h.asked).toHaveLength(0) // not even Claude Code's sign-in is asked
    expect(h.states.map((s) => s.state)).toEqual(['starting', 'elsewhere'])
  })

  it('starts nothing where another computer\'s mark has come since the press was answered, and writes and removes nothing', async () => {
    const h = harness({ elsewhereAtSet: { on: 'other-room', since: '2026-12-06T17:59:00+00:00' } })
    const state = await h.runner.start()
    expect(state).toEqual({ state: 'elsewhere', on: 'other-room', since: '2026-12-06T17:59:00+00:00' })
    expect(names(h)).toEqual(['elsewhere', 'set'])
    expect(h.started).toHaveLength(0)
    expect(h.runner.running()).toBe(false)
    await h.runner.settled()
    expect(names(h)).toEqual(['elsewhere', 'set']) // none removed: it is not this runner's
  })

  it('asks the note again at each press: a mark that has gone lets the next press start', async () => {
    let elsewhere = { on: 'other-room', since: '2026-12-06T17:50:00+00:00' }
    const events = []
    const runner = createCheckRunner({
      settings: () => ({ weeklyCheckModel: 'sonnet', weeklyCheckLimitMinutes: 20, library: LIBRARY }),
      spawn: () => { const c = fakeChild(); queueMicrotask(() => c.emit('spawn')); return c },
      killGroup: () => {},
      findClaude: async () => '/c/claude',
      signedIn: async () => ({ signedIn: true }),
      readTask: async () => TASK,
      isFolder: async () => true,
      readFolder: async () => [],
      environment: () => ({}),
      notFound: 'x',
      marker: { elsewhere: async () => (events.push('read'), elsewhere), set: async () => (events.push('set'), { written: true }), clear: async () => events.push('clear') },
    })
    expect((await runner.start()).state).toBe('elsewhere')
    expect((await runner.start()).state).toBe('elsewhere')
    elsewhere = null
    expect((await runner.start()).state).toBe('running')
    expect(events).toEqual(['read', 'read', 'read', 'set'])
  })

  it('never stops or fails a run for a mark that cannot be read, written or removed, and logs it', async () => {
    const h = harness({ readFails: 'EACCES read', setFails: 'changed since', clearFails: 'EACCES clear' })
    expect((await h.runner.start()).state).toBe('running')
    h.started[0].child.emit('close', 0, null)
    await h.runner.settled()
    expect(h.runner.state().state).toBe('finished')
    expect(h.problems.map((p) => p[1])).toEqual(['EACCES read', 'changed since'])
    // The mark was not written, so none is removed: no failure to clear is met.
    expect(names(h)).toEqual(['elsewhere', 'set', 'spawn', 'prune'])
    const g = harness({ clearFails: 'EACCES clear' })
    await g.runner.start()
    g.started[0].child.emit('close', 0, null)
    await g.runner.settled()
    expect(g.runner.state().state).toBe('finished')
    expect(g.problems).toEqual([['The mark of the check in progress could not be removed', 'EACCES clear']])
    await g.runner.start()
    expect(g.started).toHaveLength(2)
  })

  it('does not let a later run\'s mark be removed by an earlier run\'s removal: the steps follow one another in the order asked', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.emit('close', 0, null)
    await h.runner.start() // pressed at once, before the removal has been attempted
    await h.runner.settled()
    const marks = h.events.filter((e) => ['set', 'clear', 'elsewhere'].includes(e[0])).map((e) => e[0])
    expect(marks).toEqual(['elsewhere', 'set', 'clear', 'elsewhere', 'set'])
  })

  it('trashes the old reports after a run that finished, in the reports\' folder, and after no other end', async () => {
    const h = harness()
    await h.runner.start()
    h.started[0].child.emit('close', 0, null)
    await h.runner.settled()
    expect(h.events.at(-1)).toEqual(['prune', REPORTS])
    expect(names(h).indexOf('prune')).toBeGreaterThan(names(h).indexOf('clear'))
    for (const end of [(g) => g.started[0].child.emit('close', 1, null), (g) => g.runner.stop('quit'), () => vi.advanceTimersByTimeAsync(20 * 60 * 1000)]) {
      const g = harness()
      await g.runner.start()
      await end(g)
      await vi.runAllTimersAsync()
      await g.runner.settled()
      expect(names(g)).not.toContain('prune')
    }
  })

  it('logs a failure to trash and changes no state, the run being finished and the next press free', async () => {
    const h = harness({ pruneFails: 'no trash' })
    await h.runner.start()
    h.started[0].child.emit('close', 0, null)
    await h.runner.settled()
    expect(h.runner.state().state).toBe('finished')
    expect(h.problems).toEqual([['The old reports could not be trashed', 'no trash']])
    expect(h.states.map((s) => s.state)).toEqual(['starting', 'running', 'finished'])
    expect(h.runner.running()).toBe(false)
  })

  it('works with no marker and no pruning given', async () => {
    const runner = createCheckRunner({
      settings: () => ({ weeklyCheckModel: 'sonnet', weeklyCheckLimitMinutes: 20, library: LIBRARY }),
      spawn: () => { const c = fakeChild(); queueMicrotask(() => c.emit('spawn')); setTimeout(() => c.emit('close', 0, null), 0); return c },
      killGroup: () => {},
      findClaude: async () => '/c/claude',
      signedIn: async () => ({ signedIn: true }),
      readTask: async () => TASK,
      isFolder: async () => true,
      readFolder: async () => [],
      environment: () => ({}),
      notFound: 'x',
    })
    expect((await runner.start()).state).toBe('running')
    await vi.advanceTimersByTimeAsync(1)
    await runner.settled()
    expect(runner.state().state).toBe('finished')
  })
})
