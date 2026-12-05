// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { read } from '../../src/main/readers/plans.js'
import { isDue } from '../../src/main/readers/matter.js'

const FIX = fileURLToPath(new URL('../fixtures/files/', import.meta.url))
const settings = { plansFolder: `${FIX}plans`, library: `${FIX}library` }

describe('the plans reader', () => {
  it('counts plans not complete or withdrawn, and books outstanding by the Library\'s statuses', async () => {
    const { matters } = await read(settings, {})
    expect(matters.map((m) => m.what)).toEqual([
      'Plan: a faster index',
      'Plan: waiting on the handbook',
      'Plan: a status outside the rule',
      'Alpha plan',
    ])
  })
  it('counts a file with no head, or a head with no kind, apart as unclassified', async () => {
    expect((await read(settings, {})).unclassified).toBe(2)
  })
  it('names a status outside the rule, and still counts the plan', async () => {
    const { problems } = await read(settings, {})
    expect(problems).toContain('2026-11-04-in-progress.md gives the status "in progress", which is not one of the rule\'s')
  })
  it('names a book whose status is outside the Library\'s vocabulary, and does not count it', async () => {
    const { matters, problems } = await read(settings, {})
    expect(problems).toContain('Near-term Plans/Odd plan gives the status "in hand", which is not one of the Library\'s')
    expect(matters.map((m) => m.what)).not.toContain('Odd plan')
  })
  it('gives a plan file its five facts, its due date and its steps', async () => {
    const { matters } = await read(settings, {})
    const [awaiting, waiting] = matters
    expect(awaiting).toMatchObject({
      category: 'plans',
      why: 'Awaiting the go-ahead.',
      due: '2026-11-20',
      lastSaid: null,
      where: { kind: 'file' },
      facts: { status: 'awaiting go-ahead', written: '2026-11-01', steps: '1 of 3 done' },
    })
    expect(awaiting.where.path).toMatch(/plans\/2026-11-01-awaiting\.md$/)
    expect(awaiting.fingerprint).toMatch(/^[0-9a-f]{64}$/)
    expect(isDue(awaiting, '2026-12-05')).toBe(true)
    expect(waiting.why).toBe("the handbook's release of the new rule")
    expect(waiting.facts.written).toBe('2026-11-02')
  })
  it('gives a book its folder, its description note and its due date', async () => {
    const book = (await read(settings, {})).matters.find((m) => m.where.kind === 'book')
    expect(book).toMatchObject({
      due: '2026-12-01',
      why: null,
      facts: { status: 'proposal', subject: 'Development lab', summary: 'The plan for the alpha work that remains.', book: 'Near-term Plans/Alpha plan' },
    })
    expect(book.where.path).toMatch(/Near-term Plans\/Alpha plan$/)
    expect(book.facts.note).toMatch(/Alpha plan\/00 - Alpha plan\.md$/)
  })
  it('still reads the plans folder when the Library has no Near-term Plans', async () => {
    const r = await read({ plansFolder: `${FIX}plans`, library: `${FIX}nowhere` }, {})
    expect(r.matters).toHaveLength(3)
    expect(r.problems).toContain("the Library's Near-term Plans could not be read")
  })
  it('fails when the plans folder cannot be read or is not set', async () => {
    await expect(read({ plansFolder: `${FIX}nowhere`, library: `${FIX}library` }, {})).rejects.toThrow()
    await expect(read({}, {})).rejects.toThrow(/plans folder/)
  })
})
