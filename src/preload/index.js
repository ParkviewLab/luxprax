// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's only way to the main process: the readings, and nothing that
// writes.
import { contextBridge, ipcRenderer } from 'electron'
import pkg from '../../package.json'

contextBridge.exposeInMainWorld('luxprax', {
  version: pkg.version,
  /** The latest reading, or null before the first has finished. */
  getReading: () => ipcRenderer.invoke('reading:get'),
  /** A category to open at start (development fixture only), or null. */
  openAtStart: () => ipcRenderer.invoke('reading:openAtStart'),
  /** Calls back with each new reading. */
  onReading: (callback) => {
    ipcRenderer.on('reading', (_event, reading) => callback(reading))
  },
})
