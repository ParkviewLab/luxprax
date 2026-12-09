// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The ten settings of design section 3, with their first values. Kept in a
// file in the operating system's place for an application's settings.

import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** @param {{env: Object, home: string}} ctx */
export function defaultSettings({ env, home }) {
  return {
    repositoryFolders: [join(home, 'dev/github/ParkviewLab'), join(home, 'dev/github/garycoding')],
    library: env.PARKVIEWLAB_LIBRARY || join(home, 'dev/ObsidianVaults/LibraryVault'),
    runbooksRepository: 'Development-Lab',
    githubAccounts: ['garycoding', 'ParkviewLab'],
    notifyFallingDue: false,
    notifyReportArriving: false,
    startAtLogin: false,
    // None: a public repository names no machine of the lab, so each machine is
    // given its Dashboard's address in the settings (decisions.md, 9 December 2026).
    dashboardAddress: '',
    stayAbove: false,
    weeklyCheckModel: 'sonnet',
    weeklyCheckLimitMinutes: 20,
    appearance: 'system',
  }
}

/** The stored settings over the defaults; a missing or unreadable file gives the defaults. */
export function loadSettings(file, defaults) {
  try {
    return { ...defaults, ...JSON.parse(readFileSync(file, 'utf-8')) }
  } catch {
    return { ...defaults }
  }
}

/** Writes the settings whole or not at all: to a file beside it, then renamed over it. */
export function saveSettings(file, settings) {
  mkdirSync(dirname(file), { recursive: true })
  const next = `${file}.${process.pid}.tmp`
  writeFileSync(next, JSON.stringify(settings, null, 2) + '\n')
  renameSync(next, file)
}
