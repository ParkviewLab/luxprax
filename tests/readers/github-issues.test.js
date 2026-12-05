// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { read, DASHBOARD_GIVES_ONLY_COUNTS } from '../../src/main/readers/issues.js'
import { deps, recorded, settings, unreachable, failed503 } from './github-fakes.js'

const PATH = '/api/v1/repositories'

describe('issues', () => {
  it('states the difference from the design when the Dashboard answers, which gives only counts', async () => {
    await expect(read(settings, deps({ answers: { [PATH]: { body: recorded.repositories() } } }))).rejects.toThrow(DASHBOARD_GIVES_ONLY_COUNTS)
  })

  it('states the same when the Dashboard answers partly', async () => {
    const body = recorded.repositories()
    body.repositories[0].open_issues = { state: 'not_gathered' }
    await expect(read(settings, deps({ answers: { [PATH]: { body } } }))).rejects.toThrow(DASHBOARD_GIVES_ONLY_COUNTS)
  })

  for (const [name, answers] of [['answers 503', failed503(PATH)], ['cannot be reached', unreachable]]) {
    it(`reads both accounts through gh when the Dashboard ${name}`, async () => {
      const r = await read(settings, deps({ answers }))
      expect(r.source).toBe('gh')
      expect(r.notCurrent).toBe(false)
      expect(r.matters).toHaveLength(8)
      const byRepo = {}
      for (const m of r.matters) byRepo[m.facts.repository] = (byRepo[m.facts.repository] ?? 0) + 1
      // The Dashboard's own counts for ParkviewLab, from the same day's recording.
      for (const repo of recorded.repositories().repositories) expect(byRepo[repo.name] ?? 0).toBe(repo.open_issues.value)
      const one = r.matters.find((m) => m.id === 'ParkviewLab/pensa-grex#96')
      expect(one).toMatchObject({
        category: 'issues', what: "Change the on-disk status enum 'cancelled' to the US spelling 'canceled'",
        where: { kind: 'url', url: 'https://github.com/ParkviewLab/pensa-grex/issues/96' },
        due: null, lastSaid: null, facts: { repository: 'ParkviewLab/pensa-grex', number: 96, status: 'open', opened: '2026-07-28', age: 129 },
      })
    })
  }

  it('marks the reading not current when gh fails for one account', async () => {
    const r = await read(settings, deps({ answers: unreachable, failFor: ['user:garycoding'] }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters).toHaveLength(8)
    expect(r.problems.join(' ')).toMatch(/gh could not read garycoding/)
  })

  it('fails when gh fails for every account and the Dashboard does not answer', async () => {
    await expect(read(settings, deps({ answers: failed503(PATH), failFor: ['graphql'] }))).rejects.toThrow(/503.*gh could not read/)
  })
})
