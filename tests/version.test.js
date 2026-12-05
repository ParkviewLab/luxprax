// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'))

describe('package.json', () => {
  it('names the app and carries a semver version', () => {
    expect(pkg.name).toBe('luxprax')
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+(-dev\d+)?$/)
  })
})
