// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What the settings view says of a setting, and how it reads what is typed
// (design section 4, display-settings-draft-1), and what the settings make of
// the bar's control "Dashboard"; kept apart from the page so that it can be
// tested alone.

/** A path as shown: from home with '~' where it lies within it. */
export function fromHome(path, home) {
  if (!path) return ''
  if (home && (path === home || path.startsWith(home + '/'))) return '~' + path.slice(home.length)
  return path
}

/** The GitHub accounts as one line, as the drawing shows them. */
export function accountsText(accounts) {
  return (accounts ?? []).join(', ')
}

/** The accounts typed as one line, by commas or spaces. */
export function parseAccounts(text) {
  return String(text)
    .split(/[,\s]+/)
    .map((a) => a.trim())
    .filter(Boolean)
}

/** Minutes typed, as a number for the setting to check; NaN where none is given. */
export function parseMinutes(text) {
  const t = String(text).trim()
  return /^\d+$/.test(t) ? Number(t) : NaN
}

/** The two groups of the view, after the two reasons section 3 gives for a setting. */
export const MACHINE = [
  { key: 'repositoryFolders', label: 'Folders that contain repositories', kind: 'folders' },
  { key: 'library', label: "The Library's folder", kind: 'folder' },
  { key: 'runbooksRepository', label: 'Repository holding the runbooks', kind: 'text' },
  { key: 'githubAccounts', label: 'GitHub accounts read through gh', kind: 'accounts' },
  { key: 'dashboardAddress', label: "The Engineering Dashboard's address", kind: 'text' },
]

export const PREFERENCES = [
  { key: 'notifyFallingDue', label: 'Notify when a matter falls due', kind: 'switch' },
  { key: 'notifyReportArriving', label: 'Notify when a report arrives', kind: 'switch' },
  { key: 'startAtLogin', label: 'Start at login', kind: 'switch' },
  { key: 'stayAbove', label: 'Stay above other windows', kind: 'switch' },
  { key: 'weeklyCheckModel', label: 'Model for a run started by the button', kind: 'model' },
  { key: 'weeklyCheckLimitMinutes', label: 'Limit for a run of the check', kind: 'minutes' },
  {
    key: 'appearance',
    label: 'Appearance',
    kind: 'switch',
    cells: [
      ['Light', 'light'],
      ['Dark', 'dark'],
      ['System', 'system'],
    ],
  },
]

/** A switch's cells, as [text, value], where an entry does not give its own: "Off" and "On". */
export const OFF_ON = [
  ['Off', false],
  ['On', true],
]

/**
 * The bar's control "Dashboard" for the settings in force: disabled, and
 * saying why, where no web address is set for the Dashboard (design section 4).
 * The control shows only its icon, so the title is also its accessible name.
 */
export function dashboardControl(settings) {
  const address = settings?.dashboardAddress
  if (typeof address === 'string' && /^https?:\/\/\S/i.test(address.trim())) return { disabled: false, title: 'Show Dashboard' }
  return { disabled: true, title: 'No address is set for the Dashboard in the settings' }
}
