// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterDismiss, createSearching, isFindKey, markedRow, noMatchLine, notReadLine, reasonLine, searchable, searchFolders, searchHeading } from '../src/renderer/src/searching.js'
import { search } from '../src/main/search.js'
import { forWindow, handleSearch } from '../src/main/search-ipc.js'

const read = (file) => readFileSync(join(__dirname, '..', file), 'utf-8')
const main = read('src/renderer/src/main.js')

const m = (what, raised = null) => ({ id: what, what, search: { provenance: [], body: 'text', raised } })
let reading = {
  rows: [
    { id: 'tangents', reading: { matters: [m('Luxprax reads plans', '2026-12-03'), m('Lux in the bar')] } },
    { id: 'issues', reading: { matters: [m('Luxprax fails at start')] } },
  ],
}

/** The search as the window has it, over the reading above, as the main process answers. */
function searchingOver() {
  const box = { value: '' }
  const asked = []
  let changes = 0
  const typed = []
  const s = createSearching({
    box,
    run: async (q) => (asked.push(q), forWindow(search(reading.rows, q))),
    onChange: (t) => (changes++, typed.push(!!t)),
  })
  const type = async (text) => {
    box.value = text
    await s.input()
  }
  return { s, box, asked, type, typed, changes: () => changes }
}

describe('the search box', () => {
  it('searches from the second character, and shows nothing as a search below it', async () => {
    const { s, asked, type } = searchingOver()
    expect(searchable('l')).toBe(false)
    expect(searchable(' l ')).toBe(false)
    await type('l')
    expect(asked).toEqual([])
    expect(s.shown()).toBeNull()
    await type('lu')
    expect(asked).toEqual(['lu'])
    expect(s.shown().total).toBe(3)
    await type('l')
    expect(s.shown()).toBeNull()
  })

  it('shows no answer for a string no longer in the box', async () => {
    const box = { value: '' }
    const answers = []
    const s = createSearching({ box, run: (q) => new Promise((resolve) => answers.push(() => resolve(forWindow(search(reading.rows, q))))), onChange: () => {} })
    box.value = 'lu'
    const first = s.input()
    box.value = 'luxp'
    const second = s.input()
    answers[1]()
    await second
    answers[0]()
    await first
    expect(s.shown().query).toBe('luxp')
    box.value = 'lux'
    const third = s.input()
    s.clear()
    answers[2]()
    await third
    expect(s.shown()).toBeNull()
  })

  it('puts the cursor in the box with Command-F on macOS and Control-F on Ubuntu', () => {
    expect(isFindKey({ key: 'f', metaKey: true }, true)).toBe(true)
    expect(isFindKey({ key: 'f', ctrlKey: true }, false)).toBe(true)
    expect(isFindKey({ key: 'F', ctrlKey: true }, false)).toBe(true)
    expect(isFindKey({ key: 'f', ctrlKey: true }, true)).toBe(false)
    expect(isFindKey({ key: 'f', metaKey: true }, false)).toBe(false)
    expect(isFindKey({ key: 'f', metaKey: true, shiftKey: true }, true)).toBe(false)
    expect(isFindKey({ key: 'g', metaKey: true }, true)).toBe(false)
    expect(main).toMatch(/document\.addEventListener\('keydown', \(e\) => \{\n {2}if \(!isFindKey\(e, mac\)\) return\n {2}e\.preventDefault\(\)\n {2}searchBox\.focus\(\)/)
  })

  it('sits in the bar before the report\'s date and the three icon controls, with a glass, "Search" and a cross hidden at first', () => {
    const html = read('src/renderer/index.html')
    const at = (s) => html.indexOf(s)
    expect(at('class="search"')).toBeGreaterThan(at('class="bar-space"'))
    for (const after of ['id="last-report"', 'id="check-control"', 'id="dashboard-control"', 'id="settings-control"']) expect(at('class="search"')).toBeLessThan(at(after))
    expect(html).toMatch(/<svg class="icon glass"/)
    expect(html).toMatch(/<input type="text" id="search-box"[^>]*placeholder="Search"/)
    expect(html).toMatch(/<button type="button" id="search-clear"[^>]*hidden>/)
    expect(main).toContain("$('search-clear').hidden = !searchBox.value")
  })
})

describe('the answer in the right column', () => {
  it('is headed with the string and the total, its kinds closed at first with their counts', async () => {
    const { s, type } = searchingOver()
    await type('lux')
    expect(searchHeading(s.shown())).toBe('Search: lux')
    expect(s.shown().total).toBe(3)
    expect(searchFolders(s.shown(), s.isOpen).map(({ id, label, count, open }) => ({ id, label, count, open }))).toEqual([
      { id: 'tangents', label: 'Tangents', count: 2, open: false },
      { id: 'issues', label: 'GitHub issues', count: 1, open: false },
    ])
  })

  it('keeps a kind opened as the string narrows, and over a new reading', async () => {
    const { s, type, asked } = searchingOver()
    await type('lu')
    s.toggle('tangents')
    await type('luxp')
    const folders = () => Object.fromEntries(searchFolders(s.shown(), s.isOpen).map((f) => [f.id, f.open]))
    expect(folders()).toEqual({ tangents: true, issues: false })
    reading = { rows: [{ id: 'tangents', reading: { matters: [m('Luxprax reads plans', '2026-12-03'), m('Luxprax gains a search')] } }, ...reading.rows.slice(1)] }
    await s.refresh()
    expect(asked.at(-1)).toBe('luxp')
    expect(searchFolders(s.shown(), s.isOpen)[0]).toMatchObject({ id: 'tangents', count: 2, open: true })
    s.toggle('tangents')
    expect(folders().tangents).toBe(false)
  })

  it('says that nothing has been read yet where it was asked for before the first reading, and otherwise that nothing matches', async () => {
    const handlers = new Map()
    handleSearch({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, latest: () => null })
    const box = { value: 'lux' }
    const s = createSearching({ box, run: async (q) => handlers.get('search:run')({}, q), onChange: () => {} })
    await s.input()
    expect(s.shown()).toMatchObject({ query: 'lux', total: 0, groups: [] })
    expect(noMatchLine(s.shown())).toBe('nothing has been read yet')
    expect(noMatchLine(forWindow(search(reading.rows, 'nowhere')))).toBe('nothing matches')
    expect(noMatchLine(forWindow(search(reading.rows, 'lux')))).toBeNull()
    const render = /function renderSearch\(right, answer\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(render).toMatch(/const none = noMatchLine\(answer\)\n\s*if \(none\) body\.append\(el\('p', 'none-yet small', none\)\)/)
    // Before the first reading the window has no reading of its own, and still shows such an answer.
    expect(main).toContain('return shown && (view.reading || shown.read === false) ? shown : null')
  })

  it('names under the heading the kinds never read, once the first reading has arrived', () => {
    const rows = [
      { id: 'tangents', label: 'Tangents', reading: { matters: [m('Lux in the bar')] } },
      { id: 'issues', label: 'Issues', reading: null },
      { id: 'pullRequests', label: 'Pull requests', reading: null },
      // Read before, and not read this time: its last reading was searched.
      { id: 'proposals', label: 'Proposals and ideas', reading: { matters: [] }, notCurrent: true, error: 'not found' },
    ]
    expect(notReadLine(rows)).toBe('not yet read: Issues, Pull requests')
    expect(notReadLine(rows.filter((r) => r.reading))).toBeNull()
    // Said whether or not anything matches.
    expect(noMatchLine(forWindow(search(rows, 'nowhere')))).toBe('nothing matches')
    const render = /function renderSearch\(right, answer\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(render).toMatch(/const body = el\('div', 'right-body'\)\n(\s*\/\/[^\n]*\n)*\s*const unread = view\.reading && notReadLine\(view\.reading\.rows\)\n\s*if \(unread\) body\.append\(el\('p', 'none-yet small', unread\)\)\n\s*const none = noMatchLine\(answer\)/)
  })

  it('says beneath each match why it matched and the day it was raised', () => {
    expect(reasonLine({ matter: { search: { raised: '2026-12-03' } }, reason: { says: 'target: luxprax' } })).toBe('target: luxprax  ·  raised 3 Dec')
    expect(reasonLine({ matter: { search: { raised: null } }, reason: { says: 'in the title' } })).toBe('in the title')
    expect(reasonLine({ matter: {}, reason: { says: 'in the title' } })).toBe('in the title')
  })

  it('draws each match as the opened row draws a matter, in a tree of the in-flight ideas\' form', () => {
    expect(main).toMatch(/const item = matterItem\(match\.matter, row\)\n\s*item\.append\(el\('p', 'search-reason', reasonLine\(match\)\)\)/)
    expect(main).toContain('body.append(...folderItems(folder.id, folder.label, folder.count, folder.open, () => searching.toggle(folder.id), items))')
    expect(main).toMatch(/function repositoryItems[\s\S]*?return folderItems\(/)
  })

  it('scrolls within the column, the heading above and the foot "← Spotlighted" below', () => {
    const render = /function renderSearch\(right, answer\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(render).toContain("el('div', 'right-body')")
    expect(render).toContain('right.append(heading(searchHeading(answer)')
    expect(render).toContain('right.append(body, foot())')
    const foot = /function foot\(\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(foot).toContain("el('button', 'foot-link', '← Spotlighted')")
    expect(foot).toContain("el('span', 'heading-figure display', spotlightCount())")
    expect(foot).toContain("back.addEventListener('click', () => open(null))")
    expect(main).toMatch(/function renderOpened[\s\S]*?right\.append\(body, foot\(\)\)/)
  })
})

describe('dismissing the search', () => {
  it('empties the box and shows no search', async () => {
    const { s, box, type } = searchingOver()
    await type('lux')
    s.toggle('issues')
    s.clear()
    expect(box.value).toBe('')
    expect(s.shown()).toBeNull()
    await type('lux')
    expect(s.isOpen('issues')).toBe(false)
  })

  it('by "← Spotlighted" and by choosing a row, each of which opens by open(), which empties the box', () => {
    expect(main).toMatch(/function open\(id\) \{\n\s*\/\/[^\n]*\n\s*clearSearch\(\)/)
    expect(main).toMatch(/function clearSearch\(\) \{\n\s*searching\.clear\(\)/)
    expect(main).toContain("item.addEventListener('click', () => open(row.id))")
    expect(main).toContain("back.addEventListener('click', () => open(null))")
  })

  it('by the cross and by Escape in the box, each of which empties the box by dismissSearch()', () => {
    expect(main).toMatch(/function dismissSearch\(\) \{\n\s*clearSearch\(\)/)
    expect(main).toMatch(/\$\('search-clear'\)\.addEventListener\('click', \(\) => \{\n\s*dismissSearch\(\)/)
    expect(main).toMatch(/searchBox\.addEventListener\('keydown', \(e\) => \{\n\s*if \(e\.key === 'Escape' && searchBox\.value\) \{\n\s*e\.preventDefault\(\)\n\s*dismissSearch\(\)/)
  })

  it('closes the settings when typing in the box shows a search, and never when a new reading makes it again', async () => {
    const { s, type, typed } = searchingOver()
    await type('l')
    await type('lux')
    expect(typed).toEqual([true])
    await s.refresh()
    expect(typed).toEqual([true, false])
    s.toggle('issues')
    expect(typed).toEqual([true, false, false])
    await type('l')
    expect(typed).toEqual([true, false, false, true])
    expect(main).toMatch(/onChange: \(typed\) => \{\n(\s*\/\/[^\n]*\n)*\s*if \(typed && searching\.shown\(\) && view\.settings\) showSettings\(false\)/)
    expect(main).not.toMatch(/if \(searching\.shown\(\) && view\.settings\)/)
  })

  it('leaves "← Spotlighted" going to Spotlighted and a row of Everything opening that row', () => {
    const dismiss = /function dismissSearch\(\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(dismiss).not.toContain('open(')
    expect(main).toMatch(/function open\(id\) \{\n\s*\/\/[^\n]*\n\s*clearSearch\(\)\n\s*if \(id !== view\.opened\) \{\n\s*view\.showRest = false\n\s*view\.openRepositories = new Set\(\)\n\s*\}\n\s*view\.opened = id\n\s*render\(\)/)
  })

  it('is made again over each new reading whilst it is shown', () => {
    expect(main).toMatch(/api\.onReading\(\(reading\) => \{[\s\S]*?searching\.refresh\(\)\n\}\)/)
  })
})

// The owner's ruling of 10 December 2026: a row opened, then a search typed, then the search cleared by the cross or Escape.
describe('a search over an opened row', () => {
  const drawn = [{ id: 'tangents' }, { id: 'inflight' }, { id: 'issues' }]

  it('hides the opened row\'s mark and the pointer whilst the search is shown, and shows them again when it is not', async () => {
    expect(markedRow('tangents', true)).toBeNull()
    expect(markedRow('tangents', false)).toBe('tangents')
    expect(markedRow(null, false)).toBeNull()
    // Typing back below two characters shows no search, and so the mark again.
    const { s, type } = searchingOver()
    await type('lux')
    expect(markedRow('tangents', !!s.shown())).toBeNull()
    await type('l')
    expect(markedRow('tangents', !!s.shown())).toBe('tangents')
    // The window asks the same of the search as the right column does, in drawing the rows and in placing the pointer.
    expect(main).toMatch(/function searchAnswer\(\) \{\n\s*const shown = searching\.shown\(\)\n\s*return shown && \(view\.reading \|\| shown\.read === false\) \? shown : null/)
    expect(main).toMatch(/function renderRight\(\) \{[\s\S]*?const answer = searchAnswer\(\)/)
    const renderRows = /function renderRows\(\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(renderRows).toContain('const marked = markedRow(view.opened, !!searchAnswer())')
    expect(renderRows).toContain("row-grid${row.id === marked ? ' opened' : ''}")
    const pointer = /function placePointer\(\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(pointer).toContain('const marked = markedRow(view.opened, !!searchAnswer())')
    expect(pointer).toMatch(/const row = marked && \$\('rows'\)\.querySelector\(`\[data-id="\$\{marked\}"\]`\)\n\s*if \(!row\) \{\n\s*pointer\.hidden = true/)
  })

  it('brings back by the cross and Escape the row that was open, as it was, or Spotlighted where none was', () => {
    expect(afterDismiss('tangents', drawn)).toBe('tangents')
    expect(afterDismiss('inflight', drawn)).toBe('inflight')
    expect(afterDismiss(null, drawn)).toBeNull()
    const dismiss = /function dismissSearch\(\) \{[\s\S]*?\n\}/.exec(main)[0]
    expect(dismiss).toMatch(/clearSearch\(\)\n\s*const opened = afterDismiss\(view\.opened, rows\(\)\)/)
    // The row's own state (its repositories opened, its matters not due shown) is kept where the row comes back.
    expect(dismiss).toMatch(/if \(opened !== view\.opened\) \{\n\s*view\.showRest = false\n\s*view\.openRepositories = new Set\(\)\n\s*\}\n\s*view\.opened = opened\n\s*render\(\)/)
    // The search keeps none of the row's state, and clearing it changes none.
    const searchingSource = read('src/renderer/src/searching.js')
    expect(searchingSource).not.toMatch(/openRepositories|showRest|view\./)
  })

  it('goes to Spotlighted where the row that was open has gone from the reading', () => {
    expect(afterDismiss('runbooks', drawn)).toBeNull()
    expect(afterDismiss('tangents', [])).toBeNull()
  })
})
