// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { fingerprint } from '../../src/main/readers/fingerprint.js'
import { read } from '../../src/main/readers/proposals.js'
import { isDue } from '../../src/main/readers/matter.js'

const fixtures = fileURLToPath(new URL('../fixtures/library/', import.meta.url))
const library = join(fixtures, 'vault')
const deps = { now: () => new Date('2026-12-05T12:00:00'), home: join(fixtures, 'home'), env: {} }

describe('proposals and ideas', () => {
  it('counts a book whose status is proposal, ruled or deferred, and not one built, completed or withdrawn', async () => {
    const { matters, source } = await read({ library }, deps)
    expect(source).toBe('files')
    expect(matters.map((m) => `${m.facts.collection}/${m.what} (${m.facts.status})`)).toEqual([
      'Proposals/A book whose note is named otherwise (proposal)',
      'Proposals/A deferred proposal (deferred)',
      'Proposals/A proposal under consideration (proposal)',
      'Proposals/A proposal with a chapter (proposal)',
      'Proposals/A ruled proposal (ruled)',
      'Ideas/An idea under consideration (proposal)',
    ])
  })

  it('gives the five facts, with the description note among them', async () => {
    const { matters } = await read({ library }, deps)
    const folder = join(library, 'Proposals', 'A proposal under consideration')
    expect(matters.find((m) => m.what === 'A proposal under consideration')).toEqual({
      category: 'proposals',
      id: folder,
      what: 'A proposal under consideration',
      where: { kind: 'book', path: folder },
      why: null,
      due: '2026-12-01',
      fingerprint: fingerprint(readFileSync(join(folder, '00 - A proposal under consideration.md'), 'utf-8')),
      facts: {
        collection: 'Proposals',
        status: 'proposal',
        subject: 'Example subject',
        form: 'Proposal',
        note: join(folder, '00 - A proposal under consideration.md'),
      },
      search: {
        provenance: [
          { value: 'A proposal under consideration', says: 'in the book A proposal under consideration' },
          { value: 'Example subject', says: 'subject: Example subject' },
        ],
        body: '# A proposal under consideration\n\nAn example book whose status is proposal.\n\n## Notes\n1. [[Overview|Overview]]\n\n# Overview\n\nA page of the book.',
        raised: null,
      },
    })
  })

  it('gives the search a book\'s keywords, and the text of its notes without their heads or a conflict copy', async () => {
    const { matters, problems } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A ruled proposal')
    expect(m.search.provenance.map((p) => p.says)).toEqual(['in the book A ruled proposal', 'subject: Example subject', 'keyword: ballot', 'keyword: vote'])
    expect(m.search.body).toContain('A page of the book.')
    expect(m.search.body).not.toContain('status:')
    expect(m.search.body).not.toContain('a conflict copy')
    expect(problems.some((p) => p.includes('A ruled proposal'))).toBe(false)
  })

  it('gives the search the text of the notes in a book\'s chapter folders, without their heads or a conflict copy', async () => {
    const { matters, problems } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A proposal with a chapter')
    expect(m.search.body).toBe('# A proposal with a chapter\n\nAn example book whose notes are partly in a chapter folder.\n\n' +
      '## Notes\n1. [[Field notes/A chapter note|A chapter note]]\n\n# A chapter note\n\nA note inside a chapter, about the kingcup by the stream.')
    expect(m.search.body).not.toContain('marshwort')
    expect(problems.some((p) => p.includes('A proposal with a chapter'))).toBe(false)
  })

  it('is due by the description note\'s due', async () => {
    const { matters } = await read({ library }, deps)
    expect(matters.filter((m) => isDue(m, '2026-12-05')).map((m) => m.what)).toEqual(['A proposal under consideration'])
    expect(matters.find((m) => m.what === 'A deferred proposal').due).toBe('2027-03-01')
  })

  it('reads a book whose one description note has another name', async () => {
    const { matters } = await read({ library }, deps)
    const m = matters.find((x) => x.what === 'A book whose note is named otherwise')
    expect(m.facts.note.endsWith('00 - An older name.md')).toBe(true)
  })

  it('names a folder with no description note and does not count it', async () => {
    const { matters, problems } = await read({ library }, deps)
    expect(matters.some((m) => m.what === 'An idea with no description note')).toBe(false)
    expect(problems).toContain('Ideas/An idea with no description note has no description note, so its status cannot be read')
  })

  it('gives no matters where the collections do not exist', async () => {
    const reading = await read({ library: join(fixtures, 'no-such-library') }, deps)
    expect(reading.matters).toEqual([])
    expect(reading.problems).toEqual([])
  })
})
