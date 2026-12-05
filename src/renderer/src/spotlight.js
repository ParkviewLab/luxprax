// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Spotlighted column and the control to spotlight a matter (design
// sections 4 and 5). The list comes from the main process, which reads the
// note in the Library; this module shows it, grouped by project with the
// entries that have no project last, and asks the main process to add,
// remove or open an entry. It names a matter by its category and id, an entry
// by its line in the note, and passes back the note's version as it was shown,
// so that a write to a note changed meanwhile is refused.

import './spotlight.css'

let api = null
let changed = () => {}
let state = null // what spotlight:get gave: { exists, version, count, groups, conflicts, problems }
let message = null // what the last control could not do
let form = null // the matter whose spotlighting is being asked: { key, project, why, message, field }

const keyOf = (category, id) => `${category}\n${id}`

/** An element with its classes and its text; text is never parsed as HTML. */
function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}

function button(className, text, onClick) {
  const b = el('button', className, text)
  b.type = 'button'
  b.addEventListener('click', onClick)
  return b
}

/** Given the preload's api and what to call when the column must be drawn again. */
export function initSpotlight(luxprax, onChange) {
  api = luxprax
  changed = onChange
}

/** Reads the note again, then draws again. */
export async function refreshSpotlight() {
  try {
    state = await api.spotlight.get()
  } catch (err) {
    state = { exists: false, version: null, count: 0, groups: [], conflicts: [], problems: [`The note could not be read: ${err?.message ?? err}`] }
  }
  changed()
}

/** The count beside "Spotlighted". */
export const spotlightCount = () => (state?.exists ? String(state.count) : '')

/** The matters of the reading that have an entry in the list. */
function spotlightedMatters() {
  const keys = new Set()
  for (const g of state?.groups ?? []) for (const e of g.entries) if (e.matter) keys.add(keyOf(e.matter.category, e.matter.id))
  return keys
}

const STATE_NOTE = {
  gone: 'no longer outstanding',
  notCurrent: 'not current',
}

function entryItem(e) {
  const item = el('div', 'spot-entry')
  const title = button('spot-title title-open', e.title, async () => {
    const result = await api.spotlight.open(e.index, state.version)
    message = result?.message ?? null
    // A refusal may mean the note has changed: read it again.
    if (result?.opened) changed()
    else await refreshSpotlight()
  })
  title.title = [e.title, e.why && `Why: ${e.why}`, e.added && `Added ${e.added}${e.by ? ` by ${e.by}` : ''}`, 'Open it'].filter(Boolean).join('\n')
  item.append(title)
  const note = STATE_NOTE[e.state]
  if (note) item.append(el('span', 'spot-state small', note))
  const remove = button('spot-remove', '×', async () => {
    const result = await api.spotlight.remove(e.index, state.version)
    message = result?.ok ? null : result?.message ?? null
    await refreshSpotlight()
  })
  remove.title = 'Remove: moves it to Removed in the note'
  remove.setAttribute('aria-label', `Remove ${e.title}`)
  item.append(remove)
  return item
}

/** The body of the Spotlighted column: what could not be done, then the list. */
export function spotlightBody() {
  const body = el('div', 'right-body spot-body')
  const said = [message, ...(state?.problems ?? [])].filter(Boolean)
  for (const p of said) body.append(el('p', 'problem', p))
  if (!state) {
    body.append(el('p', 'none-yet small', 'not read yet'))
    return body
  }
  if (state.exists && !state.count) body.append(el('p', 'none-yet small', 'none yet'))
  for (const group of state.groups) {
    const g = el('section', 'spot-group')
    const name = group.project ?? 'No project'
    const label = el('span', 'project block display', name)
    label.title = name
    g.append(label)
    for (const e of group.entries) g.append(entryItem(e))
    body.append(g)
  }
  return body
}

/** A project to prefill: the matter's own, or its repository's name. */
function projectFor(m) {
  const f = m.facts ?? {}
  if (f.project) return String(f.project)
  const repo = f.repository ?? (m.category === 'pullRequests' || m.category === 'issues' ? String(m.id).split('#')[0] : null)
  return repo ? String(repo).split('/').pop() : ''
}

function askForm(m, row) {
  const box = el('form', 'spot-form')
  const project = el('input', 'spot-input')
  project.value = form.project
  project.placeholder = 'Project'
  project.setAttribute('aria-label', 'Project')
  project.addEventListener('input', () => (form.project = project.value))
  const why = el('input', 'spot-input spot-why')
  why.value = form.why
  why.placeholder = 'Why it needs attention now'
  why.setAttribute('aria-label', 'Why it needs attention now')
  why.addEventListener('input', () => (form.why = why.value))
  const add = el('button', 'control small-control', 'Add')
  add.type = 'submit'
  const cancel = button('control small-control', 'Cancel', () => {
    form = null
    changed()
  })
  box.append(project, why, add, cancel)
  if (form.message) box.append(el('p', 'problem spot-form-message', form.message))
  box.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!why.value.trim()) {
      form.message = 'Say why it needs attention now.'
      form.field = 'why'
      changed()
      return
    }
    const result = await api.spotlight.add(row.id, m.id, project.value.trim() || null, why.value.trim(), state?.version ?? '')
    if (result?.ok) form = null
    else if (form) form.message = result?.message ?? 'It could not be added.'
    await refreshSpotlight()
  })
  // The form is drawn again with the column; the field that had the keyboard keeps it.
  project.addEventListener('focus', () => (form.field = 'project'))
  why.addEventListener('focus', () => (form.field = 'why'))
  queueMicrotask(() => (form?.field === 'why' ? why : project).focus())
  return box
}

/**
 * The control to spotlight a matter of an opened row, and, once pressed, the
 * form that asks for its project (prefilled) and why; the form is null whilst
 * it is not asked.
 * @returns {{control: HTMLElement, form: HTMLElement|null}}
 */
function spotlightParts(m, row) {
  const key = keyOf(row.id, m.id)
  if (spotlightedMatters().has(key)) {
    const done = el('button', 'control small-control spot-button spot-done', 'Spotlighted')
    done.type = 'button'
    done.setAttribute('aria-disabled', 'true')
    return { control: done, form: null }
  }
  const writable = state?.exists && !state.conflicts?.length
  const open = button('control small-control spot-button', 'Spotlight', () => {
    if (!writable) return
    form = { key, project: projectFor(m), why: '', message: null }
    changed()
  })
  if (!writable) {
    open.setAttribute('aria-disabled', 'true')
    open.title = state?.conflicts?.length ? 'Syncthing has left a conflict copy of the note' : 'There is no Spotlighted note to write to'
  }
  return { control: open, form: form?.key === key ? askForm(m, row) : null }
}

/** The control to spotlight a matter, with its form beneath it once pressed. */
export function spotlightControl(m, row) {
  const wrap = el('div', 'spot-control')
  const { control, form: asking } = spotlightParts(m, row)
  wrap.append(control)
  if (asking) wrap.append(asking)
  return wrap
}
