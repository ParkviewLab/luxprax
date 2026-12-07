// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The choices a setting offers, shared by the main process, which checks a
// change, and the settings view, which offers them. Nothing here reaches the
// file system, so that the window can take it in.

/** The models the weekly check can be given (design section 7), as Claude Code names them. */
export const MODELS = ['sonnet', 'opus', 'haiku']

/** The longest limit of time, in minutes, for a run of the check, started by the button or the timetable. */
export const MAX_LIMIT_MINUTES = 120

/** The appearances the window can take (design section 3): light, dark, or the machine's own. */
export const APPEARANCES = ['light', 'dark', 'system']
