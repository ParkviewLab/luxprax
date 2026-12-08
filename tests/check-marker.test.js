// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The mark of a check in progress in the book's note (checkMarker.js), on
// notes in temporary folders.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BOOK_NOTE, MARGIN_MS, computerName, createMarker, isoWithOffset, markerIn, runningElsewhere } from '../src/main/checkMarker.js'
import { parseNote } from '../src/main/readers/frontmatter.js'
import { Refusal } from '../src/main/writers/note-text.js'

const NOTE = '---\naliases:\n  - "Weekly checks"\nstatus: "built"\n---\n\n# Weekly checks\n\nThe book of the weekly check.\n'

let dir
let path
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'luxprax-marker-'))
  path = join(dir, BOOK_NOTE)
  await writeFile(path, NOTE)
})
afterEach(() => rm(dir, { recursive: true, force: true }))

const since = new Date(2026, 11, 7, 18, 4, 9)
const text = () => readFile(path, 'utf-8')

describe('the computer\'s name', () => {
  it('is the host name without a trailing .local', () => {
    expect(computerName('workroom.local')).toBe('workroom')
    expect(computerName('Workroom.LOCAL')).toBe('Workroom')
    expect(computerName('workroom')).toBe('workroom')
    expect(computerName('my.local.lan')).toBe('my.local.lan')
  })
})

describe('the time with its offset', () => {
  it('is the local time, to the second, with the local offset, and names the same moment', () => {
    for (const d of [since, new Date(2026, 6, 1, 0, 0, 0), new Date(2026, 0, 15, 23, 59, 59)]) {
      const iso = isoWithOffset(d)
      expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
      expect(Date.parse(iso)).toBe(d.getTime())
      expect(iso.slice(0, 19)).toBe(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`)
    }
  })
})

describe('marking a run', () => {
  it('adds the three properties, quoted, to the head and changes nothing else', async () => {
    const m = createMarker({ hostname: 'workroom.local' })
    await m.set(path, { since, limitMinutes: 20 })
    const after = await text()
    const until = new Date(since.getTime() + (20 * 60 + 15 * 60) * 1000)
    expect(after).toBe(NOTE.replace('status: "built"\n', `status: "built"\ncheck_running_on: "workroom"\ncheck_running_since: "${isoWithOffset(since)}"\ncheck_running_until: "${isoWithOffset(until)}"\n`))
    const { data } = parseNote(after)
    expect(data.check_running_on).toBe('workroom')
    expect(Date.parse(data.check_running_until) - Date.parse(data.check_running_since)).toBe(20 * 60 * 1000 + MARGIN_MS)
    expect(await readdir(dir)).toEqual([BOOK_NOTE]) // no hidden file is left
  })

  it('overwrites a mark already there, of this computer or of a run long past', async () => {
    const m = createMarker({ hostname: 'workroom' })
    await m.set(path, { since: new Date(2026, 11, 1, 10, 0, 0), limitMinutes: 5 })
    await m.set(path, { since, limitMinutes: 20 })
    expect(markerIn(await text())).toEqual({ on: 'workroom', since: isoWithOffset(since), until: isoWithOffset(new Date(since.getTime() + 35 * 60 * 1000)) })
    expect((await text()).match(/check_running_on/g)).toHaveLength(1)
  })

  it('writes nothing where another computer\'s mark still in force has come since the note was last read, and gives that mark back', async () => {
    await createMarker({ hostname: 'other-room' }).set(path, { since, limitMinutes: 20 })
    const theirs = await text()
    const m = createMarker({ hostname: 'workroom' })
    expect(await m.set(path, { since: new Date(since.getTime() + 60 * 1000), limitMinutes: 20 })).toEqual({ elsewhere: { on: 'other-room', since: isoWithOffset(since) } })
    expect(await text()).toBe(theirs)
    expect(await readdir(dir)).toEqual([BOOK_NOTE])
    // Past its until, the same mark is overwritten.
    expect(await m.set(path, { since: new Date(since.getTime() + 36 * 60 * 1000), limitMinutes: 20 })).toEqual({ written: true })
    expect(markerIn(await text()).on).toBe('workroom')
  })

  it('is cleared by removing the three lines, which returns the note byte for byte', async () => {
    const m = createMarker({ hostname: 'workroom' })
    await m.set(path, { since, limitMinutes: 20 })
    expect(await m.clear(path)).toBe(true)
    expect(await text()).toBe(NOTE)
    expect(await m.clear(path)).toBe(false) // nothing to remove, nothing written
  })

  it('keeps CRLF line endings, set and cleared', async () => {
    const crlf = NOTE.replaceAll('\n', '\r\n')
    await writeFile(path, crlf)
    const m = createMarker({ hostname: 'workroom' })
    await m.set(path, { since, limitMinutes: 20 })
    const marked = await text()
    expect(marked.replaceAll('\r\n', '')).not.toContain('\n')
    await m.clear(path)
    expect(await text()).toBe(crlf)
  })

  it('does not remove the mark of another computer', async () => {
    await createMarker({ hostname: 'other-room' }).set(path, { since, limitMinutes: 20 })
    const marked = await text()
    expect(await createMarker({ hostname: 'workroom' }).clear(path)).toBe(false)
    expect(await text()).toBe(marked)
  })

  it('refuses a note that is not UTF-8, one with no head, one that does not exist, and one with a property over several lines', async () => {
    const m = createMarker({ hostname: 'workroom' })
    await writeFile(path, Buffer.from([0x2d, 0x2d, 0x2d, 0x0a, 0xff, 0xfe, 0x0a, 0x2d, 0x2d, 0x2d, 0x0a]))
    await expect(m.set(path, { since, limitMinutes: 20 })).rejects.toBeInstanceOf(Refusal)
    await writeFile(path, '# No head\n')
    await expect(m.set(path, { since, limitMinutes: 20 })).rejects.toBeInstanceOf(Refusal)
    expect(await text()).toBe('# No head\n')
    await expect(m.set(join(dir, 'missing.md'), { since, limitMinutes: 20 })).rejects.toMatchObject({ code: 'ENOENT' })
    await writeFile(path, '---\ncheck_running_on:\n  - "x"\n---\n')
    await expect(m.set(path, { since, limitMinutes: 20 })).rejects.toThrow(/more than one line/)
  })

  it('refuses the write where the note changed between being read and being written, and leaves it as it then was', async () => {
    const changed = `${NOTE}A line added elsewhere.\n`
    const racing = createMarker({ hostname: 'workroom', afterRead: () => writeFile(path, changed) })
    await expect(racing.set(path, { since, limitMinutes: 20 })).rejects.toThrow(/changed since/)
    expect(await text()).toBe(changed)
    expect(await readdir(dir)).toEqual([BOOK_NOTE]) // no hidden file is left
    // The same for the removal of a mark.
    await createMarker({ hostname: 'workroom' }).set(path, { since, limitMinutes: 20 })
    const marked = await text()
    const edited = marked.replace('# Weekly checks', '# Weekly checks, edited')
    const clearing = createMarker({ hostname: 'workroom', afterRead: () => writeFile(path, edited) })
    await expect(clearing.clear(path)).rejects.toThrow(/changed since/)
    expect(await text()).toBe(edited)
    expect(await readdir(dir)).toEqual([BOOK_NOTE])
  })
})

describe('where a check is running', () => {
  const m = createMarker({ hostname: 'workroom.local' })
  const at = (h, min) => new Date(2026, 11, 7, h, min)
  const marked = async (host, start, limit) => {
    await createMarker({ hostname: host }).set(path, { since: start, limitMinutes: limit })
  }

  it('is another computer\'s mark whose until is later than now', async () => {
    await marked('other-room', at(18, 0), 20)
    expect(await m.elsewhere(path, at(18, 30))).toEqual({ on: 'other-room', since: isoWithOffset(at(18, 0)) })
    expect(await m.elsewhere(path, at(18, 34))).not.toBeNull()
  })

  it('is not a mark past its until', async () => {
    await marked('other-room', at(18, 0), 20)
    expect(await m.elsewhere(path, at(18, 35))).toBeNull() // exactly until
    expect(await m.elsewhere(path, at(19, 0))).toBeNull()
  })

  it('is not a mark naming this computer, whatever its until', async () => {
    await marked('workroom', at(18, 0), 20)
    expect(await m.elsewhere(path, at(18, 10))).toBeNull()
    await marked('WORKROOM.local', at(18, 0), 20)
    expect(await m.elsewhere(path, at(18, 10))).toBeNull()
  })

  it('is no mark where the note has none, has no head, or does not exist, or the until cannot be read', async () => {
    expect(await m.elsewhere(path, at(18, 0))).toBeNull()
    await writeFile(path, '# No head\n')
    expect(await m.elsewhere(path, at(18, 0))).toBeNull()
    expect(await m.elsewhere(join(dir, 'missing.md'), at(18, 0))).toBeNull()
    expect(runningElsewhere({ on: 'other-room', since: null, until: 'sometime' }, 'workroom', at(18, 0))).toBeNull()
    expect(runningElsewhere({ on: 'other-room', since: null, until: null }, 'workroom', at(18, 0))).toBeNull()
  })

  it('reads the note afresh at each asking', async () => {
    expect(await m.elsewhere(path, at(18, 10))).toBeNull()
    await marked('other-room', at(18, 0), 20)
    expect(await m.elsewhere(path, at(18, 10))).not.toBeNull()
    await createMarker({ hostname: 'other-room' }).clear(path)
    expect(await m.elsewhere(path, at(18, 10))).toBeNull()
  })

  it('reads a mark written by hand with unquoted times', async () => {
    await mkdir(dir, { recursive: true })
    await writeFile(path, `---\ncheck_running_on: other-room\ncheck_running_since: ${isoWithOffset(at(18, 0))}\ncheck_running_until: ${isoWithOffset(at(18, 35))}\n---\n`)
    expect(await m.elsewhere(path, at(18, 10))).toMatchObject({ on: 'other-room' })
  })
})
