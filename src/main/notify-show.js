// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Posts what notify.js decides to announce as a system notification, and
// carries out its selection (design section 8).

import { Notification } from 'electron'
import { CATEGORIES } from './readers/matter.js'
import { onSelect } from './notify.js'

// A notification is kept until it is selected or closed: one that is
// collected away loses its click.
const posted = new Set()

/**
 * @param {{title: string, body: string, kind: string, matters: Object[]}} note
 * @param {{showCategory: (category: string) => void, openMatter: (category: string, id: string) => void}} act
 */
export function post(note, act) {
  if (!Notification.isSupported()) return
  const n = new Notification({ title: note.title, body: note.body })
  posted.add(n)
  const forget = () => posted.delete(n)
  n.on('click', () => {
    forget()
    const what = onSelect(note, CATEGORIES.map((c) => c.id))
    if (what.open) act.openMatter(what.open.category, what.open.id)
    else act.showCategory(what.category)
  })
  n.on('close', forget)
  n.show()
}
