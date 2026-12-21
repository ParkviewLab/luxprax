// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The paging of list_waiting (design section 6), as plain functions, without
// the server: pageOf alone, and waitingOf over a reading of invented matters the
// size of the runbooks' open items in the runs of 6 December 2026 (41 matters,
// an answer of 59.6 KB unpaged); and the search's answer, searchOf, over the
// same reading.

import { describe, it, expect } from 'vitest'
import { CATEGORIES } from '../src/main/readers/matter.js'
import { pageOf, waitingOf, searchOf, PAGE_BUDGET } from '../src/main/agentTools.js'

const one = () => 1

describe('pageOf', () => {
  const items = ['a', 'b', 'c', 'd', 'e']

  it('gives as many as fit in the budget, from the offset, in order', () => {
    expect(pageOf(items, 0, one, 2)).toEqual({ items: ['a', 'b'], offset: 0, next_offset: 2 })
    expect(pageOf(items, 2, one, 2)).toEqual({ items: ['c', 'd'], offset: 2, next_offset: 4 })
  })

  it('gives null as next_offset where the page reaches the end', () => {
    expect(pageOf(items, 4, one, 2)).toEqual({ items: ['e'], offset: 4, next_offset: null })
    expect(pageOf(items, 0, one, 5)).toEqual({ items, offset: 0, next_offset: null })
  })

  it('counts an item that fills the budget exactly, and not one that passes it', () => {
    const size = (s) => (s === 'b' ? 3 : 1)
    expect(pageOf(items, 0, size, 4).items).toEqual(['a', 'b'])
    expect(pageOf(items, 0, size, 3).items).toEqual(['a'])
  })

  it('always gives at least one, however large', () => {
    expect(pageOf(items, 1, () => 1000, 10)).toEqual({ items: ['b'], offset: 1, next_offset: 2 })
  })

  it('gives nothing at or beyond the end', () => {
    expect(pageOf(items, 5, one, 2)).toEqual({ items: [], offset: 5, next_offset: null })
    expect(pageOf(items, 9, one, 2)).toEqual({ items: [], offset: 9, next_offset: null })
    expect(pageOf([], 0, one, 2)).toEqual({ items: [], offset: 0, next_offset: null })
  })

  it('has a budget of 12,000 characters', () => {
    expect(PAGE_BUDGET).toBe(12000)
  })
})

const home = '/home/someone'
const library = '/home/someone/Library'
const today = '2026-12-06'
const ctx = { library, home }

/** Words of a given length, so that a matter's fields are of the size read in the runs. */
const words = (n, seed) => `${seed} `.padEnd(n, 'lorem ipsum dolor ').slice(0, n)

/** 41 runbooks' open items, each about the size of those in the runs (about 1.45 KB a matter). */
function runbookReading(n = 41) {
  const path = `${home}/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/a-runbook-with-a-long-name-for-its-subject.md`
  const ms = Array.from({ length: n }, (_, i) => ({
    category: 'runbooks',
    id: `${path}:${i + 1}`,
    what: words(170, `Item ${i + 1}.`),
    where: { kind: 'file', path, line: i + 1, heading: 'Open items', find: `Item ${i + 1}.` },
    why: null,
    due: null,
    facts: { project: 'Development-Lab', repository: 'ExampleOrg/Development-Lab', runbook: 'a-runbook-with-a-long-name-for-its-subject.md', line: i + 1, sentence: words(640, `Item ${i + 1}.`) },
  }))
  const rows = CATEGORIES.map((c) => {
    const these = c.id === 'runbooks' ? ms : []
    return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading: { matters: these }, due: c.canBeDue ? 0 : null, outstanding: these.length, notCurrent: false, error: null }
  })
  return { rows, totalDue: 0 }
}

/** The text the tool sends, as its json() makes it. */
const asSent = (value) => JSON.stringify(value, null, 2)

describe('waitingOf in pages', () => {
  const reading = runbookReading()
  const whole = waitingOf(reading, {}, { today, ctx }).categories.find((c) => c.category === 'runbooks')

  it('makes, unpaged, an answer too large to reach a run whole', () => {
    expect(whole.count).toBe(41)
    expect(whole.matters).toHaveLength(41)
    expect(asSent(whole.matters[0]).length).toBeGreaterThan(1400)
    expect(asSent(whole).length).toBeGreaterThan(59600)
  })

  it('gives a category in pages that each stay under the size that reached a run whole, and together give every matter in order', () => {
    const pages = []
    let offset = 0
    while (offset != null) {
      const answer = waitingOf(reading, { category: 'runbooks', offset }, { today, ctx })
      const [cat] = answer.categories
      expect(cat.count).toBe(41)
      expect(cat.offset).toBe(offset)
      expect(cat.matters.reduce((n, m) => n + asSent(m).length, 0)).toBeLessThanOrEqual(PAGE_BUDGET)
      expect(asSent(answer).length).toBeLessThan(16600)
      pages.push(cat)
      offset = cat.next_offset
    }
    expect(pages.map((p) => p.matters.length)).toEqual([8, 8, 8, 8, 8, 1])
    expect(pages.flatMap((p) => p.matters)).toEqual(whole.matters)
  })

  it('pages after the filters, and keeps count as the filtered total', () => {
    const [cat] = waitingOf(reading, { category: 'runbooks', project: 'nothing-of-this-name' }, { today, ctx }).categories
    expect(cat).toMatchObject({ count: 0, offset: 0, next_offset: null, matters: [] })
  })

  it('gives no matters at or beyond the end', () => {
    const [cat] = waitingOf(reading, { category: 'runbooks', offset: 41 }, { today, ctx }).categories
    expect(cat).toMatchObject({ count: 41, offset: 41, next_offset: null, matters: [] })
  })

  it('gives all nine whole without a category, with offset 0 and next_offset null in each', () => {
    const { categories } = waitingOf(reading, {}, { today, ctx })
    expect(categories).toHaveLength(9)
    for (const c of categories) expect(c).toMatchObject({ offset: 0, next_offset: null })
  })
})

describe('searchOf', () => {
  /** The runbooks' reading, each matter given what a reader gives the search, a text with a word found nowhere else among them. */
  function searchable() {
    const reading = runbookReading()
    const runbooks = reading.rows.find((r) => r.id === 'runbooks')
    runbooks.reading.matters.forEach((m, i) => {
      m.search = { provenance: [{ value: 'Development-Lab', says: 'in Development-Lab' }], body: `The text of item ${i + 1}: quixotic.`, raised: i === 3 ? '2026-12-02' : null }
    })
    return reading
  }

  it('groups the matches by category, each in list_waiting\'s form with its kind, reason and day raised', () => {
    const reading = searchable()
    const answer = searchOf(reading, { query: 'Item 4.' }, { today, ctx })
    expect(answer).toMatchObject({ query: 'Item 4.', total: 1 })
    const listed = waitingOf(reading, { category: 'runbooks' }, { today, ctx }).categories[0].matters.find((m) => m.what.startsWith('Item 4.'))
    expect(answer.groups).toHaveLength(1)
    expect(answer.groups[0]).toMatchObject({ id: 'runbooks', label: "Runbooks' open items", count: 1, offset: 0, next_offset: null })
    expect(answer.groups[0].matches).toEqual([{ ...listed, kind: 'runbooks', reason: 'in the title', raised: '2026-12-02' }])
  })

  it('gives the reason a matter matched on its text, and never the text itself', () => {
    const answer = searchOf(searchable(), { query: 'QUIXOTIC' }, { today, ctx })
    expect(answer.total).toBe(41)
    expect(answer.groups[0].matches[0]).toMatchObject({ what: expect.stringMatching(/^Item 4\./), reason: 'mentioned in the text' })
    const sent = asSent(answer.groups)
    expect(sent).not.toMatch(/The text of item/)
    expect(sent).not.toMatch(/"search"/)
    expect(sent).not.toMatch(/"body"/)
  })

  it('gives one category in pages that together give every match in order', () => {
    const reading = searchable()
    const whole = searchOf(reading, { query: 'development-lab' }, { today, ctx }).groups[0]
    expect(whole).toMatchObject({ count: 41, next_offset: null })
    const pages = []
    let offset = 0
    while (offset != null) {
      const [group] = searchOf(reading, { query: 'development-lab', category: 'runbooks', offset }, { today, ctx }).groups
      expect(group).toMatchObject({ count: 41, offset })
      expect(group.matches.reduce((n, m) => n + asSent(m).length, 0)).toBeLessThanOrEqual(PAGE_BUDGET)
      pages.push(group)
      offset = group.next_offset
    }
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.flatMap((p) => p.matches)).toEqual(whole.matches)
  })

  it('gives each category never read, in the window\'s order, as list_waiting gives it, so that it is not taken for one with no match', () => {
    const reading = searchable()
    const issues = reading.rows.findIndex((r) => r.id === 'issues')
    reading.rows[issues] = { ...reading.rows[issues], reading: null, due: null, outstanding: null, notCurrent: true, error: 'gh could not be run' }
    const tangents = reading.rows.findIndex((r) => r.id === 'tangents')
    reading.rows[tangents] = { ...reading.rows[tangents], reading: null, due: null, outstanding: null, notCurrent: true, error: 'the Library was not found' }
    const answer = searchOf(reading, { query: 'quixotic' }, { today, ctx })
    expect(answer.total).toBe(41)
    const order = CATEGORIES.map((c) => c.id).filter((id) => ['tangents', 'runbooks', 'issues'].includes(id))
    expect(answer.groups.map((g) => g.id)).toEqual(order)
    const listed = (id) => waitingOf(reading, { category: id }, { today, ctx }).categories[0]
    for (const id of ['tangents', 'issues']) {
      const group = answer.groups.find((g) => g.id === id)
      const { not_current, problems, count, offset, next_offset, matters } = listed(id)
      expect(group).toEqual({ id, label: listed(id).label, not_current, problems, count, offset, next_offset, matches: matters })
      expect(group).toMatchObject({ not_current: true, count: 0, matches: [] })
      expect(group.problems[0]).toMatch(/^Not read: /)
    }
    const named = searchOf(reading, { query: 'quixotic', category: 'issues' }, { today, ctx })
    expect(named.groups).toEqual([answer.groups.find((g) => g.id === 'issues')])
  })

  it('gives each category with no match whose reading is not current, as list_waiting gives it, and leaves out a current one with none', () => {
    const reading = searchable()
    const at = (id) => reading.rows.findIndex((r) => r.id === id)
    // Read before and not this time: the last reading is kept, with its error.
    reading.rows[at('issues')] = { ...reading.rows[at('issues')], notCurrent: true, error: 'gh could not be run' }
    // Read in part: the reading itself says what could not be read.
    reading.rows[at('tangents')] = { ...reading.rows[at('tangents')], reading: { matters: [], notCurrent: true, problems: ['One note could not be read.'] }, notCurrent: true }
    // Not current, with matches: given as before.
    reading.rows[at('runbooks')] = { ...reading.rows[at('runbooks')], notCurrent: true }
    const answer = searchOf(reading, { query: 'quixotic' }, { today, ctx })
    expect(answer.total).toBe(41)
    const order = CATEGORIES.map((c) => c.id).filter((id) => ['tangents', 'runbooks', 'issues'].includes(id))
    expect(answer.groups.map((g) => g.id)).toEqual(order)
    const listed = (id) => waitingOf(reading, { category: id }, { today, ctx }).categories[0]
    for (const id of ['tangents', 'issues']) {
      const group = answer.groups.find((g) => g.id === id)
      const { not_current, problems, count, offset, next_offset, matters } = listed(id)
      expect(group).toEqual({ id, label: listed(id).label, not_current, problems, count, offset, next_offset, matches: matters })
      expect(group).toMatchObject({ not_current: true, count: 0, matches: [] })
    }
    expect(answer.groups.find((g) => g.id === 'issues').problems).toEqual(['Not read: gh could not be run'])
    expect(answer.groups.find((g) => g.id === 'tangents').problems).toEqual(['One note could not be read.'])
    expect(answer.groups.find((g) => g.id === 'runbooks')).toMatchObject({ not_current: true, count: 41 })
  })

  it('gives a named category with no match as a group with a count of 0', () => {
    const answer = searchOf(searchable(), { query: 'quixotic', category: 'issues' }, { today, ctx })
    expect(answer.total).toBe(41)
    expect(answer.groups).toEqual([{ id: 'issues', label: 'GitHub issues', not_current: false, problems: [], count: 0, offset: 0, next_offset: null, matches: [] }])
  })
})
