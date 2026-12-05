// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The control beneath a tangent, a proposal or a plan in an opened row to set
// or move its due date (requirements 5 and 6; design section 4, "An opened
// row"). It asks for a date and nothing else; the main process writes only
// `due`, named by the matter's category and id and the fingerprint of the note
// as shown, and refuses if the note has changed since. Luxprax changes no
// other property of a matter (decisions, 5 December 2026).
//
// A new reading draws the opened row afresh, which would lose a form being
// filled in and the message of a date just set. Both are therefore kept here,
// by matter, and put back when the matter is drawn again.

import './due.css'

/** By matter: whether the form is open, the date typed, the last message and when it was said. */
const kept = new Map()
const MESSAGE_MS = 10 * 60 * 1000

function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}

function button(text) {
  const b = el('button', 'control small-control', text)
  b.type = 'button'
  return b
}

/**
 * @param {Object} matter  as read, with its fingerprint
 * @param {Object} row     the opened row
 * @param {{setDue: Function}} api  the preload's
 * @returns {HTMLElement}
 */
export function dueControl(matter, row, api) {
  const key = `${row.id}\u0000${matter.id}`
  const st = kept.get(key) ?? { open: false, date: matter.due ?? '', message: null, at: 0 }
  kept.set(key, st)
  const box = el('div', 'due-box')
  const open = button('Set reassessment date')
  const form = el('form', 'due-form')
  form.hidden = true
  const said = el('p', 'problem due-message')
  said.hidden = true

  const say = (message) => {
    st.message = message ?? null
    st.at = Date.now()
    said.textContent = message ?? ''
    said.hidden = !message
  }

  const date = el('input', 'due-date')
  date.type = 'date'
  date.value = st.date
  date.setAttribute('aria-label', 'Reassessment date')
  date.addEventListener('input', () => {
    st.date = date.value
  })
  const write = button('Write')
  write.type = 'submit'
  const cancel = button('Cancel')
  form.append(date, write, cancel)

  function show(on) {
    st.open = on
    form.hidden = !on
    open.hidden = on
    if (on) date.focus()
  }

  open.addEventListener('click', () => {
    say(null)
    show(true)
  })
  cancel.addEventListener('click', () => {
    st.date = matter.due ?? ''
    date.value = st.date
    show(false)
    say(null)
  })
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel.click()
  })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!date.value) {
      say('A date is needed.')
      return
    }
    write.disabled = true
    const result = await api.setDue(row.id, matter.id, matter.fingerprint, date.value)
    write.disabled = false
    say(result?.message)
    if (result?.written) {
      show(false)
      st.date = date.value
    }
  })

  box.append(open, form, said)
  // Drawn afresh by a new reading, the form takes the keyboard back only
  // where nothing else has it.
  if (st.open) {
    open.hidden = true
    form.hidden = false
    if (document.activeElement === document.body) queueMicrotask(() => date.focus())
  }
  if (st.message && Date.now() - st.at < MESSAGE_MS) {
    said.textContent = st.message
    said.hidden = false
  }
  return box
}
