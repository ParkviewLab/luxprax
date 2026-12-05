// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// When the nine places are read (design sections 3 and 4): at start, when the
// window is brought forward, and every fifteen minutes. The last good reading
// of each category is carried from one read to the next, so that a category
// that fails keeps what it last showed, marked not current. Kept free of
// Electron so that it can be tested alone.

export const INTERVAL_MS = 15 * 60 * 1000

/**
 * The least time between the start of the last read and a read for the window
 * being brought forward, so that switching back to Luxprax often does not
 * call gh over and over (design section 2).
 */
export const FOCUS_GAP_MS = 2 * 60 * 1000

/**
 * @param {Object} o
 * @param {(last: Object) => Promise<{rows: Object[], totalDue: number, last: Object}>} o.read
 *        one read of the nine places, given the last good readings (readAll, bound)
 * @param {(result: {rows: Object[], totalDue: number}) => void} o.onReading
 * @param {(err: unknown) => void} [o.onError]
 * @param {number} [o.intervalMs]
 * @param {number} [o.focusGapMs]
 * @param {{setInterval: Function, clearInterval: Function}} [o.timers]
 * @param {() => number} [o.now]  milliseconds
 */
export function createReadings({ read, onReading, onError = () => {}, intervalMs = INTERVAL_MS, focusGapMs = FOCUS_GAP_MS, timers = globalThis, now = Date.now }) {
  let last = {}
  let lastStarted = null
  let latest = null
  let running = null
  let timer = null

  /** Reads now; a read already running is joined rather than doubled. */
  function readNow() {
    if (running) return running
    lastStarted = now()
    running = (async () => {
      try {
        const { last: nextLast, ...result } = await read(last)
        last = nextLast
        latest = result
        onReading(result)
        return result
      } catch (err) {
        onError(err)
        return latest
      } finally {
        running = null
      }
    })()
    return running
  }

  return {
    readNow,
    /** Reads for the window being brought forward, unless a read began less than focusGapMs ago. */
    readOnFocus() {
      if (running) return running
      if (lastStarted != null && now() - lastStarted < focusGapMs) return Promise.resolve(latest)
      return readNow()
    },
    /**
     * Reads afresh, as after a setting that alters what is read has changed:
     * a read already running is followed by another, not joined.
     */
    readAgain() {
      if (!running) return readNow()
      return running.then(() => readNow())
    },
    /** The latest reading, or null before the first has finished. */
    latest: () => latest,
    start() {
      readNow()
      timer = timers.setInterval(readNow, intervalMs)
    },
    stop() {
      if (timer != null) timers.clearInterval(timer)
      timer = null
    },
  }
}
