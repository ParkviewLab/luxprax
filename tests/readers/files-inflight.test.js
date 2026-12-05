// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { read, entries } from '../../src/main/readers/inflight.js'

const REPOS = fileURLToPath(new URL('../fixtures/files/repos/', import.meta.url))
const settings = { repositoryFolders: [`${REPOS}ParkviewLab`, `${REPOS}garycoding`] }
const h = (level, text) => ({ level, text, line: 0 })

describe('the entry level of an in-flight file', () => {
  it('is the shallowest level below the title that occurs more than once', () => {
    const r = entries([h(1, 'T'), h(2, 'a'), h(3, 'sub'), h(2, 'b')])
    expect(r.level).toBe(2)
    expect(r.entries.map((e) => e.text)).toEqual(['a', 'b'])
  })
  it('counts ideas under one section heading at the deeper level, naming the section', () => {
    const r = entries([h(1, 'T'), h(2, 'Open'), h(3, 'a'), h(3, 'b')])
    expect(r.entries.map((e) => [e.text, e.section])).toEqual([['a', 'Open'], ['b', 'Open']])
  })
  it('counts the sections where ideas sit under several, as requirement 19 accepts', () => {
    const r = entries([h(1, 'T'), h(2, 'Open'), h(3, 'a'), h(3, 'b'), h(2, 'Parked'), h(3, 'c')])
    expect(r.entries.map((e) => e.text)).toEqual(['Open', 'Parked'])
  })
  it('counts one idea where no level occurs more than once', () => {
    expect(entries([h(1, 'T'), h(2, 'only')]).entries).toHaveLength(1)
  })
  it('counts none in a file with only its title', () => {
    expect(entries([h(1, 'T')]).entries).toHaveLength(0)
  })
  it('has no title where the first heading is not at level 1', () => {
    expect(entries([h(2, 'a'), h(2, 'b')]).entries).toHaveLength(2)
  })
})

describe('the in-flight reader', () => {
  it('reads the released worktree of each repository, and nothing else', async () => {
    const { matters, problems } = await read(settings, {})
    expect(problems).toEqual([])
    const by = {}
    for (const m of matters) by[`${m.facts.repository} ${m.facts.file}`] = (by[`${m.facts.repository} ${m.facts.file}`] ?? 0) + 1
    expect(by).toEqual({
      'ParkviewLab/alpha docs/in-flight_ideas.md': 3,
      'ParkviewLab/alpha docs/widgets_ideas.md': 1,
      'ParkviewLab/beta docs/in-flight_ideas.md': 3,
      'ParkviewLab/site docs/in-flight_ideas.md': 2,
    })
  })
  it('reads ideas that sit under a section heading, below a head', async () => {
    const { matters } = await read(settings, {})
    const beta = matters.filter((m) => m.facts.repository === 'ParkviewLab/beta')
    expect(beta.map((m) => [m.what, m.facts.section, m.where.line])).toEqual([
      ['Installer dev builds', 'Open', 11],
      ['Dev releases published only to TestPyPI', 'Open', 15],
      ["Each source's age", 'Open', 17],
    ])
  })
  it('gives each matter the five facts, none due, and where to open it', async () => {
    const { matters } = await read(settings, {})
    const m = matters.find((x) => x.what === 'Sharing notes with the board')
    expect(m).toMatchObject({
      category: 'inflight',
      why: null,
      due: null,
      lastSaid: null,
      where: { kind: 'file', line: 18, heading: 'Sharing **notes** with [the board](https://example.org/board)' },
      facts: { project: 'alpha', section: null },
    })
    expect(m.where.path).toMatch(/alpha-main\/docs\/in-flight_ideas\.md$/)
  })
  it('keeps the ids of two ideas with the same heading apart', async () => {
    const { matters } = await read(settings, {})
    const ids = matters.filter((m) => m.what === 'A faster index').map((m) => m.id)
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })
  it('fails when no folders of repositories are set', async () => {
    await expect(read({}, {})).rejects.toThrow(/folders of repositories/)
  })
})
