// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import {
  dueCell,
  outstandingCell,
  rowNotes,
  ageText,
  totalCell,
  dueText,
  shortDate,
  openedMatters,
  openedHeadingCell,
  factLine,
  stateText,
  whereText,
  oldestFirst,
  ideasByRepository,
} from '../src/renderer/src/format.js'
import { CATEGORIES } from '../src/main/readers/matter.js'
import { fixtureReading } from '../src/main/fixture.js'
import { lastCheckAge } from '../src/renderer/src/check.js'

const row = (o) => ({ id: 'x', label: 'X', canBeDue: true, reading: { matters: [] }, due: 0, outstanding: 0, notCurrent: false, error: null, ...o })
const matter = (o) => ({ category: 'x', id: o.what, what: 'm', where: null, why: null, due: null, facts: {}, ...o })

describe('a row of Everything', () => {
  it('shows a dash where the category cannot be due', () => {
    expect(dueCell(row({ canBeDue: false, due: null }))).toEqual({ text: '–', marked: false, muted: true })
  })
  it('marks a due figure above nought, and not nought', () => {
    expect(dueCell(row({ due: 2 })).marked).toBe(true)
    expect(dueCell(row({ due: 0 }))).toEqual({ text: '0', marked: false, muted: false })
  })
  it("shows '?' for figures never read", () => {
    expect(dueCell(row({ reading: null, due: null })).text).toBe('?')
    expect(outstandingCell(row({ reading: null, outstanding: null })).text).toBe('?')
  })
  it('carries "not current" beside the name', () => {
    expect(rowNotes(row({ reading: { matters: [] }, notCurrent: true }))).toEqual(['not current'])
    expect(rowNotes(row({ reading: { matters: [] } }))).toEqual([])
  })
  it('says "approximate" where gh gave the figure approximately', () => {
    expect(rowNotes(row({ reading: { matters: [], source: 'gh', approximate: true, gatheredAt: null } }))).toEqual(['approximate'])
    expect(rowNotes(row({ reading: { matters: [], source: 'gh', approximate: false, gatheredAt: null } }))).toEqual([])
  })
  it("gives the age of the Dashboard's answer, in its place among the notes", () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    const reading = { matters: [], source: 'dashboard', approximate: true, gatheredAt: '2026-12-04T11:56:30Z' }
    expect(rowNotes(row({ reading, notCurrent: true }), now)).toEqual(['not current', 'approximate', '3 min old'])
  })
  it('gives no age for a reading not from the Dashboard, or one with no time', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    expect(rowNotes(row({ reading: { matters: [], source: 'gh', gatheredAt: '2026-12-04T11:00:00Z' } }), now)).toEqual([])
    expect(rowNotes(row({ reading: { matters: [], source: 'dashboard', gatheredAt: null } }), now)).toEqual([])
    expect(rowNotes(row({ reading: { matters: [], source: 'dashboard', gatheredAt: 'not a time' } }), now)).toEqual([])
  })
  it('states an age shortly, in minutes, hours or days', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    const ago = (s) => new Date(now - s * 1000).toISOString()
    expect(ageText(ago(0), now)).toBe('<1 min old')
    expect(ageText(ago(59), now)).toBe('<1 min old')
    expect(ageText(ago(60), now)).toBe('1 min old')
    expect(ageText(ago(59 * 60 + 59), now)).toBe('59 min old')
    expect(ageText(ago(3600), now)).toBe('1 h old')
    expect(ageText(ago(47 * 3600 + 3599), now)).toBe('47 h old')
    expect(ageText(ago(48 * 3600), now)).toBe('2 d old')
  })
  it('counts an answer stamped ahead of this clock as nought old', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    expect(ageText('2026-12-04T12:00:40Z', now)).toBe('<1 min old')
    expect(ageText(null, now)).toBeNull()
  })
  it('marks the total only above nought', () => {
    expect(totalCell(3)).toEqual({ text: '3 due', marked: true })
    expect(totalCell(0).marked).toBe(false)
  })
  it('does not count a category never read as nought in the total', () => {
    expect(totalCell(0, [row({ due: 0 }), row({ reading: null, due: null })])).toEqual({ text: '? due', marked: false })
    expect(totalCell(1, [row({ due: 1 }), row({ canBeDue: false, due: null })])).toEqual({ text: '1 due', marked: true })
  })
})

describe('dates', () => {
  it('says how far a due date lies from today', () => {
    expect(shortDate('2026-11-22')).toBe('22 Nov')
    expect(dueText('2026-11-22', '2026-11-29')).toBe('reassess on 22 Nov, 7 days ago')
    expect(dueText('2026-11-28', '2026-11-29')).toBe('reassess on 28 Nov, 1 day ago')
    expect(dueText('2026-11-29', '2026-11-29')).toBe('reassess on 29 Nov, today')
    expect(dueText('2026-12-04', '2026-11-29')).toBe('reassess on 4 Dec, in 5 days')
  })
})

describe('an opened row', () => {
  const today = '2026-11-29'
  const tangents = row({
    reading: {
      matters: [
        matter({ what: 'later', due: '2026-12-10', facts: { discovered: '2026-10-01' } }),
        matter({ what: 'today', due: '2026-11-29' }),
        matter({ what: 'undated', facts: { discovered: '2026-09-01' } }),
        matter({ what: 'overdue', due: '2026-11-22' }),
      ],
    },
    due: 2,
  })
  it('lists the matters due most overdue first, and the rest oldest first', () => {
    const { due, rest } = openedMatters(tangents, today)
    expect(due.map((m) => m.what)).toEqual(['overdue', 'today'])
    expect(rest.map((m) => m.what)).toEqual(['undated', 'later'])
  })
  it('lists every matter of a kind that cannot be due, oldest first, undated last', () => {
    const issues = row({ canBeDue: false, reading: { matters: [matter({ what: 'none' }), matter({ what: 'new', facts: { opened: '2026-11-20' } }), matter({ what: 'old', facts: { opened: '2026-01-02' } })] } })
    const { due, rest } = openedMatters(issues, today)
    expect(due).toEqual([])
    expect(rest.map((m) => m.what)).toEqual(['old', 'new', 'none'])
  })
  it('keeps the readers order among matters with no date', () => {
    expect(oldestFirst([matter({ what: 'a' }), matter({ what: 'b' })]).map((m) => m.what)).toEqual(['a', 'b'])
  })
  it('can hold no in-flight idea that is due, so the tree holds them all', () => {
    const inflight = CATEGORIES.find((c) => c.id === 'inflight')
    expect(inflight.canBeDue).toBe(false)
    const { due, rest } = openedMatters(row({ ...inflight, reading: { matters: [matter({ what: 'a', due: '2026-11-01' })] } }), today)
    expect(due).toEqual([])
    expect(rest.map((m) => m.what)).toEqual(['a'])
  })
  it('heads the opened category with its due figure, or its outstanding one', () => {
    expect(openedHeadingCell(row({ due: 2 }))).toEqual({ text: '2 due', marked: true })
    expect(openedHeadingCell(row({ canBeDue: false, due: null, outstanding: 91 }))).toEqual({ text: '91', marked: false })
  })
})

describe('the in-flight ideas as a tree by repository', () => {
  const idea = (what, repository) => matter({ what, facts: repository ? { project: repository.split('/').pop(), repository } : {} })
  it('groups the ideas by repository, named by the repository alone, in alphabetical order ignoring case, each with its count', () => {
    const groups = ideasByRepository([idea('a', 'ParkviewLab/luxprax'), idea('b', 'garycoding/Development-Lab'), idea('c', 'ParkviewLab/luxprax'), idea('d', 'ParkviewLab/garnet-scoping')])
    expect(groups.map((g) => [g.name, g.count])).toEqual([['Development-Lab', 1], ['garnet-scoping', 1], ['luxprax', 2]])
    expect(groups.map((g) => g.key)).toEqual(['garycoding/Development-Lab', 'ParkviewLab/garnet-scoping', 'ParkviewLab/luxprax'])
  })
  it('keeps the order the ideas were given within a repository', () => {
    const [group] = ideasByRepository([idea('second', 'o/r'), idea('first', 'o/r'), idea('third', 'o/r')])
    expect(group.matters.map((m) => m.what)).toEqual(['second', 'first', 'third'])
  })
  it('names two repositories of different accounts that share a name by owner and name', () => {
    const groups = ideasByRepository([idea('a', 'ParkviewLab/notes'), idea('b', 'garycoding/notes'), idea('c', 'ParkviewLab/alpha')])
    expect(groups.map((g) => g.name)).toEqual(['alpha', 'garycoding/notes', 'ParkviewLab/notes'])
  })
  it('puts the ideas with no repository in a last group', () => {
    const groups = ideasByRepository([idea('a', null), idea('b', 'o/zeta'), idea('c', null)])
    expect(groups.map((g) => [g.key, g.name, g.count])).toEqual([['o/zeta', 'zeta', 1], [null, 'No repository', 2]])
  })
  it('gives no group where there is no idea', () => {
    expect(ideasByRepository([])).toEqual([])
  })
})

describe('a matter’s facts', () => {
  it('gives its facts, the project apart, then its due date', () => {
    const m = matter({ due: '2026-11-22', facts: { project: 'handbook', discovered: '2026-09-30' } })
    expect(factLine(m, '2026-11-29')).toBe('discovered 30 Sep  ·  reassess on 22 Nov, 7 days ago')
  })
  it('turns a fact’s name into words and leaves out empty facts', () => {
    expect(factLine(matter({ facts: { gatheredAt: 'trixie', status: null } }), '2026-11-29')).toBe('gathered at trixie')
  })
  it('leaves out a fact named, as where the state is given on a line of its own', () => {
    const m = matter({ due: '2026-11-22', facts: { status: 'open', discovered: '2026-09-30' } })
    expect(factLine(m, '2026-11-29', ['status'])).toBe('discovered 30 Sep  ·  reassess on 22 Nov, 7 days ago')
    expect(factLine(m, '2026-11-29')).toBe('status open  ·  discovered 30 Sep  ·  reassess on 22 Nov, 7 days ago')
  })
  it('gives the state as its home records it, in its own words', () => {
    expect(stateText(matter({ facts: { status: 'awaiting go-ahead' } }))).toBe('awaiting go-ahead')
    expect(stateText(matter({ facts: { status: 'open' } }))).toBe('open')
    expect(stateText(matter({ facts: { status: null } }))).toBe('not recorded')
    expect(stateText(matter({}))).toBe('not recorded')
  })
  it('says where it lives, shortly', () => {
    expect(whereText({ kind: 'url', url: 'https://github.com/o/r/pull/7' }, '/Users/u')).toBe('github.com/o/r/pull/7')
    expect(whereText({ kind: 'file', path: '/Users/u/dev/r/docs/in-flight_ideas.md', heading: 'An idea' }, '/Users/u')).toBe('~/dev/r/docs/in-flight_ideas.md › An idea')
    expect(whereText({ kind: 'file', path: '/Users/uv/x.md', line: 3 }, '/Users/u')).toBe('/Users/uv/x.md:3')
  })
})

describe('the development fixture', () => {
  it('has nine rows, one failed and shown beside the other eight', () => {
    const { rows, totalDue } = fixtureReading(new Date('2026-11-29T12:00:00'))
    expect(rows).toHaveLength(9)
    expect(rows.filter((r) => r.error)).toHaveLength(1)
    expect(rows.filter((r) => r.reading)).toHaveLength(8)
    expect(rows.map((r) => r.id).slice(1, 3)).toEqual(['inflight', 'nearTermPlans'])
    expect(rows.some((r) => r.id === 'plans')).toBe(false)
    expect(rows.find((r) => r.id === 'nearTermPlans').reading.matters).toHaveLength(2)
    expect(totalDue).toBe(3)
  })

  it('has a newest report nine days old, so that the check\'s control is shown glowing', () => {
    const now = new Date('2026-11-29T12:00:00')
    const last = fixtureReading(now).rows.find((r) => r.id === 'scheduledRuns').reading.lastReport
    expect(last).toMatchObject({ date: '2026-11-20' })
    expect(lastCheckAge(last, now)).toMatchObject({ known: true, overdue: true })
  })
})
