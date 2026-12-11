// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The gh queries shared by the three GitHub readers. gh is run only through
// deps.gh, which resolves its stdout and rejects on failure.
//
// Archived repositories are left out throughout, as the Dashboard leaves them
// out (docs/endpoints.md in ParkviewLab/hazel-tracking, `archived`).
//
// A repository's trunks follow the Dashboard's rule R1 (docs/what-it-shows.md
// in ParkviewLab/hazel-tracking): a default branch `develop` gives `main` and
// `develop`, `staging` gives `live` and `staging`, each pair the release trunk
// then the integration trunk; any other default branch is the only trunk, and
// the repository has no unreleased work to count.

/** Runs a GitHub search through GraphQL, every page, and returns its nodes. */
async function search(deps, q, fields) {
  const out = await deps.gh([
    'api', 'graphql', '--paginate', '--slurp',
    '-f', `q=${q}`,
    '-f', `query=query($q: String!, $endCursor: String) { search(query: $q, type: ISSUE, first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { ${fields} } } }`,
  ])
  return JSON.parse(out).flatMap((page) => page.data.search.nodes)
}

/** The open pull requests of an account's unarchived repositories, with their head branches. */
export function searchPullRequests(deps, account) {
  return search(deps, `is:pr is:open archived:false user:${account}`,
    '... on PullRequest { number title url body createdAt isDraft headRefName repository { nameWithOwner } }')
}

/** The open issues of an account's unarchived repositories. */
export function searchIssues(deps, account) {
  return search(deps, `is:issue is:open archived:false user:${account}`,
    '... on Issue { number title url body createdAt repository { nameWithOwner } }')
}

/** The unarchived repositories of an account, with their default branches. */
export async function listRepositories(deps, account) {
  const out = await deps.gh(['repo', 'list', account, '--no-archived', '--limit', '1000', '--json', 'nameWithOwner,url,defaultBranchRef'])
  return JSON.parse(out).map((r) => ({ name: r.nameWithOwner, url: r.url, defaultBranch: r.defaultBranchRef?.name ?? null }))
}

/** The trunks a default branch gives (R1), or null where it is the only trunk. */
export function trunksOf(defaultBranch) {
  if (defaultBranch === 'develop') return { release: 'main', integration: 'develop' }
  if (defaultBranch === 'staging') return { release: 'live', integration: 'staging' }
  return null
}

/** GitHub's comparison answers at most this many commits. */
export const COMPARE_LIMIT = 250

/**
 * The commits the integration trunk has and the release trunk lacks, by the
 * first line of each message. Resolves null where either trunk does not exist.
 * @returns {Promise<{aheadBy: number, subjects: string[]}|null>}
 */
export async function compareTrunks(deps, repository, { release, integration }) {
  let out
  try {
    out = await deps.gh(['api', `repos/${repository}/compare/${release}...${integration}`,
      '--jq', '{ahead_by: .ahead_by, subjects: [.commits[].commit.message | split("\\n")[0]]}'])
  } catch (e) {
    if (/HTTP 404|Not Found/.test(String(e?.message ?? e))) return null
    throw e
  }
  const r = JSON.parse(out)
  return { aheadBy: r.ahead_by ?? 0, subjects: r.subjects ?? [] }
}

/**
 * The Dashboard's rule for unreleased work (R5 and "The unreleased work" in
 * docs/what-it-shows.md), as nearly as commit subjects allow: the distinct
 * merged pull requests among the commits the integration trunk has and the
 * release trunk lacks, leaving out those from `back-merge-` branches; direct
 * commits are not counted. A pull request is known by GitHub's merge-commit
 * subject, "Merge pull request #N from owner/branch", or by "… (#N)", the
 * subject of a squash merge and of the merge commit GitHub makes in a
 * repository that titles merges by the pull request's title. Approximate: a pull request whose subject was rewritten, or one
 * beyond the comparison's first 250 commits, is missed, and whether any
 * changes the documentation is not known.
 * @param {string[]} subjects
 * @returns {number}
 */
export function countUnreleased(subjects) {
  const numbers = new Set()
  for (const s of subjects) {
    const merge = /^Merge pull request #(\d+) from [^/\s]+\/(\S+)/.exec(s)
    if (merge) {
      if (!merge[2].startsWith('back-merge-')) numbers.add(merge[1])
      continue
    }
    const squash = /\(#(\d+)\)\s*$/.exec(s)
    if (squash && !/back-merge/.test(s)) numbers.add(squash[1])
  }
  return numbers.size
}
