// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Luxprax's Claude Code plugin (requirement 23), which carries only the
// registration of the server for agents. At each start the app copies the
// plugin, with the local marketplace that holds it, to a folder of its own in
// the app's data folder, the manifests given the app's version, so that the
// path Claude Code is told stays the same across updates and on an AppImage.
// Agent Set-up reads what Claude Code has installed, whether a hand
// registration of the server is still present, and runs Claude Code's own
// plugin commands. Nothing here writes, moves or deletes anything in Claude
// Code's configuration folder or its user file: `pluginStatus`,
// `marketplaceStatus` and `handRegistration` only read them, and the commands
// are Claude Code's to carry out. The command that removes a hand
// registration is only listed, never run.
//
// No Electron import: the app's folders and version are passed in, so the
// module is tested as plain Node. The `claude` command is found as the weekly
// check finds it (weeklyCheck.js, findClaude), and run in the same
// environment (runEnvironment).

import { readFile, writeFile, readdir, mkdir, rename, rm, rmdir, stat, access, chmod } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { join, dirname, relative, resolve } from 'node:path'
import { execFile } from 'node:child_process'

export const MARKET = 'luxprax'
export const PLUGIN = 'luxprax'
export const PLUGIN_ID = `${PLUGIN}@${MARKET}`
/** The name of the server in Claude Code, by the plugin and by a hand registration alike. */
export const SERVER = 'luxprax'
/** The command that removes a hand registration of the server: listed for the person, never run by Luxprax. */
export const HAND_REMOVE = `claude mcp remove --scope user ${SERVER}`

const PLUGIN_MANIFEST = join(PLUGIN, '.claude-plugin', 'plugin.json')
const MARKET_MANIFEST = join('.claude-plugin', 'marketplace.json')

async function filesUnder(dir) {
  const out = []
  for (const d of await readdir(dir, { withFileTypes: true, recursive: true })) if (d.isFile()) out.push(relative(dir, join(d.parentPath, d.name)))
  return out
}

// Writes a file by a temporary name moved over the old one, so that nothing
// reads it half written. A file that already holds these bytes is left alone.
// `mode` is the shipped file's, so that a script stays executable.
async function put(file, data, mode) {
  const old = await readFile(file).catch(() => null)
  if (old && Buffer.compare(old, data) === 0) {
    if (mode !== undefined) await chmod(file, mode).catch(() => {})
    return
  }
  await mkdir(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}`
  await writeFile(tmp, data, mode !== undefined ? { mode } : undefined)
  // writeFile's mode is narrowed by the umask; chmod gives the shipped mode exactly.
  if (mode !== undefined) await chmod(tmp, mode)
  await rename(tmp, file)
}

// The manifests carry no version in the repository; the app's own is written
// into them as they are copied, so there is no second place to keep it.
function stamp(rel, data, version) {
  if (rel === PLUGIN_MANIFEST) return Buffer.from(JSON.stringify({ ...JSON.parse(data), version }, null, 2) + '\n')
  if (rel === MARKET_MANIFEST) {
    const market = JSON.parse(data)
    market.plugins = (market.plugins ?? []).map((p) => ({ ...p, version }))
    return Buffer.from(JSON.stringify(market, null, 2) + '\n')
  }
  return data
}

/**
 * Copies the shipped marketplace folder `from` to `to` at the app's `version`.
 * Each file keeps the shipped file's mode. Files no longer shipped are
 * removed from `to`, which is the app's own, save another running process's
 * temporary file (the app and --agent-setup may copy at once); one left by a
 * process that has ended is removed.
 */
export async function writeMarketplace(from, version, to) {
  const shipped = await filesUnder(from)
  for (const rel of shipped) await put(join(to, rel), stamp(rel, await readFile(join(from, rel)), version), (await stat(join(from, rel))).mode & 0o777)
  for (const rel of await filesUnder(to).catch(() => [])) if (!shipped.includes(rel) && !othersTemporary(rel)) await rm(join(to, rel), { force: true })
  await pruneEmpty(to)
}

// Whether `rel` is put's temporary file of another process that is running.
function othersTemporary(rel) {
  const pid = Number(/\.tmp-(\d+)$/.exec(rel)?.[1])
  if (!pid || pid === process.pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return err.code === 'EPERM'
  }
}

// Removes the folders under `dir` that hold nothing, deepest first; `dir` itself stays.
async function pruneEmpty(dir) {
  for (const d of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory()) continue
    const sub = join(dir, d.name)
    await pruneEmpty(sub)
    if ((await readdir(sub).catch(() => [1])).length === 0) await rmdir(sub).catch(() => {})
  }
}

const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return null
  }
}

// Versions as this project writes them: X.Y.Z for a release, X.Y.Z-devN for
// the dev cycle that works toward it and so sorts below it (semver's rule for
// a pre-release).
const RELEASE = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/

function comparePre(a, b) {
  const A = a.split('.')
  const B = b.split('.')
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    if (A[i] === undefined) return -1
    if (B[i] === undefined) return 1
    const na = /^\d+$/.test(A[i])
    const nb = /^\d+$/.test(B[i])
    if (na && nb) {
      if (Number(A[i]) !== Number(B[i])) return Number(A[i]) < Number(B[i]) ? -1 : 1
      continue
    }
    if (na !== nb) return na ? -1 : 1
    if (A[i] !== B[i]) return A[i] < B[i] ? -1 : 1
  }
  return 0
}

/** -1, 0 or 1 as `a` is older than, the same as or newer than `b`; null where either cannot be read. */
export function compareVersions(a, b) {
  const x = RELEASE.exec(String(a ?? '').trim())
  const y = RELEASE.exec(String(b ?? '').trim())
  if (!x || !y) return null
  for (let i = 1; i <= 3; i++) if (Number(x[i]) !== Number(y[i])) return Number(x[i]) < Number(y[i]) ? -1 : 1
  if (x[4] && !y[4]) return -1
  if (!x[4] && y[4]) return 1
  return x[4] ? comparePre(x[4], y[4]) : 0
}

/** Claude Code's configuration folder: CLAUDE_CONFIG_DIR where it is set, as Claude Code reads it, else .claude in the home folder. */
export const claudeConfigDir = (env, home) => env.CLAUDE_CONFIG_DIR || join(home, '.claude')

/**
 * Claude Code's user file, which holds the servers registered by hand for the
 * user: .claude.json in the home folder, beside the configuration folder and
 * not in it; with CLAUDE_CONFIG_DIR set, .claude.json in that folder.
 */
export const claudeUserFile = (env, home) => (env.CLAUDE_CONFIG_DIR ? join(env.CLAUDE_CONFIG_DIR, '.claude.json') : join(home, '.claude.json'))

/**
 * What Claude Code has installed for the user, against the app's `version`.
 * Reads only. `state` is 'missing' (no user-scope install; an install for one
 * project or local scope alone does not count), 'ok', 'version' (another
 * version, older or not comparable) or 'newer' (newer than the app's).
 * `disabled` is true when settings.json turns the plugin off, whatever its version.
 */
export async function pluginStatus(version, configDir) {
  const installed = await readJson(join(configDir, 'plugins', 'installed_plugins.json'))
  const entries = installed?.plugins?.[PLUGIN_ID]
  const entry = Array.isArray(entries) ? entries.find((e) => e?.scope === 'user') : null
  const settings = await readJson(join(configDir, 'settings.json'))
  const disabled = !!entry && settings?.enabledPlugins?.[PLUGIN_ID] === false
  let state = 'ok'
  if (!entry) state = 'missing'
  else if (entry.version !== version) state = compareVersions(entry.version, version) === 1 ? 'newer' : 'version'
  return { state, disabled, installedVersion: entry?.version ?? null, version }
}

/**
 * Where Claude Code has the marketplace `luxprax` from, read from
 * known_marketplaces.json: 'absent' (not configured), 'same' (the folder
 * `folder`) or 'elsewhere' (another folder, or not a folder at all). Reads only.
 */
export async function marketplaceStatus(folder, configDir) {
  const known = await readJson(join(configDir, 'plugins', 'known_marketplaces.json'))
  const entry = known?.[MARKET]
  if (!entry) return { state: 'absent', path: null }
  const path = typeof entry.source?.path === 'string' ? entry.source.path : null
  return { state: path && resolve(path) === resolve(folder) ? 'same' : 'elsewhere', path }
}

/**
 * Whether a hand registration of the server (`claude mcp add --scope user …`)
 * is still present: the top-level `mcpServers.luxprax` of Claude Code's user
 * file. A registration for one project does not count. A file that is missing
 * or cannot be read is taken as holding none. Reads only.
 */
export async function handRegistration(file) {
  const servers = (await readJson(file))?.mcpServers
  const present = !!servers && typeof servers === 'object' && Object.hasOwn(servers, SERVER)
  return { present, file }
}

/** Whether a path is a file that can be run. */
export async function isExecutable(path) {
  try {
    await access(path, fsConstants.X_OK)
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

// Runs a program without a shell, its standard input closed at once so that a
// prompt reads end-of-file and cannot hang it.
const run = (file, args, opts = {}) =>
  new Promise((done) => {
    const child = execFile(file, args, { timeout: 15000, ...opts }, (err, stdout, stderr) => done({ err, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') }))
    child.stdin?.on('error', () => {})
    child.stdin?.end()
  })

// A word for a terminal: bare where it holds nothing a shell treats specially,
// else in single quotes.
const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`)

// Claude Code's own commands, as argument lists for `claude`.
const ARGS = {
  add: (folder) => ['plugin', 'marketplace', 'add', folder],
  remove: ['plugin', 'marketplace', 'remove', MARKET],
  refresh: ['plugin', 'marketplace', 'update', MARKET],
  install: ['plugin', 'install', PLUGIN_ID],
  update: ['plugin', 'update', PLUGIN_ID],
  disable: ['plugin', 'disable', PLUGIN_ID],
}

/**
 * The commands for an `action` ('install' or 'update') given where Claude
 * Code has the marketplace from (`marketplace`, from marketplaceStatus): the
 * folder is added where Claude Code has no marketplace of the name, the
 * marketplace is refreshed where it already points at the folder, and one
 * that points elsewhere is removed and added again, so that the plugin always
 * comes from the folder Luxprax keeps. `disabled` is whether the person has
 * turned the plugin off, which a move keeps.
 */
export function commandPlan(action, folder, marketplace, disabled = false) {
  const step = action === 'update' ? ARGS.update : ARGS.install
  if (marketplace === 'same') return [ARGS.refresh, step]
  // Removing a marketplace uninstalls its plugins (Claude Code, 2026-12-12), so
  // after a remove the plugin is installed afresh, whatever the action; and the
  // fresh install turns it on, so a plugin that was off is turned off again.
  if (marketplace === 'elsewhere') return [ARGS.remove, ARGS.add(folder), ARGS.install, ...(disabled ? [ARGS.disable] : [])]
  return [ARGS.add(folder), step]
}

/**
 * The commands as text for a terminal, the folder quoted where it needs it:
 * the first install, the update after an app update, the move of a
 * marketplace that Claude Code has from another folder (remove, add and a
 * fresh install, since the remove uninstalls the plugin, and the plugin
 * turned off again where it was off), and the removal of a hand registration
 * of the server.
 */
export function commandTexts(folder, disabled = false) {
  const text = (list) => list.map((args) => ['claude', ...args.map(quote)].join(' ')).join('\n')
  return {
    install: text(commandPlan('install', folder, 'absent')),
    update: text(commandPlan('update', folder, 'same')),
    move: text(commandPlan('install', folder, 'elsewhere', disabled)),
    hand: HAND_REMOVE,
  }
}

/**
 * What the Install or Update button does for a state: the plugin is installed
 * when it is missing and updated when it is of another, older version;
 * otherwise there is nothing to run (a plugin that is turned off is turned on
 * in Claude Code, not by reinstalling it; one newer than the app's is left).
 * An installation at the right version that comes from another folder is
 * moved to this one, so that later updates come from the app's own copy.
 */
export const actionFor = (state, marketplace) =>
  state === 'missing' ? 'install' : state === 'version' || (state === 'ok' && marketplace === 'elsewhere') ? 'update' : null

/**
 * Runs `claude` with each argument list in turn, without a shell, in the
 * environment `env` (runEnvironment's), stopping at the first that fails.
 * `output` is what they printed, each under its command.
 */
export async function runCommands(claude, lists, { runCommand = run, env = process.env } = {}) {
  let output = ''
  const commands = []
  for (const args of lists) {
    const { err, stdout, stderr } = await runCommand(claude, args, { env, timeout: 120000, maxBuffer: 4 * 1024 * 1024 })
    output += `$ claude ${args.join(' ')}\n${stdout}${stderr}`
    if (output && !output.endsWith('\n')) output += '\n'
    if (err) {
      commands.push({ args: args.join(' '), ok: false, error: shortError(err, stderr) })
      return { ok: false, output: output + `Failed: ${err.message.split('\n')[0]}\n`, commands }
    }
    commands.push({ args: args.join(' '), ok: true })
  }
  return { ok: true, output, commands }
}

// A failed command's reason in one short line: the first line it printed on
// its error output, else the first line of the error.
const shortError = (err, stderr) =>
  (String(stderr ?? '').split('\n').map((l) => l.trim()).find(Boolean) ?? err.message.split('\n')[0]).slice(0, 300)

/**
 * The arguments for running --agent-setup again on Chromium's headless
 * platform, which needs no display: on Linux, where `argv` (process.argv)
 * names no platform yet; otherwise null.
 */
export const headlessRerun = (argv, platform) =>
  platform === 'linux' && !argv.some((a) => a === '--ozone-platform' || a.startsWith('--ozone-platform=')) ? [...argv.slice(1), '--ozone-platform=headless'] : null

/**
 * The waiting process's line and exit code from the run on the headless
 * platform (spawnSync's result, its stdout piped): the run's own line where
 * it printed one, else a report that it failed, from the spawn's error or the
 * signal that ended it; the exit code is 0 or 1.
 */
export function rerunOutcome(r, appVersion) {
  const out = String(r.stdout ?? '')
  const code = r.status === 0 ? 0 : 1
  if (out.trim()) return { line: out.endsWith('\n') ? out : out + '\n', code }
  const error = r.error ? `the headless run could not be started: ${r.error.message}` : `the headless run ended without a line (${r.signal ? `signal ${r.signal}` : `exit ${r.status}`})`
  const report = { app: PLUGIN, appVersion, pluginBefore: null, pluginAfter: null, state: null, disabled: null, marketplace: null, action: null, commands: [], ok: false, error }
  return { line: JSON.stringify(report) + '\n', code: 1 }
}

const current = (state) => state === 'ok' || state === 'newer'

/**
 * The one line of JSON that `--agent-setup` prints (requirement 23), as an
 * object: the state read before acting (`before`, currentState's), the state
 * read after (`after`; the same where nothing was run), what the commands did
 * (`result`, performInstall's, or null where none were run) and an `error`
 * that stopped the run before any command. `ok` is true only where no `error`
 * was given, every command run succeeded, and the plugin is now at the app's
 * version or newer.
 */
export function setupReport({ appVersion, before, after, result = null, error = null }) {
  const commands = result?.commands ?? []
  const ok = !error && (!result || result.ok) && current(after.plugin.state)
  const report = {
    app: PLUGIN,
    appVersion,
    pluginBefore: before.plugin.installedVersion,
    pluginAfter: after.plugin.installedVersion,
    state: before.plugin.state,
    disabled: after.plugin.disabled,
    marketplace: before.marketplace.state,
    action: before.action,
    commands,
    ok,
  }
  if (!ok) {
    const failed = commands.find((c) => !c.ok)
    report.error = error ?? (failed ? `claude ${failed.args} failed: ${failed.error}` : `the plugin is at ${after.plugin.installedVersion ?? 'no version'}, not ${appVersion}`)
  }
  return report
}
