// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { read } from '../../src/main/readers/pullRequests.js'
import { deps, recorded, settings, unreachable, failed503 } from './github-fakes.js'

const PATH = '/api/v1/pull-requests'
const answering = (body = recorded.pullRequests()) => ({ [PATH]: { body } })
const searchedFor = (d, account) => d.ghCalls.some((a) => a.some((x) => x.includes(`user:${account}`)))

describe('pull requests', () => {
  it('reads ParkviewLab from the Dashboard and the owner\'s account through gh', async () => {
    const d = deps({ answers: answering() })
    const r = await read(settings, d)
    expect(r.source).toBe('dashboard')
    expect(r.gatheredAt).toBe(recorded.pullRequests().gathered_at)
    expect(r.notCurrent).toBe(false)
    expect(searchedFor(d, 'ParkviewLab')).toBe(false)
    expect(searchedFor(d, 'garycoding')).toBe(true)
    expect(d.fetchCalls[0].url).toBe('http://dashboard.example:35850/api/v1/pull-requests')
    expect(d.fetchCalls[0].options.signal).toBeInstanceOf(AbortSignal)
    const ids = r.matters.map((m) => m.id)
    expect(ids).toEqual(['ParkviewLab/deco-assaying#29', 'ParkviewLab/garnet-scoping#120', 'ParkviewLab/luxprax#1', 'ParkviewLab/luxprax#2'])
    const dependabot = r.matters[0]
    expect(dependabot).toMatchObject({
      category: 'pullRequests', where: { kind: 'url', url: 'https://github.com/ParkviewLab/deco-assaying/pull/29' },
      why: 'ready to merge', due: null,
      facts: { repository: 'ParkviewLab/deco-assaying', number: 29, status: 'ready_to_merge', opened: null, age: null },
    })
  })

  it('gives the search a pull request read from the Dashboard by its repository alone, with no body and no day', async () => {
    const r = await read(settings, deps({ answers: answering() }))
    const m = r.matters.find((x) => x.id === 'ParkviewLab/luxprax#1')
    expect(m.search).toEqual({
      provenance: [{ value: 'ParkviewLab/luxprax', says: 'in ParkviewLab/luxprax' }, { value: 'luxprax', says: 'in ParkviewLab/luxprax' }],
      body: null,
      raised: null,
    })
  })

  it('marks a list not gathered as not current and never as nought', async () => {
    const body = { ...recorded.pullRequests(), completed: false, pull_requests: { state: 'not_gathered' } }
    const r = await read(settings, deps({ answers: answering(body) }))
    expect(r.notCurrent).toBe(true)
    expect(r.source).toBe('dashboard')
    expect(r.matters).toEqual([])
  })

  it('keeps a pull request whose status was not gathered, with no status', async () => {
    const body = recorded.pullRequests()
    body.pull_requests.value[0].status = { state: 'not_gathered' }
    const r = await read(settings, deps({ answers: answering(body) }))
    expect(r.matters[0].facts.status).toBe(null)
    expect(r.matters).toHaveLength(4)
  })

  for (const [name, answers] of [['answers 503', failed503(PATH)], ['cannot be reached', unreachable]]) {
    it(`reads ParkviewLab through gh when the Dashboard ${name}`, async () => {
      const d = deps({ answers })
      const r = await read(settings, d)
      expect(r.source).toBe('gh')
      expect(r.gatheredAt).toBe(null)
      expect(searchedFor(d, 'ParkviewLab')).toBe(true)
      expect(r.matters.map((m) => m.id).sort()).toEqual(['ParkviewLab/deco-assaying#29', 'ParkviewLab/garnet-scoping#120', 'ParkviewLab/luxprax#1', 'ParkviewLab/luxprax#2'])
      expect(r.matters.find((m) => m.id === 'ParkviewLab/garnet-scoping#120').facts).toMatchObject({ status: 'open', opened: '2026-11-29', age: 6 })
      expect(r.matters.find((m) => m.id === 'ParkviewLab/garnet-scoping#120').search).toEqual({
        provenance: [{ value: 'ParkviewLab/garnet-scoping', says: 'in ParkviewLab/garnet-scoping' }, { value: 'garnet-scoping', says: 'in ParkviewLab/garnet-scoping' }],
        body: null,
        raised: '2026-11-29',
      })
      expect(r.problems[0]).toMatch(/Dashboard/)
    })
  }

  it('reads the owner\'s account through gh, drafts marked and back-merges left out', async () => {
    const d = deps()
    const page = [{ data: { search: { pageInfo: { hasNextPage: false }, nodes: [
      { number: 7, title: 'chore(release): back-merge main into develop after v1.0.0', url: 'u7', createdAt: '2026-12-01T00:00:00Z', isDraft: false, headRefName: 'back-merge-v1.0.0', repository: { nameWithOwner: 'garycoding/x' } },
      { number: 8, title: 'feat: a thing', url: 'u8', createdAt: '2026-12-01T00:00:00Z', isDraft: true, headRefName: 'feature-thing', repository: { nameWithOwner: 'garycoding/x' } },
    ] } } }]
    const r = await read({ ...settings, githubAccounts: ['garycoding'] }, { ...d, gh: async () => JSON.stringify(page) })
    expect(r.matters.map((m) => m.id)).toEqual(['garycoding/x#8'])
    expect(r.matters[0]).toMatchObject({ why: 'draft', facts: { status: 'draft', opened: '2026-12-01', age: 4 } })
  })

  it('asks gh for each pull request\'s body, and gives the search the repository, the body and the day it was opened', async () => {
    const d = deps()
    const page = [{ data: { search: { pageInfo: { hasNextPage: false }, nodes: [
      { number: 9, title: 'feat: a thing', url: 'u9', body: 'Adds the thing the window wants.', createdAt: '2026-11-28T08:00:00Z', isDraft: false, headRefName: 'feature-thing', repository: { nameWithOwner: 'garycoding/x' } },
    ] } } }]
    const calls = []
    const r = await read({ ...settings, githubAccounts: ['garycoding'] }, { ...d, gh: async (args) => { calls.push(args); return JSON.stringify(page) } })
    expect(calls[0].find((x) => x.startsWith('query='))).toMatch(/\.\.\. on PullRequest \{ number title url body createdAt /)
    expect(r.matters[0].search).toEqual({
      provenance: [{ value: 'garycoding/x', says: 'in garycoding/x' }, { value: 'x', says: 'in garycoding/x' }],
      body: 'Adds the thing the window wants.',
      raised: '2026-11-28',
    })
  })

  it('marks the reading not current when gh fails for the owner\'s account, keeping the Dashboard\'s', async () => {
    const r = await read(settings, deps({ answers: answering(), failFor: ['user:garycoding'] }))
    expect(r.notCurrent).toBe(true)
    expect(r.matters).toHaveLength(4)
    expect(r.problems.join(' ')).toMatch(/gh could not read garycoding: HTTP 502/)
  })

  it('fails when neither the Dashboard nor gh can be read', async () => {
    await expect(read(settings, deps({ answers: unreachable, failFor: ['graphql'] }))).rejects.toThrow(/could not be reached.*gh could not read/)
  })
})
