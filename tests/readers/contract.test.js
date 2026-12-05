// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readAll } from '../../src/main/readers/index.js'
import { parseNote, asDate } from '../../src/main/readers/frontmatter.js'
import { CATEGORIES } from '../../src/main/readers/matter.js'

describe('readAll', () => {
  it('gives nine rows even when every reader fails', async () => {
    const deps = { now: () => new Date('2026-12-05T12:00:00'), home: '/nowhere', env: {}, gh: async () => { throw new Error('no gh') }, fetch: async () => { throw new Error('no net') } }
    const { rows, totalDue } = await readAll({}, deps)
    expect(rows.map((r) => r.id)).toEqual(CATEGORIES.map((c) => c.id))
    expect(totalDue).toBe(0)
    expect(rows).toHaveLength(9)
    expect(CATEGORIES.map((c) => c.label)[2]).toBe('Near-term Plans')
    expect(CATEGORIES.some((c) => c.id === 'plans')).toBe(false)
  })
})

describe('parseNote', () => {
  it('reads a head and its dates', () => {
    const n = parseNote('---\nstatus: "open"\ndue: 2026-12-01\n---\n\nBody\n')
    expect(n.hasHead).toBe(true)
    expect(n.data.status).toBe('open')
    expect(asDate(n.data.due)).toBe('2026-12-01')
    expect(n.body.trim()).toBe('Body')
  })
  it('tells a note with no head', () => {
    expect(parseNote('# Title\n').hasHead).toBe(false)
  })
})
