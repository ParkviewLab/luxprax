// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { askDashboard, fact, ageDays, firstLine } from '../../src/main/readers/github-dashboard.js'
import { countUnreleased, trunksOf, compareTrunks } from '../../src/main/readers/github-gh.js'
import { settings, fakeFetch } from './github-fakes.js'

const PATH = '/api/v1/pull-requests'

describe('askDashboard', () => {
  const ask = (fetch, s = settings) => askDashboard(s, { fetch }, PATH)
  it('gives the body of a 200', async () => {
    expect(await ask(fakeFetch({ [PATH]: { body: { a: 1 } } }).fetch)).toEqual({ ok: true, body: { a: 1 } })
  })
  it('gives a 503 as a failed gather', async () => {
    expect(await ask(fakeFetch({ [PATH]: { status: 503, body: { error: 'the gather failed' } } }).fetch)).toEqual({ ok: false, problem: "the Dashboard's gather failed (503)" })
  })
  it('gives any other status as the Dashboard not answering', async () => {
    expect((await ask(fakeFetch({ [PATH]: { status: 404, body: {} } }).fetch)).problem).toBe('the Dashboard answered 404')
  })
  it('gives an unreachable Dashboard', async () => {
    expect((await ask(fakeFetch({}).fetch)).problem).toBe('the Dashboard could not be reached (fetch failed)')
  })
  it('gives the 20-second limit when it is reached', async () => {
    const fetch = async () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }) }
    expect((await ask(fetch)).problem).toBe('the Dashboard could not be reached (no answer within 20 seconds)')
  })
  it('gives an answer that is not JSON', async () => {
    const fetch = async () => new Response('<html>', { status: 200 })
    expect((await ask(fetch)).problem).toMatch(/could not be read/)
  })
  it('asks nothing where no address is set', async () => {
    expect((await ask(() => { throw new Error('asked') }, { ...settings, dashboardAddress: '' })).ok).toBe(false)
  })
})

describe('fact', () => {
  it('reads the three states', () => {
    expect(fact({ state: 'gathered', value: 0 })).toEqual({ applies: true, gathered: true, value: 0 })
    expect(fact({ state: 'not_gathered' })).toEqual({ applies: true, gathered: false, value: null })
    expect(fact(null)).toEqual({ applies: false, gathered: false, value: null })
  })
})

describe('countUnreleased', () => {
  it('counts distinct pull requests, leaving out back-merges and direct commits', () => {
    expect(countUnreleased([
      'Back-merge: main → develop after v0.16.0',
      'chore: open 0.16.1-dev0 dev cycle',
      'chore(release): back-merge main into develop after v0.16.0 (#116)',
      'docs(ideas): seeing sessions on other machines on the LAN',
      'docs(ideas): seeing sessions on other machines on the LAN (#117)',
      'Merge pull request #118 from ParkviewLab/feature-x',
      'Merge pull request #119 from ParkviewLab/back-merge-v0.16.1',
      'fix: a thing (#117)',
    ])).toBe(2)
  })
})

describe('trunksOf', () => {
  it('follows the Dashboard\'s R1', () => {
    expect(trunksOf('develop')).toEqual({ release: 'main', integration: 'develop' })
    expect(trunksOf('staging')).toEqual({ release: 'live', integration: 'staging' })
    expect(trunksOf('main')).toBe(null)
    expect(trunksOf(null)).toBe(null)
  })
})

describe('compareTrunks', () => {
  it('gives null where a trunk does not exist', async () => {
    const gh = async () => { throw new Error('Command failed: gh api\ngh: Not Found (HTTP 404)') }
    expect(await compareTrunks({ gh }, 'o/r', { release: 'main', integration: 'develop' })).toBe(null)
  })
  it('passes any other failure on', async () => {
    const gh = async () => { throw new Error('Command failed: gh api\nHTTP 502') }
    await expect(compareTrunks({ gh }, 'o/r', { release: 'main', integration: 'develop' })).rejects.toThrow(/502/)
  })
})

describe('ageDays and firstLine', () => {
  it('gives whole days, or null', () => {
    expect(ageDays('2026-12-01T12:00:00Z', new Date('2026-12-05T11:00:00Z'))).toBe(3)
    expect(ageDays(null, new Date())).toBe(null)
  })
  it('gives gh\'s complaint rather than the command', () => {
    expect(firstLine(new Error('Command failed: gh api x\nHTTP 502: Bad Gateway\n'))).toBe('HTTP 502: Bad Gateway')
    expect(firstLine(new Error('plain'))).toBe('plain')
  })
})
