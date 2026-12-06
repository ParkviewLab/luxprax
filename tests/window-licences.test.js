// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { aboutPage, licencesPage, rootValues, esc, SOURCE_URL } from '../src/main/licencePages.js'

const themeCss = readFileSync(join(__dirname, '../src/renderer/src/theme.css'), 'utf-8')
const href = (f) => `file:///legal/${f}`
const list = [
  { name: 'yaml', version: '2.9.1', license: 'ISC', repository: 'https://github.com/eemeli/yaml' },
  { name: '<odd>', version: '1.0.0', license: 'MIT', repository: null },
]

describe('rootValues', () => {
  it('takes the named values of the look from theme.css', () => {
    const root = rootValues(themeCss)
    expect(root.startsWith(':root')).toBe(true)
    expect(root).toContain('--ground:')
    expect(root).toContain('--face-display:')
  })

  it('carries the dark theme, so that the pages follow the appearance', () => {
    expect(rootValues(themeCss)).toMatch(/@media\s*\(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{[^}]*--ground:/)
  })

  it('refuses a stylesheet without them', () => {
    expect(() => rootValues('body{}')).toThrow()
  })
})

describe('licencesPage', () => {
  const page = licencesPage({ list, href, themeCss, fontBase64: 'AAAA' })

  it('lists every bundled package with its version and licence, escaped', () => {
    expect(page).toContain('All bundled packages (2)')
    expect(page).toContain('<a href="https://github.com/eemeli/yaml" target="_blank">yaml</a>')
    expect(page).toContain('&lt;odd&gt;')
    expect(page).not.toContain('<odd>')
    expect(page).toMatch(/<td class="m">ISC<\/td>/)
  })

  it('names Electron, yaml, Michroma and Tabler Icons among the key components', () => {
    expect(page).toContain('MIT · bundles Chromium and Node.js')
    expect(page).toContain('ISC · v2.9.1')
    expect(page).toContain('Frontmatter of notes<')
    expect(page).not.toContain('and plans')
    expect(page).toContain('OFL-1.1 · © 2011 The Michroma Project Authors')
    expect(page).toContain(`href="${href('LICENSES/OFL-1.1.txt')}"`)
    expect(page).toContain('MIT · © 2020-2024 Paweł Kuna')
    expect(page).toContain(`href="${href('LICENSES/MIT.txt')}"`)
  })

  it('links the notices and the app’s own licence in legal/', () => {
    for (const f of ['LICENSES.chromium.html', 'THIRD-PARTY-NOTICES.txt', 'LICENSE.txt']) expect(page).toContain(`href="${href(f)}"`)
  })

  it('carries the look and Michroma as data, never the font’s relative path', () => {
    expect(page).toContain('--ground:')
    expect(page).toContain('url(data:font/woff2;base64,AAAA)')
    expect(page).not.toContain('./fonts/')
  })

  it('says how to make the notices when legal/ has not been made', () => {
    const missing = licencesPage({ list: null, href, themeCss, fontBase64: '' })
    expect(missing).toContain('npm run legal')
    expect(missing).not.toContain('All bundled packages')
  })
})

describe('aboutPage', () => {
  it('gives the version, the licence and the source code', () => {
    const page = aboutPage({ version: '0.1.0', description: 'See what’s due & what matters now.', themeCss, fontBase64: '' })
    expect(page).toContain('Version 0.1.0')
    expect(page).toContain('AGPL-3.0-or-later')
    expect(page).toContain(`href="${SOURCE_URL}"`)
    expect(page).toContain(esc('See what’s due & what matters now.'))
  })
})
