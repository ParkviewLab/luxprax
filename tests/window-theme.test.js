// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The two themes' contrasts (design section 4, "The look"), computed from the
// stylesheet's own definitions, so that a later change of a colour cannot
// silently make lettering or a rule hard to see in either theme.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ground, themeBlocks, themeValues } from '../src/main/theme-values.js'

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf-8')
const themeCss = read('src/renderer/src/theme.css')
const themes = themeValues(themeCss)

/** A colour as written, #rrggbb, as its three channels from 0 to 255. */
function channels(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) throw new Error(`not a colour of the form #rrggbb: ${hex}`)
  return m.slice(1).map((c) => parseInt(c, 16))
}

/** WCAG 2's relative luminance. */
function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2's contrast ratio of two colours, as channels. */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** A theme's colour by its variable, as channels; --rule-row-colour as it is seen over a background. */
function colour(theme, name, over) {
  if (name === '--rule-row-colour') {
    // The stylesheet fades the ink by the rule's opacity; so does this.
    expect(theme['--rule-row-colour']).toBe('color-mix(in srgb, var(--ink) var(--rule-row-opacity), transparent)')
    const alpha = parseFloat(theme['--rule-row-opacity']) / 100
    const ink = channels(theme['--ink'])
    return channels(theme[over]).map((c, i) => alpha * ink[i] + (1 - alpha) * c)
  }
  return channels(theme[name])
}

// Each pairing the window draws, as [foreground, background, what it is].
const LETTERING = [
  ['--ink', '--ground', 'lettering on the ground'],
  ['--ink', '--opened', 'lettering on the opened band and on a control under the pointer'],
  ['--ink', '--field', 'lettering in a field being typed in'],
  ['--mid', '--ground', "facts beneath a matter's title"],
  ['--mid', '--opened', 'facts on the opened band, as on the licences page'],
  ['--muted', '--ground', 'small labels, dashes and notes'],
  ['--muted', '--opened', "the opened row's notes and dashes"],
  ['--muted', '--field', "the search box's placeholder whilst it is typed in"],
  ['--paper', '--ink', "lettering on an ink block (a row's due, a switch's cell in force, the Settings control pressed), and the glint in the eyes"],
  ['--slate-lettering', '--slate', 'the name block and the project label blocks'],
  ['--due-lettering', '--due', "the total due's block"],
]
const LINES = [
  ['--ink', '--ground', 'outlines of controls, the heavy rules, the pointer'],
  ['--ink', '--opened', "the opened row's bar, and outlines on the band"],
  ['--rule-row-colour', '--ground', 'the thin rules between rows'],
  ['--rule-row-colour', '--opened', 'the thin rules where they meet the opened band'],
]

describe('the two themes', () => {
  it('each define every colour, the dark theme over the light', () => {
    for (const name of new Set([...LETTERING, ...LINES].flatMap(([f, b]) => [f, b]))) {
      expect(themes.light[name], name).toBeDefined()
      expect(themes.dark[name], name).toBeDefined()
    }
    expect(themes.dark['--ground']).toBe(themes.light['--ink'])
    expect(themes.dark['--ink']).toBe(themes.light['--ground'])
    expect(themes.dark['--due']).toBe(themes.light['--due'])
    // The glow is the due block's amber in both themes (the owner, 7 December 2026: "use the same color for the glow as in this image").
    expect(themes.light['--check-glow']).toBe(themes.light['--due'])
    expect(themes.dark['--check-glow']).toBe(themes.dark['--due'])
  })

  for (const theme of ['light', 'dark']) {
    for (const [fore, back, what] of LETTERING) {
      it(`keeps 4.5 to 1 in the ${theme} theme for ${what} (${fore} on ${back})`, () => {
        expect(contrast(colour(themes[theme], fore, back), colour(themes[theme], back))).toBeGreaterThanOrEqual(4.5)
      })
    }
    for (const [fore, back, what] of LINES) {
      it(`keeps 3 to 1 in the ${theme} theme for ${what} (${fore} on ${back})`, () => {
        expect(contrast(colour(themes[theme], fore, back), colour(themes[theme], back))).toBeGreaterThanOrEqual(3)
      })
    }
  }

  it("gives a window's ground for each appearance", () => {
    expect(ground(themeCss, false)).toBe(themes.light['--ground'])
    expect(ground(themeCss, true)).toBe(themes.dark['--ground'])
  })
})

describe('the colours', () => {
  // The figure in the menu bar keeps its own (tray-figure.js), drawn for the menu bar and not the window.
  const FILES = [
    'src/renderer/src/theme.css',
    'src/renderer/src/settings.css',
    'src/renderer/src/due.css',
    'src/renderer/src/spotlight.css',
    'src/renderer/index.html',
    'src/main/licencePages.js',
    'src/main/licences.js',
    'src/main/index.js',
  ]
  const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi

  it('are written as literals only in the two sets of definitions', () => {
    for (const file of FILES) {
      let text = read(file)
      if (file.endsWith('theme.css')) for (const block of themeBlocks(text).split(/\n(?=@media)/)) text = text.replace(block, '')
      expect(text.match(LITERAL), file).toBeNull()
    }
  })
})
