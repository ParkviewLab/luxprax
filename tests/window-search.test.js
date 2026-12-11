// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSearching, isFindKey, noMatchLine, reasonLine, searchable, searchFolders, searchHeading } from '../src/renderer/src/searching.js'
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
      { id: 'issues', label: 'Issues', count: 1, open: false },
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
    expect(main).toContain('const answer = shown && (view.reading || shown.read === false) ? shown : null')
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

  it('by the cross and by Escape in the box, which return the column to Spotlighted', () => {
    expect(main).toMatch(/function dismissSearch\(\) \{\n\s*if \(searching\.shown\(\)\) open\(null\)\n\s*else clearSearch\(\)/)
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

  it('is made again over each new reading whilst it is shown', () => {
    expect(main).toMatch(/api\.onReading\(\(reading\) => \{[\s\S]*?searching\.refresh\(\)\n\}\)/)
  })
})
