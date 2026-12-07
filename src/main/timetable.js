// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The weekly check started by the timetable (design section 7, "By the
// timetable"): Luxprax itself runs the check on Friday at 18:00, local time,
// through the same runner as the button (weeklyCheck.js), with Opus at medium
// effort. The run is due when the last run the timetable started began
// earlier than three days before the most recent Friday 18:00 at or before
// now, so that a run made up for a missed Friday within three days of the
// next counts as that Friday's; that start is kept in a file of Luxprax's own
// in its folder for data, written at the moment the run is spawned. Where
// there is no such record (the first start of a version with the timetable),
// the most recent Friday 18:00 is recorded as the baseline, so that the first
// run is the next Friday 18:00 and nothing runs at once. A run started counts as the week's whether it ends well or not:
// a failed run is not tried again, since each run costs money. A run of the
// button does not count as the timetable's.
//
// Whether the run is due is asked at Luxprax's start and once a minute
// (index.js); after the computer wakes nothing is asked for two minutes, so
// that the network is back first. Whilst a run of either kind is in progress
// nothing is started, and the due run waits for the next minute after it has
// ended. A due run that was not started (Claude Code signed out, or the run
// could not be started) is tried again no sooner than an hour later, so that
// `claude auth status` is not asked, nor the window told, every minute.
//
// Kept free of Electron: the runner, the record, the clock and the timers are
// given, so that tests start no process.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** The day of the week (Friday, as Date.getDay gives it) and the hour, local time, of the timetable's run. */
export const RUN_DAY = 5
export const RUN_HOUR = 18

/** How often whether the run is due is asked. */
export const CHECK_EVERY_MS = 60 * 1000

/** How long after the computer wakes nothing is started, so that the network is back first (the owner's ruling of 6 December 2026, "Yes, two minutes"). */
export const WAKE_DELAY_MS = 2 * 60 * 1000

/** A gap between two askings longer than this is taken as the computer having slept. */
export const WAKE_GAP_MS = 3 * CHECK_EVERY_MS

/** How long a due run that was not started waits before it is tried again. */
export const RETRY_AFTER_MS = 60 * 60 * 1000

/** The name of the file, in Luxprax's folder for data, that keeps the start of the timetable's last run. */
export const RECORD_FILE = 'timetable.json'

/**
 * The most recent Friday 18:00, local time, at or before a moment. The day
 * is stepped back by the calendar, not by a fixed number of hours, so that a
 * change of the clocks between does not move the hour.
 * @param {Date} now
 * @returns {Date}
 */
export function lastRunTime(now) {
  const back = (now.getDay() - RUN_DAY + 7) % 7
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, RUN_HOUR, 0, 0, 0)
  if (at.getTime() > now.getTime()) at.setDate(at.getDate() - 7)
  return at
}

/**
 * The days before a Friday 18:00 within which a run counts as that Friday's
 * (the owner's ruling of 6 December 2026, "Yes, three days"): a run made up
 * for a missed Friday is not followed by another within three days.
 */
export const COUNTS_WITHIN_DAYS = 3

/**
 * Whether the timetable's run is due: the last run the timetable started
 * began earlier than three days before the most recent Friday 18:00 at or
 * before now. The three days are counted by the calendar, so that a change of
 * the clocks does not move them. With no record nothing is due; the caller
 * records the baseline.
 * @param {Date} now
 * @param {Date|null} lastStart
 * @returns {boolean}
 */
export function isDue(now, lastStart) {
  if (!(lastStart instanceof Date) || Number.isNaN(lastStart.getTime())) return false
  const from = lastRunTime(now)
  from.setDate(from.getDate() - COUNTS_WITHIN_DAYS)
  return from.getTime() > lastStart.getTime()
}

/**
 * The start of the timetable's last run, as kept in the record; null where
 * there is no record or it cannot be read.
 * @param {string} file
 * @returns {Date|null}
 */
export function readLastStart(file) {
  try {
    const at = new Date(JSON.parse(readFileSync(file, 'utf-8')).lastStart)
    return Number.isNaN(at.getTime()) ? null : at
  } catch {
    return null
  }
}

/**
 * Keeps the start of the timetable's last run, whole or not at all: written
 * to a file beside the record, then renamed over it.
 * @param {string} file
 * @param {Date} at
 */
export function writeLastStart(file, at) {
  mkdirSync(dirname(file), { recursive: true })
  const next = `${file}.${process.pid}.tmp`
  writeFileSync(next, JSON.stringify({ lastStart: at.toISOString() }, null, 2) + '\n')
  renameSync(next, file)
}

/**
 * The timetable: asks whether the run is due, and starts it through the
 * runner where it is.
 * @param {Object} o
 * @param {{start: Function, running: () => boolean}} o.runner   createCheckRunner's
 * @param {() => Date|null} o.readLast       the record, read once
 * @param {(at: Date) => void} o.writeLast   keeps a start in the record
 * @param {() => Date} [o.now]
 * @param {{setInterval: Function, clearInterval: Function}} [o.timers]
 * @param {(err: unknown) => void} [o.onError]
 */
export function createTimetable({ runner, readLast, writeLast, now = () => new Date(), timers = globalThis, onError = () => {} }) {
  let last // the start of the timetable's last run; undefined until the record is read
  let retryAt = null // a due run not started is not tried before this
  let interval = null
  let stopped = false
  let askedAt = null // when whether the run is due was last asked
  let holdUntil = 0 // after waking, nothing is asked before this

  function keep(at) {
    last = at
    try {
      writeLast(at)
    } catch (err) {
      // Kept in memory all the same, so that no second run follows in this session.
      onError(err)
    }
  }

  /** Asks whether the run is due, and starts it where it is; resolves when that is settled. */
  async function check() {
    if (stopped || runner.running()) return
    const at = now()
    if (last === undefined) last = readLast() ?? null
    // A record later than now (kept whilst the clock was wrong) would hold
    // the timetable back until that date: it is taken as no record. The
    // baseline is the most recent Friday 18:00, not the present, so that a
    // first start within three days before a Friday does not skip that Friday.
    if (last === null || last.getTime() > at.getTime()) return keep(lastRunTime(at))
    if (!isDue(at, last)) return
    if (retryAt && at.getTime() < retryAt) return
    // Until the run's process exists, a due run counts as not started; the
    // runner tells of the spawn after start() has resolved.
    retryAt = at.getTime() + RETRY_AFTER_MS
    await runner.start('timetable', {
      onSpawn: (since) => {
        retryAt = null
        keep(since)
      },
    })
  }

  /** check, with any failure given to onError rather than thrown. */
  const ask = () => check().catch(onError)

  /**
   * The minute's asking. A gap since the last tick longer than the timer
   * allows means the computer slept; whichever comes first after waking,
   * this or the waking itself, holds the asking for two minutes.
   */
  function tick() {
    const at = now().getTime()
    if (askedAt !== null && at - askedAt > WAKE_GAP_MS) holdUntil = at + WAKE_DELAY_MS
    askedAt = at
    if (at < holdUntil) return
    return ask()
  }

  return {
    check,
    /** Asks at once, then once a minute. */
    start() {
      if (stopped || interval != null) return
      askedAt = now().getTime()
      ask()
      interval = timers.setInterval(tick, CHECK_EVERY_MS)
    },
    /** The computer has woken: nothing is asked for two minutes, so that the network is back first; the minute's timer asks after that. */
    wake() {
      holdUntil = now().getTime() + WAKE_DELAY_MS
      askedAt = now().getTime()
    },
    /** Asks no more: Luxprax is quitting. */
    stop() {
      stopped = true
      if (interval != null) timers.clearInterval(interval)
      interval = null
    },
  }
}
