// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Finds the repositories in the folders the settings list (design section 2,
// "Which repositories"; settings: repositoryFolders).
//
// The rule applied: a repository is a folder <name>/ directly inside a listed
// folder that holds the bare clone <name>.git/ and a worktree of the released
// state, as the handbook's docs/repo-layout.md lays a repository out. The
// released worktree is <name>-main/ (requirement 14: "the one in the main
// worktree, which is the released state"); for a website, laid out by the
// handbook's docs/website.md, it is <name>-live/, `live` being its released
// branch. Folders in an older layout (worktrees/main, a plain clone) are not
// repositories by this rule and are passed over.

import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

function isDir(p) {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

/**
 * @typedef {Object} Repository
 * @property {string} name      the repository's name, e.g. 'pensa-grex'
 * @property {string} account   the listed folder's own name, e.g. 'ParkviewLab'
 * @property {string} root      the repository's folder
 * @property {string} released  the worktree of the released state
 */

/**
 * @param {string[]} folders  absolute paths of folders that contain repositories
 * @returns {Repository[]}    sorted by account, then name; a folder that cannot
 *                            be read contributes nothing
 */
export function findRepositories(folders) {
  const found = []
  for (const folder of folders ?? []) {
    let names
    try {
      names = readdirSync(folder)
    } catch {
      continue
    }
    const account = folder.replace(/\/+$/, '').split('/').pop()
    for (const name of names) {
      if (name.startsWith('.')) continue
      const root = join(folder, name)
      if (!isDir(join(root, `${name}.git`))) continue
      const released = [`${name}-main`, `${name}-live`].map((w) => join(root, w)).find(isDir)
      if (released) found.push({ name, account, root, released })
    }
  }
  return found.sort((a, b) => a.account.localeCompare(b.account) || a.name.localeCompare(b.name))
}
