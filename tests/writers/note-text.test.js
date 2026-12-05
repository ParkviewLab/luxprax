// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { setProperties, bareDate, Refusal } from '../../src/main/writers/note-text.js'

describe('setProperties', () => {
  it('replaces a property on its own line and adds a missing one at the head’s end', () => {
    const before = '---\nstatus: "open"   \ntitle: "A"\n---\nBody\n'
    expect(setProperties(before, [['status', '"done"'], ['due', bareDate('2027-01-15')]]))
      .toBe('---\nstatus: "done"\ntitle: "A"\ndue: 2027-01-15\n---\nBody\n')
  })

  it('writes a string with quotes in it so that it reads back', () => {
    expect(setProperties('---\na: 1\n---\n', [['why', JSON.stringify('the "new" rule')]])).toBe('---\na: 1\nwhy: "the \\"new\\" rule"\n---\n')
  })

  it('keeps CRLF line endings', () => {
    expect(setProperties('---\r\nstatus: "open"\r\n---\r\nBody\r\n', [['due', '2027-01-15']])).toBe('---\r\nstatus: "open"\r\ndue: 2027-01-15\r\n---\r\nBody\r\n')
  })

  it('refuses a note with no head, a property given twice, and one that runs over several lines', () => {
    expect(() => setProperties('# Title\n', [['due', '2027-01-15']])).toThrow(Refusal)
    expect(() => setProperties('---\ndue: 2026-01-01\ndue: 2026-02-01\n---\n', [['due', '2027-01-15']])).toThrow(/more than once/)
    expect(() => setProperties('---\nstatus:\n  - "open"\n---\n', [['status', '"done"']])).toThrow(/more than one line/)
    expect(() => setProperties('---\nstatus: >\n  open\n---\n', [['status', '"done"']])).toThrow(/more than one line/)
  })

  it('replaces a property left empty, where no indented line or list item follows it', () => {
    expect(setProperties('---\ndue:\nstatus: open\n---\nBody\n', [['due', '2027-01-15']])).toBe('---\ndue: 2027-01-15\nstatus: open\n---\nBody\n')
    expect(setProperties('---\nstatus: open\ndue: \n---\nBody\n', [['due', '2027-01-15']])).toBe('---\nstatus: open\ndue: 2027-01-15\n---\nBody\n')
  })

  it('still refuses an empty property that a list or an indented block follows', () => {
    expect(() => setProperties('---\ndue:\n  - a\n---\n', [['due', '2027-01-15']])).toThrow(/more than one line/)
    expect(() => setProperties('---\ndue:\n- a\nstatus: x\n---\n', [['due', '2027-01-15']])).toThrow(/more than one line/)
  })

  it('refuses a line with a comment, which replacing it would drop, but not a # inside a quoted value', () => {
    expect(() => setProperties('---\ndue: 2026-01-01 # keep\n---\n', [['due', '2027-01-15']])).toThrow(/comment/)
    expect(() => setProperties('---\ndue: # keep\n---\n', [['due', '2027-01-15']])).toThrow(/comment/)
    expect(setProperties('---\ntitle: "a # b"\n---\n', [['title', '"c"']])).toBe('---\ntitle: "c"\n---\n')
    expect(setProperties('---\nid: a#b\n---\n', [['id', '"c"']])).toBe('---\nid: "c"\n---\n')
  })

  it('refuses a value that is not a date where a date is wanted', () => {
    expect(() => bareDate('15 January')).toThrow(Refusal)
  })
})
