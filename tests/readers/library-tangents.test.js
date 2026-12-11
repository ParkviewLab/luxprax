// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { fingerprint } from '../../src/main/readers/fingerprint.js'
import { read, setAsideBecause } from '../../src/main/readers/tangents.js'
import { isDue } from '../../src/main/readers/matter.js'
import { keywordFacts } from '../../src/main/readers/library-files.js'
import { search } from '../../src/main/search.js'

const fixtures = fileURLToPath(new URL('../fixtures/library/', import.meta.url))
const library = join(fixtures, 'vault')
const folder = join(library, 'Tangents', 'Discovered Tangents')
const deps = { now: () => new Date('2026-12-05T12:00:00'), home: join(fixtures, 'home'), env: {} }

describe('tangents', () => {
  it('counts every note in Discovered Tangents, and nothing else', async () => {
    const { matters, source } = await read({ library }, deps)
    expect(source).toBe('files')
    expect(matters.map((m) => m.what)).toEqual([
      "A cache for the example tool's lookups",
      'A note written by hand with no head',
      "A setting for the example app's window size",
      'A tangent whose head is broken',
      'An undated idea for no repository',
    ])
    expect(matters.every((m) => m.category === 'tangents')).toBe(true)
  })

  it('gives the five facts as the entry states them', async () => {
    const { matters } = await read({ library }, deps)
    const m = matters.find((x) => x.what === "A cache for the example tool's lookups")
    const path = join(folder, "A cache for the example tool's lookups.md")
    expect(m).toEqual({
      category: 'tangents',
      id: path,
      what: "A cache for the example tool's lookups",
      where: { kind: 'file', path },
      why: 'set aside during other work',
      due: '2026-11-22',
      fingerprint: fingerprint(readFileSync(path, 'utf-8')),
      facts: { project: 'example-tool', origin: 'example-app', discovered: '2026-09-30', status: 'open' },
      search: {
        provenance: [
          { value: 'example-tool', says: 'target: example-tool' },
          { value: 'example-app', says: 'origin: example-app' },
          { value: 'cache', says: 'keyword: cache' },
          { value: 'lookups', says: 'keyword: lookups' },
        ],
        body: 'The example tool looks the same names up again on every run; a small cache would spare the repeated work.\n\n' +
          'Origin: a review of example-app on its feature branch.\nSet aside because: set aside during other work\nWhat it would take: an hour of agent time.',
        raised: '2026-09-30',
      },
    })
  })

  it('gives the search a note with no head by its text alone, raised on no day', async () => {
    const { matters } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A note written by hand with no head')
    expect(m.search.provenance).toEqual([])
    expect(m.search.raised).toBeNull()
    expect(m.search.body).toBe(readFileSync(m.id, 'utf-8').trim())
  })

  it('reads due from the head and is due only when the date has come', async () => {
    const { matters } = await read({ library }, deps)
    const due = matters.filter((m) => isDue(m, '2026-12-05')).map((m) => m.what)
    expect(due).toEqual(["A cache for the example tool's lookups", "A setting for the example app's window size"])
    expect(matters.filter((m) => isDue(m, '2026-12-04'))).toHaveLength(1)
  })

  it('counts a note with no head, with what facts it has', async () => {
    const { matters } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A note written by hand with no head')
    expect(m.due).toBeNull()
    expect(m.why).toBeNull()
    expect(m.facts).toEqual({ project: null, origin: null, discovered: null, status: null })
  })

  it('gives no project for a target of "none"', async () => {
    const { matters } = await read({ library }, deps)
    expect(matters.find((x) => x.what === 'An undated idea for no repository').facts.project).toBeNull()
  })

  it('gives the search no target of "none", so a search for "none" does not match an untargeted tangent', async () => {
    const reading = await read({ library }, deps)
    const m = reading.matters.find((x) => x.what === 'An undated idea for no repository')
    expect(m.search.provenance.map((p) => p.says)).toEqual(['origin: example-app', 'keyword: idea'])
    expect(search([{ id: 'tangents', reading }], 'none').total).toBe(0)
  })

  it('gives as keywords only those that are strings', () => {
    expect(keywordFacts({ keywords: ['cache', { a: 1 }, 7, null, ' '] })).toEqual([{ value: 'cache', says: 'keyword: cache' }])
    expect(keywordFacts({ keywords: { a: 1 } })).toEqual([])
    expect(keywordFacts({ keywords: 'cache' })).toEqual([{ value: 'cache', says: 'keyword: cache' }])
    expect(keywordFacts({})).toEqual([])
  })

  it('counts a note whose head is broken and says so', async () => {
    const { matters, problems } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A tangent whose head is broken')
    expect(m.why).toBe('written in haste')
    expect(problems.some((p) => p.includes('A tangent whose head is broken.md'))).toBe(true)
  })

  it('leaves out a Syncthing conflict copy and names it', async () => {
    const { matters, problems } = await read({ library }, deps)
    expect(matters.some((m) => m.id.includes('sync-conflict'))).toBe(false)
    expect(problems.some((p) => p.includes('sync-conflict'))).toBe(true)
  })

  it('gives no matters where the folder does not exist', async () => {
    const reading = await read({ library: join(fixtures, 'no-such-library') }, deps)
    expect(reading.matters).toEqual([])
  })

  it('reads the reason from the "Set aside because" line alone', () => {
    expect(setAsideBecause('Text.\n\nSet aside because: the release came first\nWhat it would take: a day\n')).toBe('the release came first')
    expect(setAsideBecause('No such line.\n')).toBeNull()
  })
})
