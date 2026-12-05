// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The four answers beneath a tangent, a proposal or a plan in an opened row
// (requirement 2; design section 4, "An opened row"; plan step 8). An answer
// Luxprax writes opens a small form beneath the buttons: the words it asks
// for, where it asks for any, and a control to write it. The main process
// writes it, named by the matter's category and id and the fingerprint of the
// note as shown, and refuses if the note has changed since. An answer whose
// form is still to be settled is shown and cannot be given; pointing at it
// says why.

import { ANSWERS, formOf } from '../../main/writers/forms.js'
import './answers.css'

function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}

function button(text, className = 'control small-control') {
  const b = el('button', className, text)
  b.type = 'button'
  return b
}

/**
 * @param {Object} matter  as read, with its fingerprint
 * @param {Object} row     the opened row
 * @param {{answerMatter: Function}} api  the preload's
 * @returns {HTMLElement}
 */
export function answerControls(matter, row, api) {
  const box = el('div', 'answers')
  const buttons = el('div', 'answer-buttons')
  const form = el('div', 'answer-form')
  form.hidden = true
  const said = el('p', 'problem')
  said.hidden = true

  const say = (message) => {
    said.textContent = message ?? ''
    said.hidden = !message
  }

  function ask(answer, f) {
    form.replaceChildren()
    say(null)
    const words = f.asks ? el('input', 'answer-words') : null
    if (words) {
      words.type = 'text'
      words.placeholder = f.asks
      words.setAttribute('aria-label', f.asks)
      form.append(words)
    } else {
      form.append(el('span', 'answer-confirm small', `${answer.label}: write it to the note?`))
    }
    const write = button('Write')
    const cancel = button('Cancel')
    cancel.addEventListener('click', () => {
      form.hidden = true
      say(null)
    })
    write.addEventListener('click', async () => {
      if (words && !words.value.trim()) {
        say(`${f.asks} is needed.`)
        return
      }
      write.disabled = true
      const result = await api.answerMatter(row.id, matter.id, matter.fingerprint, { answer: answer.id, words: words?.value ?? '' })
      write.disabled = false
      say(result?.message)
      if (result?.written) form.hidden = true
    })
    if (words) words.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') write.click()
      if (e.key === 'Escape') cancel.click()
    })
    form.append(write, cancel)
    form.hidden = false
    words?.focus()
  }

  for (const answer of ANSWERS) {
    const f = formOf(matter, answer.id)
    const b = button(answer.label)
    if (!f.can) {
      b.setAttribute('aria-disabled', 'true')
      b.title = f.waits
    }
    b.addEventListener('click', () => {
      if (f.can) ask(answer, f)
    })
    buttons.append(b)
  }
  box.append(buttons, form, said)
  return box
}
