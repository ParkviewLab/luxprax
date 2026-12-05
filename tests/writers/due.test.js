// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Setting or moving a due date, for each of the three kinds: the note before
// and after, compared byte for byte with the expected result in
// tests/fixtures/writers/expected, so that only the `due` line differs; and
// the refusals, which leave the note byte for byte as it was. Every test works
// on a copy of the fixtures in a fresh temporary folder, read by the real
// readers, and passes its paths explicitly; nothing outside that folder is
// read for writing.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, cp, rm, readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { existsSync, lstatSync } from 'node:fs'
import { symlink } from 'node:fs/promises'
import * as tangents from '../../src/main/readers/tangents.js'
import * as nearTermPlans from '../../src/main/readers/nearTermPlans.js'
import * as proposals from '../../src/main/readers/proposals.js'
import { setDue, noteOf } from '../../src/main/writers/due.js'
import { Refusal } from '../../src/main/writers/note-text.js'

const fixtures = fileURLToPath(new URL('../fixtures/writers/', import.meta.url))

let root
let settings
let discovered

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'luxprax-writers-'))
  await cp(join(fixtures, 'vault'), join(root, 'vault'), { recursive: true })
  settings = { library: join(root, 'vault') }
  discovered = join(settings.library, 'Tangents', 'Discovered Tangents')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const expected = (name) => readFile(join(fixtures, 'expected', name))
const bytes = (path) => readFile(path)

async function tangent(what) {
  return (await tangents.read(settings, {})).matters.find((m) => m.what === what)
}
async function bookPlan() {
  return (await nearTermPlans.read(settings, {})).matters.find((m) => m.where.kind === 'book')
}
async function proposal() {
  return (await proposals.read(settings, {})).matters.find((m) => m.what === 'A proposal to date')
}

/** No hidden file is left behind by a write, in any folder of the copy. */
async function noTemporaries() {
  const all = await readdir(root, { recursive: true })
  expect(all.filter((p) => /(^|\/)\.[^/]*luxprax-/.test(p))).toEqual([])
}

const CACHE = "A cache for the example tool's lookups"

describe('a due date', () => {
  it('is set or moved in a tangent, and nothing else changes', async () => {
    const m = await tangent(CACHE)
    const r = await setDue(m, '2027-01-15', { expected: m.fingerprint })
    expect(r.message).toBe('Due 2027-01-15.')
    expect(await bytes(join(discovered, `${CACHE}.md`))).toEqual(await expected('tangent-due.md'))
    expect((await tangent(CACHE)).due).toBe('2027-01-15')
    await noTemporaries()
  })

  it('is set in the description note of a book plan and of a proposal, as a new last line of the head', async () => {
    const b = await bookPlan()
    await setDue(b, '2027-01-15', { expected: b.fingerprint })
    expect(await bytes(b.facts.note)).toEqual(await expected('book-plan-due.md'))
    const p = await proposal()
    await setDue(p, '2027-01-15', { expected: p.fingerprint })
    expect(await bytes(p.facts.note)).toEqual(await expected('proposal-due.md'))
    expect((await proposals.read(settings, {})).matters.find((x) => x.what === 'A proposal to date').due).toBe('2027-01-15')
    await noTemporaries()
  })

  it('keeps CRLF line endings and a missing final line break', async () => {
    const path = join(discovered, `${CACHE}.md`)
    const crlf = (b) => b.toString('utf-8').replace(/\n/g, '\r\n')
    await writeFile(path, crlf(await bytes(path)).replace(/\r\n$/, ''))
    const m = await tangent(CACHE)
    await setDue(m, '2027-01-15', { expected: m.fingerprint })
    expect((await bytes(path)).toString('utf-8')).toBe(crlf(await expected('tangent-due.md')).replace(/\r\n$/, ''))
  })

  it('is refused where it is not a date, and for a note with no head, leaving the note as it was', async () => {
    const m = await tangent(CACHE)
    const before = await bytes(m.where.path)
    await expect(setDue(m, '15 January', { expected: m.fingerprint })).rejects.toThrow(Refusal)
    expect(await bytes(m.where.path)).toEqual(before)
    const bare = await tangent('A note written by hand with no head')
    const bareBefore = await bytes(bare.where.path)
    await expect(setDue(bare, '2027-01-15', { expected: bare.fingerprint })).rejects.toThrow(/no head/)
    expect(await bytes(bare.where.path)).toEqual(bareBefore)
    await noTemporaries()
  })

  it('is refused for a kind that takes none', () => {
    expect(noteOf({ category: 'plans', where: { kind: 'file', path: '/home/u/dev/plans/x.md' } })).toBeNull()
    expect(noteOf({ category: 'issues', where: { kind: 'url', url: 'https://github.com/o/r/issues/1' } })).toBeNull()
    return expect(setDue({ category: 'pullRequests', where: { kind: 'url' } }, '2027-01-15', { expected: 'x' })).rejects.toThrow(/cannot be given a due date/)
  })
})

describe('a note changed since it was read', () => {
  it('is refused and left as it now is', async () => {
    const t = await tangent(CACHE)
    const p = await bookPlan()
    const q = await proposal()
    for (const [m, path] of [[t, t.where.path], [p, p.facts.note], [q, q.facts.note]]) {
      const changed = (await readFile(path, 'utf-8')) + '\nA line added in Scrinotia since the reading.\n'
      await writeFile(path, changed)
      await expect(setDue(m, '2027-01-15', { expected: m.fingerprint })).rejects.toThrow(/changed since/)
      expect(await readFile(path, 'utf-8')).toBe(changed)
    }
    await noTemporaries()
  })

  it('is refused where it is no longer there', async () => {
    const m = await bookPlan()
    await mkdir(join(root, 'elsewhere'))
    await cp(m.facts.note, join(root, 'elsewhere', 'moved.md'))
    await rm(m.facts.note)
    await expect(setDue(m, '2027-01-15', { expected: m.fingerprint })).rejects.toThrow(/no longer where/)
    expect(existsSync(m.facts.note)).toBe(false)
  })

  it('is refused where the note is a symbolic link, which a rename would replace with a file', async () => {
    const m = await bookPlan()
    const target = join(root, 'elsewhere.md')
    await cp(m.facts.note, target)
    await rm(m.facts.note)
    await symlink(target, m.facts.note)
    const before = await readFile(target)
    await expect(setDue(m, '2027-01-15', { expected: m.fingerprint })).rejects.toThrow(/symbolic link/)
    expect(lstatSync(m.facts.note).isSymbolicLink()).toBe(true)
    expect(await readFile(target)).toEqual(before)
    await noTemporaries()
  })

  it('is refused where no fingerprint was given', async () => {
    const m = await bookPlan()
    await expect(setDue(m, '2027-01-15', { expected: undefined })).rejects.toThrow(/changed since/)
  })
})
