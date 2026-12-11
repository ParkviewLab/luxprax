// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { handleSearch } from '../src/main/search-ipc.js'

const idea = {
  id: '/r/luxprax-main/docs/in-flight_ideas.md#A merge mark',
  what: 'A merge mark for the bar',
  search: { provenance: [{ value: 'luxprax', says: "in luxprax's in-flight ideas" }], body: 'The whole text of the idea.', raised: null },
}
const tangent = { id: '/l/Tangents/Luxprax reads plans.md', what: 'Luxprax reads plans', search: { provenance: [], body: 'More text.', raised: '2026-12-03' } }
const issue = { id: 'ParkviewLab/luxprax#3', what: 'Luxprax fails at start' }
const reading = {
  rows: [
    { id: 'tangents', reading: { matters: [tangent] } },
    { id: 'inflight', reading: { matters: [idea] } },
    { id: 'issues', reading: { matters: [issue] } },
  ],
}

function handler(latest) {
  const handlers = new Map()
  handleSearch({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, latest })
  return (query) => handlers.get('search:run')({}, query)
}

describe('the search, as the window asks for it', () => {
  it('answers over the latest reading, carrying no body', () => {
    const answer = handler(() => reading)('luxprax')
    expect(answer.total).toBe(3)
    expect(answer.groups.map((g) => g.id)).toEqual(['tangents', 'inflight', 'issues'])
    expect(JSON.stringify(answer)).not.toContain('"body"')
    expect(answer.groups[0].matches[0]).toEqual({ matter: { ...tangent, search: { provenance: [], raised: '2026-12-03' } }, reason: { kind: 'title', says: 'in the title' } })
    expect(answer.groups[1].matches[0].reason.says).toBe("in luxprax's in-flight ideas")
  })

  it('leaves the reading its bodies', () => {
    handler(() => reading)('luxprax')
    expect(idea.search.body).toBe('The whole text of the idea.')
    expect(tangent.search.body).toBe('More text.')
  })

  it('searches nothing for a single character', () => {
    expect(handler(() => reading)('l')).toEqual({ query: 'l', made: false, total: 0, groups: [] })
  })

  it('answers before the first reading that nothing has been read, not that nothing matches', () => {
    expect(handler(() => null)('luxprax')).toEqual({ query: 'luxprax', made: true, total: 0, groups: [], read: false })
    expect(handler(() => reading)('luxprax')).not.toHaveProperty('read')
    expect(handler(() => ({ rows: [] }))('luxprax')).toEqual({ query: 'luxprax', made: true, total: 0, groups: [] })
  })
})
