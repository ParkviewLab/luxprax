// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { search, MIN_LENGTH, withoutSearch } from '../src/main/search.js'
import { readAll } from '../src/main/readers/index.js'

const m = (what, search) => ({ what, search })

function rows(byId) {
  return Object.entries(byId).map(([id, matters]) => ({ id, reading: matters === null ? null : { matters } }))
}

describe('the search', () => {
  it('is not made for fewer than MIN_LENGTH characters, spaces trimmed', () => {
    expect(MIN_LENGTH).toBe(2)
    const r = search(rows({ tangents: [m('x', null)] }), ' x ')
    expect(r).toEqual({ query: 'x', made: false, total: 0, groups: [] })
  })

  it('matches an in-flight idea by its repository alone (the owner\'s example)', () => {
    const idea = m('A merge mark for the bar', { provenance: [{ value: 'luxprax', says: "in luxprax's in-flight ideas" }], body: 'Nothing about it here.', raised: null })
    const r = search(rows({ inflight: [idea] }), 'LuxPrax')
    expect(r.total).toBe(1)
    expect(r.groups[0].matches[0].reason).toEqual({ kind: 'provenance', says: "in luxprax's in-flight ideas" })
  })

  it('gives the first reason that applies: title, then provenance in order, then body', () => {
    const both = { provenance: [{ value: 'luxprax', says: 'target: luxprax' }, { value: 'luxprax', says: 'origin: luxprax' }], body: 'luxprax', raised: null }
    const g = (what, s) => search(rows({ tangents: [m(what, s)] }), 'luxprax').groups[0].matches[0].reason.says
    expect(g('Luxprax reads plans', both)).toBe('in the title')
    expect(g('Reads plans', both)).toBe('target: luxprax')
    expect(g('Reads plans', { provenance: [], body: 'see Luxprax', raised: null })).toBe('mentioned in the text')
  })

  it('matches a matter with no search property on its title alone', () => {
    expect(search(rows({ issues: [m('Luxprax fails', undefined), m('Other', undefined)] }), 'lux').total).toBe(1)
  })

  it('groups by kind in the order of the rows, leaving out kinds with no match and rows never read', () => {
    const r = search(rows({ issues: [m('lux one', null)], tangents: [m('lux two', null)], inflight: [m('none', null)], runbooks: null }), 'lux')
    expect(r.groups.map((x) => [x.id, x.label])).toEqual([['tangents', 'Tangents'], ['issues', 'GitHub issues']])
  })

  it('orders newest first by the day raised, the undated after them in home order', () => {
    const at = (what, raised) => m(what, { provenance: [], body: null, raised })
    const r = search(rows({ tangents: [at('lux a', '2026-12-01'), at('lux b', null), at('lux c', '2026-12-09'), at('lux d', null), at('lux e', '2026-12-01')] }), 'lux')
    expect(r.groups[0].matches.map((x) => x.matter.what)).toEqual(['lux c', 'lux a', 'lux e', 'lux b', 'lux d'])
  })

  it('keeps home order where no matter of a kind is dated', () => {
    const r = search(rows({ inflight: [m('lux 3', null), m('lux 1', null), m('lux 2', null)] }), 'lux')
    expect(r.groups[0].matches.map((x) => x.matter.what)).toEqual(['lux 3', 'lux 1', 'lux 2'])
  })
})

describe('the search over a reading of the fixtures', () => {
  const fixtures = (p) => fileURLToPath(new URL(`fixtures/${p}`, import.meta.url))
  const settings = {
    library: fixtures('library/vault'),
    repositoryFolders: [fixtures('files/repos/ParkviewLab'), fixtures('files/repos/garycoding')],
    runbooksRepository: 'Development-Lab',
    githubAccounts: [],
  }
  const deps = { now: () => new Date('2026-12-05T12:00:00'), home: fixtures('no-such-home'), env: {}, gh: async () => { throw new Error('no gh') }, fetch: async () => { throw new Error('no net') } }

  it('finds an in-flight idea by its repository\'s name alone', async () => {
    const { rows } = await readAll(settings, deps)
    const r = search(rows, 'site')
    const inflight = r.groups.find((g) => g.id === 'inflight')
    expect(inflight.matches.map((x) => x.matter.what)).toEqual(['A page for each release', 'A darker footer'])
    for (const x of inflight.matches) expect(x.reason).toEqual({ kind: 'provenance', says: "in site's in-flight ideas" })
  })

  it('finds a book by a word in a note of one of its chapters alone', async () => {
    const { rows } = await readAll(settings, deps)
    const r = search(rows, 'kingcup')
    expect(r.total).toBe(1)
    const proposals = r.groups.find((g) => g.id === 'proposals')
    expect(proposals.matches.map((x) => [x.matter.what, x.reason])).toEqual([['A proposal with a chapter', { kind: 'body', says: 'mentioned in the text' }]])
  })
})

describe('a reading for the window', () => {
  it('carries no search property, and leaves the rows given unchanged', () => {
    const given = rows({ tangents: [m('a', { provenance: [], body: 'secret text', raised: null })], issues: null })
    const out = withoutSearch(given)
    expect(out[0].reading.matters[0]).toEqual({ what: 'a' })
    expect(out[1].reading).toBeNull()
    expect(given[0].reading.matters[0].search.body).toBe('secret text')
  })
})
