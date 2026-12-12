// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The page of the Agent Set-up window (requirement 23): Claude Code and the
// plugin's state, whether a hand registration of the server is still present,
// the Install or Update button, what the commands printed, and the commands as
// text. Its behaviour and wording are those of Scrinotia's Agent Set-up; its
// look is that of Luxprax's other windows (licencePages.js, baseStyle). The
// page is drawn from data with textContent, never interpolated into markup. It
// asks main for the state and runs the commands through `window.agentSetup`,
// which the window's preload provides. Built from its data alone, so that it
// can be tested without Electron.

import { baseStyle, esc } from './licencePages.js'
import { AGENT_HOST, AGENT_PORT } from './agentServer.js'

const STYLE = `
  html,body{height:100%}
  body{display:flex;flex-direction:column}
  header{flex:none;padding:var(--margin-top) var(--margin) 0}
  .head{display:flex;align-items:center;gap:var(--bar-gap)}
  h1{margin:0;font-size:var(--size-heading);font-weight:400;letter-spacing:var(--track-heading)}
  .bar-rule{margin-top:var(--bar-rule-gap)}
  main{flex:1;overflow-y:auto;padding:4px var(--margin) var(--margin);-webkit-user-select:text;user-select:text}
  h2{margin:20px 0 6px}
  p{margin:0 0 8px;max-width:46em}
  .muted{color:var(--muted)}
  code,pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:var(--size-fact)}
  code{background:var(--opened);padding:1px 5px}
  pre{margin:0;padding:10px 12px;background:var(--opened);border:var(--rule-row) solid var(--rule-row-colour);white-space:pre-wrap;word-break:break-word;line-height:1.5}
  .block{position:relative;margin-bottom:8px}
  .block button{position:absolute;top:6px;right:6px}
  button{height:24px;padding:0 8px;background:var(--ground);border:var(--outline) solid var(--ink);border-radius:0;color:var(--ink);font-family:var(--face-display);font-size:var(--size-control-small);letter-spacing:var(--track-control);text-transform:uppercase;white-space:nowrap;cursor:pointer}
  button:hover:not(:disabled){background:var(--opened)}
  button:disabled{opacity:.5;cursor:default}
  #go{height:var(--control-height);margin-top:4px;padding:0 var(--control-pad);font-size:var(--size-control)}
  #out{margin-top:10px}
  [hidden]{display:none!important}`

const SCRIPT = `
const api = window.agentSetup
const $ = (id) => document.getElementById(id)
let busy = false

const PLUGIN_LINES = {
  missing: () => 'Not installed.',
  version: (s) => 'Installed at version ' + s.plugin.installedVersion + '; this Luxprax carries version ' + s.plugin.version + '. Update to bring it level.',
  newer: (s) => 'Installed at version ' + s.plugin.installedVersion + ', which is newer than this app (version ' + s.plugin.version + '). Nothing to update here.',
  ok: (s) => 'Installed, version ' + s.plugin.installedVersion + ', the version this Luxprax carries.' + (s.marketplace && s.marketplace.state === 'elsewhere' ? ' It comes from another folder; Update moves it to this copy.' : ''),
}
const OFF = ' It is turned off: turn it on in Claude Code (the /plugin command in a session); Install and Update do not turn it on, and leave it off.'

function render(s) {
  $('claude').textContent = s.claude
    ? 'Found: ' + s.claude.path
    : 'Not found. Install Claude Code, then reopen this window; the commands below can be run once it is installed.'
  $('plugin').textContent = PLUGIN_LINES[s.plugin.state](s) + (s.plugin.disabled ? OFF : '')
  $('config').textContent = "Read from Claude Code's folder " + s.configDir + '.'
  const hand = s.hand && s.hand.present
  $('hand').textContent = hand
    ? 'A hand registration of the server is still present in ' + s.hand.file + ', so its tools would be listed twice. Remove it with this command, in a terminal; Luxprax does not run it:'
    : 'No hand registration of the server is present in ' + (s.hand ? s.hand.file : "Claude Code's user file") + '.'
  $('hand-block').hidden = !hand
  $('hand-command').textContent = s.texts.hand
  $('move').textContent = s.texts.move
  const go = $('go')
  const can = s.action && s.claude
  go.hidden = !can
  go.textContent = s.action === 'update' ? 'Update' : 'Install'
  go.disabled = busy
  $('install').textContent = s.texts.install
  $('update').textContent = s.texts.update
  $('folder').textContent = s.folder
}

async function refresh() {
  render(await api.state())
}

$('go').addEventListener('click', async () => {
  busy = true
  $('go').disabled = true
  $('out').hidden = false
  $('out').textContent = 'Running…'
  try {
    const r = await api.run()
    $('out').textContent = (r.output || '(no output)') + (r.ok ? '' : '\\nNothing further was run.')
    render(r.state)
  } catch (e) {
    $('out').textContent = 'Could not run: ' + e.message
  }
  busy = false
  $('go').disabled = false
})

document.addEventListener('click', (e) => {
  const id = e.target.dataset && e.target.dataset.copy
  if (!id) return
  const r = document.createRange()
  r.selectNodeContents($(id))
  const s = getSelection()
  s.removeAllRanges()
  s.addRange(r)
  document.execCommand('copy')
  s.removeAllRanges()
  e.target.textContent = 'Copied'
  setTimeout(() => (e.target.textContent = 'Copy'), 1200)
})
addEventListener('keydown', (e) => { if (e.key === 'Escape') window.close() })
// The state is read again whenever the window comes to the front, so that a
// change made in Claude Code is shown without reopening it.
addEventListener('focus', () => { if (!busy) refresh() })
refresh()`

/** The Agent Set-up page, in the look of theme.css, with Michroma given as data. */
export function agentSetupPage({ themeCss, fontBase64 }) {
  return `<!doctype html><meta charset="utf-8"><title>Agent Set-up</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:">
<style>${baseStyle({ themeCss, fontBase64 })}${STYLE}</style>
<header><div class="head"><span class="name display">Luxprax</span><h1 class="display">Agent Set-up</h1></div><div class="bar-rule"></div></header>
<main>
<p>Luxprax carries a plugin for Claude Code that registers its server for agents, <code>${esc(`http://${AGENT_HOST}:${AGENT_PORT}/mcp`)}</code>, through which a session reads the waiting matters and the Spotlighted list whilst Luxprax runs. Luxprax changes nothing in Claude Code's own folder; Install and Update run Claude Code's own plugin commands.</p>
<h2 class="small">Claude Code</h2>
<p id="claude">Looking…</p>
<h2 class="small">Plugin</h2>
<p id="plugin">Looking…</p>
<p id="config" class="muted"></p>
<button id="go" hidden>Install</button>
<pre id="out" hidden></pre>
<p class="muted">Claude Code must be restarted, or <code>/reload-plugins</code> run in a session, for new sessions to see the plugin.</p>
<h2 class="small">Hand registration</h2>
<p id="hand">Looking…</p>
<div class="block" id="hand-block" hidden><pre id="hand-command"></pre><button data-copy="hand-command">Copy</button></div>
<h2 class="small">The commands, to run by hand</h2>
<p>Luxprax keeps its copy of the plugin, at its own version, in <code id="folder"></code>. Install it once:</p>
<div class="block"><pre id="install"></pre><button data-copy="install">Copy</button></div>
<p>After an update of Luxprax, update it:</p>
<div class="block"><pre id="update"></pre><button data-copy="update">Copy</button></div>
<p>If Claude Code already has a marketplace named <code>luxprax</code> from another folder, remove it, add this one and install the plugin afresh, in place of either of the above, since removing the marketplace uninstalls the plugin; where the plugin was turned off, the last command turns it off again (the button does this itself):</p>
<div class="block"><pre id="move"></pre><button data-copy="move">Copy</button></div>
</main>
<script>${SCRIPT}</script>`
}
