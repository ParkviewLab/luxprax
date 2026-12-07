// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The newest eight weekly reports kept (reportsKept.js), with a fake trash and
// notes in temporary folders.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KEEP_REPORTS, pruneReports, reportsToTrash } from '../src/main/reportsKept.js'
import { newestReport, reportsNewestFirst } from '../src/main/readers/scheduledRuns.js'

const day = (n) => `2026-11-${String(n).padStart(2, '0')}.md`

describe('the reports beyond the newest eight', () => {
  it('keeps eight', () => {
    expect(KEEP_REPORTS).toBe(8)
  })

  it('are none where there are eight or fewer', () => {
    expect(reportsToTrash([])).toEqual([])
    expect(reportsToTrash([1, 2, 3, 4, 5, 6, 7, 8].map(day))).toEqual([])
  })

  it('are those older than the newest eight, by date', () => {
    const names = [10, 3, 8, 1, 5, 9, 2, 7, 6, 4].map(day)
    expect(reportsToTrash(names)).toEqual([day(2), day(1)])
  })

  it('order a day\'s reports by run number, a name without one being the first, as the newest is chosen', () => {
    const names = ['2026-11-27.md', '2026-11-27 (2).md', '2026-11-27 (10).md', ...[1, 2, 3, 4, 5, 6].map(day), '2026-11-28.md']
    // Newest first: 28, 27 (10), 27 (2), 27, then 6 5 4 3: eight kept; day 2 and day 1 go.
    expect(reportsNewestFirst(names.map((name) => ({ name }))).map((r) => r.name).slice(0, 4)).toEqual(['2026-11-28.md', '2026-11-27 (10).md', '2026-11-27 (2).md', '2026-11-27.md'])
    expect(reportsToTrash(names)).toEqual([day(2), day(1)])
    expect(newestReport(names.map((name) => ({ name }))).name).toBe('2026-11-28.md')
  })

  it('never include a name that is not a report\'s, however many there are', () => {
    const others = ['00 - Weekly checks.md', 'notes.md', '2026-11-01.sync-conflict-20261102-101010-ABCDEFG.md', '2026-11-01.md.bak', '2026-11-01.txt', '.2026-11-01.md.luxprax-1-2', '2026-13-45.md', '2026-11-01 (x).md', 'x 2026-11-01.md', '2026-11-01  (2).md']
    expect(reportsToTrash([...others, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(day)])).toEqual([day(1)])
    expect(reportsToTrash(others)).toEqual([])
  })
})

describe('moving the old reports to the trash', () => {
  let folder
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'luxprax-kept-'))
  })
  afterEach(() => rm(folder, { recursive: true, force: true }))

  const list = async (path) => (await readdir(path, { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name)

  it('trashes each report beyond the newest eight by its full path, and nothing else', async () => {
    const reports = [...Array(11)].map((_, i) => day(i + 1))
    const others = ['00 - Weekly checks.md', 'notes.md', '2026-11-01.sync-conflict-20261102-101010-ABCDEFG.md']
    for (const name of [...reports, ...others]) await writeFile(join(folder, name), 'x')
    await mkdir(join(folder, '2026-10-01.md')) // a folder named like a report, which the listing of files leaves out
    const trashed = []
    const result = await pruneReports({ folder, list, trash: async (path) => trashed.push(path) })
    expect(result).toEqual({ trashed: [day(3), day(2), day(1)], failed: [] })
    expect(trashed).toEqual([day(3), day(2), day(1)].map((n) => join(folder, n)))
    expect(await readdir(folder)).toHaveLength(reports.length + others.length + 1) // the fake trash moved none
  })

  it('logs a failure, goes on with the others, and says which failed', async () => {
    const problems = []
    const trashed = []
    const names = [...Array(10)].map((_, i) => day(i + 1))
    const result = await pruneReports({
      folder: '/f',
      list: async () => names,
      trash: async (path) => {
        if (path.endsWith(day(2))) throw new Error('no trash')
        trashed.push(path)
      },
      onProblem: (what, err) => problems.push([what, err.message]),
    })
    expect(result).toEqual({ trashed: [day(1)], failed: [day(2)] })
    expect(problems).toEqual([[`The old report ${day(2)} could not be moved to the trash`, 'no trash']])
  })

  it('leaves a folder of eight or fewer reports alone, and tells the failure of listing to the caller', async () => {
    const trashed = []
    await pruneReports({ folder: '/f', list: async () => [day(1), day(2)], trash: async (p) => trashed.push(p) })
    expect(trashed).toEqual([])
    await expect(pruneReports({ folder: '/f', list: async () => { throw new Error('unreadable') }, trash: async () => {} })).rejects.toThrow('unreadable')
  })
})
