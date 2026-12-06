// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The named values of theme.css, read from its text: the :root block of the
// light theme, and the dark theme's block beneath it, which gives the values
// that differ (design section 4, "The look"). Pure, so that the pages built
// from them, the windows' grounds and the test of their contrasts read the
// one stylesheet.

const ROOT = /:root\s*\{[^}]*\}/
const DARK = /@media\s*\(\s*prefers-color-scheme:\s*dark\s*\)\s*\{\s*:root\s*\{[^}]*\}\s*\}/

/** The light theme's :root block and the dark theme's block, as text, for a page to take whole. */
export function themeBlocks(themeCss) {
  const root = ROOT.exec(themeCss)
  const dark = DARK.exec(themeCss)
  if (!root) throw new Error('theme.css has no :root block')
  if (!dark) throw new Error('theme.css has no dark theme block')
  return `${root[0]}\n${dark[0]}`
}

/** The custom properties a block defines, by name. */
function properties(block) {
  const values = {}
  for (const m of block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) values[m[1]] = m[2].trim()
  return values
}

/** Each theme's named values: the light theme's, and the dark theme's over them. */
export function themeValues(themeCss) {
  const light = properties(ROOT.exec(themeCss)?.[0] ?? '')
  const dark = { ...light, ...properties(DARK.exec(themeCss)?.[0] ?? '') }
  return { light, dark }
}

/** The ground of a theme, for a window's colour whilst its page loads. */
export function ground(themeCss, dark) {
  return themeValues(themeCss)[dark ? 'dark' : 'light']['--ground']
}
