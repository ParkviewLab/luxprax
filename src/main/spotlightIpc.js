// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's way to the Spotlighted note (design section 5). The window
// names a matter by its category and id, and an entry by its line in the note
// with the note's version as it was shown; the main process looks both up and
// never takes a path or an address from the window. The note's path is the
// Library's from the settings. Only the window removes an entry; the server
// for agents adds and never removes.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { userInfo } from 'node:os'
import { notePath, expandPath } from './spotlight.js'
import { spotlightState, addEntry, removeEntry, entryAt, CHANGED_NOT_OPENED } from './spotlightNote.js'
import { localDate } from './readers/matter.js'

/**
 * The name written as "by" and "removed by": the first word of the account's
 * full name, read each time, or the account's name where the full name is
 * empty, its first letter made a capital ("gary" gives "Gary"); a choice of
 * means of 4 December 2026, docs/decisions.md.
 * @param {{platform?: string, user?: string, run?: (cmd: string, args: string[]) => string}} [o]
 */
export function personName({ platform = process.platform, user = userInfo().username, run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf-8', timeout: 5000 }) } = {}) {
  let full = ''
  try {
    if (platform === 'darwin') full = run('id', ['-F'])
    else if (platform === 'linux') full = (run('getent', ['passwd', user]).split(':')[4] ?? '').split(',')[0]
  } catch {
    full = ''
  }
  const word = full.trim().split(/\s+/)[0] || user
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/** A Library note named by a bare name: the first `<name>.md` found, hidden folders aside. */
function findInLibrary(folder, file, depth = 0) {
  if (depth > 8) return null
  let entries
  try {
    entries = readdirSync(folder, { withFileTypes: true })
  } catch {
    return null
  }
  const hit = entries.find((e) => e.isFile() && e.name.toLowerCase() === file.toLowerCase())
  if (hit) return join(folder, hit.name)
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue
    const found = findInLibrary(join(folder, e.name), file, depth + 1)
    if (found) return found
  }
  return null
}

/**
 * GitHub's page for a file of a clone in the lab's layout,
 * <anything>/github/<account>/<repo>/<repo>-<branch>/<path>, at a heading's
 * anchor where one is given; null for a path not in that layout. A Spotlighted
 * entry travels between computers through the Library, and the clone its file
 * link names may exist on only some of them (design section 5, altered
 * 20 December 2026).
 * @param {string} path      the file's absolute path
 * @param {string} home
 * @param {string|null} [heading]
 * @returns {string|null}
 */
export function githubPageOf(path, home, heading = null) {
  const parts = relative(home, path).split(sep)
  if (parts.includes('..')) return null
  const at = parts.lastIndexOf('github', parts.length - 5)
  if (at < 0) return null
  const [account, repo, worktree, ...rest] = parts.slice(at + 1)
  const name = /^[A-Za-z0-9._-]+$/
  if (!name.test(account) || !name.test(repo) || !worktree.startsWith(`${repo}-`)) return null
  const branch = worktree.slice(repo.length + 1)
  if (!branch || rest.length === 0) return null
  const file = rest.map(encodeURIComponent).join('/')
  const anchor = heading ? `#${encodeURIComponent(heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-'))}` : ''
  return `https://github.com/${account}/${repo}/blob/${encodeURIComponent(branch)}/${file}${anchor}`
}

/**
 * How an entry that names no matter of the reading is opened, by its link:
 * a note in Scrinotia (at its heading, and with a runbook item's words to
 * find), an address in the browser or the Claude app. Returned as a matter
 * of the kind that opens so, for opening.js. A file link whose file is not on
 * this computer, in a clone of the lab's layout, opens on GitHub instead.
 * @returns {{matter: Object}|{address: string}|{message: string}}
 */
export function placeOfLink(link, { library, home, exists = existsSync }) {
  if (!link) return { message: 'This entry has no link to open.' }
  if (link.type === 'url') {
    if (/^(https?|claude):\/\//i.test(link.target)) return { address: link.target }
    return { message: `Luxprax opens only web and Claude links: ${link.target}` }
  }
  let path
  if (link.type === 'wiki') {
    const rel = `${link.target}.md`
    path = link.target.includes('/') ? join(library, rel) : findInLibrary(library, rel)
    if (!path) return { message: `Not found in the Library: ${link.target}` }
    // A target such as ../../elsewhere/x names a file outside the Library.
    const within = relative(library, path)
    if (within === '..' || within.startsWith(`..${sep}`) || isAbsolute(within)) return { message: `Luxprax opens only notes in the Library: ${link.target}` }
  } else {
    // Only a note is opened from a file link: the note travels between
    // machines and may be edited by hand, and a program or script named in it
    // would otherwise be started by the system.
    if (!/\.md$/i.test(link.target)) return { message: `Luxprax opens only Markdown notes: ${link.target}` }
    path = expandPath(link.target, home)
    if (!exists(path)) {
      const page = githubPageOf(path, home, link.heading)
      if (page) return { address: page }
    }
  }
  const where = { kind: 'file', path }
  if (!link.heading) return { matter: { category: 'tangents', where } }
  if (link.label && link.label !== link.heading) return { matter: { category: 'runbooks', where: { ...where, heading: link.heading, find: link.label } } }
  return { matter: { category: 'inflight', where: { ...where, heading: link.heading } } }
}

/**
 * @param {Object} o
 * @param {Object} o.ipcMain
 * @param {() => Object} o.settings          the settings in force
 * @param {() => Object|null} o.latest       the latest reading
 * @param {string} o.home
 * @param {(category: string, id: string) => Promise<Object>} o.openById   opens a matter of the reading
 * @param {(matter: Object) => Promise<Object>} o.openMatter              opens a matter given whole
 * @param {(address: string) => Promise<void>} o.openExternal
 * @param {() => string} [o.who]
 * @param {() => string} [o.today]
 */
export function registerSpotlight({ ipcMain, settings, latest, home, openById, openMatter, openExternal, who = () => personName(), today = () => localDate(new Date()) }) {
  const ctx = () => ({ library: settings().library, home })
  const path = () => notePath(settings().library)

  ipcMain.handle('spotlight:get', () => spotlightState(path(), latest(), ctx()))

  ipcMain.handle('spotlight:add', (_event, category, id, project, why, version) => {
    const row = latest()?.rows.find((r) => r.id === String(category))
    const matter = row?.reading?.matters.find((m) => m.id === String(id))
    if (!matter) return { ok: false, message: 'This matter is no longer in the reading.' }
    return addEntry(path(), {
      matter,
      project: project == null ? null : String(project),
      why: String(why ?? ''),
      by: who(),
      date: today(),
      version: String(version),
      ctx: ctx(),
    })
  })

  ipcMain.handle('spotlight:remove', (_event, index, version) =>
    removeEntry(path(), { index: Number(index), by: who(), date: today(), version: String(version) }))

  ipcMain.handle('spotlight:open', async (_event, index, version) => {
    const entry = entryAt(path(), Number(index), latest(), ctx(), String(version))
    if (entry?.changed) return { opened: false, message: CHANGED_NOT_OPENED }
    if (!entry) return { opened: false, message: 'This entry is no longer in the note.' }
    if (entry.state === 'outstanding') return openById(entry.matter.category, entry.matter.id)
    const place = placeOfLink(entry.link, ctx())
    if (place.message) return { opened: false, message: place.message }
    try {
      if (place.address) {
        await openExternal(place.address)
        return { opened: true, message: null }
      }
      return await openMatter(place.matter)
    } catch (err) {
      return { opened: false, message: `It could not be opened: ${err?.message ?? err}` }
    }
  })
}
