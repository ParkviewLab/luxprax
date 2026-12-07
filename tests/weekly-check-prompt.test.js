// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The form of the weekly check's prompt (design section 7): the source of the
// scheduled task `luxprax-weekly-check`, which the window's button also gives
// to Claude Code. Its wording is not tested, save for the instructions the
// runs of 6 December 2026 showed were needed (the paging of list_waiting, the
// rule on refused commands, the rule against stopping early); what the task
// file, the button's code and Luxprax's reader of the reports must agree on is.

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

  it('lists each category to its end, by list_waiting\'s offset and next_offset, before choosing', () => {
    expect(body).toContain('`offset` set to the last answer\'s `next_offset` until `next_offset` is `null`')
    expect(body).toMatch(/every category is listed before anything is chosen/)
    expect(body).toMatch(/saved to a file because of its size, read that file with the Read tool/)
  })

  it('says how commands are run: one plain command, cd and git in separate calls, never git -C or --output', () => {
    expect(body).toContain('## Commands')
    expect(body.indexOf('## Commands')).toBeGreaterThan(body.indexOf('## What this run may do'))
    expect(body.indexOf('## Commands')).toBeLessThan(body.indexOf('## Where things are'))
    expect(body).toMatch(/Read, Glob and Grep tools/)
    expect(body).toMatch(/no loop, no interpreter such as `python3`/)
    expect(body).toMatch(/change to that folder in one call \(`cd "<folder>"`\), then run `git` in the next/)
    expect(body).toMatch(/never joining the two with `&&` and never with `git -C`/)
    expect(body).not.toContain('`cd "<folder>" && git log …`')
    expect(body).toMatch(/never give `git` the option `--output`, and never redirect/)
  })

  it('makes a refused command no reason to stop: the matter goes under "Could not tell"', () => {
    expect(body).toMatch(/A refused command is expected\. It is never a reason to end the run or to skip a category\./)
    expect(body).toMatch(/cannot be examined without the refused command, record it under "Could not tell"/)
    expect(body).toMatch(/started by the button may find such a command refused, and then treats the matter as "Could not tell"/)
  })

  it('forbids a run started by the button to stop before three quarters of its limit unless all it chose is examined', () => {
    expect(body).toMatch(/Do not write the report before three quarters of the limit have passed unless every matter you chose has been examined/)
    expect(body).toMatch(/a few refused commands, or a sense that time is short, are not grounds to stop earlier/)
    expect(body).toMatch(/read the time with `date`/)
  })
})
