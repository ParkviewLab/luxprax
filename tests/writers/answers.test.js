// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Plan step 8's acceptance: for each answer and each of the three kinds, the
// note before and after, compared byte for byte with the expected result in
// tests/fixtures/writers/expected; an answer not yet written leaves the note
// byte for byte as it was. Every test works on a copy of the fixtures in a
// fresh temporary folder, read by the real readers, and passes its paths
// explicitly; nothing outside that folder is read for writing.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, cp, rm, readFile, writeFile, readdir, mkdir, chmod } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import * as tangents from '../../src/main/readers/tangents.js'
import * as plans from '../../src/main/readers/plans.js'
import * as proposals from '../../src/main/readers/proposals.js'
import { giveAnswer, setDue } from '../../src/main/writers/answers.js'
import { Refusal } from '../../src/main/writers/note-text.js'
import { ANSWERS } from '../../src/main/writers/forms.js'

const fixtures = fileURLToPath(new URL('../fixtures/writers/', import.meta.url))
const TODAY = '2026-12-04'

let root
let settings
let discovered
let handled

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'luxprax-writers-'))
  await cp(join(fixtures, 'vault'), join(root, 'vault'), { recursive: true })
  await cp(join(fixtures, 'plans'), join(root, 'plans'), { recursive: true })
  settings = { library: join(root, 'vault'), plansFolder: join(root, 'plans') }
  discovered = join(settings.library, 'Tangents', 'Discovered Tangents')
  handled = join(settings.library, 'Tangents', 'Handled Tangents')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const expected = (name) => readFile(join(fixtures, 'expected', name))
const bytes = (path) => readFile(path)

async function tangent(what) {
  return (await tangents.read(settings, {})).matters.find((m) => m.what === what)
}
async function plan(file) {
  return (await plans.read(settings, {})).matters.find((m) => m.facts.file === file)
}
async function bookPlan() {
  return (await plans.read(settings, {})).matters.find((m) => m.where.kind === 'book')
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
const WINDOW = "A setting for the window's size"

describe('a tangent', () => {
  it('done: status set, the account last, moved to Handled Tangents', async () => {
    const m = await tangent(CACHE)
    const r = await giveAnswer(m, { answer: 'done', words: 'the cache was added by example-tool pull request #12.' }, { today: TODAY, expected: m.fingerprint })
    expect(r.message).toMatch(/Handled Tangents/)
    expect(existsSync(join(discovered, `${CACHE}.md`))).toBe(false)
    expect(await bytes(join(handled, `${CACHE}.md`))).toEqual(await expected('tangent-done.md'))
    expect((await tangents.read(settings, {})).matters.map((x) => x.what)).not.toContain(CACHE)
    await noTemporaries()
  })

  it('drop: status set, the reason last after a closing code block, moved to Handled Tangents', async () => {
    const m = await tangent(WINDOW)
    await giveAnswer(m, { answer: 'drop', words: 'the window now fits itself to the screen,\nso a setting is not needed.' }, { today: TODAY, expected: m.fingerprint })
    expect(existsSync(join(discovered, `${WINDOW}.md`))).toBe(false)
    expect(await bytes(join(handled, `${WINDOW}.md`))).toEqual(await expected('tangent-drop.md'))
    await noTemporaries()
  })

  it('keeps line endings of CRLF and a missing final line break', async () => {
    const path = join(discovered, `${WINDOW}.md`)
    const crlf = (b) => b.toString('utf-8').replace(/\n/g, '\r\n')
    await writeFile(path, crlf(await bytes(path)).replace(/\r\n$/, ''))
    const m = await tangent(WINDOW)
    await giveAnswer(m, { answer: 'drop', words: 'the window now fits itself to the screen, so a setting is not needed.' }, { today: TODAY, expected: m.fingerprint })
    expect((await bytes(join(handled, `${WINDOW}.md`))).toString('utf-8')).toBe(crlf(await expected('tangent-drop.md')).replace(/\r\n$/, ''))
  })

  it('look again sets or moves the due date and nothing else', async () => {
    const m = await tangent(CACHE)
    await setDue(m, '2027-01-15', { expected: m.fingerprint })
    expect(await bytes(join(discovered, `${CACHE}.md`))).toEqual(await expected('tangent-due.md'))
    await noTemporaries()
  })

  it('done and drop need their words', async () => {
    const m = await tangent(CACHE)
    const before = await bytes(m.where.path)
    for (const answer of ['done', 'drop']) {
      await expect(giveAnswer(m, { answer, words: '  ' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(Refusal)
    }
    expect(await bytes(m.where.path)).toEqual(before)
  })

  it('a note with no head is refused and left as it was', async () => {
    const m = await tangent('A note written by hand with no head')
    const before = await bytes(m.where.path)
    await expect(giveAnswer(m, { answer: 'done', words: 'done by hand' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/no head/)
    await expect(setDue(m, '2027-01-15', { expected: m.fingerprint })).rejects.toThrow(/no head/)
    expect(await bytes(m.where.path)).toEqual(before)
    expect(existsSync(join(handled, 'A note written by hand with no head.md'))).toBe(false)
    await noTemporaries()
  })

  it('is refused, untouched, where Handled Tangents already holds its name', async () => {
    const m = await tangent(CACHE)
    await writeFile(join(handled, `${CACHE}.md`), 'another\n')
    const before = await bytes(m.where.path)
    await expect(giveAnswer(m, { answer: 'done', words: 'finished' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/already holds/)
    expect(await bytes(m.where.path)).toEqual(before)
    expect((await bytes(join(handled, `${CACHE}.md`))).toString()).toBe('another\n')
  })

  it('says the note was closed in place where the move then fails', async () => {
    const m = await tangent(CACHE)
    await chmod(handled, 0o555)
    try {
      await expect(giveAnswer(m, { answer: 'done', words: 'finished' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/marked done but not moved/)
    } finally {
      await chmod(handled, 0o755)
    }
    expect((await readFile(m.where.path, 'utf-8'))).toMatch(/^status: "done"$/m)
  })

  it('is refused, untouched, where there is no Handled Tangents', async () => {
    await rm(handled, { recursive: true })
    const m = await tangent(CACHE)
    const before = await bytes(m.where.path)
    await expect(giveAnswer(m, { answer: 'drop', words: 'no longer wanted' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/not there/)
    expect(await bytes(m.where.path)).toEqual(before)
    expect(existsSync(handled)).toBe(false)
  })
})

describe('a plan in the plans folder', () => {
  it('done: status "complete" with the day completed', async () => {
    const m = await plan('2026-11-01-to-finish.md')
    await giveAnswer(m, { answer: 'done' }, { today: TODAY, expected: m.fingerprint })
    expect(await bytes(m.where.path)).toEqual(await expected('plan-done.md'))
    expect((await plans.read(settings, {})).matters.map((x) => x.facts.file)).not.toContain('2026-11-01-to-finish.md')
    await noTemporaries()
  })

  it('drop: status "withdrawn" with the day, and the reason as the last paragraph', async () => {
    const m = await plan('2026-11-02-to-withdraw.md')
    await giveAnswer(m, { answer: 'drop', words: 'the example service was retired, so the plan has nothing left to do.' }, { today: TODAY, expected: m.fingerprint })
    expect(await bytes(m.where.path)).toEqual(await expected('plan-drop.md'))
    await noTemporaries()
  })

  it('look again sets or moves the due date and nothing else', async () => {
    const m = await plan('2026-11-01-to-finish.md')
    await setDue(m, '2027-01-15', { expected: m.fingerprint })
    expect(await bytes(m.where.path)).toEqual(await expected('plan-due.md'))
  })
})

describe('a book in Near-term Plans, and a proposal', () => {
  it('look again sets the due date in the description note, as a new last line of the head', async () => {
    const b = await bookPlan()
    await setDue(b, '2027-01-15', { expected: b.fingerprint })
    expect(await bytes(b.facts.note)).toEqual(await expected('book-plan-due.md'))
    const p = await proposal()
    await setDue(p, '2027-01-15', { expected: p.fingerprint })
    expect(await bytes(p.facts.note)).toEqual(await expected('proposal-due.md'))
    expect((await proposals.read(settings, {})).matters.find((x) => x.what === 'A proposal to date').due).toBe('2027-01-15')
    await noTemporaries()
  })
})

describe('the answers whose form is not yet settled', () => {
  it('are refused for every kind, and leave every note byte for byte as it was', async () => {
    const cases = [
      [await tangent(CACHE), ['take-up', 'look-again']],
      [await plan('2026-11-01-to-finish.md'), ['take-up', 'look-again']],
      [await bookPlan(), ANSWERS.map((a) => a.id)],
      [await proposal(), ANSWERS.map((a) => a.id)],
    ]
    for (const [m, answers] of cases) {
      const note = m.facts.note ?? m.where.path
      const before = await bytes(note)
      for (const answer of answers) {
        await expect(giveAnswer(m, { answer, words: 'a reason', due: '2027-01-15' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/still to be settled/)
      }
      expect(await bytes(note)).toEqual(before)
    }
    await noTemporaries()
  })
})

describe('a note changed since it was read', () => {
  it('is refused and left as it now is, for every write', async () => {
    const t = await tangent(CACHE)
    const p = await plan('2026-11-02-to-withdraw.md')
    const q = await proposal()
    for (const [m, path] of [[t, t.where.path], [p, p.where.path], [q, q.facts.note]]) {
      const changed = (await readFile(path, 'utf-8')) + '\nA line added in Scrinotia since the reading.\n'
      await writeFile(path, changed)
      if (m !== q) await expect(giveAnswer(m, { answer: 'drop', words: 'no longer wanted' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/changed since/)
      await expect(setDue(m, '2027-01-15', { expected: m.fingerprint })).rejects.toThrow(/changed since/)
      expect(await readFile(path, 'utf-8')).toBe(changed)
    }
    expect(existsSync(join(handled, `${CACHE}.md`))).toBe(false)
    await noTemporaries()
  })

  it('is refused where it is no longer there', async () => {
    const m = await plan('2026-11-01-to-finish.md')
    await mkdir(join(root, 'elsewhere'))
    await cp(m.where.path, join(root, 'elsewhere', 'moved.md'))
    await rm(m.where.path)
    await expect(giveAnswer(m, { answer: 'done' }, { today: TODAY, expected: m.fingerprint })).rejects.toThrow(/no longer where/)
    expect(existsSync(m.where.path)).toBe(false)
  })

  it('is refused where no fingerprint was given', async () => {
    const m = await plan('2026-11-01-to-finish.md')
    await expect(giveAnswer(m, { answer: 'done' }, { today: TODAY, expected: undefined })).rejects.toThrow(/changed since/)
  })
})
