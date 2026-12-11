// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { read, sessionStores, newestReport, reportOrder, madeAt } from '../../src/main/readers/scheduledRuns.js'
import { localDate } from '../../src/main/readers/matter.js'

const fixtures = fileURLToPath(new URL('../fixtures/library/', import.meta.url))
const library = join(fixtures, 'vault')
const nowhere = join(fixtures, 'no-such-place')
const now = () => new Date('2026-12-05T12:00:00')
const macHome = join(fixtures, 'home-macos')
const ubuntuHome = join(fixtures, 'home-ubuntu')
const records = join(sessionStores(macHome)[0], '00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')

/** The day a fixture run finished, in local time, as the reader gives it. */
const dayOf = (id) => {
  const r = JSON.parse(readFileSync(join(records, `local_${id}.json`), 'utf-8'))
  return localDate(new Date(Math.max(r.lastActivityAt, r.lastTurnEdgeAt)))
}

describe('reports of scheduled runs: the weekly check\'s reports', () => {
  it('lists no report as a matter, whether or not its head says it was opened', async () => {
    const { matters } = await read({ library }, { now, home: nowhere })
    expect(matters).toEqual([])
  })

  it('gives the newest report by date and then run number, with when it was made from its head, and no opened property', async () => {
    const { lastReport } = await read({ library }, { now, home: nowhere })
    expect(lastReport).toEqual({ path: join(library, 'Luxprax', 'Weekly checks', '2026-11-27 (2).md'), date: '2026-11-27', madeAt: new Date(2026, 10, 27, 21, 0).toISOString() })
    expect(lastReport).not.toHaveProperty('opened')
  })

  it('takes the name\'s date at 00:00 local where the head has no time', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'luxprax-reports-'))
    try {
      const folder = join(dir, 'Luxprax', 'Weekly checks')
      await mkdir(folder, { recursive: true })
      await writeFile(join(folder, '2026-12-01.md'), '---\ndate: 2026-12-01\nmodel: "sonnet"\n---\n\nbody\n')
      expect((await read({ library: dir }, { now, home: nowhere })).lastReport.madeAt).toBe(new Date(2026, 11, 1, 0, 0).toISOString())
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('reads the head\'s date and time as local', () => {
    expect(madeAt('2026-12-04.md', { date: '2026-12-04', time: '18:05' })).toBe(new Date(2026, 11, 4, 18, 5).toISOString())
    expect(madeAt('2026-12-04 (2).md', { date: '2026-12-04', time: ' 09:30 ' })).toBe(new Date(2026, 11, 4, 9, 30).toISOString())
    // the name's date where the head's is wanting, or not a date
    expect(madeAt('2026-12-04.md', { time: '18:05' })).toBe(new Date(2026, 11, 4, 18, 5).toISOString())
    expect(madeAt('2026-12-04.md', { date: 'someday', time: '18:05' })).toBe(new Date(2026, 11, 4, 18, 5).toISOString())
  })

  it('takes the name\'s date at 00:00 local where the time is missing or unreadable', () => {
    const midnight = new Date(2026, 11, 4, 0, 0).toISOString()
    for (const time of [undefined, null, '', 'evening', '25:00', '18:60', '18', 1800, 18.5, true, ['18:00']]) {
      expect(madeAt('2026-12-04.md', { date: '2026-12-04', time }), String(time)).toBe(midnight)
    }
    expect(madeAt('2026-12-04.md', {})).toBe(midnight)
    expect(madeAt('2026-12-04.md', undefined)).toBe(midnight)
    expect(madeAt('00 - Weekly checks.md', { date: '2026-12-04', time: '18:00' })).toBeNull()
  })

  it('orders a day\'s reports by run number, a name without one being the first', () => {
    const names = ['2026-11-27.md', '2026-11-27 (10).md', '2026-11-27 (2).md', '2026-11-20 (3).md', '00 - Weekly checks.md', 'notes.md']
    expect(newestReport(names.map((name) => ({ name }))).name).toBe('2026-11-27 (10).md')
    expect(newestReport([{ name: '2026-11-27.md' }, { name: '2026-11-26 (2).md' }]).name).toBe('2026-11-27.md')
    expect(reportOrder('2026-11-27.md')).toEqual({ date: '2026-11-27', run: 1 })
    expect(reportOrder('00 - Weekly checks.md')).toBeNull()
    expect(reportOrder('2026-13-45.md')).toBeNull()
    expect(reportOrder('2026-02-30.md')).toBeNull()
    expect(newestReport([{ name: 'notes.md' }])).toBeNull()
  })

  it('gives no last report where the book does not exist', async () => {
    expect((await read({ library: nowhere }, { now, home: nowhere })).lastReport).toBeNull()
  })

  it('gives no matters and no error where the book does not exist yet', async () => {
    const reading = await read({ library: nowhere }, { now, home: nowhere })
    expect(reading.matters).toEqual([])
    expect(reading.problems).toEqual([])
  })
})

describe('reports of scheduled runs: the Claude app\'s runs', () => {
  it('counts a run not looked at since it finished, oldest first', async () => {
    const { matters, problems } = await read({ library: nowhere }, { now, home: macHome })
    expect(matters.map((m) => m.id)).toEqual([
      'local_00000000-0000-4000-8000-000000000003', // looked at whilst it ran, not after
      'local_00000000-0000-4000-8000-000000000001', // never looked at
    ])
    expect(problems).toEqual([`A session record of the Claude app could not be read: ${join(records, 'local_00000000-0000-4000-8000-000000000007.json')}`])
  })

  it('gives the task, the day it finished, its summary and the link to its session', async () => {
    const { matters } = await read({ library: nowhere }, { now, home: macHome })
    const id = '00000000-0000-4000-8000-000000000001'
    expect(matters.find((m) => m.id === `local_${id}`)).toEqual({
      category: 'scheduledRuns',
      id: `local_${id}`,
      what: `Does the example service answer yet? (run of ${dayOf(id)})`,
      where: { kind: 'run', url: `claude://claude.ai/epitaxy/local_${id}` },
      why: null,
      due: null,
      facts: { kind: 'scheduled run', task: 'example-weekly-watch', finished: dayOf(id), summary: 'The example service does not answer yet; the watch stays.' },
      search: {
        provenance: [{ value: 'Does the example service answer yet?', says: 'report of Does the example service answer yet?' }],
        body: 'The example service does not answer yet; the watch stays.',
        raised: dayOf(id),
      },
    })
    const other = matters.find((m) => m.id === 'local_00000000-0000-4000-8000-000000000003')
    expect(other.facts.summary).toBe('the soak found nothing amiss')
    expect(other.search).toEqual({
      provenance: [{ value: 'Review the example soak after a week', says: 'report of Review the example soak after a week' }],
      body: 'the soak found nothing amiss',
      raised: dayOf('00000000-0000-4000-8000-000000000003'),
    })
    expect(other.what).toBe(`Review the example soak after a week (run of ${dayOf('00000000-0000-4000-8000-000000000003')})`)
  })

  it('leaves out runs opened afterwards, archived runs, the weekly check\'s own runs and ordinary sessions', async () => {
    const { matters } = await read({ library: nowhere }, { now, home: macHome })
    const ids = matters.map((m) => m.id.slice(-1))
    for (const left of ['2', '4', '5', '6', '7', '8']) expect(ids).not.toContain(left)
  })

  it('shows runs for fourteen days after they finish where the app no longer says whether they were opened', async () => {
    const { matters, problems } = await read({ library: nowhere }, { now, home: ubuntuHome })
    expect(matters.map((m) => m.id)).toEqual(['local_00000000-0000-4000-8000-000000000011'])
    expect(matters[0].what).toBe('Does the example service answer yet? (run of 2026-12-01)') // no task list beside the records: the session's title
    expect(problems).toHaveLength(1)
    expect(problems[0]).toMatch(/fourteen|14 days/)
  })

  it('counts the runs alone where the book holds reports as well', async () => {
    const { matters } = await read({ library }, { now, home: macHome })
    expect(matters).toHaveLength(2)
    expect(matters.every((m) => m.facts.kind === 'scheduled run')).toBe(true)
  })
})
