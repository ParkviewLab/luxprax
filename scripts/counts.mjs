// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// npm run counts: the nine rows for this machine, read-only, read with the
// settings' first values (defaultSettings); the app's settings.json is not
// read, so a setting changed in the window is not applied.

import { readAll, realDeps } from '../src/main/readers/index.js'
import { defaultSettings } from '../src/main/settings.js'

const deps = realDeps()
const { rows, totalDue } = await readAll(defaultSettings({ env: deps.env, home: deps.home }), deps)
const pad = (s, n) => String(s).padEnd(n)
console.log(pad('', 28) + pad('due', 6) + 'outstanding')
for (const r of rows) {
  const extra = [r.notCurrent ? 'not current' : '', r.reading?.approximate ? 'approximate' : '', r.error ? `(${r.error})` : ''].filter(Boolean).join(' ')
  console.log(pad(r.label, 28) + pad(r.due ?? '-', 6) + pad(r.outstanding ?? '?', 6) + extra)
}
console.log(`\ntotal due: ${totalDue}`)
for (const r of rows) for (const p of r.reading?.problems ?? []) console.log(`  ${r.label}: ${p}`)
