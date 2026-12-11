// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { read } from '../../src/main/readers/issues.js'
import { deps, recorded, settings } from './github-fakes.js'

const PATH = '/api/v1/repositories'

describe('issues', () => {
  it('reads both accounts through gh, and never asks the Dashboard', async () => {
    const d = deps({ answers: { [PATH]: { body: recorded.repositories() } } })
    const r = await read(settings, d)
    expect(d.fetchCalls).toHaveLength(0)
    expect(d.ghCalls.map((a) => a.find((x) => x.startsWith('q=')))).toEqual(['q=is:issue is:open archived:false user:garycoding', 'q=is:issue is:open archived:false user:ParkviewLab'])
    expect(r.source).toBe('gh')
    expect(r.gatheredAt).toBe(null)
    expect(r.notCurrent).toBe(false)
    expect(r.matters).toHaveLength(8)
    const byRepo = {}
    for (const m of r.matters) byRepo[m.facts.repository] = (byRepo[m.facts.repository] ?? 0) + 1
    // The Dashboard's own counts for ParkviewLab, from the same day's recording.
    for (const repo of recorded.repositories().repositories) expect(byRepo[repo.name] ?? 0).toBe(repo.open_issues.value)
    expect(r.matters.find((m) => m.id === 'ParkviewLab/pensa-grex#96')).toMatchObject({
      category: 'issues', what: "Change the on-disk status enum 'cancelled' to the US spelling 'canceled'",
      where: { kind: 'url', url: 'https://github.com/ParkviewLab/pensa-grex/issues/96' },
      due: null, facts: { repository: 'ParkviewLab/pensa-grex', number: 96, status: 'open', opened: '2026-07-28', age: 129 },
      search: { provenance: [{ value: 'ParkviewLab/pensa-grex', says: 'in ParkviewLab/pensa-grex' }, { value: 'pensa-grex', says: 'in ParkviewLab/pensa-grex' }], body: null, raised: '2026-07-28' },
    })
  })

  it('asks gh for each issue\'s body, and gives the search the repository, the body and the day it was opened', async () => {
    const d = deps()
    const page = [{ data: { search: { pageInfo: { hasNextPage: false }, nodes: [
      { number: 3, title: 'The window forgets its size', url: 'u3', body: 'Seen after a restart.', createdAt: '2026-11-30T23:10:00Z', repository: { nameWithOwner: 'garycoding/x' } },
      { number: 4, title: 'No body', url: 'u4', createdAt: '2026-12-01T00:00:00Z', repository: { nameWithOwner: 'garycoding/x' } },
    ] } } }]
    const calls = []
    const r = await read({ ...settings, githubAccounts: ['garycoding'] }, { ...d, gh: async (args) => { calls.push(args); return JSON.stringify(page) } })
    expect(calls[0].find((x) => x.startsWith('query='))).toMatch(/\.\.\. on Issue \{ number title url body createdAt /)
    expect(r.matters[0].search).toEqual({
      provenance: [{ value: 'garycoding/x', says: 'in garycoding/x' }, { value: 'x', says: 'in garycoding/x' }],
      body: 'Seen after a restart.',
      raised: '2026-11-30',
    })
    expect(r.matters[1].search.body).toBeNull()
  })

  it('marks the reading not current when gh fails for one account', async () => {
    const r = await read(settings, deps({ failFor: ['user:garycoding'] }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters).toHaveLength(8)
    expect(r.problems.join(' ')).toMatch(/gh could not read garycoding: HTTP 502/)
  })

  it('fails when gh fails for every account', async () => {
    await expect(read(settings, deps({ failFor: ['graphql'] }))).rejects.toThrow(/gh could not read garycoding.*gh could not read ParkviewLab/)
  })
})
