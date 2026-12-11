// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The window (design section 4): the bar, Everything with its nine rows, and
// at the right either Spotlighted or the opened row's matters. It only shows;
// the readings come from the main process through the preload. A matter's
// title opens it in its right place, by the main process. A tangent, a
// proposal or a plan shows its own state and takes a due date (due.js), which
// the main process writes; no matter is answered or otherwise changed here,
// each kind's own home having its own way of changing a matter's state. The Spotlighted list and the control to spotlight a matter
// are spotlight.js's; they write to the Library's note through the main
// process. The settings (settings.js) take the place of the two columns
// whilst open. The bar's control "Dashboard" shows the Dashboard's window, by
// the main process, and is disabled whilst no address is set for it. The
// control "Run the check now" starts the weekly check, by the main process,
// which tells the window the run's state (check.js says what is shown of
// it); the bar's date of the newest report opens that report. The bar's
// search box (searching.js) shows its answer in the right column, as a tree
// by kind, until it is dismissed: by "← Spotlighted", by choosing a row, by
// its cross, or by Escape in the box, each of which empties the box. Whilst it
// is shown, the opened row's mark and pointer are hidden; the cross and Escape
// bring back the row that was open, as it was, or Spotlighted.

import { CATEGORIES } from '../../main/readers/matter.js'
import {
  dueCell,
  outstandingCell,
  rowNotes,
  totalCell,
  openedMatters,
  openedHeadingCell,
  ideasByRepository,
  factLine,
  projectOf,
  stateText,
  whyText,
  whereText,
} from './format.js'
import { dueControl } from './due.js'
import { createSettingsView } from './settings.js'
import { dashboardControl } from './settings-format.js'
import { showVersion } from './version.js'
import { checkControl, lastReportCell } from './check.js'
import { initSpotlight, refreshSpotlight, spotlightBody, spotlightControl, spotlightCount } from './spotlight.js'
import { afterDismiss, createSearching, isFindKey, markedRow, noMatchLine, notReadLine, reasonLine, searchFolders, searchHeading } from './searching.js'

const api = window.luxprax
const $ = (id) => document.getElementById(id)

const view = {
  reading: null, // { rows, totalDue, today, home } from the main process
  opened: null, // the id of the opened category, or null for Spotlighted
  showRest: false, // the opened row's matters not due or undated are shown
  openRepositories: new Set(), // the in-flight ideas' repositories opened, by key; all closed when the row is opened
  settings: false, // the settings are shown in place of the two columns
  check: null, // the last state of the run of the check, as the main process told it
}

/** An element with its classes and its text; text is never parsed as HTML. */
function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}

/** The rows to draw: the reading's, or the nine categories not yet read. */
function rows() {
  if (view.reading) return view.reading.rows
  return CATEGORIES.map((c) => ({ ...c, reading: null, due: null, outstanding: null, notCurrent: false, error: null }))
}

function renderTotal() {
  const total = $('total')
  if (!view.reading) {
    total.textContent = ''
    total.className = 'total block display'
    return
  }
  const cell = totalCell(view.reading.totalDue, view.reading.rows)
  total.textContent = cell.text
  total.className = `total block display${cell.marked ? ' marked' : ''}`
}

function renderRows() {
  const list = $('rows')
  list.replaceChildren()
  const marked = markedRow(view.opened, !!searchAnswer())
  for (const row of rows()) {
    const item = el('div', `row row-grid${row.id === marked ? ' opened' : ''}`)
    item.setAttribute('role', 'listitem')
    item.tabIndex = 0
    item.dataset.id = row.id
    const label = el('span', 'row-label')
    label.append(el('span', 'row-name display', row.label))
    const notes = rowNotes(row)
    for (const note of notes) label.append(el('span', 'small', note))
    const said = [row.error && `Not read: ${row.error}`, notes.length && `${row.label}: ${notes.join(', ')}`].filter(Boolean)
    if (said.length) item.title = said.join('\n')
    const due = dueCell(row)
    const dueWrap = el('span', 'due-cell')
    dueWrap.append(el('span', `figure${due.marked ? ' marked' : ''}${due.muted ? ' muted' : ''}`, due.text))
    const out = outstandingCell(row)
    item.append(label, dueWrap, el('span', `figure${out.muted ? ' muted' : ''}`, out.text))
    item.addEventListener('click', () => open(row.id))
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        open(row.id)
      }
    })
    list.append(item)
  }
  placePointer()
}

/** The pointer on the rule between the columns, level with the opened row; hidden whilst a search is shown. */
function placePointer() {
  const pointer = $('pointer')
  const marked = markedRow(view.opened, !!searchAnswer())
  const row = marked && $('rows').querySelector(`[data-id="${marked}"]`)
  if (!row) {
    pointer.hidden = true
    return
  }
  const divider = pointer.parentElement.getBoundingClientRect()
  const box = row.getBoundingClientRect()
  pointer.hidden = false
  pointer.style.top = `${box.top - divider.top + box.height / 2 - pointer.offsetHeight / 2}px`
}

function heading(name, figure) {
  const head = el('div', 'heading')
  // A name too long for the column is cut short and given in full on pointing.
  const label = el('span', 'heading-name display', name)
  label.title = name
  head.append(label)
  if (figure) head.append(figure)
  return head
}

function renderSpotlighted(right) {
  right.append(heading('Spotlighted', el('span', 'heading-figure display', spotlightCount())), spotlightBody())
}

function factPair(label, value) {
  const pair = el('div', 'fact-pair')
  pair.append(el('span', 'small', label), el('span', 'value', value))
  return pair
}

/** One matter, with its facts, the control to set its due date where it takes one, and the control to spotlight it. */
function matterItem(m, row) {
  const { today, home } = view.reading
  const item = el('article', 'matter')
  // The title opens the matter in its right place (design section 8).
  const title = el('button', 'title title-open', m.what)
  title.type = 'button'
  title.title = `${m.what}\nOpen it`
  const said = el('p', 'problem')
  said.hidden = true
  title.addEventListener('click', async () => {
    const result = await api.openMatter(row.id, m.id)
    said.textContent = result?.message ?? ''
    said.hidden = !result?.message
  })
  item.append(title, said)
  const facts = el('div', 'facts')
  const project = projectOf(m)
  if (project) facts.append(el('span', 'project block display', project))
  // Where the state is given on a line of its own, the fact line does not repeat it.
  const line = factLine(m, today, row.canBeDue ? ['status'] : [])
  if (line) {
    const span = el('span', null, line)
    span.title = line
    facts.append(span)
  }
  if (facts.childElementCount) item.append(facts)
  if (row.canBeDue) {
    item.append(factPair('State', stateText(m)), factPair('Waits because', whyText(m.why)))
  } else {
    const where = whereText(m.where, home)
    if (where) item.append(factPair('Where', where))
  }
  if (row.canBeDue) {
    const actions = el('div', 'matter-actions')
    actions.append(dueControl(m, row, api), spotlightControl(m, row))
    item.append(actions)
  } else {
    item.append(spotlightControl(m, row))
  }
  return item
}

/**
 * A folder of a tree: its line, a control that opens and closes it, and
 * beneath the line, whilst it is open, the items it holds.
 * @param {string} key       the folder's key, by which it keeps the keyboard across a redraw
 * @param {string} name
 * @param {number} count
 * @param {boolean} opened
 * @param {() => void} toggle  opens or closes it
 * @param {() => Node[]} items  what it holds, drawn only whilst it is open
 */
function folderItems(key, name, count, opened, toggle, items) {
  const line = el('button', 'repo-line')
  line.type = 'button'
  line.dataset.repo = key ?? ''
  line.setAttribute('aria-expanded', String(opened))
  line.title = name
  line.append(el('span', 'chevron'), el('span', 'repo-name display', name), el('span', 'figure', String(count)))
  line.addEventListener('click', toggle)
  if (!opened) return [line]
  const held = el('div', 'repo-ideas')
  held.setAttribute('role', 'group')
  held.setAttribute('aria-label', name)
  held.append(...items())
  return [line, held]
}

/**
 * A repository of the in-flight ideas (design section 4, amended 6 December
 * 2026): a folder whose ideas are each drawn as a matter of the row is.
 */
function repositoryItems(group, row) {
  const toggle = () => {
    if (view.openRepositories.has(group.key)) view.openRepositories.delete(group.key)
    else view.openRepositories.add(group.key)
    renderRight()
  }
  return folderItems(group.key, group.name, group.count, view.openRepositories.has(group.key), toggle, () => group.matters.map((m) => matterItem(m, row)))
}

function renderOpened(right, row) {
  const cell = openedHeadingCell(row)
  right.append(heading(row.label, el('span', `total opened-figure block display${cell.marked ? ' marked' : ''}`, cell.text)))
  const body = el('div', 'right-body')
  const problems = [row.error && `Not read: ${row.error}`, ...(row.reading?.problems ?? [])].filter(Boolean)
  if (row.notCurrent && !problems.length) problems.push('Not current: part of this could not be read.')
  for (const p of problems) body.append(el('p', 'problem', p))
  if (!row.reading) {
    if (!row.error) body.append(el('p', 'none-yet small', 'not read yet'))
  } else {
    const { due, rest } = openedMatters(row, view.reading.today)
    for (const m of due) body.append(matterItem(m, row))
    if (row.canBeDue) {
      if (rest.length) {
        const line = el('div', 'count-line')
        line.append(el('span', 'display', `${rest.length} not due or undated`))
        const toggle = el('button', 'control small-control', view.showRest ? 'Hide them' : 'Show them')
        toggle.type = 'button'
        toggle.addEventListener('click', () => {
          view.showRest = !view.showRest
          render()
        })
        line.append(toggle)
        body.append(line)
        if (view.showRest) for (const m of rest) body.append(matterItem(m, row))
      }
    } else if (row.id === 'inflight') {
      for (const group of ideasByRepository(rest)) body.append(...repositoryItems(group, row))
    } else {
      for (const m of rest) body.append(matterItem(m, row))
    }
    if (!due.length && !rest.length) body.append(el('p', 'none-yet small', 'none outstanding'))
  }
  right.append(body, foot())
}

/** The right column's foot under an opened row or a search: "← Spotlighted", which returns to the list, and its count. */
function foot() {
  const line = el('div', 'foot')
  const back = el('button', 'foot-link', '← Spotlighted')
  back.type = 'button'
  back.addEventListener('click', () => open(null))
  line.append(back, el('span', 'heading-figure display', spotlightCount()))
  return line
}

/**
 * The search's answer (design section 4, "The search"): a tree by kind, in
 * the form of the in-flight ideas', each kind closed until opened; each match
 * drawn as the opened row draws a matter, with why it matched beneath it.
 */
function renderSearch(right, answer) {
  right.append(heading(searchHeading(answer), el('span', 'heading-figure display', String(answer.total))))
  const body = el('div', 'right-body')
  // Once the first reading has arrived, the kinds never read are named, since
  // their matters were not searched; before it, the line below says so of all.
  const unread = view.reading && notReadLine(view.reading.rows)
  if (unread) body.append(el('p', 'none-yet small', unread))
  const none = noMatchLine(answer)
  if (none) body.append(el('p', 'none-yet small', none))
  for (const folder of searchFolders(answer, searching.isOpen)) {
    const row = rows().find((r) => r.id === folder.id)
    const items = () =>
      folder.matches.map((match) => {
        const item = matterItem(match.matter, row)
        item.append(el('p', 'search-reason', reasonLine(match)))
        return item
      })
    body.append(...folderItems(folder.id, folder.label, folder.count, folder.open, () => searching.toggle(folder.id), items))
  }
  right.append(body, foot())
}

// What the right column last showed: an opened category's id, 'search' for
// the search's answer, or '' for Spotlighted. A redraw of the same list (a new
// reading, as on coming back to the window, or a search narrowed by further
// typing) keeps how far it was scrolled; another list starts at its top.
let drawn = null

/**
 * The search's answer as the right column shows it, or null where it shows
 * none. An answer asked for before the first reading is shown, saying so; it
 * has no matches, which are drawn only with a reading.
 */
function searchAnswer() {
  const shown = searching.shown()
  return shown && (view.reading || shown.read === false) ? shown : null
}

function renderRight() {
  const right = $('right')
  const row = view.opened && rows().find((r) => r.id === view.opened)
  const answer = searchAnswer()
  const showing = answer ? 'search' : row ? row.id : ''
  const top = showing === drawn ? (right.querySelector('.right-body')?.scrollTop ?? 0) : 0
  // A folder's line (a repository's, or a kind's in the search) that had the keyboard keeps it, as a row does.
  const focused = showing === drawn ? document.activeElement?.closest?.('#right .repo-line')?.dataset.repo : undefined
  right.replaceChildren()
  if (answer) renderSearch(right, answer)
  else if (row) renderOpened(right, row)
  else renderSpotlighted(right)
  drawn = showing
  const body = right.querySelector('.right-body')
  if (body && top) body.scrollTop = top
  if (focused != null) [...right.querySelectorAll('.repo-line')].find((l) => l.dataset.repo === focused)?.focus({ preventScroll: true })
}

/** The reading's newest report: undefined where it is not known, null where there is none. */
function lastReport() {
  return rows().find((r) => r.id === 'scheduledRuns')?.reading?.lastReport
}

/** The bar's date of the newest report; hidden where there is none. */
function renderLastReport() {
  const node = $('last-report')
  const cell = lastReportCell(lastReport())
  node.hidden = !cell
  node.textContent = cell?.text ?? ''
  node.title = cell?.title ?? ''
}

function render() {
  renderLastReport()
  renderCheck()
  renderTotal()
  renderRows()
  renderRight()
}

function open(id) {
  // Choosing a row, or Spotlighted, dismisses the search.
  clearSearch()
  if (id !== view.opened) {
    view.showRest = false
    view.openRepositories = new Set()
  }
  view.opened = id
  render()
}

/** The control "Dashboard" as the settings in force allow it, its title and accessible name with it; what it said is cleared. */
function setDashboardControl(settings) {
  const { disabled, title } = dashboardControl(settings)
  const control = $('dashboard-control')
  if (disabled) control.setAttribute('aria-disabled', 'true')
  else control.removeAttribute('aria-disabled')
  control.title = title
  control.setAttribute('aria-label', title)
  $('dashboard-said').hidden = true
}

// ---- the search ----

const searchBox = $('search-box')
const searching = createSearching({
  box: searchBox,
  run: (query) => api.search(query),
  onChange: (typed) => {
    // A search shown by typing in the box takes the place of the settings, as
    // a row chosen would; one made again over a new reading leaves them open.
    if (typed && searching.shown() && view.settings) showSettings(false)
    render()
  },
})

/** Empties the box and its search, the cross with it; the caller draws the window again. */
function clearSearch() {
  searching.clear()
  $('search-clear').hidden = true
}

/**
 * The cross, or Escape in the box: the box is emptied, and the right column
 * brings back what the search replaced, the row that was open as it was (its
 * repositories opened, and its matters not due shown, as they were), or
 * Spotlighted where none was or where that row has gone from the reading.
 */
function dismissSearch() {
  clearSearch()
  const opened = afterDismiss(view.opened, rows())
  if (opened !== view.opened) {
    view.showRest = false
    view.openRepositories = new Set()
  }
  view.opened = opened
  render()
}

searchBox.addEventListener('input', () => {
  $('search-clear').hidden = !searchBox.value
  searching.input()
})
searchBox.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && searchBox.value) {
    e.preventDefault()
    dismissSearch()
  }
})
$('search-clear').addEventListener('click', () => {
  dismissSearch()
  searchBox.focus()
})
// Command-F on macOS, Control-F on Ubuntu, puts the cursor in the box.
const mac = /^Mac/.test(navigator.platform)
document.addEventListener('keydown', (e) => {
  if (!isFindKey(e, mac)) return
  e.preventDefault()
  searchBox.focus()
  searchBox.select()
})

const settingsView = createSettingsView({ api, container: $('settings'), home: () => view.reading?.home ?? null, onChange: setDashboardControl })

/** Shows the settings in place of the two columns, or the columns again. */
function showSettings(on) {
  view.settings = on
  $('settings-control').setAttribute('aria-pressed', String(on))
  document.querySelector('.columns').hidden = on
  $('settings').hidden = !on
  if (on) settingsView.show()
  else placePointer()
}

$('settings-control').addEventListener('click', () => showSettings(!view.settings))

// The Dashboard's window, as it is; where it could not be shown, the bar says
// why beside the control (design section 8).
$('dashboard-control').addEventListener('click', async () => {
  const control = $('dashboard-control')
  const said = $('dashboard-said')
  if (control.getAttribute('aria-disabled') === 'true') return
  said.hidden = true
  const result = await api.showDashboard()
  said.textContent = result?.message ?? ''
  said.hidden = !result?.message
})
api.getSettings().then(setDashboardControl)

// The application's version after the name in the bar.
showVersion(api, $('version'))

// A notification selected: the window with that category's row opened.
api.onOpenCategory((category) => {
  if (view.settings) showSettings(false)
  open(category)
})

/**
 * The control "Run the check now" for the run's state and the newest report:
 * whether it can be pressed, its tooltip and accessible name, and whether it
 * glows. Drawn again at every reading, at every state of the run and every
 * minute, so that its age is true between readings.
 */
function renderCheck() {
  const { disabled, running, glow, title } = checkControl(view.check, lastReport())
  const control = $('check-control')
  if (disabled) control.setAttribute('aria-disabled', 'true')
  else control.removeAttribute('aria-disabled')
  control.setAttribute('aria-pressed', String(running))
  if (glow) control.dataset.overdue = 'true'
  else delete control.dataset.overdue
  control.title = title
  control.setAttribute('aria-label', title)
}

/** The control and what is said beside it, for the run's state. */
function showCheck(state) {
  view.check = state
  const { said, saidTitle } = checkControl(state, lastReport())
  renderCheck()
  $('check-said').textContent = said
  $('check-said').title = saidTitle
  $('check-said').hidden = !said
}

$('check-control').addEventListener('click', async () => {
  if ($('check-control').getAttribute('aria-disabled') === 'true') return
  showCheck(await api.runCheck())
})
// The state is asked for as well as listened to: the window may be made again whilst a run is in progress.
api.onCheckState(showCheck)
api.getCheck().then(showCheck)

// The newest report opened from the bar; what could
// not be done is said beside the check's control.
$('last-report').addEventListener('click', async () => {
  const result = await api.openLastReport()
  if (result?.message) {
    $('check-said').textContent = result.message
    $('check-said').title = result.message
    $('check-said').hidden = false
  }
})

window.addEventListener('resize', placePointer)

// The age of the Dashboard's answers is shown beside their rows (design
// section 2), so the rows are drawn again each minute to keep it true between
// readings; a row that had the keyboard keeps it.
setInterval(() => {
  renderCheck()
  const focused = document.activeElement?.closest?.('#rows [data-id]')?.dataset.id
  renderRows()
  if (focused) $('rows').querySelector(`[data-id="${focused}"]`)?.focus()
}, 60 * 1000)

api.onReading((reading) => {
  view.reading = reading
  render()
  refreshSpotlight()
  // A search shown is made again over the new reading.
  searching.refresh()
})

initSpotlight(api, () => render())
refreshSpotlight()
// The note may be edited by hand elsewhere; it is read again on coming back.
window.addEventListener('focus', refreshSpotlight)
// An agent has added an entry through the server for agents.
api.onSpotlightChanged(refreshSpotlight)

render()
Promise.all([api.getReading(), api.openAtStart()]).then(([reading, openAtStart]) => {
  if (reading && !view.reading) view.reading = reading
  if (openAtStart) open(openAtStart)
  else render()
  refreshSpotlight()
})
