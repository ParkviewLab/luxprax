// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { read, openItems } from '../../src/main/readers/runbooks.js'

const REPOS = fileURLToPath(new URL('../fixtures/files/repos/', import.meta.url))
const settings = { repositoryFolders: [`${REPOS}ParkviewLab`, `${REPOS}garycoding`], runbooksRepository: 'Development-Lab' }

describe('the open items of a runbook', () => {
  it('are the top-level items of the section, to the next heading at its level or above', () => {
    const items = openItems('# R\n\n## Open items\n\n- a\n  - nested\n- b\n\n### Deeper\n\n- c\n\n## Later\n\n- not\n')
    expect(items.map((i) => [i.text, i.line])).toEqual([['a - nested', 5], ['b', 7], ['c', 11]])
  })
})

describe('the runbooks reader', () => {
  it('reads every runbook in the released worktree, hidden folders apart', async () => {
    const { matters, problems } = await read(settings, {})
    expect(problems).toEqual([])
    expect(matters.map((m) => [m.facts.runbook, m.what])).toEqual([
      ['docs/trixie.md', 'The joplin_server stack runs postgres:16; pinning it is the proposal "Joplin\'s database".'],
      ['docs/trixie.md', 'a trial on rex ran update twice.'],
      ['docs/trixie.md', 'Postgres (5432) is published to the LAN.'],
      ['docs/trixie.md', 'An item under a deeper heading inside the section.'],
      ['docs/workstations.md', 'A numbered item.'],
      ['docs/workstations.md', 'Another numbered item.'],
    ])
  })
  it('gives each item its five facts, its date, where to open it and the words to find there', async () => {
    const { matters } = await read(settings, {})
    expect(matters[1]).toMatchObject({
      category: 'runbooks',
      why: null,
      due: null,
      lastSaid: null,
      where: { kind: 'file', line: 12, heading: 'Open items' },
      facts: { repository: 'garycoding/Development-Lab', noted: '2026-12-03', detail: 'It showed six faults, each corrected. - A nested point belongs to the item above.' },
    })
    expect(matters[0].facts.detail).toBe('A second sentence of detail.')
    expect(matters.slice(0, 2).map((m) => m.where.find)).toEqual([
      'The joplin_server stack runs postgres:16; pinning it is the proposal "Joplin\'s database".',
      '2026-12-03: a trial on rex ran update twice.',
    ])
    expect(matters[0].id).toMatch(/trixie\.md:11$/)
  })
  it('fails when the repository of runbooks is not found', async () => {
    await expect(read({ ...settings, runbooksRepository: 'Elsewhere' }, {})).rejects.toThrow(/Elsewhere/)
  })
})
