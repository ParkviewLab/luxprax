// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The fingerprint of a note's text as it was read, given with each matter
// that can be answered, so that a write can be refused when the note has
// changed since (plan step 8; src/main/writers/guarded.js).

import { createHash } from 'node:crypto'

/** The SHA-256 of the text, in hexadecimal. */
export function fingerprint(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}
