// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window's ask for an answer, resolved against the main process's last
// reading. Works on a copy of the fixtures in a fresh temporary folder.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, cp, rm, readFile } from 'node:fs/promises'
import * as plans from '../../src/main/readers/plans.js'
import { answerById } from '../../src/main/answering.js'

const fixtures = fileURLToPath(new URL('../fixtures/writers/', import.meta.url))
let root
let readings
let matter

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'luxprax-answering-'))
  await cp(join(fixtures, 'plans'), join(root, 'plans'), { recursive: true })
  await cp(join(fixtures, 'vault'), join(root, 'vault'), { recursive: true })
  const reading = await plans.read({ plansFolder: join(root, 'plans'), library: join(root, 'vault') }, {})
  matter = reading.matters.find((m) => m.facts.file === '2026-11-01-to-finish.md')
  let reads = 0
  readings = { latest: () => ({ rows: [{ id: 'plans', reading }] }), readNow: () => { reads++ }, reads: () => reads }
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('answerById', () => {
  it('writes the answer to the matter of the last reading, and reads again', async () => {
    const r = await answerById(readings, 'plans', matter.id, matter.fingerprint, { answer: 'done' }, '2026-12-04')
    expect(r).toEqual({ written: true, message: '2026-11-01-to-finish.md is now complete.' })
    expect(await readFile(matter.where.path)).toEqual(await readFile(join(fixtures, 'expected', 'plan-done.md')))
    expect(readings.reads()).toBe(1)
  })

  it('refuses a matter no longer in the reading, and a fingerprint other than the reading’s', async () => {
    const before = await readFile(matter.where.path)
    expect((await answerById(readings, 'plans', 'no such id', matter.fingerprint, { answer: 'done' }, '2026-12-04')).written).toBe(false)
    const r = await answerById(readings, 'plans', matter.id, 'an older fingerprint', { answer: 'done' }, '2026-12-04')
    expect(r.written).toBe(false)
    expect(r.message).toMatch(/read this note again/)
    expect(await readFile(matter.where.path)).toEqual(before)
  })

  it('gives a refusal as a message', async () => {
    const r = await answerById(readings, 'plans', matter.id, matter.fingerprint, { answer: 'take-up' }, '2026-12-04')
    expect(r).toMatchObject({ written: false })
    expect(r.message).toMatch(/still to be settled/)
  })
})
