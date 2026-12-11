// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's only way to the main process: the readings, the asking for a
// matter to be opened, and the asking for its due date to be written, each named by the matter's category and id, never by a path; the settings, which are
// written when changed; the Spotlighted note's list and its two controls; and
// the showing of the Dashboard's window, at the address of the settings; and
// the application's version, which the bar shows after the name; and the
// weekly check started by the button, with its state, and the opening of the
// newest report from the bar; and the search of the bar's box, made over the
// last reading.
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('luxprax', {
  /** The application's version, as the main process gives it (app.getVersion). */
  getVersion: () => ipcRenderer.invoke('version:get'),
  /** The latest reading, or null before the first has finished. */
  getReading: () => ipcRenderer.invoke('reading:get'),
  /** A category to open at start (development fixture only), or null. */
  openAtStart: () => ipcRenderer.invoke('reading:openAtStart'),
  /** The search of the latest reading for a string (search.js), each matter without its body. */
  search: (query) => ipcRenderer.invoke('search:run', query),
  /** Opens a matter in its right place, named by its category and id alone. */
  openMatter: (category, id) => ipcRenderer.invoke('matter:open', category, id),
  /** The Spotlighted note: its list, and adding, removing and opening an entry (design section 5). */
  spotlight: {
    get: () => ipcRenderer.invoke('spotlight:get'),
    add: (category, id, project, why, version) => ipcRenderer.invoke('spotlight:add', category, id, project, why, version),
    remove: (index, version) => ipcRenderer.invoke('spotlight:remove', index, version),
    open: (index, version) => ipcRenderer.invoke('spotlight:open', index, version),
  },
  /** Shows the Dashboard's window: {opened, message}, the message saying what could not be done. */
  showDashboard: () => ipcRenderer.invoke('dashboard:show'),
  /** The state of the weekly check started by the button (weeklyCheck.js). */
  getCheck: () => ipcRenderer.invoke('check:get'),
  /** Starts the weekly check, unless a run is in progress; resolves its state. */
  runCheck: () => ipcRenderer.invoke('check:run'),
  /** Calls back with each change of the check's state. */
  onCheckState: (callback) => {
    ipcRenderer.on('check-state', (_event, state) => callback(state))
  },
  /** Opens the newest weekly report, which marks it opened: {opened, message}. */
  openLastReport: () => ipcRenderer.invoke('report:openLast'),
  /** Writes a due date to a matter's note, if it is as the window showed it. */
  setDue: (category, id, fingerprint, due) => ipcRenderer.invoke('matter:due', category, id, fingerprint, due),
  /** The settings in force. */
  getSettings: () => ipcRenderer.invoke('settings:get'),
  /** Changes one setting: {settings} after it, or {settings, error} where it was refused. */
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  /** A folder chosen with the system's dialog, or null. */
  chooseFolder: (current) => ipcRenderer.invoke('settings:chooseFolder', current),
  /** Calls back with a category to open (a notification selected). */
  onOpenCategory: (callback) => {
    ipcRenderer.on('open-category', (_event, category) => callback(category))
  },
  /** Calls back with each new reading. */
  onReading: (callback) => {
    ipcRenderer.on('reading', (_event, reading) => callback(reading))
  },
  /** Calls back when an agent has added to the Spotlighted note through the server for agents. */
  onSpotlightChanged: (callback) => {
    ipcRenderer.on('spotlight-changed', () => callback())
  },
})
