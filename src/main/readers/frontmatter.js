// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The head of a Markdown note: YAML between '---' lines at the top.

import { parse } from 'yaml'

/**
 * @param {string} text
 * @returns {{hasHead: boolean, data: Object, body: string, bodyLine: number, error: string|null}}
 *   bodyLine is the 1-based line where the body starts.
 */
export function parseNote(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)
  if (!m) return { hasHead: false, data: {}, body: text, bodyLine: 1, error: null }
  const bodyLine = m[0].split('\n').length + (m[0].endsWith('\n') ? 0 : 1)
  try {
    const data = parse(m[1]) ?? {}
    return { hasHead: true, data: typeof data === 'object' ? data : {}, body: text.slice(m[0].length), bodyLine, error: null }
  } catch (e) {
    return { hasHead: true, data: {}, body: text.slice(m[0].length), bodyLine, error: String(e.message ?? e) }
  }
}

/** A property's date as 'YYYY-MM-DD', whether YAML gave a string or a Date. */
export function asDate(v) {
  if (v == null || v === '') return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const s = String(v).trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null
}
