// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's ask for a due date, resolved against the main process's last
// reading. Works on a copy of the fixtures in a fresh temporary folder.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, cp, rm, readFile } from 'node:fs/promises'
import * as plans from '../../src/main/readers/plans.js'
import * as nearTermPlans from '../../src/main/readers/nearTermPlans.js'
import { setDueById } from '../../src/main/dueing.js'

const fixtures = fileURLToPath(new URL('../fixtures/writers/', import.meta.url))
let root
let readings
let matter
let bookReading

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'luxprax-dueing-'))
  await cp(join(fixtures, 'plans'), join(root, 'plans'), { recursive: true })
  await cp(join(fixtures, 'vault'), join(root, 'vault'), { recursive: true })
  const reading = await plans.read({ plansFolder: join(root, 'plans'), library: join(root, 'vault') }, {})
  matter = reading.matters.find((m) => m.facts.file === '2026-11-01-to-finish.md')
  bookReading = await nearTermPlans.read({ library: join(root, 'vault') }, {})
  let reads = 0
  readings = { latest: () => ({ rows: [{ id: 'plans', reading }, { id: 'nearTermPlans', reading: bookReading }] }), readNow: () => { reads++ }, reads: () => reads }
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('setDueById', () => {
  it('writes the date to the matter of the last reading, and reads again', async () => {
    const r = await setDueById(readings, 'plans', matter.id, matter.fingerprint, '2027-01-15')
    expect(r).toEqual({ written: true, message: 'Due 2027-01-15.' })
    expect(await readFile(matter.where.path)).toEqual(await readFile(join(fixtures, 'expected', 'plan-due.md')))
    expect(readings.reads()).toBe(1)
  })

  it('writes the date to the description note of a book of the Near-term Plans row', async () => {
    const book = bookReading.matters[0]
    const r = await setDueById(readings, 'nearTermPlans', book.id, book.fingerprint, '2027-01-15')
    expect(r).toEqual({ written: true, message: 'Due 2027-01-15.' })
    expect(await readFile(book.facts.note)).toEqual(await readFile(join(fixtures, 'expected', 'book-plan-due.md')))
    expect((await setDueById(readings, 'plans', book.id, book.fingerprint, '2027-01-16')).written).toBe(false)
  })

  it('refuses a matter no longer in the reading, and a fingerprint other than the reading’s', async () => {
    const before = await readFile(matter.where.path)
    expect((await setDueById(readings, 'plans', 'no such id', matter.fingerprint, '2027-01-15')).written).toBe(false)
    const r = await setDueById(readings, 'plans', matter.id, 'an older fingerprint', '2027-01-15')
    expect(r.written).toBe(false)
    expect(r.message).toMatch(/read this note again/)
    expect(await readFile(matter.where.path)).toEqual(before)
  })

  it('gives a refusal as a message', async () => {
    const before = await readFile(matter.where.path)
    const r = await setDueById(readings, 'plans', matter.id, matter.fingerprint, 'next week')
    expect(r).toMatchObject({ written: false })
    expect(r.message).toMatch(/not a date/)
    expect(await readFile(matter.where.path)).toEqual(before)
  })
})
