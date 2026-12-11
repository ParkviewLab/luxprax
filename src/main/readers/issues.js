// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Issues on the owner's repositories (requirement 3, category 8; design
// section 2). One matter is one open issue.
//
// The rule, and its source: an issue is outstanding while it is open, issues
// alone and not pull requests, in the unarchived repositories of the accounts
// in settings.githubAccounts, every account read through gh (design section 2,
// altered 4 December 2026; docs/decisions.md). The Dashboard is not asked for
// issues, since it gives open issues only as a count for each repository
// (`open_issues`, docs/endpoints.md in ParkviewLab/hazel-tracking).
//
// For the search (../search.js): the provenance is the repository, as
// `account/name` and by its name; the body is GitHub's `body`; the day raised
// is the day it was opened.

import { ageDays, firstLine } from './github-dashboard.js'
import { searchIssues } from './github-gh.js'
import { repositoryProvenance } from './matter.js'

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) {
  const now = deps.now()
  const accounts = settings.githubAccounts ?? []
  const reading = { matters: [], notCurrent: false, source: 'gh', approximate: false, gatheredAt: null, problems: [] }
  const results = await Promise.allSettled(accounts.map((a) => searchIssues(deps, a)))
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      reading.notCurrent = true
      reading.problems.push(`gh could not read ${accounts[i]}: ${firstLine(r.reason)}`)
      return
    }
    for (const issue of r.value) {
      reading.matters.push({
        category: 'issues',
        id: `${issue.repository.nameWithOwner}#${issue.number}`,
        what: issue.title,
        where: { kind: 'url', url: issue.url },
        why: null,
        due: null,
        facts: { repository: issue.repository.nameWithOwner, number: issue.number, status: 'open', opened: issue.createdAt?.slice(0, 10) ?? null, age: ageDays(issue.createdAt, now) },
        search: { provenance: repositoryProvenance(issue.repository.nameWithOwner), body: issue.body ?? null, raised: issue.createdAt?.slice(0, 10) ?? null },
      })
    }
  })
  if (accounts.length > 0 && results.every((r) => r.status === 'rejected')) throw new Error(reading.problems.join('; '))
  return reading
}
