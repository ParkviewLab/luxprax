// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The server for agents (design section 6; requirement 12): an MCP server
// inside the running application, at http://127.0.0.1:35870/mcp, offering the
// five tools of agentTools.js. Built, as PensaGrex's is, on the MCP SDK's
// Streamable HTTP transport over Node's own http server.
//
// - Bound to the loopback address only. A request whose Host is not this
//   address (or localhost) at this port, or whose Origin, where it has one, is
//   not, is refused with 403 before the MCP transport sees it: that is what a
//   page in a browser reaching the port by DNS rebinding would send. No CORS
//   header is sent, so no page may read an answer.
// - Stateless, as the handbook's MCP page has it: every POST is answered by a
//   server and transport made for it alone, and GET and DELETE are answered
//   405, there being no stream and no session.
// - A port that cannot be bound leaves Luxprax running as before: the failure
//   is logged in one line and the tools are absent until the next start.
//
// No Electron here, so that it can be tested alone.

import http from 'node:http'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { registerTools } from './agentTools.js'

/** The port, from the lab's 358xx block (decisions, 5 December 2026). */
export const AGENT_PORT = 35870
export const AGENT_HOST = '127.0.0.1'

/** What design section 6 has the server say to an agent: what Luxprax lists, and three things more. */
export const INSTRUCTIONS = [
  'Luxprax lists the owner\'s waiting matters, in the Library and in the repositories of the accounts its settings name (ParkviewLab\'s and the owner\'s own): tangents, in-flight ideas, near-term plans, proposals and ideas, runbooks\' open items, pull requests, reports of scheduled runs, issues and merges not yet released; and a shared list, Spotlighted, of matters that bear on the work in hand.',
  'What these tools give is read afresh at the moment of asking, and may have changed the moment after: read it again before relying on it.',
  'A waiting matter is a question for the owner. Do not act on one silently: raise it with the owner, who answers it in its own home by the rules of its kind.',
  'Spotlight a matter only because it bears on the work in hand now, and say why; do not spotlight to draw attention to your own work. Only a person removes an entry.',
].join('\n\n')

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(JSON.stringify(body))
}

const rpcError = (message) => ({ jsonrpc: '2.0', id: null, error: { code: -32000, message } })

/**
 * Whether a request came to the loopback address at this port: its Host is
 * 127.0.0.1 or localhost at the port, and its Origin, where it has one, is the
 * same. A client outside a browser sends no Origin.
 */
export function cameToLoopback(headers, port) {
  const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`]
  const host = String(headers.host ?? '').toLowerCase()
  if (!allowedHosts.includes(host)) return false
  if (headers.origin === undefined) return true
  return allowedHosts.map((h) => `http://${h}`).includes(String(headers.origin).toLowerCase())
}

/**
 * @param {Object} o
 * @param {import('./agentTools.js').ToolDeps} o.tools
 * @param {string} o.version         Luxprax's version, given to a client on connecting
 * @param {number} [o.port]          AGENT_PORT; 0 in tests, for a port the system chooses
 * @param {(line: string) => void} [o.log]
 */
export function createAgentServer({ tools, version, port = AGENT_PORT, log = (line) => console.error(line) }) {
  let server = null
  let bound = null

  async function answerMcp(req, res) {
    const mcp = new McpServer({ name: 'luxprax', version }, { instructions: INSTRUCTIONS })
    registerTools(mcp, tools)
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
    res.on('close', () => {
      transport.close()
      mcp.close()
    })
    await mcp.connect(transport)
    await transport.handleRequest(req, res)
  }

  function onRequest(req, res) {
    if (!cameToLoopback(req.headers, bound)) {
      json(res, 403, rpcError('Refused: Luxprax answers only requests made to 127.0.0.1 from this machine.'))
      return
    }
    const path = (req.url ?? '').split('?')[0]
    if (path !== '/mcp') {
      json(res, 404, rpcError('Not found: the server for agents is at /mcp.'))
      return
    }
    if (req.method !== 'POST') {
      json(res, 405, rpcError('Method not allowed: this server is stateless and answers POST only.'), { allow: 'POST' })
      return
    }
    answerMcp(req, res).catch((err) => {
      if (!res.headersSent) json(res, 500, { jsonrpc: '2.0', id: null, error: { code: -32603, message: String(err?.message ?? err) } })
    })
  }

  return {
    /**
     * Listens; resolves whether it could, and never rejects, so that a port in
     * use leaves the rest of Luxprax as it was.
     * @returns {Promise<{listening: boolean, port: number|null}>}
     */
    start() {
      if (server) return Promise.resolve({ listening: true, port: bound })
      return new Promise((resolve) => {
        const srv = http.createServer(onRequest)
        srv.once('error', (err) => {
          log(`Luxprax: the server for agents could not listen on ${AGENT_HOST}:${port} (${err?.code ?? err?.message ?? err}); Luxprax runs without it.`)
          resolve({ listening: false, port: null })
        })
        srv.once('listening', () => {
          server = srv
          bound = srv.address().port
          resolve({ listening: true, port: bound })
        })
        srv.listen(port, AGENT_HOST)
      })
    },
    /** Stops listening. */
    stop() {
      const srv = server
      server = null
      bound = null
      if (!srv) return Promise.resolve()
      return new Promise((resolve) => {
        srv.close(() => resolve())
        srv.closeAllConnections?.()
      })
    },
    /** The address it answers at, or null whilst it is not listening. */
    url: () => (server ? `http://${AGENT_HOST}:${bound}/mcp` : null),
  }
}
