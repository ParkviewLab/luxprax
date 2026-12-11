// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { read } from '../../src/main/readers/nearTermPlans.js'
import { CATEGORIES, isDue } from '../../src/main/readers/matter.js'

const FIX = fileURLToPath(new URL('../fixtures/files/', import.meta.url))
const settings = { library: `${FIX}library` }

describe('the near-term plans reader', () => {
  it('is the third category, in the place Plans had, and can be due', () => {
    const ids = CATEGORIES.map((c) => c.id)
    expect(ids.indexOf('nearTermPlans')).toBe(2)
    expect(ids).not.toContain('plans')
    expect(CATEGORIES.find((c) => c.id === 'nearTermPlans')).toEqual({ id: 'nearTermPlans', label: 'Near-term Plans', canBeDue: true })
  })
  it('counts the books whose status is proposal, ruled or deferred, and only those that are plans', async () => {
    const { matters } = await read(settings, {})
    expect(matters.map((m) => m.what)).toEqual(['Alpha plan'])
    expect(matters.every((m) => m.category === 'nearTermPlans')).toBe(true)
  })
  it('names a book whose status is outside the Library\'s vocabulary, and does not count it', async () => {
    const { matters, problems } = await read(settings, {})
    expect(problems).toContain('Near-term Plans/Odd plan gives the status "in hand", which is not one of the Library\'s')
    expect(matters.map((m) => m.what)).not.toContain('Odd plan')
  })
  it('gives a book its folder, its description note and its due date', async () => {
    const [book] = (await read(settings, {})).matters
    expect(book).toMatchObject({
      id: expect.stringMatching(/Near-term Plans\/Alpha plan$/),
      due: '2026-12-01',
      why: null,
      where: { kind: 'book' },
      facts: { status: 'proposal', subject: 'Development lab', summary: 'The plan for the alpha work that remains.', book: 'Near-term Plans/Alpha plan' },
    })
    expect(book.where.path).toMatch(/Near-term Plans\/Alpha plan$/)
    expect(book.facts.note).toMatch(/Alpha plan\/00 - Alpha plan\.md$/)
    expect(book.fingerprint).toMatch(/^[0-9a-f]{64}$/)
    expect(isDue(book, '2026-12-05')).toBe(true)
  })
  it('gives the search the book\'s name and subject, and the text of every note in its folder', async () => {
    const [book] = (await read(settings, {})).matters
    expect(book.search).toEqual({
      provenance: [
        { value: 'Alpha plan', says: 'in the book Alpha plan' },
        { value: 'Development lab', says: 'subject: Development lab' },
      ],
      body: '# Alpha plan\n\nThe plan for the alpha work that remains.\n\n## Notes\n1. [[2026-12-01 Notes|Notes]]\n\n# Notes\n\nA page of the book, not a book.',
      raised: null,
    })
  })

  it('reads nothing but the Library', async () => {
    const r = await read({ library: `${FIX}library`, plansFolder: `${FIX}nowhere` }, {})
    expect(r.matters).toHaveLength(1)
    expect(r.unclassified).toBeUndefined()
  })
  it('names the collection when the Library has none, and has no matters', async () => {
    const r = await read({ library: `${FIX}nowhere` }, {})
    expect(r.matters).toEqual([])
    expect(r.problems).toContain("the Library's Near-term Plans could not be read")
  })
  it('fails when the Library folder is not set', async () => {
    await expect(read({}, {})).rejects.toThrow(/Library folder/)
  })
})
