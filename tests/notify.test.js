// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { createNotifier, onSelect } from '../src/main/notify.js'
import { CATEGORIES } from '../src/main/readers/matter.js'

const ORDER = CATEGORIES.map((c) => c.id)
const ON = { notifyFallingDue: true, notifyReportArriving: true }

/** A reading of the given matters, by category; a category given null was not read. */
function reading(byCategory, readWith) {
  const rows = CATEGORIES.map((c) => {
    const matters = byCategory[c.id]
    return { id: c.id, canBeDue: c.canBeDue, reading: matters === null ? null : { matters: matters ?? [] } }
  })
  return { rows, totalDue: 0, readWith }
}

const tangent = (id, due) => ({ id, what: `Tangent ${id}`, due })
const report = (id) => ({ id, what: `Report ${id}`, due: null })

function notifier({ switches = ON, today = '2026-12-04' } = {}) {
  const day = { today }
  const announced = []
  const n = createNotifier({ switches: () => switches, today: () => day.today, announce: (note) => announced.push(note) })
  return { n, announced, day }
}

describe('notifications', () => {
  it('announces nothing at the first reading, though matters are due and reports there', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ tangents: [tangent('a', '2026-12-01')], scheduledRuns: [report('r')] }))
    expect(announced).toEqual([])
  })

  it('announces a matter whose due date is set to today once, and not again at the next reading', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ tangents: [tangent('a', null)] }))
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04')] }))
    expect(announced).toEqual([{ kind: 'due', title: 'A matter has fallen due', body: 'Tangent a', matters: [{ category: 'tangents', id: 'a' }] }])
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04')] }))
    expect(announced).toHaveLength(1)
  })

  it('announces nothing at the first reading of other places, after a setting that alters what is read changed', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ tangents: [tangent('a', null)] }, 'library one'))
    // The Library is changed: what is due in the new place is not a matter that has fallen due.
    n.onReading(reading({ tangents: [tangent('x', '2026-12-01'), tangent('y', '2026-12-04')] }, 'library two'))
    expect(announced).toEqual([])
    n.onReading(reading({ tangents: [tangent('x', '2026-12-01'), tangent('y', '2026-12-04'), tangent('z', null)] }, 'library two'))
    n.onReading(reading({ tangents: [tangent('x', '2026-12-01'), tangent('y', '2026-12-04'), tangent('z', '2026-12-04')] }, 'library two'))
    expect(announced.map((a) => a.matters)).toEqual([[{ category: 'tangents', id: 'z' }]])
  })

  it('announces no report that arrives with other places', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ scheduledRuns: [report('r')] }, 'one'))
    n.onReading(reading({ scheduledRuns: [report('r'), report('s')] }, 'two'))
    expect(announced).toEqual([])
  })

  it('announces a matter that falls due when the day turns', () => {
    const { n, announced, day } = notifier()
    n.onReading(reading({ nearTermPlans: [tangent('p', '2026-12-05')] }))
    day.today = '2026-12-05'
    n.onReading(reading({ nearTermPlans: [tangent('p', '2026-12-05')] }))
    expect(announced.map((a) => a.matters)).toEqual([[{ category: 'nearTermPlans', id: 'p' }]])
  })

  it('makes one notification that gives the number when several fall due at one reading', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ tangents: [tangent('a', null), tangent('b', null)], proposals: [tangent('c', null)] }))
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04'), tangent('b', '2026-12-03')], proposals: [tangent('c', '2026-12-04')] }))
    expect(announced).toHaveLength(1)
    expect(announced[0].title).toBe('3 matters have fallen due')
  })

  it('does not announce what was due when its category was first read', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ tangents: null }))
    n.onReading(reading({ tangents: [tangent('a', '2026-12-01')] }))
    expect(announced).toEqual([])
  })

  it('announces a report that arrives, once, and opens it when selected', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ scheduledRuns: [report('old')] }))
    n.onReading(reading({ scheduledRuns: [report('old'), report('new')] }))
    n.onReading(reading({ scheduledRuns: [report('old'), report('new')] }))
    expect(announced).toHaveLength(1)
    expect(announced[0]).toMatchObject({ kind: 'report', title: 'A report has arrived', body: 'Report new' })
    expect(onSelect(announced[0], ORDER)).toEqual({ open: { category: 'scheduledRuns', id: 'new' } })
  })

  it('announces nothing of a kind whose switch is off, as after a fresh install', () => {
    const { n, announced } = notifier({ switches: { notifyFallingDue: false, notifyReportArriving: false } })
    n.onReading(reading({ tangents: [tangent('a', null)], scheduledRuns: [] }))
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04')], scheduledRuns: [report('r')] }))
    expect(announced).toEqual([])
  })

  it('reads the switches at each reading, so that turning one on takes effect at once', () => {
    const switches = { notifyFallingDue: false, notifyReportArriving: false }
    const { n, announced } = notifier({ switches })
    n.onReading(reading({ tangents: [tangent('a', null), tangent('b', null)] }))
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04'), tangent('b', null)] }))
    switches.notifyFallingDue = true
    n.onReading(reading({ tangents: [tangent('a', '2026-12-04'), tangent('b', '2026-12-04')] }))
    expect(announced.map((a) => a.matters)).toEqual([[{ category: 'tangents', id: 'b' }]])
  })

  it('never announces the kinds that cannot be due, nor a change in an outstanding count', () => {
    const { n, announced } = notifier()
    n.onReading(reading({ issues: [], inflight: [] }))
    n.onReading(reading({ issues: [{ id: 'i', what: 'x', due: '2026-12-01' }], inflight: [{ id: 'f', what: 'y', due: null }] }))
    expect(announced).toEqual([])
  })

  it('opens the category of the matters announced, the first in the window order where they are several', () => {
    expect(onSelect({ kind: 'due', matters: [{ category: 'nearTermPlans', id: 'p' }] }, ORDER)).toEqual({ category: 'nearTermPlans' })
    expect(onSelect({ kind: 'due', matters: [{ category: 'proposals', id: 'c' }, { category: 'tangents', id: 'a' }] }, ORDER)).toEqual({ category: 'tangents' })
    expect(onSelect({ kind: 'report', matters: [{ category: 'scheduledRuns', id: 'a' }, { category: 'scheduledRuns', id: 'b' }] }, ORDER)).toEqual({ category: 'scheduledRuns' })
  })
})
