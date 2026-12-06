// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The settings view (design sections 3 and 4; display-settings-draft-1): in
// the one window, in place of the two columns, beneath the same bar. The ten
// settings in two groups, "This machine" and "Preferences"; a switch is a
// row of cells, "Off" and "On" or a setting's own, the one in force filled.
// A change takes effect when it is made, and there is no control to save: the
// main process checks it, writes it and applies it, and the view is drawn
// again from what it answers.

import './settings.css'
import { MAX_LIMIT_MINUTES, MODELS } from '../../main/settings-choices.js'
import { MACHINE, OFF_ON, PREFERENCES, accountsText, fromHome, parseAccounts, parseMinutes } from './settings-format.js'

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

/**
 * @param {Object} o
 * @param {Object} o.api              window.luxprax
 * @param {HTMLElement} o.container   where the view is drawn
 * @param {() => string|null} o.home  the home folder, for showing paths from it
 * @param {(settings: Object) => void} [o.onChange]  takes the settings in force after each change
 */
export function createSettingsView({ api, container, home, onChange = () => {} }) {
  let settings = null
  let said = {} // a refusal, by setting, shown beneath it until the next change

  async function change(key, value) {
    const answer = await api.setSetting(key, value)
    settings = answer.settings
    said = answer.error ? { [key]: answer.error } : {}
    onChange(settings)
    draw()
  }

  async function choose(current) {
    return api.chooseFolder(current || undefined)
  }

  function field(text, className = '') {
    const f = el('span', `field ${className}`.trim(), text)
    f.title = text
    return f
  }

  /** A line of text changed when it is left or Enter is pressed. */
  function textInput(value, onCommit) {
    const input = el('input', 'field')
    input.type = 'text'
    input.spellcheck = false
    input.value = value
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur()
      if (e.key === 'Escape') {
        input.value = value
        input.blur()
      }
    })
    input.addEventListener('change', () => onCommit(input.value))
    return input
  }

  function machineSetting(s) {
    const value = settings[s.key]
    const box = el('div', 'setting')
    box.append(el('div', 'small setting-label', s.label))
    if (s.kind === 'folders') {
      for (const folder of value) {
        const line = el('div', 'folder-line')
        const remove = button('remove', '×', () => change(s.key, value.filter((f) => f !== folder)))
        remove.title = 'Remove this folder'
        line.append(field(fromHome(folder, home()), 'wide'), remove)
        box.append(line)
      }
      box.append(
        button('control small-control', 'Add a folder', async () => {
          const folder = await choose(null)
          if (folder && !value.includes(folder)) change(s.key, [...value, folder])
        }),
      )
    } else if (s.kind === 'folder') {
      const line = el('div', 'folder-line')
      line.append(
        field(fromHome(value, home())),
        button('control small-control', 'Choose…', async () => {
          const folder = await choose(value)
          if (folder && folder !== value) change(s.key, folder)
        }),
      )
      box.append(line)
    } else if (s.kind === 'accounts') {
      box.append(textInput(accountsText(value), (text) => change(s.key, parseAccounts(text))))
    } else {
      box.append(textInput(value, (text) => change(s.key, text)))
    }
    if (said[s.key]) box.append(el('p', 'problem', said[s.key]))
    return box
  }

  function preference(s) {
    const value = settings[s.key]
    const line = el('div', 'preference')
    line.append(el('span', 'display preference-label', s.label))
    if (s.kind === 'switch') {
      const pair = el('span', s.cells ? 'switch wide' : 'switch')
      pair.setAttribute('role', 'group')
      pair.setAttribute('aria-label', s.label)
      for (const [text, on] of s.cells ?? OFF_ON) {
        const cell = button(`cell display${value === on ? ' in-force' : ''}`, text, () => value !== on && change(s.key, on))
        cell.setAttribute('aria-pressed', String(value === on))
        pair.append(cell)
      }
      line.append(pair)
    } else if (s.kind === 'model') {
      const select = el('select', 'field choice display')
      for (const model of MODELS) {
        const option = el('option', null, model)
        option.value = model
        option.selected = model === value
        select.append(option)
      }
      select.addEventListener('change', () => change(s.key, select.value))
      line.append(select)
    } else if (s.kind === 'minutes') {
      const box = el('span', 'field choice minutes display')
      const input = textInput(String(value), (text) => change(s.key, parseMinutes(text)))
      input.className = 'minutes-input display'
      input.inputMode = 'numeric'
      input.title = `Whole minutes, from 1 to ${MAX_LIMIT_MINUTES}`
      box.append(input, el('span', null, 'min'))
      line.append(box)
    }
    const wrap = el('div', 'preference-wrap')
    wrap.append(line)
    if (said[s.key]) wrap.append(el('p', 'problem', said[s.key]))
    return wrap
  }

  function draw() {
    container.replaceChildren()
    if (!settings) return
    const machine = el('section', 'settings-group machine')
    machine.append(el('h2', 'settings-heading display', 'This machine'))
    for (const s of MACHINE) machine.append(machineSetting(s))
    const prefs = el('section', 'settings-group preferences')
    prefs.append(el('h2', 'settings-heading display', 'Preferences'))
    const list = el('div', 'preference-list')
    for (const s of PREFERENCES) list.append(preference(s))
    prefs.append(list, el('p', 'small kept', 'Kept on this machine, not in the Library'))
    container.append(machine, el('div', 'divider'), prefs)
  }

  return {
    /** Draws the view from the settings in force. */
    async show() {
      settings = await api.getSettings()
      said = {}
      draw()
    },
    /** Draws the view again, as when the home folder becomes known. */
    redraw: () => draw(),
  }
}
