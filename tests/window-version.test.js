// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { handleVersion } from '../src/main/version-ipc.js'
import { showVersion } from '../src/renderer/src/version.js'

const read = (file) => readFileSync(join(__dirname, '..', file), 'utf-8')

describe('the window’s way to the application’s version', () => {
  function register(version) {
    const handlers = new Map()
    handleVersion({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, version: () => version })
    return { names: [...handlers.keys()], call: (...args) => handlers.get('version:get')({}, ...args) }
  }
  it('answers with the application’s version, taking nothing from the window', () => {
    const h = register('0.4.0')
    expect(h.names).toEqual(['version:get'])
    expect(h.call('9.9.9')).toBe('0.4.0')
  })
  it('gives a development build’s version as it is', () => {
    expect(register('0.4.1-dev0').call()).toBe('0.4.1-dev0')
  })
})

describe('the version in the bar', () => {
  const api = (getVersion) => ({ getVersion })
  it('is the plain number, without a "v" or a label', async () => {
    const node = { textContent: '' }
    await showVersion(api(async () => '0.4.0'), node)
    expect(node.textContent).toBe('0.4.0')
  })
  it('shows a development build’s version as it is', async () => {
    const node = { textContent: '' }
    await showVersion(api(async () => '0.4.1-dev0'), node)
    expect(node.textContent).toBe('0.4.1-dev0')
  })
  it('stays empty where no version arrives', async () => {
    for (const getVersion of [async () => { throw new Error('no handler') }, async () => '', async () => null]) {
      const node = { textContent: '' }
      await showVersion(api(getVersion), node)
      expect(node.textContent).toBe('')
    }
  })
  it('follows the name, separated by a word space, and the title stays the name', () => {
    const html = read('src/renderer/index.html')
    expect(html).toContain('<span>Luxprax <span id="version" class="version"></span></span>')
    expect(html).toContain('<title>Luxprax</title>')
  })
  it('is drawn at 0.8 of the name’s size, as the version is written, with no colour of its own', () => {
    const rule = read('src/renderer/src/theme.css').match(/\n\.version \{([^}]*)\}/)[1]
    expect(rule).toContain('font-size: 0.8em;')
    expect(rule).toContain('text-transform: none;')
    expect(rule).not.toMatch(/color|#/)
  })
})
