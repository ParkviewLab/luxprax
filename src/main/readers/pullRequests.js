// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Pull requests awaiting the owner (requirement 3, category 6; design
// section 2). One matter is one open pull request.
//
// The rule, and its source: for ParkviewLab, the Dashboard's
// GET /api/v1/pull-requests, whose `pull_requests` fact is every open pull
// request into a repository's integration trunk, Dependabot's included,
// except those from `back-merge-` branches (docs/endpoints.md and "The pull
// requests" in docs/what-it-shows.md, ParkviewLab/hazel-tracking). Through
// gh, for the owner's own account and for ParkviewLab when the Dashboard does
// not answer, the design's rule ("it is open") with the back-merges left out:
// every open pull request whose head is not a `back-merge-` branch, whatever
// its base. The two differ only for a pull request into a branch other than
// the integration trunk. The Dashboard gives no date of opening, so a pull
// request read from it has no age; gh gives one.

import { readGithub, fact, STATUS_WORDS, ageDays } from './github-dashboard.js'
import { searchPullRequests } from './github-gh.js'

function matter({ repository, number, title, url, status, opened }, now) {
  return {
    category: 'pullRequests',
    id: `${repository}#${number}`,
    what: title,
    where: { kind: 'url', url },
    why: status ? (STATUS_WORDS[status] ?? status) : null,
    due: null,
    lastSaid: null,
    facts: { repository, number, status, opened: opened ? opened.slice(0, 10) : null, age: ageDays(opened, now) },
  }
}

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) {
  const now = deps.now()
  return readGithub(settings, deps, {
    path: '/api/v1/pull-requests',
    fromDashboard(body) {
      const list = fact(body.pull_requests)
      if (!list.gathered) return { matters: [], notCurrent: true, problems: ["the Dashboard did not gather ParkviewLab's pull requests"] }
      return {
        matters: (list.value ?? []).map((p) => matter({ ...p, status: fact(p.status).value, opened: null }, now)),
      }
    },
    async fromGh(account) {
      const found = await searchPullRequests(deps, account)
      return {
        matters: found
          .filter((p) => !p.headRefName.startsWith('back-merge-'))
          .map((p) => matter({
            repository: p.repository.nameWithOwner, number: p.number, title: p.title, url: p.url,
            status: p.isDraft ? 'draft' : 'open', opened: p.createdAt,
          }, now)),
      }
    },
  })
}
