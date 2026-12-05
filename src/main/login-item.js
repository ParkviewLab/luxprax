// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Starting at login (design sections 1 and 3), off until turned on. macOS
// keeps it as a login item, set through Electron; Ubuntu, for which Electron
// sets nothing, starts what the XDG autostart folder names, so there it is a
// desktop entry written to or removed from that folder.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const DESKTOP_FILE = 'luxprax.desktop'

/** A path as one argument of a desktop entry's Exec line, quoted. */
function quoted(path) {
  return `"${path.replace(/["`$\\]/g, (c) => `\\${c}`)}"`
}

/**
 * The desktop entry that starts Luxprax at login on Ubuntu.
 * @param {string[]} command  the program and its arguments
 */
export function desktopEntry(command) {
  return ['[Desktop Entry]', 'Type=Application', 'Name=Luxprax', `Exec=${command.map(quoted).join(' ')}`, 'X-GNOME-Autostart-enabled=true', ''].join('\n')
}

/**
 * The command that starts this copy of Luxprax: the AppImage where it runs
 * from one; otherwise the program, with the application's folder where it
 * runs from source.
 * @param {{execPath: string, appImage?: string, packaged: boolean, appPath: string}} o
 */
export function startCommand({ execPath, appImage, packaged, appPath }) {
  if (appImage) return [appImage]
  return packaged ? [execPath] : [execPath, appPath]
}

/**
 * Sets whether Luxprax starts at login.
 * @param {boolean} on
 * @param {{platform: string, setLoginItemSettings?: Function, autostartDir?: string, command?: string[]}} o
 */
export function setStartAtLogin(on, { platform, setLoginItemSettings, autostartDir, command }) {
  if (platform === 'linux') {
    const file = join(autostartDir, DESKTOP_FILE)
    if (on) {
      mkdirSync(autostartDir, { recursive: true })
      writeFileSync(file, desktopEntry(command))
    } else {
      rmSync(file, { force: true })
    }
    return
  }
  setLoginItemSettings({ openAtLogin: on })
}
