// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The form of the weekly check's prompt (design section 7): the source of the
// scheduled task `luxprax-weekly-check`, which the window's button also gives
// to Claude Code. Its wording is not tested; what the task file, the button's
// code and Luxprax's reader of the reports must agree on is.

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseNote } from '../src/main/readers/frontmatter.js'
import { WEEKLY_CHECK_TASK } from '../src/main/readers/scheduledRuns.js'

const path = fileURLToPath(new URL('../scheduled-tasks/luxprax-weekly-check/SKILL.md', import.meta.url))
const BUTTON_LINE = 'Started by: the button'

describe('the weekly check\'s prompt', () => {
  it('exists where the scheduled task\'s source is kept', () => {
    expect(existsSync(path)).toBe(true)
  })

  const note = existsSync(path) ? parseNote(readFileSync(path, 'utf-8')) : { hasHead: false, data: {}, body: '' }
  const { body } = note

  it('has a head that parses, with the task\'s name, the model and a description', () => {
    expect(note.hasHead).toBe(true)
    expect(note.error).toBeNull()
    expect(note.data.name).toBe(WEEKLY_CHECK_TASK)
    expect(note.data.model).toBe('sonnet')
    expect(typeof note.data.description).toBe('string')
  })

  it('names the report\'s folder, its four parts and opened: false', () => {
    expect(body).toContain('Luxprax/Weekly checks')
    for (const part of ['Not as recorded', 'Could not tell', 'Still as recorded', 'Examined']) {
      expect(body).toContain(`## ${part}`)
    }
    expect(body).toMatch(/^opened: false$/m)
  })

  it('gives the report a head the reader of reports can use', () => {
    expect(body).toMatch(/^date: \d{4}-\d{2}-\d{2}$/m)
    expect(body).toMatch(/^model: "/m)
  })

  it('names the line by which the button says it started the run, never as a line of its own', () => {
    expect(body).toContain(`\`${BUTTON_LINE}\``)
    // The line before it, which tells a run started by the button its limit.
    expect(body).toContain('`Limit:`')
    const lines = body.split('\n').map((l) => l.trim())
    expect(lines).not.toContain(BUTTON_LINE)
    expect(lines.filter(Boolean).at(-1)).not.toBe(BUTTON_LINE)
  })

  it('names the three reading tools of Luxprax\'s server', () => {
    for (const tool of ['counts', 'list_waiting', 'list_spotlighted']) expect(body).toContain(`\`${tool}\``)
  })

  it('does not instruct a call to spotlight: every line naming it forbids it', () => {
    const naming = body.split('\n').filter((l) => /`spotlight`|mcp__luxprax__spotlight\b/.test(l))
    expect(naming.length).toBeGreaterThan(0)
    for (const line of naming) expect(line).toMatch(/\bnever\b|\bnot\b/)
  })
})
