// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Spotlighted note (design section 5). Every test that touches a file
// works on a copy of the fixture note in a fresh folder under the system's
// temporary directory, named by an explicit path: never the real Library.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync, existsSync, statSync, lstatSync, readdirSync, symlinkSync, renameSync } from 'node:fs'
import { CATEGORIES } from '../src/main/readers/matter.js'
import {
  notePath,
  readNoteText,
  parseEntry,
  headLink,
  matchEntries,
  groupByProject,
  linkFor,
  entryLine,
  addLine,
  removeLine,
  versionOf,
} from '../src/main/spotlight.js'
import { spotlightState, addEntry, removeEntry, entryAt, CHANGED_NOT_OPENED } from '../src/main/spotlightNote.js'
import { NOT_UTF8 } from '../src/main/writers/guarded.js'
import { githubPageOf, personName, placeOfLink, registerSpotlight } from '../src/main/spotlightIpc.js'

const fixture = fileURLToPath(new URL('./fixtures/spotlight/Spotlighted.md', import.meta.url))
const home = '/home/someone'
const library = '/home/someone/Library'
const ctx = { library, home }

const tangent = {
  category: 'tangents',
  id: `${library}/Tangents/Discovered Tangents/A cache for the lookups.md`,
  what: 'A cache for the lookups',
  where: { kind: 'file', path: `${library}/Tangents/Discovered Tangents/A cache for the lookups.md` },
  facts: { project: 'example-tool' },
}
const issue = {
  category: 'issues',
  id: 'ExampleOrg/example-app#14',
  what: 'The importer drops a field',
  where: { kind: 'url', url: 'https://github.com/ExampleOrg/example-app/issues/14' },
}
const runbookPath = `${home}/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/library.md`
const runbookItem = {
  category: 'runbooks',
  id: `${runbookPath}:40`,
  what: 'Check the backup of the Library.',
  where: { kind: 'file', path: runbookPath, line: 40, heading: 'Open items', find: 'Check the backup of the Library.' },
}
const proposal = {
  category: 'proposals',
  id: `${library}/Proposals/Better tangents`,
  what: 'Better tangents',
  where: { kind: 'book', path: `${library}/Proposals/Better tangents` },
  facts: { note: `${library}/Proposals/Better tangents/00 - Better tangents.md` },
}
const nearTermPlan = {
  category: 'nearTermPlans',
  id: `${library}/Near-term Plans/Alpha plan`,
  what: 'Alpha plan',
  where: { kind: 'book', path: `${library}/Near-term Plans/Alpha plan` },
  facts: { note: `${library}/Near-term Plans/Alpha plan/00 - Alpha plan.md` },
}
const idea = {
  category: 'inflight',
  id: `${home}/dev/github/ExampleOrg/example-app/example-app-main/docs/in-flight_ideas.md#Sessions as tabs`,
  what: 'Sessions as tabs',
  where: { kind: 'file', path: `${home}/dev/github/ExampleOrg/example-app/example-app-main/docs/in-flight_ideas.md`, line: 12, heading: 'Sessions as tabs' },
  facts: { project: 'example-app' },
}

/** A reading of the nine places holding these matters; `notCurrent` names categories marked so. */
function reading(matters, { notCurrent = [] } = {}) {
  return {
    rows: CATEGORIES.map((c) => ({
      id: c.id,
      label: c.label,
      canBeDue: c.canBeDue,
      reading: { matters: matters.filter((m) => m.category === c.id) },
      notCurrent: notCurrent.includes(c.id),
      error: null,
    })),
  }
}

const text = () => readFileSync(fixture, 'utf-8')

describe('the form of a line', () => {
  it('reads the fields by their labels', () => {
    expect(parseEntry('[[Some note|Its title]] · project: garnet-scoping · added 2026-11-29 by Gary · why: wanted before the tabs work')).toMatchObject({
      title: 'Its title', project: 'garnet-scoping', added: '2026-11-29', by: 'Gary', why: 'wanted before the tabs work',
    })
  })

  it('reads a line written by hand with fields moved or left out', () => {
    expect(parseEntry('[[Some note]] · why: first · project: x')).toMatchObject({ title: 'Some note', project: 'x', why: 'first', added: null, by: null })
  })

  it('keeps a why that holds the separator', () => {
    expect(parseEntry('[a](https://a.example) · why: one · two').why).toBe('one · two')
  })

  it('reads the three forms of link', () => {
    expect(headLink('[[Folder/Note#Part|Alias]] rest').link).toMatchObject({ type: 'wiki', target: 'Folder/Note', heading: 'Part', label: 'Alias' })
    expect(headLink('[repo#1](https://github.com/o/repo/issues/1) rest').link).toMatchObject({ type: 'url', target: 'https://github.com/o/repo/issues/1', label: 'repo#1' })
    expect(headLink('[An \\[odd\\] title](<~/dev/a b/c.md#Open items>)').link).toMatchObject({ type: 'file', target: '~/dev/a b/c.md', heading: 'Open items', label: 'An [odd] title' })
    expect(headLink('[x](~/dev/a%20b/c.md)').link).toMatchObject({ type: 'file', target: '~/dev/a b/c.md', heading: null })
    expect(headLink('Just words')).toBeNull()
  })

  it('finds the sections, not the note\'s title of the same name', () => {
    const note = readNoteText(text())
    expect(note.hasSpotlighted).toBe(true)
    expect(note.hasRemoved).toBe(true)
    expect(note.entries).toHaveLength(7)
    expect(note.entries[0].title).toBe('A cache for the lookups')
  })

  it('writes the link that names each kind of matter', () => {
    expect(linkFor(tangent, ctx)).toBe('[[Tangents/Discovered Tangents/A cache for the lookups|A cache for the lookups]]')
    expect(linkFor(proposal, ctx)).toBe('[[Proposals/Better tangents/00 - Better tangents|Better tangents]]')
    expect(linkFor(issue, ctx)).toBe('[example-app#14](https://github.com/ExampleOrg/example-app/issues/14)')
    expect(linkFor(runbookItem, ctx)).toBe('[Check the backup of the Library.](<~/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/library.md#Open items>)')
    expect(linkFor(idea, ctx)).toBe('[Sessions as tabs](<~/dev/github/ExampleOrg/example-app/example-app-main/docs/in-flight_ideas.md#Sessions as tabs>)')
    const run = { category: 'scheduledRuns', id: 's1', what: 'A run', where: { kind: 'run', url: 'claude://claude.ai/epitaxy/s1' } }
    expect(linkFor(run, ctx)).toBe('[A run](claude://claude.ai/epitaxy/s1)')
  })

  it('writes a near-term plan by its description note', () => {
    expect(linkFor(nearTermPlan, ctx)).toBe('[[Near-term Plans/Alpha plan/00 - Alpha plan|Alpha plan]]')
  })

  it('reads back every link it writes as naming the same matter', () => {
    const all = [tangent, proposal, nearTermPlan, issue, runbookItem, idea]
    const lines = all.map((m) => entryLine({ link: linkFor(m, ctx), project: 'p', date: '2026-12-04', by: 'Gary', why: 'w' }).slice(2))
    const matched = matchEntries(lines.map(parseEntry), reading(all), ctx)
    expect(matched.map((e) => e.matter)).toEqual(all.map((m) => ({ category: m.category, id: m.id })))
  })
})

describe('an entry against the reading', () => {
  const entries = () => readNoteText(text()).entries

  it('is outstanding where its link names a matter of the reading', () => {
    const [cache, , i14, , , , runbook] = matchEntries(entries(), reading([tangent, issue, runbookItem]), ctx)
    expect(cache).toMatchObject({ state: 'outstanding', matter: { category: 'tangents', id: tangent.id } })
    expect(i14).toMatchObject({ state: 'outstanding', matter: { category: 'issues', id: issue.id }, title: 'The importer drops a field' })
    expect(runbook).toMatchObject({ state: 'outstanding', matter: { category: 'runbooks', id: runbookItem.id } })
  })

  it('stays, marked gone, when its matter is no longer outstanding', () => {
    const out = matchEntries(entries(), reading([tangent, issue, runbookItem]), ctx)
    expect(out[1]).toMatchObject({ state: 'gone', title: 'A tangent since handled', project: 'example-tool' })
    expect(out[3]).toMatchObject({ state: 'gone', title: 'example-app#15' })
  })

  it('is not called gone where its category was not read in full', () => {
    const out = matchEntries(entries(), reading([tangent, issue], { notCurrent: ['issues'] }), ctx)
    expect(out[3].state).toBe('notCurrent')
    expect(out[1].state).toBe('gone')
  })

  it('shows a line written by hand as written, under its project', () => {
    const out = matchEntries(entries(), reading([tangent, issue]), ctx)
    expect(out[4]).toMatchObject({ state: 'asWritten', title: 'A reference page', project: 'handbook', why: 'read before the next release · and soon' })
    expect(out[5]).toMatchObject({ state: 'asWritten', title: 'Remember the session notes', project: null, link: null })
  })

  it('matches an entry written for a book whilst the books were counted under Plans', () => {
    const written = parseEntry('[[Near-term Plans/Alpha plan/00 - Alpha plan|Alpha plan]] · project: luxprax · added 2026-12-01 by Gary · why: soon')
    expect(matchEntries([written], reading([nearTermPlan]), ctx)[0]).toMatchObject({ state: 'outstanding', matter: { category: 'nearTermPlans', id: nearTermPlan.id } })
  })

  it('shows an entry for a file in the plans folder as written, which is no longer read', () => {
    const [e] = matchEntries([parseEntry('[A plan](<~/dev/plans/2026-11-29-x.md>) · why: soon')], reading([tangent]), ctx)
    expect(e.state).toBe('asWritten')
    expect(e.link).toMatchObject({ type: 'file', target: '~/dev/plans/2026-11-29-x.md' })
  })

  it('does not call a book gone where the Near-term Plans row was not read in full', () => {
    const written = parseEntry('[[Near-term Plans/Alpha plan/00 - Alpha plan|Alpha plan]]')
    expect(matchEntries([written], reading([], { notCurrent: ['nearTermPlans'] }), ctx)[0].state).toBe('notCurrent')
    expect(matchEntries([written], reading([]), ctx)[0].state).toBe('gone')
  })

  it('matches a runbook item by its text as well as its place', () => {
    const other = { ...runbookItem, id: `${runbookPath}:41`, what: 'Another item.', where: { ...runbookItem.where, find: 'Another item.' } }
    const out = matchEntries(entries(), reading([other]), ctx)
    expect(out[6].state).toBe('gone')
  })

  it('matches a bare Library name where one matter alone has it', () => {
    const [e] = matchEntries([parseEntry('[[A cache for the lookups]]')], reading([tangent]), ctx)
    expect(e.matter).toEqual({ category: 'tangents', id: tangent.id })
  })

  it('groups by project, alphabetically, with no project last', () => {
    const groups = groupByProject([{ project: 'b' }, { project: null }, { project: 'A' }, { project: 'b' }])
    expect(groups.map((g) => [g.project, g.entries.length])).toEqual([['A', 1], ['b', 2], [null, 1]])
  })
})

describe('writing changes only the lines it must', () => {
  it('adds a line after the last entry', () => {
    const before = text()
    const line = '- [[X]] · added 2026-12-04 by Gary · why: y'
    const after = addLine(before, line)
    const b = before.split('\n')
    const at = b.indexOf(b.find((l) => l.startsWith('- [Check the backup')))
    expect(after).toBe([...b.slice(0, at + 1), line, ...b.slice(at + 1)].join('\n'))
  })

  it('adds the first entry to an empty section, keeping a blank line before the next heading', () => {
    const empty = '# Spotlighted\n\nWords.\n\n## Spotlighted\n\n## Removed\n'
    expect(addLine(empty, '- a')).toBe('# Spotlighted\n\nWords.\n\n## Spotlighted\n\n- a\n\n## Removed\n')
  })

  it('moves a removed line to the head of Removed, dated and signed', () => {
    const before = text()
    const { entries } = readNoteText(before)
    const after = removeLine(before, entries[1].index, { date: '2026-12-04', by: 'Gary' })
    const b = before.split('\n')
    const moved = '- 2026-12-04 · [[A tangent since handled]] · project: example-tool · added 2026-11-30 by Gary · why: blocks the release · removed by Gary'
    const without = b.filter((_, i) => i !== entries[1].index)
    const first = without.findIndex((l) => l.startsWith('- 2026-11-28'))
    expect(after).toBe([...without.slice(0, first), moved, ...without.slice(first)].join('\n'))
  })

  it('moves the first removal under an empty Removed at the end of the note', () => {
    const note = '## Spotlighted\n\n- a\n\n## Removed\n'
    expect(removeLine(note, 2, { date: '2026-12-04', by: 'Gary' })).toBe('## Spotlighted\n\n\n## Removed\n\n- 2026-12-04 · a · removed by Gary\n')
  })

  describe('an entry that owns indented lines', () => {
    const note = [
      '## Spotlighted',
      '',
      '- [[A]] · added 2026-12-01 by Gary · why: first',
      '  continues on a line of its own',
      '  - a nested item',
      '',
      '    and its paragraph',
      '- [[B]] · added 2026-12-02 by Gary · why: second',
      '  - nested under the last entry',
      '',
      '## Removed',
      '',
      '- 2026-11-28 · [[Old]] · removed by Gary',
      '',
    ].join('\n')

    it('does not count a nested item or a continuation as an entry', () => {
      const { entries } = readNoteText(note)
      expect(entries.map((e) => [e.index, e.end])).toEqual([[2, 7], [7, 9]])
      expect(entries.map((e) => e.title)).toEqual(['A', 'B'])
    })

    it('moves the whole block when the entry is removed, and leaves nothing of it behind', () => {
      const after = removeLine(note, 2, { date: '2026-12-04', by: 'Gary' })
      expect(after).toBe([
        '## Spotlighted',
        '',
        '- [[B]] · added 2026-12-02 by Gary · why: second',
        '  - nested under the last entry',
        '',
        '## Removed',
        '',
        '- 2026-12-04 · [[A]] · added 2026-12-01 by Gary · why: first · removed by Gary',
        '  continues on a line of its own',
        '  - a nested item',
        '',
        '    and its paragraph',
        '- 2026-11-28 · [[Old]] · removed by Gary',
        '',
      ].join('\n'))
      expect(readNoteText(after).entries.map((e) => e.title)).toEqual(['B'])
    })

    it('adds after the last entry\'s block and never inside it', () => {
      const after = addLine(note, '- [[C]]')
      const lines = after.split('\n')
      expect(lines.slice(7, 11)).toEqual(['- [[B]] · added 2026-12-02 by Gary · why: second', '  - nested under the last entry', '- [[C]]', ''])
    })

    it('adds after a last entry whose indented lines are continuation only', () => {
      const lone = '## Spotlighted\n\n- a\n  more of a\n\n## Removed\n'
      expect(addLine(lone, '- b')).toBe('## Spotlighted\n\n- a\n  more of a\n- b\n\n## Removed\n')
    })

    it('still reads an item indented by less than the entry\'s text as the next entry', () => {
      const flat = '## Spotlighted\n\n- a\n - b\n   - c\n\n## Removed\n'
      expect(readNoteText(flat).entries.map((e) => e.text)).toEqual(['a', 'b'])
    })
  })

  it('keeps the note\'s line endings', () => {
    const crlf = '## Spotlighted\r\n\r\n- a\r\n\r\n## Removed\r\n'
    expect(addLine(crlf, '- b')).toBe('## Spotlighted\r\n\r\n- a\r\n- b\r\n\r\n## Removed\r\n')
  })
})

describe('the note as a file', () => {
  let dir, path

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'luxprax-spotlight-'))
    mkdirSync(join(dir, 'Luxprax'))
    path = notePath(dir)
    copyFileSync(fixture, path)
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const fctx = () => ({ library: dir, home })
  const inLib = (m) => {
    const p = m.where.path.replace(library, dir)
    return { ...m, id: p, where: { ...m.where, path: p } }
  }

  it('shows the list with its count, grouped by project', () => {
    const state = spotlightState(path, reading([inLib(tangent), issue]), fctx())
    expect(state.exists).toBe(true)
    expect(state.count).toBe(7)
    expect(state.groups.map((g) => g.project)).toEqual(['Development-Lab', 'example-app', 'example-tool', 'handbook', null])
    expect(state.conflicts).toEqual([])
    expect(state.version).toBe(versionOf(text()))
  })

  it('behaves well when the note does not exist, and never makes it', () => {
    rmSync(path)
    const state = spotlightState(path, reading([]), fctx())
    expect(state).toMatchObject({ exists: false, count: 0, groups: [] })
    expect(state.problems[0]).toMatch(/no Spotlighted note/)
    const r = addEntry(path, { matter: issue, project: null, why: 'w', by: 'Gary', date: '2026-12-04', version: 'x', ctx: fctx() })
    expect(r.ok).toBe(false)
    expect(existsSync(path)).toBe(false)
  })

  it('adds an entry for a matter, and refuses one already there', () => {
    const { version } = spotlightState(path, reading([inLib(tangent), proposal]), fctx())
    const p = inLib(proposal)
    const r = addEntry(path, { matter: { ...p, facts: { note: p.facts.note.replace(library, dir) } }, project: 'handbook', why: 'the next to decide', by: 'Gary', date: '2026-12-04', version, ctx: fctx() })
    expect(r).toEqual({ ok: true, message: null })
    expect(readFileSync(path, 'utf-8')).toContain('- [[Proposals/Better tangents/00 - Better tangents|Better tangents]] · project: handbook · added 2026-12-04 by Gary · why: the next to decide\n')
    const again = spotlightState(path, reading([]), fctx())
    const twice = addEntry(path, { matter: inLib(tangent), project: null, why: 'w', by: 'Gary', date: '2026-12-04', version: again.version, ctx: fctx() })
    expect(twice.ok).toBe(false)
    expect(twice.message).toMatch(/already spotlighted/)
  })

  it('refuses a write when the note changed since it was read', () => {
    const { version } = spotlightState(path, reading([]), fctx())
    const changed = text() + '- [[Written meanwhile]]\n'
    writeFileSync(path, changed)
    const r = removeEntry(path, { index: 10, by: 'Gary', date: '2026-12-04', version })
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/changed since it was read/)
    expect(readFileSync(path, 'utf-8')).toBe(changed)
  })

  it('removes an entry to Removed', () => {
    const state = spotlightState(path, reading([]), fctx())
    const handled = state.groups.flatMap((g) => g.entries).find((e) => e.title === 'A tangent since handled')
    expect(removeEntry(path, { index: handled.index, by: 'Gary', date: '2026-12-04', version: state.version }).ok).toBe(true)
    const after = spotlightState(path, reading([]), fctx())
    expect(after.count).toBe(6)
    expect(readFileSync(path, 'utf-8')).toContain('## Removed\n\n- 2026-12-04 · [[A tangent since handled]]')
  })

  it('replaces the note whole through a hidden file, leaving none behind', () => {
    const { version, groups } = spotlightState(path, reading([]), fctx())
    const before = statSync(path).ino
    expect(removeEntry(path, { index: groups[0].entries[0].index, by: 'Gary', date: '2026-12-04', version }).ok).toBe(true)
    expect(statSync(path).ino).not.toBe(before)
    expect(readdirSync(join(dir, 'Luxprax'))).toEqual(['Spotlighted.md'])
  })

  it('leaves no hidden file when the note changes at the last moment', () => {
    const { version } = spotlightState(path, reading([]), fctx())
    writeFileSync(path, text() + 'a line\n')
    expect(addEntry(path, { matter: issue, project: null, why: 'w', by: 'Gary', date: '2026-12-04', version, ctx: fctx() }).ok).toBe(false)
    expect(readdirSync(join(dir, 'Luxprax'))).toEqual(['Spotlighted.md'])
  })

  it('refuses to write a note whose bytes are not plain UTF-8, and leaves it as it was', () => {
    const bytes = Buffer.concat([Buffer.from(text().replace('Remember the session notes', 'Remember the session ')), Buffer.from([0xff]), Buffer.from('notes')])
    writeFileSync(path, bytes)
    const { version, groups } = spotlightState(path, reading([]), fctx())
    const added = addEntry(path, { matter: issue, project: null, why: 'w', by: 'Gary', date: '2026-12-04', version, ctx: fctx() })
    expect(added).toEqual({ ok: false, message: NOT_UTF8 })
    const removed = removeEntry(path, { index: groups[0].entries[0].index, by: 'Gary', date: '2026-12-04', version })
    expect(removed).toEqual({ ok: false, message: NOT_UTF8 })
    expect(readFileSync(path).equals(bytes)).toBe(true)
  })

  it('refuses to write a note that is a symbolic link, leaving link and target as they were', () => {
    const target = join(dir, 'Luxprax', 'elsewhere.md')
    renameSync(path, target)
    symlinkSync(target, path)
    const { version, groups } = spotlightState(path, reading([]), fctx())
    const r = removeEntry(path, { index: groups[0].entries[0].index, by: 'Gary', date: '2026-12-04', version })
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/symbolic link/)
    expect(lstatSync(path).isSymbolicLink()).toBe(true)
    expect(readFileSync(target, 'utf-8')).toBe(text())
    expect(readdirSync(join(dir, 'Luxprax')).sort()).toEqual(['Spotlighted.md', 'elsewhere.md'])
  })

  it('says so when Syncthing leaves a conflict copy, and writes to neither', () => {
    const copy = 'Spotlighted.sync-conflict-20261204-101010-ABCDEFG.md'
    copyFileSync(fixture, join(dir, 'Luxprax', copy))
    const state = spotlightState(path, reading([]), fctx())
    expect(state.conflicts).toEqual([copy])
    expect(state.problems.join(' ')).toMatch(/conflict copy/)
    expect(state.count).toBe(7)
    const r = removeEntry(path, { index: state.groups[0].entries[0].index, by: 'Gary', date: '2026-12-04', version: state.version })
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/conflict copy/)
    expect(readFileSync(path, 'utf-8')).toBe(text())
  })

  it('finds an entry by its line, for opening', () => {
    const e = entryAt(path, readNoteText(text()).entries[2].index, reading([issue]), fctx(), versionOf(text()))
    expect(e).toMatchObject({ state: 'outstanding', matter: { category: 'issues', id: issue.id } })
  })
})

describe('opening an entry and naming the person', () => {
  it('opens an unmatched link by its kind', () => {
    expect(placeOfLink(headLink('[a](https://example.org/x)').link, ctx)).toEqual({ address: 'https://example.org/x' })
    expect(placeOfLink(headLink('[a](file:///etc/passwd)').link, ctx).message).toMatch(/only web and Claude/)
    expect(placeOfLink(headLink('[a](</Applications/Some.app>)').link, ctx).message).toMatch(/only Markdown notes/)
    expect(placeOfLink(headLink('[[Tangents/Gone]]').link, ctx)).toEqual({ matter: { category: 'tangents', where: { kind: 'file', path: `${library}/Tangents/Gone.md` } } })
    expect(placeOfLink(headLink('[[../../elsewhere/x]]').link, ctx).message).toMatch(/only notes in the Library/)
    expect(placeOfLink(headLink('[[Tangents/../../x]]').link, ctx).message).toMatch(/only notes in the Library/)
    expect(placeOfLink(headLink('[[Tangents/..hidden/x]]').link, ctx)).toEqual({ matter: { category: 'tangents', where: { kind: 'file', path: `${library}/Tangents/..hidden/x.md` } } })
    expect(placeOfLink(headLink('[Check it.](<~/r/runbook.md#Open items>)').link, ctx).matter).toEqual({
      category: 'runbooks', where: { kind: 'file', path: `${home}/r/runbook.md`, heading: 'Open items', find: 'Check it.' },
    })
  })

  it('opens a file link on GitHub where its clone is not on this computer', () => {
    const none = { ...ctx, exists: () => false }
    const some = { ...ctx, exists: () => true }
    const idea = '[An idea, (draft) 2](<~/dev/github/ParkviewLab/handbook/handbook-main/docs/in-flight_ideas.md#An idea, (draft) 2>)'
    expect(placeOfLink(headLink(idea).link, none)).toEqual({ address: 'https://github.com/ParkviewLab/handbook/blob/main/docs/in-flight_ideas.md#an-idea-draft-2' })
    expect(placeOfLink(headLink(idea).link, some).matter).toMatchObject({ category: 'inflight', where: { path: `${home}/dev/github/ParkviewLab/handbook/handbook-main/docs/in-flight_ideas.md` } })
    const item = '[Check it.](<~/dev/github/garycoding/Development-Lab/Development-Lab-main/docs/workstations.md#Open items>)'
    expect(placeOfLink(headLink(item).link, none)).toEqual({ address: 'https://github.com/garycoding/Development-Lab/blob/main/docs/workstations.md#open-items' })
    // A path outside the lab's layout keeps the old way: the folder opened and the file named as missing.
    expect(placeOfLink(headLink('[Check it.](<~/r/runbook.md#Open items>)').link, none).matter).toMatchObject({ category: 'runbooks' })
  })

  it('finds GitHub\'s page only for a clone in the lab\'s layout', () => {
    expect(githubPageOf(`${home}/dev/github/acct/repo/repo-develop/docs/a b.md`, home)).toBe('https://github.com/acct/repo/blob/develop/docs/a%20b.md')
    expect(githubPageOf(`${home}/dev/github/acct/repo/other-main/docs/a.md`, home)).toBeNull()
    expect(githubPageOf(`${home}/dev/github/acct/repo/repo-main`, home)).toBeNull()
    expect(githubPageOf(`${home}/notes/a.md`, home)).toBeNull()
    expect(githubPageOf('/elsewhere/github/acct/repo/repo-main/a.md', home)).toBeNull()
  })

  it('takes the first word of the full name, or the account name, with a capital', () => {
    expect(personName({ platform: 'darwin', user: 'gary', run: () => 'Gary Frattarola\n' })).toBe('Gary')
    expect(personName({ platform: 'linux', user: 'gary', run: () => 'gary:x:1000:1000:Gary Frattarola,,,:/home/gary:/bin/bash\n' })).toBe('Gary')
    expect(personName({ platform: 'darwin', user: 'gary', run: () => 'gary\n' })).toBe('Gary')
    expect(personName({ platform: 'linux', user: 'gary', run: () => 'gary:x:1000:1000::/home/gary:/bin/bash\n' })).toBe('Gary')
    expect(personName({ platform: 'darwin', user: 'gary', run: () => { throw new Error('no') } })).toBe('Gary')
  })
})

describe('the window\'s way to the note', () => {
  it('gets, adds by category and id, and removes, against the Library of the settings', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'luxprax-spotlight-ipc-'))
    try {
      mkdirSync(join(dir, 'Luxprax'))
      copyFileSync(fixture, notePath(dir))
      const handlers = new Map()
      const latest = reading([issue])
      registerSpotlight({
        ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
        settings: () => ({ library: dir }),
        latest: () => latest,
        home,
        openById: async (category, id) => ({ opened: true, message: `${category} ${id}` }),
        openMatter: async () => ({ opened: true, message: null }),
        openExternal: async () => {},
        who: () => 'Gary',
        today: () => '2026-12-04',
      })
      const call = (name, ...args) => handlers.get(name)({}, ...args)
      const first = await call('spotlight:get')
      expect(first.count).toBe(7)
      const missing = await call('spotlight:add', 'issues', 'ExampleOrg/example-app#99', null, 'w', first.version)
      expect(missing).toEqual({ ok: false, message: 'This matter is no longer in the reading.' })
      const twice = await call('spotlight:add', 'issues', issue.id, 'example-app', 'w', first.version)
      expect(twice.message).toMatch(/already spotlighted/)
      const i14 = first.groups.flatMap((g) => g.entries).find((e) => e.matter?.id === issue.id)
      expect(await call('spotlight:open', i14.index, first.version)).toEqual({ opened: true, message: `issues ${issue.id}` })
      // The note changes on disk, as by Syncthing: an open for the version shown is refused.
      const refreshed = readFileSync(notePath(dir), 'utf-8')
      writeFileSync(notePath(dir), refreshed.replace(/^- \[\[Tangents\/Discovered Tangents\/A cache.*\n/m, ''))
      const stale = await call('spotlight:open', i14.index, first.version)
      expect(stale).toEqual({ opened: false, message: CHANGED_NOT_OPENED })
      writeFileSync(notePath(dir), refreshed)
      expect((await call('spotlight:remove', i14.index, first.version)).ok).toBe(true)
      const second = await call('spotlight:get')
      expect(second.count).toBe(6)
      const added = await call('spotlight:add', 'issues', issue.id, 'example-app', 'blocks the importer', second.version)
      expect(added.ok).toBe(true)
      expect(readFileSync(notePath(dir), 'utf-8')).toContain('- [example-app#14](https://github.com/ExampleOrg/example-app/issues/14) · project: example-app · added 2026-12-04 by Gary · why: blocks the importer\n')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
