// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The Agent Set-up window's only way to the main process (requirement 23): the
// two calls its page makes, and nothing of the main window's.
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('agentSetup', {
  /** Claude Code, the plugin, a hand registration of the server, and the commands, read afresh. */
  state: () => ipcRenderer.invoke('agent:state'),
  /** Runs the commands of the Install or Update button: {ok, output, state}, the state read afterwards. */
  run: () => ipcRenderer.invoke('agent:run'),
})
