// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The pages of the About and Open Source Licenses windows (licences.js), as
// HTML strings built from their data alone, so that they can be tested
// without Electron. Both take the look from the window's own stylesheet: the
// named values of theme.css's :root, and Michroma given as data, since a page
// loaded from a data: URL cannot reach the font's file.

export const SOURCE_URL = 'https://github.com/ParkviewLab/luxprax'

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** The :root block of theme.css, which holds every named value of the look. */
export function rootValues(themeCss) {
  const m = /:root\s*\{[^}]*\}/.exec(themeCss)
  if (!m) throw new Error('theme.css has no :root block')
  return m[0]
}

/** The style both pages share: the named values, Michroma, and the ground. */
function baseStyle({ themeCss, fontBase64 }) {
  const font = fontBase64
    ? `@font-face{font-family:'Michroma';src:url(data:font/woff2;base64,${fontBase64}) format('woff2');font-weight:400;font-style:normal;font-display:block}`
    : ''
  return `${font}
  ${rootValues(themeCss)}
  *{box-sizing:border-box}
  html,body{margin:0;background:var(--ground);color:var(--ink);font-family:var(--face-text);font-size:var(--size-fact);line-height:1.5;-webkit-font-smoothing:antialiased;cursor:default}
  .display{font-family:var(--face-display);text-transform:uppercase;white-space:nowrap}
  .small{font-size:var(--size-note);font-weight:500;letter-spacing:var(--track-small);text-transform:uppercase;color:var(--muted);white-space:nowrap}
  .name{display:inline-flex;align-items:center;justify-content:center;width:var(--name-width);height:var(--name-height);background:var(--slate);color:var(--paper);font-size:var(--size-name);letter-spacing:var(--track-name)}
  .bar-rule{border-top:var(--rule-heavy) solid var(--ink);border-bottom:var(--rule-thin) solid var(--ink);height:calc(var(--rule-heavy) + 2px + var(--rule-thin))}
  a{color:var(--ink);text-decoration:underline;text-decoration-thickness:var(--rule-thin);text-underline-offset:2px;cursor:pointer}
  a:hover{color:var(--slate)}`
}

// Escape dismisses the window, as it does a dialog.
const CLOSE_ON_ESCAPE = `<script>addEventListener('keydown', (e) => { if (e.key === 'Escape') window.close() })</script>`

/** The About page: the name, the version, the licence and the source. */
export function aboutPage({ version, description, themeCss, fontBase64 }) {
  return `<!doctype html><meta charset="utf-8"><title>About Luxprax</title><style>${baseStyle({ themeCss, fontBase64 })}
  html,body{height:100%;overflow:hidden;-webkit-user-select:none}
  .wrap{height:100%;display:flex;flex-direction:column;padding:var(--margin-top) var(--margin) var(--margin)}
  .head{display:flex;align-items:center;justify-content:space-between}
  .ver{font-size:var(--size-control);letter-spacing:var(--track-control)}
  .bar-rule{margin-top:var(--bar-rule-gap)}
  p{margin:14px 0 0;font-size:var(--size-title)}
  .copy{margin-top:auto;padding-top:14px;border-top:var(--rule-row) solid rgb(16 24 27 / var(--rule-row-opacity));display:flex;justify-content:space-between;align-items:baseline}
  .copy a{font-size:var(--size-fact)}
</style>
<div class="wrap">
  <div class="head"><span class="name display">Luxprax</span><span class="ver display">Version ${esc(version)}</span></div>
  <div class="bar-rule"></div>
  <p>${esc(description)}</p>
  <div class="copy"><span class="small">© 2026 Gary Frattarola · AGPL-3.0-or-later</span><a href="${SOURCE_URL}" target="_blank" rel="noopener">Source code on GitHub</a></div>
</div>
${CLOSE_ON_ESCAPE}`
}

// The components named above the full list: the npm packages by their entry
// in oss-licenses.json, Electron (a development dependency, so absent from
// the production list), Michroma (a font file, in no npm list) and the two
// Tabler Icons outlines of the bar (held in the page, in no npm list) as given.
export const HIGHLIGHTS = [
  { pkg: 'electron', label: 'Electron', role: 'Desktop runtime (Chromium and Node.js)', note: 'MIT · bundles Chromium and Node.js', repo: 'https://github.com/electron/electron' },
  { pkg: 'yaml', label: 'yaml', role: 'Frontmatter of notes' },
  { label: 'Michroma', role: 'The display typeface', note: 'OFL-1.1 · © 2011 The Michroma Project Authors', file: 'LICENSES/OFL-1.1.txt', repo: 'https://github.com/googlefonts/Michroma-font' },
  { label: 'Tabler Icons', role: 'Outlines of two icons in the bar', note: 'MIT · © 2020-2024 Paweł Kuna', file: 'LICENSES/MIT.txt', repo: 'https://github.com/tabler/tabler-icons' },
]

/**
 * The Open Source Licenses page. list is legal/oss-licenses.json's array, or
 * null when the bundle has not been made; href(file) gives the link to a file
 * in legal/.
 */
export function licencesPage({ list, href, themeCss, fontBase64 }) {
  let body
  if (list) {
    const byName = Object.fromEntries(list.map((p) => [p.name, p]))
    const cards = HIGHLIGHTS.map((h) => {
      const p = h.pkg ? byName[h.pkg] : null
      const meta = esc(h.note || (p ? `${p.license}${p.version ? ' · v' + p.version : ''}` : ''))
      const links = [h.file && `<a href="${esc(href(h.file))}" target="_blank">licence</a>`, (p?.repository || h.repo) && `<a href="${esc(p?.repository || h.repo)}" target="_blank">repository</a>`].filter(Boolean)
      return `<div class="card"><div class="hn">${esc(h.label)}</div><div class="hr">${esc(h.role)}</div><div class="hm">${[meta, ...links].filter(Boolean).join(' · ')}</div></div>`
    }).join('')
    const rows = list
      .map((p) => `<tr><td>${p.repository ? `<a href="${esc(p.repository)}" target="_blank">${esc(p.name)}</a>` : esc(p.name)}</td><td class="m">${esc(p.version)}</td><td class="m">${esc(p.license)}</td></tr>`)
      .join('')
    body =
      `<div class="st small">Key components</div><div class="cards">${cards}</div>` +
      `<div class="st small">All bundled packages (${list.length})</div>` +
      `<table><thead><tr><th class="small">Package</th><th class="small">Version</th><th class="small">Licence</th></tr></thead><tbody>${rows}</tbody></table>` +
      `<p class="foot">Chromium and Node.js notices: <a href="${esc(href('LICENSES.chromium.html'))}" target="_blank">LICENSES.chromium.html</a> · full texts: <a href="${esc(href('THIRD-PARTY-NOTICES.txt'))}" target="_blank">THIRD-PARTY-NOTICES.txt</a> · this app: <a href="${esc(href('LICENSE.txt'))}" target="_blank">AGPL-3.0-or-later</a></p>`
  } else {
    body = '<div class="missing">The licence notices are generated when the app is packaged.<br>Run <code>npm run legal</code> in the project, then reopen this window.</div>'
  }
  return `<!doctype html><meta charset="utf-8"><title>Open Source Licenses</title><style>${baseStyle({ themeCss, fontBase64 })}
  html,body{height:100%}
  body{display:flex;flex-direction:column}
  header{flex:none;padding:var(--margin-top) var(--margin) 0}
  .head{display:flex;align-items:center;gap:var(--bar-gap)}
  h1{margin:0;font-size:var(--size-heading);font-weight:400;letter-spacing:var(--track-heading)}
  .bar-rule{margin-top:var(--bar-rule-gap)}
  .sub{margin:10px 0 0;color:var(--mid)}
  main{flex:1;overflow-y:auto;padding:0 var(--margin) var(--margin);-webkit-user-select:text;user-select:text}
  .st{margin:20px 0 6px}
  .card{padding:8px 0 9px;border-bottom:var(--rule-row) solid rgb(16 24 27 / var(--rule-row-opacity))}
  .cards{border-top:var(--rule-row) solid rgb(16 24 27 / var(--rule-row-opacity))}
  .hn{font-size:var(--size-title)} .hr{color:var(--mid)} .hm{color:var(--muted)}
  table{width:100%;border-collapse:collapse}
  th{text-align:left;padding:0 10px 4px 0;border-bottom:var(--rule-row) solid rgb(16 24 27 / var(--rule-row-opacity))}
  td{padding:6px 10px 6px 0;border-bottom:var(--rule-row) solid rgb(16 24 27 / var(--rule-row-opacity))}
  td.m{color:var(--mid);white-space:nowrap}
  .foot{margin-top:18px;color:var(--muted);line-height:1.8}
  .missing{padding:48px 0;text-align:center;color:var(--mid);line-height:1.9}
  code{background:var(--opened);padding:1px 6px}
</style>
<header><div class="head"><span class="name display">Luxprax</span><h1 class="display">Open Source Licenses</h1></div><div class="bar-rule"></div><p class="sub">Luxprax includes the open-source software below.</p></header>
<main>${body}</main>
${CLOSE_ON_ESCAPE}`
}
