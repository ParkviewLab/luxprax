// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The timetable of the weekly check (design section 7, "By the timetable"):
// when the Friday run is due, in local time across the week and the changes
// of the clocks; the record of its last start; and the asking, with a faked
// runner, so that no process is started.

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CHECK_EVERY_MS, createTimetable, isDue, lastRunTime, readLastStart, RETRY_AFTER_MS, writeLastStart } from '../src/main/timetable.js'

// A zone with changes of the clocks, so that the tests mean the same on any machine.
const ZONE = 'America/Los_Angeles'
let zoneBefore
beforeAll(() => {
  zoneBefore = process.env.TZ
  process.env.TZ = ZONE
})
afterAll(() => {
  if (zoneBefore === undefined) delete process.env.TZ
  else process.env.TZ = zoneBefore
})

/** A local time in the test's zone: month 1 to 12. */
const local = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi)
const HOUR = 60 * 60 * 1000

describe('the zone of these tests', () => {
  it('is in force, with summer time from 8 March and winter time from 1 November 2026', () => {
    expect(local(2026, 3, 6, 12).getTimezoneOffset()).toBe(480)
    expect(local(2026, 3, 9, 12).getTimezoneOffset()).toBe(420)
    expect(local(2026, 11, 2, 12).getTimezoneOffset()).toBe(480)
  })
})

describe('the most recent Friday 18:00', () => {
  it('is this Friday\'s from 18:00 on Friday, and last Friday\'s before it, across the week', () => {
    const thisFriday = local(2026, 12, 11, 18)
    const lastFriday = local(2026, 12, 4, 18)
    expect(lastRunTime(local(2026, 12, 11, 17, 59))).toEqual(lastFriday)
    expect(lastRunTime(local(2026, 12, 11, 18))).toEqual(thisFriday)
    expect(lastRunTime(local(2026, 12, 11, 23, 59))).toEqual(thisFriday)
    // Saturday to Thursday.
    for (let d = 12; d <= 17; d++) expect(lastRunTime(local(2026, 12, d, 9))).toEqual(thisFriday)
    expect(lastRunTime(local(2026, 12, 18, 17))).toEqual(thisFriday)
    expect(lastRunTime(local(2026, 12, 18, 18))).toEqual(local(2026, 12, 18, 18))
  })

  it('is at 18:00 local time either side of the clocks going forward', () => {
    const before = lastRunTime(local(2026, 3, 8, 12)) // the Sunday of the change
    const after = lastRunTime(local(2026, 3, 13, 19))
    expect(before).toEqual(local(2026, 3, 6, 18))
    expect(after).toEqual(local(2026, 3, 13, 18))
    expect([before.getHours(), after.getHours()]).toEqual([18, 18])
    expect(after.getTime() - before.getTime()).toBe(167 * HOUR)
  })

  it('is at 18:00 local time either side of the clocks going back', () => {
    const before = lastRunTime(local(2026, 11, 1, 1, 30)) // within the repeated hour
    const after = lastRunTime(local(2026, 11, 6, 18))
    expect(before).toEqual(local(2026, 10, 30, 18))
    expect(after).toEqual(local(2026, 11, 6, 18))
    expect(after.getHours()).toBe(18)
    expect(after.getTime() - before.getTime()).toBe(169 * HOUR)
  })

  it('crosses the end of a month and of a year', () => {
    expect(lastRunTime(local(2027, 1, 2, 10))).toEqual(local(2027, 1, 1, 18))
    expect(lastRunTime(local(2027, 1, 1, 10))).toEqual(local(2026, 12, 25, 18))
  })
})

describe('whether the timetable\'s run is due', () => {
  // Made inside each test, after the zone is set.
  const madeThisWeek = () => local(2026, 12, 11, 18, 0)

  it('is not due with no record: the caller records the baseline', () => {
    expect(isDue(local(2026, 12, 11, 18, 30), null)).toBe(false)
    expect(isDue(local(2026, 12, 11, 18, 30), new Date('not a time'))).toBe(false)
  })

  it('is due at 18:00 on the Friday after the baseline, and not before', () => {
    const baseline = local(2026, 12, 6, 21) // a Sunday evening, the first start
    expect(isDue(local(2026, 12, 6, 21, 1), baseline)).toBe(false)
    expect(isDue(local(2026, 12, 11, 17, 59), baseline)).toBe(false)
    expect(isDue(local(2026, 12, 11, 18), baseline)).toBe(true)
  })

  it('is not due again in a week whose run was made, whether it ended well or not', () => {
    for (const now of [local(2026, 12, 11, 18, 1), local(2026, 12, 11, 23), local(2026, 12, 14, 9), local(2026, 12, 18, 17, 59)]) {
      expect(isDue(now, madeThisWeek())).toBe(false)
    }
    expect(isDue(local(2026, 12, 18, 18), madeThisWeek())).toBe(true)
  })

  it('is due when Luxprax next asks after a Friday it missed, even days later', () => {
    const lastWeek = local(2026, 12, 4, 18, 0)
    expect(isDue(local(2026, 12, 12, 8), lastWeek)).toBe(true)
    expect(isDue(local(2026, 12, 17, 23), lastWeek)).toBe(true)
  })

  it('counts a run made within three days before a Friday 18:00 as that Friday\'s', () => {
    const thursday = local(2026, 12, 10, 9) // a missed run, made up on the Thursday
    expect(isDue(local(2026, 12, 11, 18), thursday)).toBe(false)
    expect(isDue(local(2026, 12, 18, 17, 59), thursday)).toBe(false)
    expect(isDue(local(2026, 12, 18, 18), thursday)).toBe(true)
    const friday = local(2026, 12, 11, 17, 30) // made up half an hour before
    expect(isDue(local(2026, 12, 11, 18), friday)).toBe(false)
    const tuesday = local(2026, 12, 8, 18) // exactly three days before
    expect(isDue(local(2026, 12, 11, 18), tuesday)).toBe(false)
  })

  it('is due on the Friday after a run made more than three days before it', () => {
    expect(isDue(local(2026, 12, 11, 18), local(2026, 12, 8, 17, 59))).toBe(true)
    expect(isDue(local(2026, 12, 11, 18), local(2026, 12, 7, 9))).toBe(true)
    expect(isDue(local(2026, 12, 11, 17, 59), local(2026, 12, 7, 9))).toBe(false)
  })

  it('counts the three days by the calendar across a change of the clocks', () => {
    // The clocks go back on Sunday 1 November 2026: Tuesday 3 November at 18:00 is three days before.
    expect(isDue(local(2026, 11, 6, 18), local(2026, 11, 3, 18))).toBe(false)
    expect(isDue(local(2026, 11, 6, 18), local(2026, 11, 3, 17, 59))).toBe(true)
  })

  it('is due on the first Friday after each change of the clocks', () => {
    expect(isDue(local(2026, 3, 13, 18), local(2026, 3, 6, 18))).toBe(true)
    expect(isDue(local(2026, 3, 13, 17, 59), local(2026, 3, 6, 18))).toBe(false)
    expect(isDue(local(2026, 11, 6, 18), local(2026, 10, 30, 18))).toBe(true)
    expect(isDue(local(2026, 11, 6, 17, 59), local(2026, 10, 30, 18))).toBe(false)
  })
})

describe('the record of the last start', () => {
  let dir
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'luxprax-timetable-'))))
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('keeps a start and reads it back, making its folder', () => {
    const file = join(dir, 'userData', 'timetable.json')
    expect(readLastStart(file)).toBeNull()
    writeLastStart(file, new Date('2026-12-12T02:00:00Z'))
    expect(readLastStart(file)).toEqual(new Date('2026-12-12T02:00:00Z'))
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual({ lastStart: '2026-12-12T02:00:00.000Z' })
  })

  it('reads nothing from a record that cannot be read', () => {
    const file = join(dir, 'timetable.json')
    writeFileSync(file, '{ not json')
    expect(readLastStart(file)).toBeNull()
    writeFileSync(file, JSON.stringify({ lastStart: 'yesterday' }))
    expect(readLastStart(file)).toBeNull()
  })
})

/** A runner, faked: it says whether a run is in progress and starts one as told. */
function fakeRunner(outcome = 'running') {
  const runner = {
    busy: false,
    starts: [],
    running: () => runner.busy,
    async start(by, { onSpawn } = {}) {
      runner.starts.push(by)
      const result = typeof outcome === 'function' ? outcome() : outcome
      if (result === 'running') {
        runner.busy = true
        onSpawn?.(new Date())
      }
      return { state: result }
    },
  }
  return runner
}

function harness({ last = null, outcome, writeThrows = false } = {}) {
  const runner = fakeRunner(outcome)
  const written = []
  const errors = []
  let reads = 0
  const timetable = createTimetable({
    runner,
    readLast: () => {
      reads++
      return last
    },
    writeLast: (at) => {
      if (writeThrows) throw new Error('disk full')
      written.push(at.toISOString())
    },
    onError: (err) => errors.push(err),
  })
  return { timetable, runner, written, errors, reads: () => reads }
}

describe('the timetable', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('records the most recent Friday 18:00 as the baseline at the first start, and runs nothing at once', async () => {
    vi.setSystemTime(local(2026, 12, 11, 19)) // a Friday evening, after 18:00
    const h = harness()
    await h.timetable.check()
    expect(h.written).toEqual([local(2026, 12, 11, 18).toISOString()])
    expect(h.runner.starts).toEqual([])
    vi.setSystemTime(local(2026, 12, 18, 17, 59))
    await h.timetable.check()
    expect(h.runner.starts).toEqual([])
    vi.setSystemTime(local(2026, 12, 18, 18))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('runs on the first Friday after a first start within three days before it', async () => {
    vi.setSystemTime(local(2026, 12, 10, 9)) // a Thursday morning
    const h = harness()
    await h.timetable.check()
    expect(h.written).toEqual([local(2026, 12, 4, 18).toISOString()])
    vi.setSystemTime(local(2026, 12, 11, 18))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('starts the due run through the runner, recording its start at the spawn, and not again that week', async () => {
    vi.setSystemTime(local(2026, 12, 11, 18))
    const h = harness({ last: local(2026, 12, 4, 18) })
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
    expect(h.written).toEqual([local(2026, 12, 11, 18).toISOString()])
    // The run ends, well or not; the week's run has been made.
    h.runner.busy = false
    vi.setSystemTime(local(2026, 12, 11, 18, 30))
    await h.timetable.check()
    vi.setSystemTime(local(2026, 12, 15, 9))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('reads the record once, and keeps what it writes in memory, so that a failed write starts no second run', async () => {
    vi.setSystemTime(local(2026, 12, 11, 18))
    const h = harness({ last: local(2026, 12, 4, 18), writeThrows: true })
    await h.timetable.check()
    expect(h.errors.map((e) => e.message)).toEqual(['disk full'])
    h.runner.busy = false
    vi.setSystemTime(local(2026, 12, 11, 18, 5))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
    expect(h.reads()).toBe(1)
  })

  it('waits whilst a run of either kind is in progress, and starts once it has ended', async () => {
    vi.setSystemTime(local(2026, 12, 11, 18))
    const h = harness({ last: local(2026, 12, 4, 18) })
    h.runner.busy = true // the button's run
    await h.timetable.check()
    expect(h.runner.starts).toEqual([])
    h.runner.busy = false
    vi.setSystemTime(local(2026, 12, 11, 18, 1))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('stays due where the run was not started, and tries again no sooner than an hour later', async () => {
    let outcome = 'signedOut'
    vi.setSystemTime(local(2026, 12, 11, 18))
    const h = harness({ last: local(2026, 12, 4, 18), outcome: () => outcome })
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
    expect(h.written).toEqual([])
    vi.setSystemTime(local(2026, 12, 11, 18, 59))
    await h.timetable.check()
    expect(h.runner.starts).toHaveLength(1)
    outcome = 'unstartable'
    vi.setSystemTime(local(2026, 12, 11, 19))
    await h.timetable.check()
    expect(h.runner.starts).toHaveLength(2)
    vi.setSystemTime(local(2026, 12, 11, 19, 30))
    await h.timetable.check()
    expect(h.runner.starts).toHaveLength(2)
    outcome = 'running'
    vi.setSystemTime(new Date(local(2026, 12, 11, 19).getTime() + RETRY_AFTER_MS))
    await h.timetable.check()
    expect(h.runner.starts).toHaveLength(3)
    expect(h.written).toEqual([local(2026, 12, 11, 20).toISOString()])
  })

  it('asks at once and then once a minute, and no more once stopped', async () => {
    vi.setSystemTime(local(2026, 12, 11, 17, 59))
    const h = harness({ last: local(2026, 12, 4, 18) })
    h.timetable.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(h.runner.starts).toEqual([])
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual(['timetable'])
    h.runner.busy = false
    h.timetable.stop()
    vi.setSystemTime(local(2026, 12, 18, 18))
    h.timetable.wake()
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS * 5)
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('takes a record later than now as no record, so that a wrong clock does not hold the timetable back', async () => {
    vi.setSystemTime(local(2026, 12, 11, 19))
    const h = harness({ last: local(2027, 6, 4, 18) })
    await h.timetable.check()
    expect(h.runner.starts).toEqual([])
    expect(h.written).toEqual([local(2026, 12, 11, 18).toISOString()])
    vi.setSystemTime(local(2026, 12, 18, 18))
    await h.timetable.check()
    expect(h.runner.starts).toEqual(['timetable'])
  })

  it('records no start where the run was not spawned after all, and tries again an hour later', async () => {
    vi.setSystemTime(local(2026, 12, 11, 18))
    const runner = { starts: [], running: () => false, async start(by) { runner.starts.push(by); return { state: 'running' } } }
    const written = []
    const timetable = createTimetable({ runner, readLast: () => local(2026, 12, 4, 18), writeLast: (at) => written.push(at) })
    await timetable.check()
    expect(written).toEqual([])
    vi.setSystemTime(local(2026, 12, 11, 18, 59))
    await timetable.check()
    expect(runner.starts).toHaveLength(1)
    vi.setSystemTime(local(2026, 12, 11, 19))
    await timetable.check()
    expect(runner.starts).toHaveLength(2)
  })

  it('starts nothing for two minutes after the computer wakes, then starts the due run', async () => {
    vi.setSystemTime(local(2026, 12, 11, 17, 58))
    const h = harness({ last: local(2026, 12, 4, 18) })
    h.timetable.start()
    await vi.advanceTimersByTimeAsync(0)
    // Asleep at 18:00 on the Friday; woken the next morning.
    vi.setSystemTime(local(2026, 12, 12, 8))
    h.timetable.wake()
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual([])
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual(['timetable'])
    h.timetable.stop()
  })

  it('holds for two minutes where the minute\'s timer comes before the waking', async () => {
    vi.setSystemTime(local(2026, 12, 11, 17, 58))
    const h = harness({ last: local(2026, 12, 4, 18) })
    h.timetable.start()
    await vi.advanceTimersByTimeAsync(0)
    vi.setSystemTime(local(2026, 12, 12, 8)) // the clock jumps as after a sleep
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual([])
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual([])
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS)
    expect(h.runner.starts).toEqual(['timetable'])
    h.timetable.stop()
  })
})
