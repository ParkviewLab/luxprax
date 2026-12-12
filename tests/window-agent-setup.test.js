// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

// The Agent Set-up page (requirement 23), run in jsdom against a stand-in for
// the preload's `window.agentSetup`: what it shows for each state of Claude
// Code, of the plugin and of a hand registration, and what its button does.

import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { agentSetupPage } from '../src/main/agentSetupPage.js'
import { commandTexts } from '../src/main/agentPlugin.js'

const themeCss = readFileSync(join(__dirname, '../src/renderer/src/theme.css'), 'utf-8')
const folder = '/data/claude-plugin'
const state = (plugin, claude = { path: '/x/bin/claude' }, hand = { present: false, file: '/home/a/.claude.json' }) => ({
  folder,
  configDir: '/home/a/.claude',
  texts: commandTexts(folder),
  marketplace: { state: 'absent', path: null },
  plugin: { installedVersion: null, version: '2.0.0', disabled: false, ...plugin },
  hand,
  action: { missing: 'install', version: 'update' }[plugin.state] ?? null,
  claude,
})

async function open(initial, api = {}) {
  const dom = new JSDOM(agentSetupPage({ themeCss, fontBase64: '' }), {
    runScripts: 'dangerously',
    beforeParse(window) {
      window.agentSetup = { state: async () => initial, run: async () => ({ ok: true, output: '', state: initial }), ...api }
    },
  })
  await new Promise((r) => setTimeout(r, 10))
  const $ = (id) => dom.window.document.getElementById(id)
  return { $, dom }
}

describe('Agent Set-up page', () => {
  it('takes the look of the other windows: the named values of theme.css and the name block', () => {
    const page = agentSetupPage({ themeCss, fontBase64: '' })
    expect(page).toContain('--ground:')
    expect(page).toContain('<span class="name display">Luxprax</span>')
    expect(page).toContain('http://127.0.0.1:35870/mcp')
  })
  it('shows Claude Code found, its path, and an Install button when the plugin is missing', async () => {
    const { $ } = await open(state({ state: 'missing' }))
    expect($('claude').textContent).toBe('Found: /x/bin/claude')
    expect($('plugin').textContent).toBe('Not installed.')
    expect($('go').hidden).toBe(false)
    expect($('go').textContent).toBe('Install')
  })
  it('shows an Update button, and both versions, when the plugin is of another version', async () => {
    const { $ } = await open(state({ state: 'version', installedVersion: '1.0.0' }))
    expect($('plugin').textContent).toContain('version 1.0.0')
    expect($('plugin').textContent).toContain('version 2.0.0')
    expect($('go').textContent).toBe('Update')
    expect($('go').hidden).toBe(false)
  })
  it("has no button when the plugin is installed at the app's version", async () => {
    const { $ } = await open(state({ state: 'ok', installedVersion: '2.0.0' }))
    expect($('plugin').textContent).toContain('the version this Luxprax carries')
    expect($('go').hidden).toBe(true)
  })
  it('has no button, and says it is turned off, for a plugin that is turned off at the right version', async () => {
    const { $ } = await open(state({ state: 'ok', disabled: true, installedVersion: '2.0.0' }))
    expect($('plugin').textContent).toContain('turned off')
    expect($('go').hidden).toBe(true)
  })
  it('says it is turned off and also offers Update when it is turned off and of another version', async () => {
    const { $ } = await open(state({ state: 'version', disabled: true, installedVersion: '1.0.0' }))
    expect($('plugin').textContent).toContain('turned off')
    expect($('plugin').textContent).toContain('leave it off')
    expect($('plugin').textContent).toContain('version 1.0.0')
    expect($('go').hidden).toBe(false)
    expect($('go').textContent).toBe('Update')
  })
  it('says a later installed version is newer than this app, with no button', async () => {
    const { $ } = await open(state({ state: 'newer', installedVersion: '3.0.0' }))
    expect($('plugin').textContent).toContain('newer than this app')
    expect($('go').hidden).toBe(true)
  })
  it('shows which Claude Code folder was read', async () => {
    const { $ } = await open(state({ state: 'missing' }))
    expect($('config').textContent).toContain('/home/a/.claude')
  })
  it('lists the whole move of a marketplace from another folder: remove, add and install', async () => {
    const { $ } = await open(state({ state: 'missing' }))
    expect($('move').textContent).toBe('claude plugin marketplace remove luxprax\nclaude plugin marketplace add /data/claude-plugin\nclaude plugin install luxprax@luxprax')
  })
  it('says when a hand registration is still present, and lists its removal to copy', async () => {
    const { $ } = await open(state({ state: 'ok', installedVersion: '2.0.0' }, undefined, { present: true, file: '/home/a/.claude.json' }))
    expect($('hand').textContent).toContain('still present in /home/a/.claude.json')
    expect($('hand').textContent).toContain('Luxprax does not run it')
    expect($('hand-block').hidden).toBe(false)
    expect($('hand-command').textContent).toBe('claude mcp remove --scope user luxprax')
  })
  it('says when no hand registration is present, and lists no removal', async () => {
    const { $ } = await open(state({ state: 'ok', installedVersion: '2.0.0' }))
    expect($('hand').textContent).toBe('No hand registration of the server is present in /home/a/.claude.json.')
    expect($('hand-block').hidden).toBe(true)
  })
  it('says when Claude Code is not found, and offers no button', async () => {
    const { $ } = await open(state({ state: 'missing' }, null))
    expect($('claude').textContent).toMatch(/^Not found/)
    expect($('go').hidden).toBe(true)
  })
  it('lists the commands and the folder for running by hand, and the restart note', async () => {
    const { $, dom } = await open(state({ state: 'ok', installedVersion: '2.0.0' }))
    expect($('install').textContent).toBe('claude plugin marketplace add /data/claude-plugin\nclaude plugin install luxprax@luxprax')
    expect($('update').textContent).toBe('claude plugin marketplace update luxprax\nclaude plugin update luxprax@luxprax')
    expect($('folder').textContent).toBe(folder)
    expect(dom.window.document.body.textContent).toContain('/reload-plugins')
  })
  it('runs the commands on a click, shows what they printed, and shows the state read afterwards', async () => {
    const { $ } = await open(state({ state: 'missing' }), {
      run: async () => ({ ok: true, output: '$ claude plugin install luxprax@luxprax\ninstalled\n', state: state({ state: 'ok', installedVersion: '2.0.0' }) }),
    })
    $('go').click()
    await new Promise((r) => setTimeout(r, 10))
    expect($('out').hidden).toBe(false)
    expect($('out').textContent).toContain('installed')
    expect($('plugin').textContent).toContain('Installed, version 2.0.0')
    expect($('go').hidden).toBe(true)
  })
  it('shows what a failed run printed, and keeps the button', async () => {
    const { $ } = await open(state({ state: 'missing' }), {
      run: async () => ({ ok: false, output: '$ claude plugin install x\nFailed: exit 1\n', state: state({ state: 'missing' }) }),
    })
    $('go').click()
    await new Promise((r) => setTimeout(r, 10))
    expect($('out').textContent).toContain('Failed: exit 1')
    expect($('out').textContent).toContain('Nothing further was run.')
    expect($('go').hidden).toBe(false)
    expect($('go').disabled).toBe(false)
  })
  it('draws data as text, never as markup', async () => {
    const { $ } = await open(state({ state: 'version', installedVersion: '<img src=x onerror=alert(1)>' }, { path: '/x/<b>claude' }, { present: true, file: '/<i>x' }))
    expect($('plugin').querySelector('img')).toBeNull()
    expect($('claude').querySelector('b')).toBeNull()
    expect($('hand').querySelector('i')).toBeNull()
  })
})
