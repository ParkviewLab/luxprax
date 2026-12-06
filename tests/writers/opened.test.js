// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Marking a weekly report opened, against a fixture Library in a fresh
// temporary folder: only the `opened` line changes, byte for byte.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises'
import { markOpened } from '../../src/main/writers/opened.js'
import { Refusal } from '../../src/main/writers/note-text.js'
import { read } from '../../src/main/readers/scheduledRuns.js'

const fixtures = fileURLToPath(new URL('../fixtures/library/vault/Luxprax/', import.meta.url))
let library
let reports

beforeEach(async () => {
  library = await mkdtemp(join(tmpdir(), 'luxprax-opened-'))
  reports = join(library, 'Luxprax', 'Weekly checks')
  await cp(fixtures, join(library, 'Luxprax'), { recursive: true })
})

afterEach(async () => {
  await rm(library, { recursive: true, force: true })
})

const deps = { now: () => new Date('2026-12-06T12:00:00'), home: '/nowhere' }

describe('markOpened', () => {
  it('changes opened: false to true and nothing else', async () => {
    const path = join(reports, '2026-11-27.md')
    const before = await readFile(path, 'utf-8')
    expect(await markOpened(path)).toEqual({ marked: true })
    const after = await readFile(path, 'utf-8')
    expect(after).toBe(before.replace('opened: false\n', 'opened: true\n'))
  })

  it('adds opened: true at the end of a head that has none, and nothing else', async () => {
    const path = join(reports, '2026-11-27 (2).md')
    const before = await readFile(path, 'utf-8')
    await markOpened(path)
    expect(await readFile(path, 'utf-8')).toBe(before.replace('started by: "the button"\n---', 'started by: "the button"\nopened: true\n---'))
  })

  it('keeps CRLF line endings', async () => {
    const path = join(reports, '2026-12-04.md')
    const text = '---\r\ndate: 2026-12-04\r\nmodel: "sonnet"\r\nopened: false\r\n---\r\n\r\n## Not as recorded\r\n'
    await writeFile(path, text)
    await markOpened(path)
    expect(await readFile(path, 'utf-8')).toBe(text.replace('opened: false', 'opened: true'))
  })

  it('leaves a report already opened untouched', async () => {
    const path = join(reports, '2026-11-20.md')
    const before = await readFile(path, 'utf-8')
    expect(await markOpened(path)).toEqual({ marked: false })
    expect(await readFile(path, 'utf-8')).toBe(before)
  })

  it('refuses a report with no head, writing nothing', async () => {
    const path = join(reports, '2026-12-05.md')
    await writeFile(path, '# A report written without a head\n')
    await expect(markOpened(path)).rejects.toBeInstanceOf(Refusal)
    expect(await readFile(path, 'utf-8')).toBe('# A report written without a head\n')
  })

  it('takes the report out of the outstanding matters', async () => {
    const path = join(reports, '2026-11-27.md')
    expect((await read({ library }, deps)).matters.map((m) => m.id)).toContain(path)
    await markOpened(path)
    const after = await read({ library }, deps)
    expect(after.matters.map((m) => m.id)).not.toContain(path)
  })
})
