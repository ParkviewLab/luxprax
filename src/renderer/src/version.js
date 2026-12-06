// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The application's version in the bar, after the name (design section 4):
// the plain number as the main process gives it, a development build's
// included. The element stays empty until the number arrives, and stays
// empty if it does not.

/**
 * Fills the element with the application's version.
 * @param {{getVersion: () => Promise<string>}} api   the preload's luxprax
 * @param {{textContent: string}} node                the element after the name
 */
export async function showVersion(api, node) {
  try {
    const version = await api.getVersion()
    if (typeof version === 'string' && version) node.textContent = version
  } catch {
    // The version is not shown; the bar is otherwise as it is.
  }
}
