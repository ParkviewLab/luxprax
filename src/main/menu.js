// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The application menu: Electron's standard menus, with About and Open Source
// Licenses in the application menu on macOS and in Help on every platform, so
// that Windows and Linux, which have no application menu, reach them too.
// Help also carries Agent Set-up (requirement 23) on every platform.

import { app, Menu } from 'electron'
import { openAboutWindow, openLicencesWindow } from './licences.js'
import { openAgentSetup } from './agentSetup.js'

export function buildMenu() {
  const isMac = process.platform === 'darwin'
  const about = { label: 'About Luxprax', click: () => openAboutWindow() }
  const licences = { label: 'Open Source Licenses…', click: () => openLicencesWindow() }
  const agentSetup = { label: 'Agent Set-up…', click: () => openAgentSetup() }
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [about, licences, { type: 'separator' }, { role: 'services' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }],
          },
        ]
      : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    { role: 'help', submenu: [about, licences, agentSetup] },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
