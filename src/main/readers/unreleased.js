// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Merges not yet released (requirement 3, category 9; design section 2). One
// matter is one repository.
//
// The rule, and its source: a repository is outstanding when it has merged
// pull requests that no release carries, back-merges left out, by the
// Dashboard's rule ("The unreleased work", R1 and R5, in docs/what-it-shows.md,
// ParkviewLab/hazel-tracking). For ParkviewLab it is read from the Dashboard's
// GET /api/v1/repositories, where `unreleased.pull_requests` gives the count
// and `unreleased` is null for a repository with one trunk
// (docs/endpoints.md). For the owner's own account, and for ParkviewLab when
// the Dashboard does not answer, gh applies the same rule as nearly as it can
// (countUnreleased in ./github-gh.js) and the reading is marked approximate.
//
// For the search (../search.js): the provenance is the repository, as
// `account/name` and by its name; a repository's unreleased work has no text
// of its own and no day raised, so both are null.

import { readGithub, fact, firstLine } from './github-dashboard.js'
import { listRepositories, trunksOf, compareTrunks, countUnreleased, COMPARE_LIMIT } from './github-gh.js'
import { repositoryProvenance } from './matter.js'

function matter({ repository, url, count, documentation, trunks }) {
  const plural = count === 1 ? 'merged pull request' : 'merged pull requests'
  return {
    category: 'unreleased',
    id: repository,
    what: `${count} ${plural} in ${trunks.integration} not yet released to ${trunks.release}`,
    where: { kind: 'repository', url: `${url}/compare/${trunks.release}...${trunks.integration}` },
    why: null,
    due: null,
    facts: { repository, pullRequests: count, documentation, release: trunks.release, integration: trunks.integration },
    search: { provenance: repositoryProvenance(repository), body: null, raised: null },
  }
}

/**
 * @param {Object} settings  see ../settings.js
 * @param {Object} deps      see ./index.js
 * @returns {Promise<import('./matter.js').Reading>}
 */
export async function read(settings, deps) {
  return readGithub(settings, deps, {
    path: '/api/v1/repositories',
    fromDashboard(body) {
      const matters = []
      const missing = []
      if (!fact(body.archived).gathered) missing.push('the list of repositories')
      for (const r of body.repositories ?? []) {
        if (r.unreleased == null) continue
        const count = fact(r.unreleased.pull_requests)
        if (!count.gathered) { missing.push(r.name); continue }
        if (!(count.value > 0)) continue
        matters.push(matter({
          repository: r.name, url: r.url, count: count.value,
          documentation: fact(r.unreleased.documentation).value ?? null,
          trunks: r.trunks,
        }))
      }
      return {
        matters,
        notCurrent: missing.length > 0,
        problems: missing.length ? [`the Dashboard did not gather the unreleased work of ${missing.join(', ')}`] : [],
      }
    },
    async fromGh(account) {
      const repositories = (await listRepositories(deps, account)).map((r) => ({ ...r, trunks: trunksOf(r.defaultBranch) })).filter((r) => r.trunks)
      const compared = await Promise.allSettled(repositories.map((r) => compareTrunks(deps, r.name, r.trunks)))
      const matters = []
      const problems = []
      let failed = false
      compared.forEach((c, i) => {
        const r = repositories[i]
        if (c.status === 'rejected') { failed = true; problems.push(`gh could not compare the trunks of ${r.name}: ${firstLine(c.reason)}`); return }
        if (c.value == null) return
        if (c.value.aheadBy > COMPARE_LIMIT) problems.push(`${r.name}: only the first ${COMPARE_LIMIT} of ${c.value.aheadBy} unreleased commits were read`)
        const count = countUnreleased(c.value.subjects)
        if (count > 0) matters.push(matter({ repository: r.name, url: r.url, count, documentation: null, trunks: r.trunks }))
      })
      return { matters, approximate: true, notCurrent: failed, problems }
    },
  })
}
