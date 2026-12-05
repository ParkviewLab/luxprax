// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Issues on the owner's repositories (requirement 3, category 8; design
// section 2). One matter is one open issue.
//
// The rule, and its source: an issue is outstanding while it is open, issues
// alone and not pull requests, in the unarchived repositories of the accounts
// in settings.githubAccounts (design section 2; the Dashboard's `open_issues`,
// docs/endpoints.md in ParkviewLab/hazel-tracking). The owner's own account is
// read through gh, and ParkviewLab too when the Dashboard does not answer.
//
// NOT YET SETTLED: design section 2 has the Dashboard asked first for
// ParkviewLab's issues, but the Dashboard's `open_issues` is a count for each
// repository (docs/endpoints.md, "fact: count"), not a list, so it cannot give
// one matter for each issue with what it is and where it lives. Until the
// owner rules how ParkviewLab's issues are to be listed, a Dashboard that
// answers makes this reader fail with that difference stated, rather than
// filling the gap by a means the design does not name.

import { readGithub, ageDays } from './github-dashboard.js'
import { searchIssues } from './github-gh.js'

export const DASHBOARD_GIVES_ONLY_COUNTS =
  "the Dashboard gives ParkviewLab's open issues only as a count for each repository, not as a list; how they are to be listed awaits the owner's ruling"

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) {
  const now = deps.now()
  return readGithub(settings, deps, {
    path: '/api/v1/repositories',
    fromDashboard() {
      throw new Error(DASHBOARD_GIVES_ONLY_COUNTS)
    },
    async fromGh(account) {
      const found = await searchIssues(deps, account)
      return {
        matters: found.map((i) => ({
          category: 'issues',
          id: `${i.repository.nameWithOwner}#${i.number}`,
          what: i.title,
          where: { kind: 'url', url: i.url },
          why: null,
          due: null,
          lastSaid: null,
          facts: { repository: i.repository.nameWithOwner, number: i.number, status: 'open', opened: i.createdAt?.slice(0, 10) ?? null, age: ageDays(i.createdAt, now) },
        })),
      }
    },
  })
}
