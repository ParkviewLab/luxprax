// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The run of the weekly check (design section 7; requirements 9 and 11),
// started by the button alone (the owner's ruling of 7 December 2026: Luxprax
// never runs the check on a schedule). Luxprax starts Claude Code for one
// run: the prompt is the body of the task file
// `scheduled-tasks/luxprax-weekly-check/SKILL.md` followed, after a blank
// line, by three final lines, "Report: <path>", the one file the run may
// write, which Luxprax names before the run, "Limit: <n> minutes" and
// "Started by: the button" (a contract with the task file); the model and
// effort are the settings' model at high effort; the working folder is the
// Library; and the run is stopped at the settings' limit of time. One run at
// a time. The run's state is held here and told to the window.
//
// Kept free of Electron, as reading.js is: the starter of processes, the
// signals, the timers and the finding of files are given, so that tests start
// no process.
//
// Stopping, at the limit and when Luxprax quits: the run is started as the
// leader of a process group of its own, so that a signal to the group reaches
// whatever it started (its shell commands among them); the group is sent
// SIGTERM, and SIGKILL after GRACE_MS where it has not ended; where even then
// no end is reported (a descendant holding the run's output open), the run
// is taken as ended after a further GRACE_MS, so that quitting never waits
// for ever.

import { basename, delimiter, dirname, isAbsolute, join } from 'node:path'
import { parseNote } from './readers/frontmatter.js'
import { localDate } from './readers/matter.js'
import { AGENT_HOST, AGENT_PORT } from './agentServer.js'
import { MAX_LIMIT_MINUTES, MODELS } from './settings-choices.js'
import { BOOK_NOTE } from './checkMarker.js'

/** The task file's name, and the folder of its file. */
export const TASK = 'luxprax-weekly-check'

/** The final line of the prompt of a run started by the button (a contract with the task file). */
export const STARTED_BY_BUTTON = 'Started by: the button'

/** The effort of a run, whatever its model. */
export const BUTTON_EFFORT = 'high'

/** How long a run is given to end after SIGTERM before it is ended by SIGKILL. */
export const GRACE_MS = 5000

/** The reports' folder within the Library (design section 7). */
export const reportsFolder = (library) => join(library, 'Luxprax', 'Weekly checks')

/**
 * The name of a run's report (the owner's ruling of 6 December 2026, "Yes,
 * one file"): `YYYY-MM-DD.md` by the local date of the run's start, or, where
 * a file of that name is in the folder, `YYYY-MM-DD (2).md`, `(3)` and so on,
 * the smallest number not taken. Any name in the folder counts as taken, the
 * book's note and Syncthing's conflict copies among them; names are compared
 * without regard to case, as macOS's file system compares them.
 * @param {Date} start  the run's start
 * @param {string[]} taken  the names in the reports' folder
 * @returns {string}
 */
export function reportName(start, taken) {
  const names = new Set(taken.map((n) => String(n).toLowerCase()))
  const date = localDate(start)
  if (!names.has(`${date}.md`)) return `${date}.md`
  let n = 2
  while (names.has(`${date} (${n}).md`)) n += 1
  return `${date} (${n}).md`
}

/**
 * The task file, in a development build (the repository's root, which is the
 * application's path) and in the packaged application (its resources, where
 * electron-builder.yml copies it).
 * @param {{packaged: boolean, resourcesPath: string, appPath: string}} o
 */
export function taskFilePath({ packaged, resourcesPath, appPath }) {
  return join(packaged ? resourcesPath : appPath, 'scheduled-tasks', TASK, 'SKILL.md')
}

/**
 * The prompt of a run: the task file's body, its head left out, followed
 * after one blank line by three final lines: the absolute path of the report,
 * the one file the run writes; the limit in force, by which the run knows
 * when to stop examining and write its report; and what started it, which
 * stays the very last line.
 * @param {string} text  the task file
 * @param {string} report  the report's absolute path (reportName, in reportsFolder)
 * @param {number} limitMinutes  the settings' limit, whole minutes
 * @returns {string}
 */
export function promptFrom(text, report, limitMinutes) {
  if (typeof report !== 'string' || !report) throw new Error('A run needs the path of its report.')
  const body = parseNote(String(text)).body.trim()
  if (!body.trim()) throw new Error('The task file has no prompt in its body.')
  return `${body}\n\nReport: ${report}\nLimit: ${limitMinutes} minutes\n${STARTED_BY_BUTTON}\n`
}

/**
 * Where Claude Code is looked for. An application started from the Finder or
 * a desktop launcher does not have the shell's PATH, so the folders of PATH
 * come first (a development build started from a shell has them) and then
 * the places Claude Code's installers use on macOS and Ubuntu: the native
 * installer's ~/.local/bin, the older local install in ~/.claude/local,
 * Homebrew's folders, and npm's global folders.
 * @param {{env: Object, home: string}} o
 * @returns {string[]}
 */
export function claudeCandidates({ env, home }) {
  const fromPath = String(env?.PATH ?? '')
    .split(delimiter)
    .filter(Boolean)
    .map((dir) => join(dir, 'claude'))
  const known = [
    join(home, '.local', 'bin', 'claude'),
    join(home, '.claude', 'local', 'claude'),
    '/opt/homebrew/bin/claude',
    '/usr/local/bin/claude',
    join(home, '.npm-global', 'bin', 'claude'),
    '/usr/bin/claude',
  ]
  return [...new Set([...fromPath, ...known])]
}

/**
 * The claude executable: the first candidate that is an executable file, or
 * null where there is none.
 * @param {{env: Object, home: string, isExecutable: (path: string) => Promise<boolean>}} o
 * @returns {Promise<string|null>}
 */
export async function findClaude({ env, home, isExecutable }) {
  for (const path of claudeCandidates({ env, home })) if (await isExecutable(path)) return path
  return null
}

/** What a person is told where Claude Code is not found. */
export function notFoundReason({ home }) {
  const places = claudeCandidates({ env: {}, home }).map((p) => dirname(p))
  return `Claude Code was not found. Luxprax looked in the folders of PATH and in ${places.join(', ')}. Install Claude Code, or link its claude command into ~/.local/bin, and press the button again.`
}

/**
 * The environment of the run: Luxprax's own, with the folders where claude,
 * gh and git are commonly installed added to PATH, so that the run's shell
 * commands find them though Luxprax was started from the Finder. The readers
 * start gh with it too, for the same reason; they pass no `claude`.
 */
export function runEnvironment({ env, home, claude }) {
  const dirs = [
    ...(claude ? [dirname(claude)] : []),
    ...String(env?.PATH ?? '').split(delimiter).filter(Boolean),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    join(home, '.local', 'bin'),
    '/usr/bin',
    '/bin',
  ]
  const out = { ...env, PATH: [...new Set(dirs)].join(delimiter) }
  // A Luxprax started from within a Claude Code session would otherwise pass
  // on the marker by which Claude Code takes itself to be nested.
  delete out.CLAUDECODE
  // `git status` may otherwise rewrite a clone's index, a write into the
  // owner's repository, and hold its lock against the owner's own commands.
  out.GIT_OPTIONAL_LOCKS = '0'
  return out
}

/** How long `claude auth status` is given to answer. */
export const SIGN_IN_TIMEOUT_MS = 15000

/**
 * Whether Claude Code is signed in, from the outcome of `claude auth status`
 * (the owner's ruling of 6 December 2026: a run is started only where it is
 * signed in, and nothing is guessed). The JSON it prints decides where its
 * `loggedIn` is a boolean; otherwise its exit code, 0 for signed in and 1 for
 * signed out, as its documentation gives; anything else is unknown. Nothing
 * of its output is kept or repeated, since it names the account.
 * @param {{code?: number|null, signal?: string|null, stdout?: string, timedOut?: boolean, error?: string}} o
 * @returns {{signedIn: true}|{signedIn: false}|{unknown: string}}
 */
export function signInFrom({ code = null, signal = null, stdout = '', timedOut = false, error = null }) {
  if (timedOut) return { unknown: `claude auth status gave no answer within ${SIGN_IN_TIMEOUT_MS / 1000} seconds.` }
  if (error) return { unknown: `claude auth status could not be run: ${error}` }
  let parsed = null
  try {
    parsed = JSON.parse(String(stdout))
  } catch {
    // Not JSON: the exit code decides.
  }
  if (typeof parsed?.loggedIn === 'boolean') return { signedIn: parsed.loggedIn }
  if (code === 0) return { signedIn: true }
  if (code === 1) return { signedIn: false }
  if (code == null && signal) return { unknown: `claude auth status was ended by the signal ${signal}.` }
  return { unknown: `claude auth status ended with code ${code} and did not say whether Claude Code is signed in.` }
}

/**
 * Asks Claude Code whether it is signed in: `<claude> auth status`, with the
 * run's environment, a limit of SIGN_IN_TIMEOUT_MS and no shell.
 * @param {{claude: string, env: Object, execFile: Function}} o  execFile is node's, or a fake
 * @returns {Promise<{signedIn: true}|{signedIn: false}|{unknown: string}>}
 */
export function askSignedIn({ claude, env, execFile }) {
  return new Promise((resolve) => {
    let child
    try {
      child = execFile(claude, ['auth', 'status'], { env, timeout: SIGN_IN_TIMEOUT_MS, shell: false, windowsHide: true }, (err, stdout) => {
        if (!err) return resolve(signInFrom({ code: 0, stdout }))
        if (err.killed) return resolve(signInFrom({ timedOut: true }))
        if (typeof err.code !== 'number' && !err.signal) return resolve(signInFrom({ error: err.message ?? String(err) }))
        resolve(signInFrom({ code: typeof err.code === 'number' ? err.code : null, signal: err.signal ?? null, stdout }))
      })
    } catch (err) {
      return resolve(signInFrom({ error: err?.message ?? String(err) }))
    }
    // Nothing is given on standard input, and it is closed, so that nothing waits on it.
    child?.stdin?.on?.('error', () => {})
    child?.stdin?.end?.()
  })
}

/** What the run's state carries where Claude Code's sign-in could not be found out. */
export const signInUnknownReason = (why) => `Luxprax could not find out whether Claude Code is signed in: ${why}`

/** The commands a run may use through Bash: gh and git, for reading only. */
export const READ_COMMANDS = [
  'git log',
  'git show',
  'git status',
  'git diff',
  'git rev-parse',
  'git ls-files',
  'git merge-base',
  'git describe',
  'git blame',
  'git for-each-ref',
  'git worktree list',
  'gh pr view',
  'gh pr list',
  'gh pr diff',
  'gh pr checks',
  'gh issue view',
  'gh issue list',
  'gh repo view',
  'gh repo list',
  'gh release view',
  'gh release list',
  'gh run view',
  'gh run list',
  'gh search',
]

/** Commands a run may never use, in any position (the owner's ruling of 6 December 2026, "Yes, deny it"). */
export const DENIED_COMMANDS = ['gh api', 'git branch', 'git tag']

/** The reading tools of Luxprax's server; its fourth, `spotlight`, is never permitted. */
export const SERVER_READING_TOOLS = ['counts', 'list_waiting', 'list_spotlighted']

/** The built-in tools the run is given at all. */
export const BUILT_IN_TOOLS = ['Read', 'Glob', 'Grep', 'Bash', 'Write', 'Edit']

/**
 * Every option given to Claude Code for a run, and so everything that
 * governs what the run may read, write and call, in one place.
 *
 * Confirmed by the run of 7 December 2026 made with the owner watching
 * (design section 7; decisions, "the run's options confirmed by the watched
 * run"): the names below are those of `claude --help` (Claude Code
 * 2.1.330), and the forms of the permission rules within `--settings` (the
 * Bash rules' patterns, the absolute path of the Edit rule), which `--help`
 * does not give, are those that run and the trials of 6 December confirmed.
 *
 * - `-p`: non-interactive print mode; the prompt is given on standard input,
 *   never as an argument, since several options below take lists and would
 *   take a prompt after them for one more item.
 * - `--model`: the settings' model for the check.
 * - `--effort`: high, whatever the model: on 6 December 2026
 *   six runs on Sonnet at the effort Claude Code applies by itself, medium,
 *   ended their own turn after 70 to 110 seconds with most matters
 *   unexamined, and two at high ran 357 and 408 seconds and ended by
 *   themselves; why medium stops so soon is not known.
 * - `--permission-mode dontAsk` and `--permission-prompts none`: nothing asks
 *   a question and waits; what is not permitted below is refused.
 * - `--tools`: the built-in tools the run has at all (no agents, no web).
 * - `--add-dir`, once for each of the settings' repository folders: Claude
 *   Code refuses a `cd` out of the run's folders, and so every form of `git`
 *   in a clone (`cd "<clone>" && git log`, `git -C`); with the folders added,
 *   a `cd` in one call and `git log` in the next run there, whilst editing,
 *   writing and `git commit` there stay refused (probes of 6 December 2026).
 * - `--strict-mcp-config` with `--mcp-config`: Luxprax's own server, already
 *   answering whilst Luxprax runs, and no other server.
 * - `--settings`: the permissions. Allowed: reading anywhere; gh and git for
 *   reading; the server's three reading tools; the file-editing tools only
 *   on the run's report, the one file named before the run (the owner's
 *   ruling of 6 December 2026, "Yes, one file"), by an Edit rule, which
 *   covers the Write tool as well (the first trial found a Write rule
 *   ignored: Claude Code matches only Edit rules in its file permission
 *   checks). In that rule each `(` and `)` of the file name is written `?`,
 *   the pattern's wildcard for one character, since whether a `)` within
 *   `Edit(...)` is read as part of the pattern is not known. Denied: the server's `spotlight`. Hooks are turned off
 *   (`disableAllHooks`). Also denied: any command with `--output`, since
 *   `git log --output=<file>` was found to write the file (`git diff` and
 *   `git show` take it too); a shell redirection was found refused. And any
 *   command with `gh api`, `git branch` or `git tag` (DENIED_COMMANDS).
 *
 * @param {{model: string, effort: string, report: string, repositoryFolders?: string[], port?: number, host?: string}} o
 *   report: the report's absolute path
 * @returns {string[]}
 */
export function claudeArguments({ model, effort, report, repositoryFolders = [], port = AGENT_PORT, host = AGENT_HOST }) {
  if (typeof effort !== 'string' || !effort) throw new Error('A run needs an effort.')
  if (typeof report !== 'string' || !isAbsolute(report)) throw new Error('A run needs the absolute path of its report.')
  // An absolute path in a permission rule begins with two slashes.
  const reportRule = `/${join(dirname(report), basename(report).replace(/[()]/g, '?'))}`
  const allow = [
    'Read',
    'Glob',
    'Grep',
    ...READ_COMMANDS.flatMap((c) => [`Bash(${c})`, `Bash(${c} *)`]),
    ...SERVER_READING_TOOLS.map((t) => `mcp__luxprax__${t}`),
    // Covers every file-editing tool, Write among them; a Write(path) rule is ignored.
    `Edit(${reportRule})`,
  ]
  // `git log`, `git show` and `git diff` write a file with `--output`;
  // `gh api` can send a request that writes, and Claude Code was found to
  // admit it by its own rules; `git branch` and `git tag` write to `.git`
  // when given a name.
  const deny = ['mcp__luxprax__spotlight', 'Bash(*--output*)', ...DENIED_COMMANDS.map((c) => `Bash(*${c}*)`)]
  const servers = { mcpServers: { luxprax: { type: 'http', url: `http://${host}:${port}/mcp` } } }
  // Hooks off (managed-policy hooks excepted): in the first trial a hook of
  // one of the owner's plugins, started at the end of the run's turn, kept
  // Claude Code alive after its report was written, so that the run would
  // have ended only at its limit.
  const settings = { permissions: { allow, deny, defaultMode: 'dontAsk' }, disableAllHooks: true }
  return [
    '-p',
    '--model', model,
    '--effort', effort,
    '--permission-mode', 'dontAsk',
    '--permission-prompts', 'none',
    '--tools', BUILT_IN_TOOLS.join(','),
    ...repositoryFolders.flatMap((folder) => ['--add-dir', folder]),
    '--strict-mcp-config',
    '--mcp-config', JSON.stringify(servers),
    '--settings', JSON.stringify(settings),
  ]
}

/** The last characters of a run's output kept, for saying why it failed. */
const TAIL = 4000

/** The last line of text that says something, or null. */
function lastLine(text) {
  const lines = String(text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.length ? lines[lines.length - 1] : null
}

/**
 * The run of the check, started by the button, one at a time.
 *
 * States, each with `state` and the times as ISO text:
 *   { state: 'idle' }                                  not running, none run yet
 *   { state: 'starting', at }                          pressed, and the questions before the start not yet answered
 *   { state: 'running', since, limitMinutes }
 *   { state: 'finished', since, at }
 *   { state: 'limit', since, at, limitMinutes }       stopped at its limit of time
 *   { state: 'elsewhere', on, since }                   not started: a check is running on another computer (its mark in the book's note)
 *   { state: 'unstartable', at, reason }               could not be started
 *   { state: 'signedOut', at }                         not started, or failed, and Claude Code is not signed in
 *   { state: 'failed', since, at, reason }             ended with a failure
 *
 * @param {Object} o
 * @param {() => Object} o.settings              the settings in force
 * @param {(cmd: string, args: string[], options: Object) => Object} o.spawn   node's spawn, or a fake
 * @param {(pid: number, signal: string) => void} o.killGroup   sends a signal to the run's process group
 * @param {() => Promise<string|null>} o.findClaude
 * @param {(claude: string) => Promise<{signedIn: boolean}|{unknown: string}>} o.signedIn   whether Claude Code is signed in (askSignedIn, bound)
 * @param {() => Promise<string>} o.readTask     the task file's text
 * @param {(path: string) => Promise<boolean>} o.isFolder
 * @param {(path: string) => Promise<string[]>} o.readFolder   the names in a folder
 * @param {(claude: string) => Object} o.environment   the run's environment (runEnvironment, bound)
 * @param {string} o.notFound                    what is said where claude is not found
 * @param {(state: Object) => void} [o.onState]
 * @param {{elsewhere: (path: string, now: Date) => Promise<{on: string, since: string|null}|null>, set: (path: string, o: {since: Date, limitMinutes: number}) => Promise<{written: true}|{elsewhere: {on: string, since: string|null}}>, clear: (path: string) => Promise<unknown>}|null} [o.marker]
 *        the mark of a check in progress in the book's note (checkMarker.js, createMarker); a failure of any of its three
 *        is told to onProblem and never stops or fails a run
 * @param {(folder: string) => Promise<unknown>} [o.prune]   keeps the newest eight reports of the folder (reportsKept.js, bound); told of a failure through onProblem
 * @param {(what: string, err: unknown) => void} [o.onProblem]  where a failure that changes no state is logged
 * @param {{setTimeout: Function, clearTimeout: Function}} [o.timers]
 * @param {() => Date} [o.now]
 * @param {number} [o.graceMs]
 */
export function createCheckRunner({ settings, spawn, killGroup, findClaude, signedIn, readTask, isFolder, readFolder, environment, notFound, onState = () => {}, marker = null, prune = null, onProblem = () => {}, timers = globalThis, now = () => new Date(), graceMs = GRACE_MS }) {
  let state = { state: 'idle' }
  let busy = false // from the press until the run has ended, the awaits before its start included
  let child = null
  let stopping = null // 'limit' or 'quit', once a stop has been asked for
  let quitting = false // once Luxprax is quitting, no run is started
  let limitTimer = null
  let ended = null // resolves when the run has ended
  let finishRun = null // ends the run's state, where no end is reported after SIGKILL
  let markerNote = null // the book's note whilst this runner's mark is written in it
  let marking = Promise.resolve() // the mark's reads, writes and removals, one after another, in the order asked
  let ending = Promise.resolve() // the last run's tidying after its end: its mark removed, its old reports trashed

  const iso = () => now().toISOString()
  function set(next) {
    state = next
    onState(state)
    return state
  }

  /** Runs a step on the mark after those before it, and tells onProblem where it fails; a failure is no state. */
  function onMarker(what, step) {
    const result = marking.then(step)
    marking = result.catch(() => {})
    return result.catch((err) => {
      onProblem(what, err)
      return null
    })
  }

  /** Removes the mark of the run just ended, where this runner wrote one. */
  function unmark() {
    const note = markerNote
    markerNote = null
    if (!marker || !note) return Promise.resolve()
    return onMarker('The mark of the check in progress could not be removed', () => marker.clear(note))
  }

  function cannot(reason) {
    busy = false
    return set({ state: 'unstartable', at: iso(), reason })
  }

  /** Starts a run, unless one is in progress or being started. */
  async function start() {
    if (busy) return state
    busy = true
    // Told at once, so that the window shows the run from the press and not
    // only once the questions before its start have been answered (the
    // owner's ruling of 7 December 2026, "Yes, from the press").
    const before = state
    set({ state: 'starting', at: iso() })
    const s = settings() ?? {}
    const model = s.weeklyCheckModel
    const effort = BUTTON_EFFORT
    if (!MODELS.includes(model)) return cannot(`The check's model in the settings, "${model}", is not one of ${MODELS.join(', ')}.`)
    const minutes = s.weeklyCheckLimitMinutes
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_LIMIT_MINUTES) {
      return cannot(`The limit in the settings, "${minutes}", is not a whole number of minutes from 1 to ${MAX_LIMIT_MINUTES}.`)
    }
    const library = s.library
    if (!library || !(await isFolder(library))) return cannot(`The Library's folder in the settings was not found: ${library}.`)
    // The run writes one file, named here (the owner's ruling of 6 December 2026, "Yes, one file").
    const folder = reportsFolder(library)
    if (!(await isFolder(folder))) return cannot(`The reports' folder was not found in the Library: ${folder}.`)
    let report
    try {
      report = join(folder, reportName(now(), await readFolder(folder)))
    } catch (err) {
      return cannot(`The reports' folder could not be read: ${err?.message ?? err}`)
    }
    let prompt
    try {
      prompt = promptFrom(await readTask(), report, minutes)
    } catch (err) {
      return cannot(`The check's task file could not be read: ${err?.message ?? err}`)
    }
    // A check marked as running on another computer is not started again, and
    // the control stays pressable, so that a later press asks afresh (the
    // owner's ruling of 7 December 2026). The note is read at each press; a
    // note that cannot be read does not stop a run.
    const book = join(folder, BOOK_NOTE)
    if (marker) {
      const other = await onMarker('The mark of a check in progress could not be read', () => marker.elsewhere(book, now()))
      if (other) {
        busy = false
        return set({ state: 'elsewhere', on: other.on, since: other.since })
      }
    }
    const claude = await findClaude()
    if (!claude) return cannot(notFound)
    // Started only where Claude Code says it is signed in; nothing is guessed.
    let sign
    try {
      sign = await signedIn(claude)
    } catch (err) {
      sign = { unknown: err?.message ?? String(err) }
    }
    if (sign?.signedIn === false) {
      busy = false
      return set({ state: 'signedOut', at: iso() })
    }
    if (sign?.signedIn !== true) return cannot(signInUnknownReason(sign?.unknown ?? 'no answer was given.'))
    // The mark is written immediately before the run is spawned.
    if (marker) {
      const since = now()
      const result = await onMarker('The mark of the check in progress could not be written', () => marker.set(book, { since, limitMinutes: minutes }))
      // Another computer's mark, come since the press was answered, is not overwritten: the press ends as it would have at its start.
      if (result?.elsewhere) {
        busy = false
        return set({ state: 'elsewhere', on: result.elsewhere.on, since: result.elsewhere.since })
      }
      if (result?.written) markerNote = book
    }
    // Luxprax began to quit whilst the questions above were being answered:
    // a run started now would outlive it.
    if (quitting) {
      await unmark()
      busy = false
      return set(before)
    }
    let proc
    try {
      proc = spawn(claude, claudeArguments({ model, effort, report, repositoryFolders: s.repositoryFolders ?? [] }), { cwd: library, env: environment(claude), detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (err) {
      await unmark()
      return cannot(`Claude Code could not be started: ${err?.message ?? err}`)
    }
    return run(proc, minutes, prompt, claude, folder)
  }

  function run(proc, minutes, prompt, claude, reports) {
    child = proc
    stopping = null
    const since = iso()
    let out = ''
    let err = ''
    let started = false
    let settle
    ended = new Promise((resolve) => (settle = resolve))
    const keep = (text, chunk) => (text + chunk).slice(-TAIL)
    proc.stdout?.on('data', (d) => (out = keep(out, String(d))))
    proc.stderr?.on('data', (d) => (err = keep(err, String(d))))
    proc.stdin?.on('error', () => {}) // a run that ends before reading its prompt
    proc.on('spawn', () => {
      started = true
    })
    const finish = (next) => {
      if (limitTimer != null) timers.clearTimeout(limitTimer)
      limitTimer = null
      child = null
      busy = false
      set(next)
      // However the run ended, its mark is removed; after a run that finished, the reports beyond the newest eight are
      // trashed. Neither changes the state told, and a quit waits for the first.
      ending = (async () => {
        await unmark()
        if (next.state === 'finished' && prune) {
          try {
            await prune(reports)
          } catch (err) {
            onProblem('The old reports could not be trashed', err)
          }
        }
      })().then(settle)
    }
    proc.on('error', (e) => {
      if (child !== proc) return
      if (!started) return finish({ state: 'unstartable', at: iso(), reason: `Claude Code could not be started: ${e?.message ?? e}` })
      // An error after the start (a failed signal) is followed by 'close'.
    })
    finishRun = (next) => child === proc && finish(next)
    proc.on('close', (code, signal) => {
      if (child !== proc) return
      const at = iso()
      if (stopping === 'limit') return finish({ state: 'limit', since, at, limitMinutes: minutes })
      if (stopping === 'quit') return finish({ state: 'failed', since, at, reason: 'Luxprax was quitting, and stopped it.' })
      if (code === 0) return finish({ state: 'finished', since, at })
      // Standard output first: Claude Code writes its failure there, and an
      // unrelated warning may be the last line of standard error.
      const said = lastLine(out) ?? lastLine(err)
      const how = signal ? `It was ended by the signal ${signal}.` : `Claude Code ended with code ${code}.`
      const failed = { state: 'failed', since, at, reason: said ? `${how} It said: ${said}` : how }
      // A sign-in may end between the question before the run and the run's
      // own use of it, and Claude Code then fails. It is asked again, so that
      // the person is told to sign in rather than shown that failure; what
      // the failure said is not read for this.
      Promise.resolve()
        .then(() => signedIn(claude))
        .then(
          (sign) => finishRun(sign?.signedIn === false ? { state: 'signedOut', at } : failed),
          () => finishRun(failed),
        )
    })
    proc.stdin?.end(prompt)
    limitTimer = timers.setTimeout(() => stop('limit'), minutes * 60 * 1000)
    return set({ state: 'running', since, limitMinutes: minutes })
  }

  /**
   * Ends the run and whatever it started: SIGTERM to its group, then SIGKILL
   * after the grace where it has not ended.
   * @param {'limit'|'quit'} why
   * @returns {Promise<void>} resolved when the run has ended
   */
  function stop(why) {
    if (why === 'quit') quitting = true
    if (!child) return Promise.resolve()
    if (stopping) return ended
    stopping = why
    const proc = child
    const signal = (name) => {
      try {
        killGroup(proc.pid, name)
      } catch {
        // The group has gone already.
      }
    }
    signal('SIGTERM')
    const since = state.since
    const minutes = state.limitMinutes
    let given = null
    const forced = timers.setTimeout(() => {
      if (child !== proc) return
      signal('SIGKILL')
      given = timers.setTimeout(() => {
        const at = iso()
        finishRun(why === 'limit' ? { state: 'limit', since, at, limitMinutes: minutes } : { state: 'failed', since, at, reason: 'Luxprax was quitting, and stopped it.' })
      }, graceMs)
    }, graceMs)
    return ended.then(() => {
      timers.clearTimeout(forced)
      if (given != null) timers.clearTimeout(given)
    })
  }

  return {
    /** Starts a run, unless one is running; resolves the state after it. */
    start,
    stop,
    /** The state, as the window is told it. */
    state: () => state,
    /** Whether a run is in progress or being started. */
    running: () => busy,
    /** Resolves once what followed the last run's end has been done: its mark removed and, after a finished run, the old reports trashed. */
    settled: () => ending,
  }
}

/**
 * The window's way to the run: its state, and starting it.
 * @param {{ipcMain: Object, runner: ReturnType<typeof createCheckRunner>}} o
 */
export function handleCheck({ ipcMain, runner }) {
  ipcMain.handle('check:get', () => runner.state())
  ipcMain.handle('check:run', () => runner.start())
}
