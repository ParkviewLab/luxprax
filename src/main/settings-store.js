// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Changing the settings from the window (design sections 3 and 4): each change
// is checked, takes effect when it is made and is written at once to the
// settings file, so that it survives a restart. Only what the owner has
// changed is written; a setting never changed keeps following its first
// value, so that a later $PARKVIEWLAB_LIBRARY, say, is still taken up.

import { readFileSync } from 'node:fs'
import { saveSettings } from './settings.js'
import { APPEARANCES, MAX_LIMIT_MINUTES, MODELS } from './settings-choices.js'

const text = (v) => typeof v === 'string' && v.trim() !== ''
const list = (v) => Array.isArray(v) && v.every(text)

/** Each setting the window may change, with what it accepts. */
const CHECKS = {
  repositoryFolders: { ok: list, says: 'a list of folders' },
  library: { ok: text, says: 'a folder' },
  runbooksRepository: { ok: text, says: "a repository's name" },
  githubAccounts: { ok: (v) => list(v) && v.length > 0, says: 'one account or more' },
  notifyFallingDue: { ok: (v) => typeof v === 'boolean', says: 'on or off' },
  notifyReportArriving: { ok: (v) => typeof v === 'boolean', says: 'on or off' },
  startAtLogin: { ok: (v) => typeof v === 'boolean', says: 'on or off' },
  dashboardAddress: { ok: (v) => text(v) && /^https?:\/\/[^\s/]+/.test(v), says: 'an address beginning http:// or https://' },
  stayAbove: { ok: (v) => typeof v === 'boolean', says: 'on or off' },
  weeklyCheckModel: { ok: (v) => MODELS.includes(v), says: MODELS.join(', ') },
  weeklyCheckLimitMinutes: { ok: (v) => Number.isInteger(v) && v >= 1 && v <= MAX_LIMIT_MINUTES, says: `whole minutes from 1 to ${MAX_LIMIT_MINUTES}` },
  appearance: { ok: (v) => APPEARANCES.includes(v), says: APPEARANCES.join(', ') },
}

/** The settings whose change alters what is read, so that a reading follows at once. */
export const READ_SETTINGS = new Set(['repositoryFolders', 'library', 'runbooksRepository', 'githubAccounts', 'dashboardAddress'])

/**
 * What a reading was made from: the values of the settings that alter what is
 * read, as text, so that two readings are of the same places where their
 * keys are equal.
 */
export const readKey = (settings) => JSON.stringify([...READ_SETTINGS].sort().map((k) => settings?.[k] ?? null))

/** A value as it is kept: text trimmed, a list without blanks or repeats. */
function tidy(value) {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) return [...new Set(value.map((v) => (typeof v === 'string' ? v.trim() : v)).filter((v) => v !== ''))]
  return value
}

/** What the settings file holds: the owner's changes only; nothing where it is missing or unreadable. */
function readStored(file) {
  try {
    const stored = JSON.parse(readFileSync(file, 'utf-8'))
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {}
  } catch {
    return {}
  }
}

/**
 * @param {string} file       the settings file, by its full path
 * @param {Object} defaults   defaultSettings for this machine
 */
export function createSettingsStore(file, defaults) {
  let stored = readStored(file)
  return {
    /** The settings in force: the owner's changes over the first values. */
    get: () => ({ ...defaults, ...stored }),
    /**
     * Changes one setting and writes it; refuses an unknown setting or a
     * value it cannot take, saying what it takes.
     * @returns {Object} the settings in force after the change
     */
    set(key, value) {
      const check = Object.hasOwn(CHECKS, key) ? CHECKS[key] : null
      if (!check) throw new Error(`There is no setting "${key}".`)
      const kept = tidy(value)
      if (!check.ok(kept)) throw new Error(`This setting takes ${check.says}.`)
      stored = { ...readStored(file), [key]: kept }
      saveSettings(file, stored)
      return { ...defaults, ...stored }
    },
  }
}
