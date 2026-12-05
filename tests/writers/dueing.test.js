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
import * as nearTermPlans from '../../src/main/readers/nearTermPlans.js'
import { setDueById } from '../../src/main/dueing.js'

const fixtures = fileURLToPath(new URL('../fixtures/writers/', import.meta.url))
let root
let readings
let matter

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'luxprax-dueing-'))
  await cp(join(fixtures, 'vault'), join(root, 'vault'), { recursive: true })
  const reading = await nearTermPlans.read({ library: join(root, 'vault') }, {})
  matter = reading.matters[0]
  const calls = { readNow: 0, readAgain: 0 }
  readings = {
    latest: () => ({ rows: [{ id: 'nearTermPlans', reading }] }),
    readNow: () => { calls.readNow++ },
    readAgain: () => { calls.readAgain++ },
    calls,
  }
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('setDueById', () => {
  it('writes the date to the description note of a book of the last reading, and reads again', async () => {
    const r = await setDueById(readings, 'nearTermPlans', matter.id, matter.fingerprint, '2027-01-15')
    expect(r).toEqual({ written: true, message: 'Due 2027-01-15.' })
    expect(await readFile(matter.facts.note)).toEqual(await readFile(join(fixtures, 'expected', 'book-plan-due.md')))
    // A fresh read follows the write; a read already running is not joined.
    expect(readings.calls).toEqual({ readNow: 0, readAgain: 1 })
  })

  it('refuses a matter no longer in the reading, a row that is not there, and a fingerprint other than the reading’s', async () => {
    const before = await readFile(matter.facts.note)
    expect((await setDueById(readings, 'nearTermPlans', 'no such id', matter.fingerprint, '2027-01-15')).written).toBe(false)
    expect((await setDueById(readings, 'plans', matter.id, matter.fingerprint, '2027-01-15')).written).toBe(false)
    const r = await setDueById(readings, 'nearTermPlans', matter.id, 'an older fingerprint', '2027-01-15')
    expect(r.written).toBe(false)
    expect(r.message).toMatch(/read this note again/)
    expect(await readFile(matter.facts.note)).toEqual(before)
  })

  it('gives a refusal as a message', async () => {
    const before = await readFile(matter.facts.note)
    const r = await setDueById(readings, 'nearTermPlans', matter.id, matter.fingerprint, 'next week')
    expect(r).toMatchObject({ written: false })
    expect(r.message).toMatch(/not a date/)
    expect(await readFile(matter.facts.note)).toEqual(before)
  })
})
