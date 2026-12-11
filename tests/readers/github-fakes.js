// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Recorded answers of the Dashboard and of gh, served to the GitHub readers in
// place of the network. Recorded on 4 December 2026 from the Dashboard on
// the lab's server and from gh on the owner's Mac, by running the readers once. The
// owner's private repositories were then taken out of gh's answers, since
// this repository is public; what remains is as gh answered it. On 10
// December 2026 the searches for pull requests and issues began to ask for
// each one's `body`; their recorded queries were changed to match, and the
// recorded answers were not, so they carry no body. The tests that check a
// body give gh's answer themselves.

import { readFileSync } from 'node:fs'
import { defaultSettings } from '../../src/main/settings.js'

const load = (name) => JSON.parse(readFileSync(new URL(`../fixtures/github/${name}`, import.meta.url), 'utf-8'))

export const recorded = {
  pullRequests: () => load('dashboard-pull-requests.json'),
  repositories: () => load('dashboard-repositories.json'),
  gh: load('gh-answers.json'),
}

// Luxprax ships with no Dashboard address; the readers' tests give it one.
export const DASHBOARD = 'http://dashboard.example:35850'
export const settings = { ...defaultSettings({ env: {}, home: '/nowhere' }), dashboardAddress: DASHBOARD }

/** A gh that answers from the recording; it fails for any call whose arguments mention one of failFor. */
export function fakeGh({ failFor = [] } = {}) {
  const calls = []
  const gh = async (args) => {
    calls.push(args)
    const key = JSON.stringify(args)
    if (failFor.some((s) => key.includes(s))) throw new Error(`Command failed: gh ${args.join(' ')}\nHTTP 502: Bad Gateway (https://api.github.com/graphql)`)
    if (!(key in recorded.gh)) throw new Error(`no recorded answer for gh ${key}`)
    return recorded.gh[key]
  }
  return { gh, calls }
}

/** A fetch that answers each Dashboard path with a body and a status; a path with no answer is unreachable. */
export function fakeFetch(answers) {
  const calls = []
  const fetch = async (url, options) => {
    calls.push({ url, options })
    const a = answers?.[new URL(url).pathname]
    if (!a) throw new TypeError('fetch failed')
    return new Response(JSON.stringify(a.body), { status: a.status ?? 200, headers: { 'content-type': 'application/json' } })
  }
  return { fetch, calls }
}

export function deps({ answers, failFor } = {}) {
  const g = fakeGh({ failFor })
  const f = fakeFetch(answers)
  return { now: () => new Date('2026-12-05T12:00:00Z'), home: '/nowhere', env: {}, gh: g.gh, fetch: f.fetch, ghCalls: g.calls, fetchCalls: f.calls }
}

export const unreachable = undefined
export const failed503 = (path) => ({ [path]: { status: 503, body: { error: 'the gather failed', kind: 'ConnectError' } } })
