// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { createReadings, INTERVAL_MS, FOCUS_GAP_MS } from '../src/main/reading.js'

function fakeTimers() {
  const t = { calls: [], setInterval: (fn, ms) => (t.calls.push({ fn, ms }), 1), clearInterval: () => (t.cleared = true) }
  return t
}

describe('the readings', () => {
  it('reads at start and every fifteen minutes', async () => {
    let reads = 0
    const timers = fakeTimers()
    const r = createReadings({ read: async () => ({ rows: [], totalDue: reads++, last: {} }), onReading: () => {}, timers })
    r.start()
    expect(timers.calls[0].ms).toBe(INTERVAL_MS)
    expect(INTERVAL_MS).toBe(15 * 60 * 1000)
    await r.readNow()
    expect(reads).toBe(1)
    await timers.calls[0].fn()
    expect(reads).toBe(2)
    r.stop()
    expect(timers.cleared).toBe(true)
  })

  it('joins a read already running rather than starting another', async () => {
    let reads = 0
    let finish
    const r = createReadings({ read: () => (reads++, new Promise((res) => (finish = res))), onReading: () => {} })
    const a = r.readNow()
    const b = r.readNow()
    expect(a).toBe(b)
    finish({ rows: [], totalDue: 0, last: {} })
    await a
    expect(reads).toBe(1)
  })

  it('reads afresh after a read already running, when asked to read again', async () => {
    let reads = 0
    const finishes = []
    const r = createReadings({ read: () => (reads++, new Promise((res) => finishes.push(res))), onReading: () => {} })
    const a = r.readNow()
    const again = r.readAgain()
    const twice = r.readAgain()
    finishes[0]({ rows: [], totalDue: 0, last: {} })
    await a
    await Promise.resolve()
    expect(reads).toBe(2)
    finishes[1]({ rows: [], totalDue: 1, last: {} })
    expect((await again).totalDue).toBe(1)
    expect((await twice).totalDue).toBe(1)
    expect(reads).toBe(2)
  })

  it('carries the last good readings from one read to the next', async () => {
    const seen = []
    let n = 0
    const r = createReadings({ read: async (last) => (seen.push(last), { rows: [], totalDue: 0, last: { n: ++n } }), onReading: () => {} })
    await r.readNow()
    await r.readNow()
    expect(seen).toEqual([{}, { n: 1 }])
  })

  it('keeps the latest reading when a read fails as a whole', async () => {
    let fail = false
    const errors = []
    const r = createReadings({
      read: async () => {
        if (fail) throw new Error('down')
        return { rows: ['a'], totalDue: 1, last: {} }
      },
      onReading: () => {},
      onError: (e) => errors.push(e.message),
    })
    await r.readNow()
    fail = true
    await r.readNow()
    expect(r.latest()).toEqual({ rows: ['a'], totalDue: 1 })
    expect(errors).toEqual(['down'])
  })

  it('reads for being brought forward only two minutes or more after the last read began', async () => {
    let t = 0
    let reads = 0
    const r = createReadings({ read: async () => (reads++, { rows: [], totalDue: 0, last: {} }), onReading: () => {}, now: () => t })
    expect(FOCUS_GAP_MS).toBe(2 * 60 * 1000)
    await r.readNow()
    t = FOCUS_GAP_MS - 1
    await r.readOnFocus()
    expect(reads).toBe(1)
    t = FOCUS_GAP_MS
    await r.readOnFocus()
    expect(reads).toBe(2)
    t += 1000
    await r.readNow() // the start and fifteen-minute reads are not held back
    expect(reads).toBe(3)
  })
})
