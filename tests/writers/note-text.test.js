// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { setProperties, appendParagraph, quoted, bareDate, Refusal } from '../../src/main/writers/note-text.js'

describe('setProperties', () => {
  it('replaces a property on its own line and adds a missing one at the head’s end', () => {
    const before = '---\nstatus: "open"   \ntitle: "A"\n---\nBody\n'
    expect(setProperties(before, [['status', quoted('done')], ['due', bareDate('2027-01-15')]]))
      .toBe('---\nstatus: "done"\ntitle: "A"\ndue: 2027-01-15\n---\nBody\n')
  })

  it('writes a string with quotes in it so that it reads back', () => {
    expect(setProperties('---\na: 1\n---\n', [['why', quoted('the "new" rule')]])).toBe('---\na: 1\nwhy: "the \\"new\\" rule"\n---\n')
  })

  it('keeps CRLF line endings', () => {
    expect(setProperties('---\r\nstatus: "open"\r\n---\r\nBody\r\n', [['due', '2027-01-15']])).toBe('---\r\nstatus: "open"\r\ndue: 2027-01-15\r\n---\r\nBody\r\n')
  })

  it('refuses a note with no head, a property given twice, and one that runs over several lines', () => {
    expect(() => setProperties('# Title\n', [['due', '2027-01-15']])).toThrow(Refusal)
    expect(() => setProperties('---\ndue: 2026-01-01\ndue: 2026-02-01\n---\n', [['due', '2027-01-15']])).toThrow(/more than once/)
    expect(() => setProperties('---\nstatus:\n  - "open"\n---\n', [['status', quoted('done')]])).toThrow(/more than one line/)
    expect(() => setProperties('---\nstatus: >\n  open\n---\n', [['status', quoted('done')]])).toThrow(/more than one line/)
  })

  it('refuses a value that is not a date where a date is wanted', () => {
    expect(() => bareDate('15 January')).toThrow(Refusal)
  })
})

describe('appendParagraph', () => {
  it('adds one blank line before the paragraph, and keeps a final line break where there was one', () => {
    expect(appendParagraph('Text\n', 'Added')).toBe('Text\n\nAdded\n')
    expect(appendParagraph('Text\n\n', 'Added')).toBe('Text\n\nAdded\n')
    expect(appendParagraph('Text', 'Added')).toBe('Text\n\nAdded')
  })

  it('makes the words one paragraph', () => {
    expect(appendParagraph('Text\n', 'one\n\ntwo  three')).toBe('Text\n\none two three\n')
  })

  it('refuses where the note ends inside a code block, and where there are no words', () => {
    expect(() => appendParagraph('```\ncode\n', 'Added')).toThrow(/block of code/)
    expect(() => appendParagraph('Text\n', ' \n ')).toThrow(/no words/)
  })
})
