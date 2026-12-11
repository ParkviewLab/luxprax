// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { read } from '../../src/main/readers/unreleased.js'
import { deps, recorded, settings, unreachable, failed503 } from './github-fakes.js'

const PATH = '/api/v1/repositories'
const answering = (body = recorded.repositories()) => ({ [PATH]: { body } })
const PARKVIEWLAB = ['ParkviewLab/garnet-scoping', 'ParkviewLab/paper-boxing', 'ParkviewLab/pensa-forma', 'ParkviewLab/pensa-grex', 'ParkviewLab/zoestum.ai']
const GARYCODING = ['garycoding/cities-of-progress', 'garycoding/greatest-conqueror']

describe('merges not yet released', () => {
  it('reads ParkviewLab from the Dashboard and the owner\'s account through gh, approximately', async () => {
    const d = deps({ answers: answering() })
    const r = await read(settings, d)
    expect(r.source).toBe('dashboard')
    expect(r.gatheredAt).toBe(recorded.repositories().gathered_at)
    expect(r.notCurrent).toBe(false)
    expect(r.approximate).toBe(true)
    expect(d.ghCalls.some((a) => a.join(' ').includes('ParkviewLab'))).toBe(false)
    expect(r.matters.map((m) => m.id).sort()).toEqual([...PARKVIEWLAB, ...GARYCODING].sort())
    expect(r.matters[0]).toMatchObject({
      category: 'unreleased', what: '3 merged pull requests in develop not yet released to main',
      where: { kind: 'repository', url: 'https://github.com/ParkviewLab/garnet-scoping/compare/main...develop' },
      due: null,
      facts: { repository: 'ParkviewLab/garnet-scoping', pullRequests: 3, documentation: true, release: 'main', integration: 'develop' },
    })
    expect(r.matters.find((m) => m.id === 'ParkviewLab/zoestum.ai').where.url).toBe('https://github.com/ParkviewLab/zoestum.ai/compare/live...staging')
    expect(r.problems.join(' ')).toMatch(/cities-of-progress: only the first 250 of 401/)
  })

  it('gives the search the repository alone, with no body and no day, by either path', async () => {
    for (const answers of [answering(), unreachable]) {
      const r = await read(settings, deps({ answers }))
      const m = r.matters.find((x) => x.id === 'ParkviewLab/garnet-scoping')
      expect(m.search).toEqual({
        provenance: [{ value: 'ParkviewLab/garnet-scoping', says: 'in ParkviewLab/garnet-scoping' }, { value: 'garnet-scoping', says: 'in ParkviewLab/garnet-scoping' }],
        body: null,
        raised: null,
      })
    }
  })

  it('is exact where the owner\'s account is not read', async () => {
    const r = await read({ ...settings, githubAccounts: ['ParkviewLab'] }, deps({ answers: answering() }))
    expect(r.approximate).toBe(false)
    expect(r.matters.map((m) => m.id).sort()).toEqual(PARKVIEWLAB.sort())
  })

  it('marks a repository whose unreleased work was not gathered as not current, never as nought', async () => {
    const body = recorded.repositories()
    body.completed = false
    body.repositories.find((x) => x.name === 'ParkviewLab/garnet-scoping').unreleased.pull_requests = { state: 'not_gathered' }
    const r = await read(settings, deps({ answers: answering(body) }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters.map((m) => m.id)).not.toContain('ParkviewLab/garnet-scoping')
    expect(r.problems.join(' ')).toMatch(/did not gather the unreleased work of ParkviewLab\/garnet-scoping/)
  })

  it('marks the reading not current when the list of repositories did not arrive', async () => {
    const body = { ...recorded.repositories(), completed: false, archived: { state: 'not_gathered' }, repositories: [] }
    const r = await read(settings, deps({ answers: answering(body) }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters.map((m) => m.id).sort()).toEqual(GARYCODING.sort())
  })

  for (const [name, answers] of [['answers 503', failed503(PATH)], ['cannot be reached', unreachable]]) {
    it(`reads ParkviewLab through gh by the Dashboard's rule when the Dashboard ${name}`, async () => {
      const r = await read(settings, deps({ answers }))
      expect(r.source).toBe('gh')
      expect(r.approximate).toBe(true)
      expect(r.notCurrent).toBe(false)
      // The same day's Dashboard counts, which gh's approximation must match.
      const counts = Object.fromEntries(recorded.repositories().repositories.filter((x) => x.unreleased?.pull_requests.value > 0).map((x) => [x.name, x.unreleased.pull_requests.value]))
      const fromGh = Object.fromEntries(r.matters.filter((m) => m.id.startsWith('ParkviewLab/')).map((m) => [m.id, m.facts.pullRequests]))
      expect(fromGh).toEqual(counts)
      expect(r.matters.every((m) => m.facts.documentation === null)).toBe(true)
    })
  }

  it('marks the reading not current when one comparison fails, and counts the rest', async () => {
    const r = await read(settings, deps({ answers: answering(), failFor: ['garycoding/greatest-conqueror/compare'] }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters.map((m) => m.id).sort()).toEqual([...PARKVIEWLAB, 'garycoding/cities-of-progress'].sort())
  })

  it('marks the reading not current when gh fails for the owner\'s account', async () => {
    const r = await read(settings, deps({ answers: answering(), failFor: ['repo","list","garycoding'] }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters.map((m) => m.id).sort()).toEqual(PARKVIEWLAB.sort())
  })

  it('fails when neither the Dashboard nor gh can be read', async () => {
    await expect(read(settings, deps({ answers: unreachable, failFor: ['"repo","list"'] }))).rejects.toThrow(/gh could not read/)
  })
})
