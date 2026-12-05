// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { fileURLToPath } from 'node:url'
import { findRepositories } from '../../src/main/readers/files-repos.js'
import { lines, headings, listItems, plain, firstSentence } from '../../src/main/readers/files-markdown.js'

const REPOS = fileURLToPath(new URL('../fixtures/files/repos/', import.meta.url))

describe('findRepositories', () => {
  it('finds the repositories laid out as the handbook says, with their released worktree', () => {
    const found = findRepositories([`${REPOS}ParkviewLab`, `${REPOS}garycoding`])
    expect(found.map((r) => `${r.account}/${r.name}`)).toEqual([
      'garycoding/Development-Lab',
      'ParkviewLab/alpha',
      'ParkviewLab/beta',
      'ParkviewLab/site',
    ])
    expect(found.find((r) => r.name === 'alpha').released).toMatch(/alpha\/alpha-main$/)
  })
  it('takes a website\'s live worktree as its released state', () => {
    const site = findRepositories([`${REPOS}ParkviewLab`]).find((r) => r.name === 'site')
    expect(site.released).toMatch(/site\/site-live$/)
  })
  it('passes over a repository with no released worktree, an older layout and a missing folder', () => {
    const names = findRepositories([`${REPOS}ParkviewLab`, `${REPOS}garycoding`, `${REPOS}nowhere`]).map((r) => r.name)
    expect(names).not.toContain('gamma')
    expect(names).not.toContain('oldstyle')
  })
})

describe('the Markdown helpers', () => {
  it('passes over headings inside fenced code', () => {
    const hs = headings(lines('# Title\n```\n# not\n```\n## Real\n'))
    expect(hs.map((h) => [h.level, h.text, h.line])).toEqual([[1, 'Title', 1], [2, 'Real', 5]])
  })
  it('numbers lines from where the body starts', () => {
    expect(headings(lines('## A\n', 7))[0].line).toBe(7)
  })
  it('reads top-level list items with their continuation lines', () => {
    const ls = lines('- one\n  more\n  - nested\n- two\n\nAfter.\n- three\n')
    expect(listItems(ls, 1, Infinity)).toEqual([
      { line: 1, text: 'one more - nested' },
      { line: 4, text: 'two' },
      { line: 7, text: 'three' },
    ])
  })
  it('makes a line plain, keeping code spans as written', () => {
    expect(plain('**Bold** [a link](x.md) and [[Note|alias]] with `<id>` <b>tag</b>')).toBe('Bold a link and alias with <id> tag')
    expect(plain('Under study — [`rust_port_ideas.md`](rust_port_ideas.md)')).toBe('Under study — rust_port_ideas.md')
  })
  it('gives the first sentence, cut short where long', () => {
    expect(firstSentence('One thing. Another.')).toBe('One thing.')
    expect(firstSentence('x'.repeat(300), 10)).toBe('xxxxxxxxx…')
  })
})
