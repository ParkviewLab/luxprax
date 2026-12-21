// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The server for agents (design section 6). A real MCP client, the SDK's own
// over its Streamable HTTP transport, calls each tool on a server listening on
// the loopback address at a port the system chooses. The reading is made of
// invented matters, and the Spotlighted note is a copy of the fixture note in
// a fresh folder under the system's temporary directory: never the real
// Library.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, mkdirSync, copyFileSync, cpSync, readFileSync, rmSync } from 'node:fs'
import net from 'node:net'
import http from 'node:http'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { CATEGORIES } from '../src/main/readers/matter.js'
import { createAgentServer, cameToLoopback, AGENT_PORT, INSTRUCTIONS } from '../src/main/agentServer.js'
import { TOOL_NAMES, KEPT_READINGS, sessionTitle } from '../src/main/agentTools.js'

const fixtureNote = fileURLToPath(new URL('./fixtures/spotlight/Spotlighted.md', import.meta.url))
const home = '/home/someone'
const today = '2026-12-05'

let library, note, server, client, reads, spotlightedCalls, result

/** The invented matters, under the temporary Library. */
function matters() {
  const tangent = (name, due, discovered) => ({
    category: 'tangents',
    id: `${library}/Tangents/Discovered Tangents/${name}.md`,
    what: name,
    where: { kind: 'file', path: `${library}/Tangents/Discovered Tangents/${name}.md` },
    why: `${name} waits on the release`,
    due,
    facts: { project: 'example-tool', discovered, status: 'open' },
  })
  const runbookPath = `${home}/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/library.md`
  return [
    tangent('A cache for the lookups', '2026-12-01', '2026-11-01'),
    tangent('A later tangent', '2026-12-20', '2026-10-01'),
    tangent('An overdue tangent', '2026-11-20', '2026-11-10'),
    tangent('An undated tangent', null, '2026-09-01'),
    {
      category: 'proposals',
      id: `${library}/Proposals/Better tangents`,
      what: 'Better tangents',
      where: { kind: 'book', path: `${library}/Proposals/Better tangents` },
      why: null,
      due: null,
      facts: { status: 'proposal', note: `${library}/Proposals/Better tangents/00 - Better tangents.md` },
    },
    {
      category: 'runbooks',
      id: `${runbookPath}:40`,
      what: 'Check the backup of the Library.',
      where: { kind: 'file', path: runbookPath, line: 40, heading: 'Open items', find: 'Check the backup of the Library.' },
      why: null,
      due: null,
      facts: { project: 'Development-Lab', repository: 'ExampleOrg/Development-Lab', runbook: 'library.md', line: 40 },
    },
    {
      category: 'issues',
      id: 'ExampleOrg/example-app#14',
      what: 'The importer drops a field',
      where: { kind: 'url', url: 'https://github.com/ExampleOrg/example-app/issues/14' },
      why: null,
      due: null,
      facts: { repository: 'ExampleOrg/example-app', number: 14, status: 'open', opened: '2026-11-02' },
    },
    {
      category: 'issues',
      id: 'ExampleOrg/example-app#16',
      what: 'The exporter loses the dates',
      where: { kind: 'url', url: 'https://github.com/ExampleOrg/example-app/issues/16' },
      why: null,
      due: null,
      facts: { repository: 'ExampleOrg/example-app', number: 16, status: 'open', opened: '2026-10-02' },
    },
    {
      category: 'issues',
      id: 'ExampleOrg/other#3',
      what: 'Another repository',
      where: { kind: 'url', url: 'https://github.com/ExampleOrg/other/issues/3' },
      why: null,
      due: null,
      facts: { repository: 'ExampleOrg/other', number: 3, status: 'open', opened: '2026-11-03' },
    },
  ]
}

/** A reading in readAll's shape; `notCurrent` names categories marked so, `unread` those never read. */
function makeReading({ notCurrent = [], unread = [] } = {}) {
  const all = matters()
  const rows = CATEGORIES.map((c) => {
    if (unread.includes(c.id)) return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading: null, due: null, outstanding: null, notCurrent: true, error: 'gh could not be run' }
    const ms = all.filter((m) => m.category === c.id)
    const due = c.canBeDue ? ms.filter((m) => m.due != null && m.due <= today).length : null
    return { id: c.id, label: c.label, canBeDue: c.canBeDue, reading: { matters: ms }, due, outstanding: ms.length, notCurrent: notCurrent.includes(c.id), error: null }
  })
  return { rows, totalDue: rows.reduce((n, r) => n + (r.due ?? 0), 0) }
}

async function startServer(o = {}) {
  server = createAgentServer({
    version: '9.9.9',
    port: 0,
    log: o.log ?? (() => {}),
    tools: {
      read: async () => (reads++, result),
      settings: () => ({ library }),
      home,
      today: () => today,
      now: () => Date.parse('2026-12-05T12:00:00Z'),
      afterSpotlight: () => spotlightedCalls++,
    },
  })
  return server.start()
}

async function connect() {
  client = new Client({ name: 'luxprax-test', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(server.url())))
}

async function call(name, args = {}) {
  const res = await client.callTool({ name, arguments: args })
  return { res, text: res.content[0].text, body: res.isError ? null : safeJson(res.content[0].text) }
}

function safeJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

beforeEach(async () => {
  library = mkdtempSync(join(tmpdir(), 'luxprax-agents-'))
  mkdirSync(join(library, 'Luxprax'))
  note = join(library, 'Luxprax', 'Spotlighted.md')
  copyFileSync(fixtureNote, note)
  reads = 0
  spotlightedCalls = 0
  result = makeReading()
  await startServer()
  await connect()
})

afterEach(async () => {
  try {
    await client?.close()
  } catch {
    // already closed
  }
  await server?.stop()
  rmSync(library, { recursive: true, force: true })
  client = null
  server = null
})

describe('the server for agents', () => {
  it('answers at 127.0.0.1, on the port fixed for it', () => {
    expect(AGENT_PORT).toBe(35870)
    expect(server.url()).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/)
  })

  it('offers exactly the five tools', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual([...TOOL_NAMES].sort())
    expect(names).toEqual(['counts', 'list_spotlighted', 'list_waiting', 'search', 'spotlight'])
  })

  it('gives an agent the three things of design section 6', () => {
    const said = client.getInstructions()
    expect(said).toBe(INSTRUCTIONS)
    expect(said).toMatch(/may have changed the moment after: read it again before relying on it/)
    expect(said).toMatch(/question for the owner\. Do not act on one silently/)
    expect(said).toMatch(/bears on the work in hand now, and say why; do not spotlight to draw attention to your own work/)
  })

  it('reads afresh for every answer', async () => {
    await call('counts')
    await call('counts')
    expect(reads).toBe(2)
  })
})

describe('counts', () => {
  it('gives the nine rows in the window\'s order, with its labels, and the total due', async () => {
    const { body } = await call('counts')
    expect(body.rows.map((r) => r.label)).toEqual(CATEGORIES.map((c) => c.label))
    expect(body.rows[2].label).toBe('Near-term Plans')
    const tangents = body.rows.find((r) => r.category === 'tangents')
    expect(tangents).toMatchObject({ due: 2, outstanding: 4, can_be_due: true })
    expect(body.rows.find((r) => r.category === 'issues')).toMatchObject({ due: null, outstanding: 3, can_be_due: false })
    expect(body.total_due).toBe(2)
    expect(body.total_due_note).toBeNull()
  })

  it('marks a figure that is not current, and never gives an unread figure as nought', async () => {
    result = makeReading({ notCurrent: ['issues'], unread: ['proposals'] })
    const { body } = await call('counts')
    expect(body.rows.find((r) => r.category === 'issues').notes).toContain('not current')
    const proposals = body.rows.find((r) => r.category === 'proposals')
    expect(proposals).toMatchObject({ due: null, outstanding: null })
    expect(proposals.notes).toContain('not current')
    expect(proposals.problems).toContain('Not read: gh could not be run')
    expect(body.total_due).toBeNull()
    expect(body.total_due_note).toMatch(/Not known/)
  })
})

describe('list_waiting', () => {
  it('lists a category in the window\'s order: due first, most overdue first, then the rest oldest first', async () => {
    const { body } = await call('list_waiting', { category: 'tangents' })
    expect(body.categories).toHaveLength(1)
    const list = body.categories[0]
    expect(list.label).toBe('Tangents')
    expect(list.matters.map((m) => m.what)).toEqual(['An overdue tangent', 'A cache for the lookups', 'An undated tangent', 'A later tangent'])
  })

  it('gives each matter what an opened row shows, where it lives, and its link', async () => {
    const { body } = await call('list_waiting', { category: 'tangents' })
    const m = body.categories[0].matters[0]
    expect(m).toMatchObject({
      what: 'An overdue tangent',
      project: 'example-tool',
      why: 'An overdue tangent waits on the release',
      due: '2026-11-20',
      is_due: true,
      state: 'open',
      facts: { discovered: '2026-11-10' },
      where: { path: `${library}/Tangents/Discovered Tangents/An overdue tangent.md` },
      link: '[[Tangents/Discovered Tangents/An overdue tangent|An overdue tangent]]',
    })
    expect(m.facts).not.toHaveProperty('status')
  })

  it('gives the absolute path, line and heading of a file, a book\'s description note, and an address', async () => {
    const { body } = await call('list_waiting')
    expect(body.categories.map((c) => c.category)).toEqual(CATEGORIES.map((c) => c.id))
    const of = (id) => body.categories.find((c) => c.category === id).matters
    expect(of('runbooks')[0].where).toEqual({ path: `${home}/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/library.md`, line: 40, heading: 'Open items' })
    expect(of('runbooks')[0].link).toBe('[Check the backup of the Library.](<~/dev/github/ExampleOrg/Development-Lab/Development-Lab-main/runbooks/library.md#Open items>)')
    expect(of('proposals')[0].where).toEqual({ path: `${library}/Proposals/Better tangents/00 - Better tangents.md`, book_folder: `${library}/Proposals/Better tangents` })
    expect(of('proposals')[0].state).toBe('proposal')
    expect(of('issues')[0]).toMatchObject({ what: 'The exporter loses the dates', where: { url: 'https://github.com/ExampleOrg/example-app/issues/16' }, link: '[example-app#16](https://github.com/ExampleOrg/example-app/issues/16)', state: null })
  })

  it('gives only those due', async () => {
    const { body } = await call('list_waiting', { only_due: true })
    const all = body.categories.flatMap((c) => c.matters.map((m) => m.what))
    expect(all).toEqual(['An overdue tangent', 'A cache for the lookups'])
  })

  it('gives only those of a named project or repository', async () => {
    const byName = (await call('list_waiting', { category: 'issues', project: 'example-app' })).body.categories[0].matters
    expect(byName.map((m) => m.what)).toEqual(['The exporter loses the dates', 'The importer drops a field'])
    const byRepo = (await call('list_waiting', { project: 'exampleorg/OTHER' })).body.categories.flatMap((c) => c.matters)
    expect(byRepo.map((m) => m.what)).toEqual(['Another repository'])
    const both = (await call('list_waiting', { project: 'example-tool', only_due: true })).body.categories.flatMap((c) => c.matters)
    expect(both.map((m) => m.what)).toEqual(['An overdue tangent', 'A cache for the lookups'])
  })

  it('refuses a category it does not know', async () => {
    const res = await client.callTool({ name: 'list_waiting', arguments: { category: 'plans' } })
    expect(res.isError).toBe(true)
  })

  it('gives a category in pages: its total, the first position, and the position to ask for next', async () => {
    const { body } = await call('list_waiting', { category: 'tangents' })
    expect(body.categories[0]).toMatchObject({ count: 4, offset: 0, next_offset: null })
    const { reading } = body
    const later = (await call('list_waiting', { category: 'tangents', offset: 2, reading })).body.categories[0]
    expect(later).toMatchObject({ count: 4, offset: 2, next_offset: null })
    expect(later.matters.map((m) => m.what)).toEqual(['An undated tangent', 'A later tangent'])
    const beyond = (await call('list_waiting', { category: 'tangents', offset: 4, reading })).body.categories[0]
    expect(beyond).toMatchObject({ count: 4, offset: 4, next_offset: null, matters: [] })
  })

  it('reads afresh for a first page, and gives a later page from that same reading, with its number', async () => {
    reads = 0
    const { body } = await call('list_waiting', { category: 'tangents' })
    expect(reads).toBe(1)
    expect(body.reading).toEqual(expect.any(Number))
    const again = await call('list_waiting', { category: 'tangents', offset: 2, reading: body.reading })
    expect(reads).toBe(1)
    expect(again.body).toMatchObject({ reading: body.reading, categories: [{ count: 4, offset: 2 }] })
  })

  it('gives a later page from the reading of its first, even where other calls have read again in between', async () => {
    const { reading } = (await call('list_waiting', { category: 'tangents' })).body
    const first = result
    result = makeReading() // calls for other categories read again, and the window does
    await call('list_waiting', { category: 'runbooks' })
    reads = 0
    const later = await call('list_waiting', { category: 'tangents', offset: 2, reading })
    expect(later.res.isError).toBeFalsy()
    expect(later.body).toMatchObject({ reading, categories: [{ count: 4, offset: 2 }] })
    expect(reads).toBe(0)
    result = first
  })

  it('refuses a later page whose reading is no longer held, or where no reading is given, and reads nothing', async () => {
    const { reading } = (await call('list_waiting', { category: 'tangents' })).body
    for (let i = 0; i < KEPT_READINGS; i++) {
      result = makeReading()
      await call('list_waiting', { category: 'runbooks' })
    }
    reads = 0
    const gone = await call('list_waiting', { category: 'tangents', offset: 2, reading })
    expect(gone.res.isError).toBe(true)
    expect(gone.text).toMatch(/^Luxprax no longer holds the reading of the first page: it keeps the last 10 readings/)
    expect((await call('list_waiting', { category: 'tangents', offset: 2, reading: 999999 })).text).toMatch(/^Luxprax no longer holds the reading/)
    const wanting = await call('list_waiting', { category: 'tangents', offset: 2 })
    expect(wanting.res.isError).toBe(true)
    expect(wanting.text).toMatch(/^A later page \(offset above 0\) is given only with reading/)
    expect(reads).toBe(0)
    result = makeReading() // what the next reading gives
    const fresh = (await call('list_waiting', { category: 'tangents' })).body
    expect(fresh.reading).not.toBe(reading) // each new reading has a number of its own
  })

  it('gives every category offset 0 and next_offset null when no category is named', async () => {
    const { body } = await call('list_waiting')
    expect(body.categories).toHaveLength(9)
    for (const c of body.categories) expect(c).toMatchObject({ offset: 0, next_offset: null })
  })

  it('refuses an offset without a category, or one that is not a whole number of 0 or more, and reads nothing', async () => {
    const alone = await call('list_waiting', { offset: 0 })
    expect(alone.res.isError).toBe(true)
    expect(alone.text).toMatch(/^offset is taken only with category/)
    expect(reads).toBe(0)
    expect((await client.callTool({ name: 'list_waiting', arguments: { category: 'tangents', offset: -1 } })).isError).toBe(true)
    expect((await client.callTool({ name: 'list_waiting', arguments: { category: 'tangents', offset: 1.5 } })).isError).toBe(true)
  })

  it('tells an agent, in the tool\'s own description, to name a category and ask until next_offset is null', async () => {
    const tool = (await client.listTools()).tools.find((t) => t.name === 'list_waiting')
    expect(tool.description).toMatch(/Name one category/)
    expect(tool.description).toMatch(/go on until next_offset is null/)
    expect(tool.inputSchema.properties.offset).toMatchObject({ type: 'integer', minimum: 0 })
    expect(tool.inputSchema.properties.offset.description).toMatch(/next_offset/)
    expect(tool.description).toMatch(/reading set to the reading of the first answer/)
    expect(tool.inputSchema.properties.reading).toMatchObject({ type: 'integer', minimum: 1 })
  })
})

describe('list_spotlighted', () => {
  it('gives the entries as the window shows them, with whether each matter is gone', async () => {
    const { body } = await call('list_spotlighted')
    expect(body.exists).toBe(true)
    expect(body.entries.map((e) => e.project)).toEqual(['Development-Lab', 'example-app', 'example-app', 'example-tool', 'example-tool', 'handbook', null])
    const issue14 = body.entries.find((e) => e.link?.includes('/issues/14'))
    expect(issue14).toMatchObject({ project: 'example-app', why: 'blocks the importer', added: '2026-11-30', by: 'an agent (session "Importer")', gone: false, state: 'outstanding', category: 'GitHub issues' })
    const issue15 = body.entries.find((e) => e.link?.includes('/issues/15'))
    expect(issue15).toMatchObject({ gone: true, state: 'no longer outstanding' })
  })

  it('gives the entries of one project', async () => {
    const { body } = await call('list_spotlighted', { project: 'EXAMPLE-TOOL' })
    expect(body.count).toBe(2)
    expect(body.entries.every((e) => e.project === 'example-tool')).toBe(true)
  })
})

describe('spotlight', () => {
  it('adds one entry through the window\'s path, naming the session that added it', async () => {
    const { res, text } = await call('spotlight', { link: '[[Tangents/Discovered Tangents/An overdue tangent|An overdue tangent]]', why: 'bears on the release', session: 'Release · 0.3.0 "final"' })
    expect(res.isError).toBeFalsy()
    expect(text).toBe('Spotlighted: An overdue tangent, under the project example-tool.')
    const lines = readFileSync(note, 'utf-8').split('\n')
    const added = lines.find((l) => l.includes('An overdue tangent'))
    expect(added).toBe(`- [[Tangents/Discovered Tangents/An overdue tangent|An overdue tangent]] · project: example-tool · added ${today} by an agent (session "Release - 0.3.0 'final'") · why: bears on the release`)
    // It stands among the entries, before "Removed".
    expect(lines.indexOf(added)).toBeLessThan(lines.indexOf('## Removed'))
    expect(spotlightedCalls).toBe(1)
    const listed = (await call('list_spotlighted', { project: 'example-tool' })).body.entries
    expect(listed.find((e) => e.title === 'An overdue tangent')).toMatchObject({ by: `an agent (session "Release - 0.3.0 'final'")`, gone: false })
  })

  it('takes every link list_waiting gives', async () => {
    const { body } = await call('list_waiting')
    const links = body.categories.flatMap((c) => c.matters.map((m) => m.link))
    let added = 0
    for (const link of links) {
      const { res, text } = await call('spotlight', { link, why: 'a test', session: 'Tests' })
      if (res.isError) expect(text).toMatch(/^It is already spotlighted/)
      else added++
    }
    // The fixture note already holds the tangent, the issue 14 and the runbook's item.
    expect(added).toBe(links.length - 3)
  })

  it('puts the project the caller gives, or none where neither is known', async () => {
    await call('spotlight', { link: '[[Proposals/Better tangents/00 - Better tangents|Better tangents]]', why: 'next', session: 'S', project: 'luxprax' })
    expect(readFileSync(note, 'utf-8')).toMatch(/\[\[Proposals\/Better tangents\/00 - Better tangents\|Better tangents\]\] · project: luxprax · added/)
  })

  it('refuses a link that names no outstanding matter, and writes nothing', async () => {
    const before = readFileSync(note, 'utf-8')
    const gone = await call('spotlight', { link: '[example-app#15](https://github.com/ExampleOrg/example-app/issues/15)', why: 'x', session: 'S' })
    expect(gone.res.isError).toBe(true)
    expect(gone.text).toMatch(/names no outstanding matter/)
    const strange = await call('spotlight', { link: '[A page](https://example.org/x)', why: 'x', session: 'S' })
    expect(strange.text).toMatch(/names no outstanding matter/)
    const nonsense = await call('spotlight', { link: 'no link at all', why: 'x', session: 'S' })
    expect(nonsense.text).toMatch(/not a link Luxprax can read/)
    expect(readFileSync(note, 'utf-8')).toBe(before)
    expect(spotlightedCalls).toBe(0)
  })

  it('refuses an entry already in the list, saying which', async () => {
    const before = readFileSync(note, 'utf-8')
    const { res, text } = await call('spotlight', { link: '[example-app#14](https://github.com/ExampleOrg/example-app/issues/14)', why: 'x', session: 'S' })
    expect(res.isError).toBe(true)
    expect(text).toBe('It is already spotlighted: example-app#14.')
    expect(readFileSync(note, 'utf-8')).toBe(before)
  })

  it('refuses where the category that could hold the matter was not read, rather than calling it gone', async () => {
    result = makeReading({ unread: ['issues'] })
    const { res, text } = await call('spotlight', { link: '[example-app#16](https://github.com/ExampleOrg/example-app/issues/16)', why: 'x', session: 'S' })
    expect(res.isError).toBe(true)
    expect(text).toMatch(/cannot be told/)
  })

  it('refuses without the reason or the session', async () => {
    const link = '[example-app#16](https://github.com/ExampleOrg/example-app/issues/16)'
    expect((await call('spotlight', { link, why: '  ', session: 'S' })).text).toBe('Say why it needs attention now.')
    expect((await call('spotlight', { link, why: 'x', session: ' ' })).text).toMatch(/title of the session/)
  })

  it('makes a session title safe for the line', () => {
    expect(sessionTitle(' A  · "b"\n c ')).toBe("A - 'b' c")
  })
})

describe('search', () => {
  /** Gives the named tangent what a reader gives the search. */
  function searchable(name, s) {
    result.rows.find((r) => r.id === 'tangents').reading.matters.find((m) => m.what === name).search = s
  }

  it('is listed as read-only, saying what it matches and in what order', async () => {
    const tool = (await client.listTools()).tools.find((t) => t.name === 'search')
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false })
    expect(tool.description).toMatch(/literal string, case ignored/)
    expect(tool.description).toMatch(/only the waiting matters/)
    expect(tool.description).toMatch(/newest first by the day each was raised/)
    expect(tool.description).toMatch(/Engineering Dashboard is matched on its title and its repository alone/)
    expect(tool.description).toMatch(/A category never read is given too/)
    expect(tool.description).toMatch(/So is a category with no match whose reading is not current/)
    expect(tool.inputSchema.required).toEqual(['query'])
  })

  it('gives the matches grouped by category in the window\'s order, with the reason and the link list_waiting gives', async () => {
    const { body } = await call('search', { query: '  TANGENT ' })
    expect(body).toMatchObject({ query: 'TANGENT', reading: expect.any(Number), total: 4 })
    expect(body.groups.map((g) => [g.id, g.label, g.count])).toEqual([['tangents', 'Tangents', 3], ['proposals', 'Proposals and ideas', 1]])
    const tangents = body.groups[0].matches
    expect(tangents.map((m) => m.what)).toEqual(['A later tangent', 'An overdue tangent', 'An undated tangent'])
    const listed = (await call('list_waiting', { category: 'tangents' })).body.categories[0].matters.find((m) => m.what === 'An overdue tangent')
    expect(tangents[1]).toEqual({ ...listed, kind: 'tangents', reason: 'in the title', raised: null })
    const { res, text } = await call('spotlight', { link: body.groups[1].matches[0].link, why: 'a test', session: 'Tests' })
    expect(res.isError, text).toBeFalsy()
  })

  it('gives a matter matched on its text with its day raised, and never its text', async () => {
    searchable('A cache for the lookups', { provenance: [], body: 'The lookups are slow on a cold start.', raised: '2026-11-30' })
    const { body } = await call('search', { query: 'cold start' })
    expect(body.total).toBe(1)
    expect(body.groups[0].matches[0]).toMatchObject({ what: 'A cache for the lookups', kind: 'tangents', reason: 'mentioned in the text', raised: '2026-11-30' })
    const sent = JSON.stringify(body.groups)
    expect(sent).not.toMatch(/slow on a cold start/)
    expect(sent).not.toMatch(/"(search|body)"/)
  })

  it('gives a category never read, with or without category, as list_waiting gives it', async () => {
    result = makeReading({ unread: ['issues'] })
    const listed = (await call('list_waiting', { category: 'issues' })).body.categories[0]
    const { not_current, problems, count, offset, next_offset } = listed
    const unread = { id: 'issues', label: listed.label, not_current, problems, count, offset, next_offset, matches: [] }
    expect(unread).toMatchObject({ not_current: true, problems: ['Not read: gh could not be run'], count: 0 })
    const { body } = await call('search', { query: 'tangent' })
    expect(body.total).toBe(4)
    expect(body.groups.map((g) => g.id)).toEqual(['tangents', 'proposals', 'issues'])
    expect(body.groups[2]).toEqual(unread)
    expect((await call('search', { query: 'tangent', category: 'issues' })).body.groups).toEqual([unread])
  })

  it('gives a category with no match whose reading is not current, as list_waiting gives it', async () => {
    result = makeReading({ notCurrent: ['issues'] })
    const listed = (await call('list_waiting', { category: 'issues' })).body.categories[0]
    const { not_current, problems, offset, next_offset } = listed
    const stale = { id: 'issues', label: listed.label, not_current, problems, count: 0, offset, next_offset, matches: [] }
    expect(stale).toMatchObject({ not_current: true, problems: ['Not current: part of this could not be read.'] })
    const { body } = await call('search', { query: 'tangent' })
    expect(body.total).toBe(4)
    expect(body.groups.map((g) => g.id)).toEqual(['tangents', 'proposals', 'issues'])
    expect(body.groups[2]).toEqual(stale)
  })

  it('refuses a query shorter than two characters after trimming, and reads nothing', async () => {
    reads = 0
    for (const query of ['', ' ', ' x ']) {
      const { res, text } = await call('search', { query })
      expect(res.isError).toBe(true)
      expect(text).toMatch(/^Nothing was searched: a search needs at least 2 characters/)
    }
    expect(reads).toBe(0)
  })

  it('gives a named category in pages from the reading of its first, as list_waiting does', async () => {
    const first = (await call('search', { query: 'tangent', category: 'tangents' })).body
    expect(first.groups).toHaveLength(1)
    expect(first.groups[0]).toMatchObject({ id: 'tangents', count: 3, offset: 0, next_offset: null })
    result = makeReading() // another call, or the window, reads again
    await call('list_waiting', { category: 'runbooks' })
    reads = 0
    const later = (await call('search', { query: 'tangent', category: 'tangents', offset: 2, reading: first.reading })).body
    expect(reads).toBe(0)
    expect(later).toMatchObject({ reading: first.reading, groups: [{ id: 'tangents', count: 3, offset: 2, next_offset: null }] })
    expect(later.groups[0].matches.map((m) => m.what)).toEqual(['An undated tangent'])
    const none = (await call('search', { query: 'tangent', category: 'issues' })).body
    expect(none.groups).toEqual([expect.objectContaining({ id: 'issues', count: 0, matches: [] })])
  })

  it('refuses a later page as list_waiting does: no reading, a reading no longer held, or an offset without a category', async () => {
    const { reading } = (await call('search', { query: 'tangent', category: 'tangents' })).body
    for (let i = 0; i < KEPT_READINGS; i++) {
      result = makeReading()
      await call('list_waiting', { category: 'runbooks' })
    }
    reads = 0
    const gone = await call('search', { query: 'tangent', category: 'tangents', offset: 2, reading })
    const listGone = await call('list_waiting', { category: 'tangents', offset: 2, reading })
    expect(gone.res.isError).toBe(true)
    expect(gone.text).toBe(listGone.text)
    const wanting = await call('search', { query: 'tangent', category: 'tangents', offset: 2 })
    expect(wanting.text).toBe((await call('list_waiting', { category: 'tangents', offset: 2 })).text)
    const alone = await call('search', { query: 'tangent', offset: 0 })
    expect(alone.text).toBe((await call('list_waiting', { offset: 0 })).text)
    expect(reads).toBe(0)
  })
})

/** A raw request to the server, with the headers given. */
function request(method, headers, path = '/mcp') {
  const { port } = new URL(server.url())
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers } }, (res) => {
      let body = ''
      res.on('data', (c) => (body += c))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end(method === 'POST' ? JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) : undefined)
  })
}

describe('what reaches the server', () => {
  it('refuses a request whose Host is not the loopback address', async () => {
    const r = await request('POST', { host: 'attacker.example:35870' })
    expect(r.status).toBe(403)
    expect(r.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('refuses a request whose Origin is not the loopback address', async () => {
    const { port } = new URL(server.url())
    const r = await request('POST', { host: `127.0.0.1:${port}`, origin: 'http://attacker.example' })
    expect(r.status).toBe(403)
    expect(r.headers['access-control-allow-origin']).toBeUndefined()
    expect((await request('POST', { host: `127.0.0.1:${port}`, origin: 'null' })).status).toBe(403)
  })

  it('answers a request from the loopback address, with no CORS headers', async () => {
    const { port } = new URL(server.url())
    const r = await request('POST', { host: `localhost:${port}`, origin: `http://localhost:${port}` })
    expect(r.status).toBe(200)
    expect(Object.keys(r.headers).filter((h) => h.startsWith('access-control-'))).toEqual([])
    expect(JSON.parse(r.body).result.tools).toHaveLength(5)
  })

  it('answers GET and DELETE with 405, and another path with 404', async () => {
    const { port } = new URL(server.url())
    expect((await request('GET', { host: `127.0.0.1:${port}` })).status).toBe(405)
    expect((await request('DELETE', { host: `127.0.0.1:${port}` })).status).toBe(405)
    expect((await request('POST', { host: `127.0.0.1:${port}` }, '/other')).status).toBe(404)
  })

  it('judges Host and Origin by the port it is bound to', () => {
    expect(cameToLoopback({ host: '127.0.0.1:35870' }, 35870)).toBe(true)
    expect(cameToLoopback({ host: 'localhost:35870', origin: 'http://localhost:35870' }, 35870)).toBe(true)
    expect(cameToLoopback({ host: '127.0.0.1:35871' }, 35870)).toBe(false)
    expect(cameToLoopback({ host: '127.0.0.1:35870', origin: 'https://127.0.0.1:35870' }, 35870)).toBe(false)
    expect(cameToLoopback({}, 35870)).toBe(false)
  })
})

describe('a port that cannot be bound', () => {
  it('leaves Luxprax running, says so in one line, and throws nothing', async () => {
    const holder = net.createServer()
    await new Promise((res) => holder.listen(0, '127.0.0.1', res))
    const taken = holder.address().port
    const lines = []
    const second = createAgentServer({ version: '9.9.9', port: taken, log: (l) => lines.push(l), tools: { read: async () => result, settings: () => ({ library }), home, today: () => today } })
    await expect(second.start()).resolves.toEqual({ listening: false, port: null })
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(new RegExp(`could not listen on 127\\.0\\.0\\.1:${taken} \\(EADDRINUSE\\); Luxprax runs without it\\.`))
    expect(second.url()).toBeNull()
    await second.stop()
    await new Promise((res) => holder.close(res))
  })
})

/** The kinds the fixtures hold matters of. */
const KINDS_IN_FIXTURES = ['tangents', 'inflight', 'proposals', 'runbooks', 'pullRequests', 'scheduledRuns', 'issues', 'unreleased']

describe('over the real readers', () => {
  it('lists the matters the readers find in the fixtures, and spotlight takes every link it gives', async () => {
    const { readAll } = await import('../src/main/readers/index.js')
    const { deps: fakeDeps, recorded, settings: ghSettings } = await import('./readers/github-fakes.js')
    const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url))
    // A copy of the fixture Library, since spotlight writes to its note.
    const vault = join(library, 'vault')
    cpSync(join(fixtures, 'library', 'vault'), vault, { recursive: true })
    mkdirSync(join(vault, 'Luxprax'), { recursive: true })
    copyFileSync(fixtureNote, join(vault, 'Luxprax', 'Spotlighted.md'))
    const settings = {
      ...ghSettings,
      library: vault,
      repositoryFolders: [join(fixtures, 'files', 'repos', 'ParkviewLab'), join(fixtures, 'files', 'repos', 'garycoding')],
      runbooksRepository: 'Development-Lab',
    }
    const d = { ...fakeDeps({ answers: { '/api/v1/pull-requests': { body: recorded.pullRequests() }, '/api/v1/repositories': { body: recorded.repositories() } } }), home: join(fixtures, 'library', 'home-macos') }
    await client.close()
    await server.stop()
    server = createAgentServer({ version: '9.9.9', port: 0, log: () => {}, tools: { read: () => readAll(settings, d), settings: () => settings, home: d.home, today: () => today } })
    await server.start()
    await connect()

    const { body } = await call('list_waiting')
    const kinds = body.categories.filter((c) => c.matters.length).map((c) => c.category)
    expect(kinds).toEqual(KINDS_IN_FIXTURES)
    const links = body.categories.flatMap((c) => c.matters.map((m) => m.link))
    expect(links.every(Boolean)).toBe(true)
    // Two in-flight ideas with one heading in one file share a link (path and
    // heading, decisions of 4 December 2026), so the second is refused as already in the list.
    const seen = new Set()
    for (const link of links) {
      const { res, text } = await call('spotlight', { link, why: 'a test', session: 'Tests' })
      if (seen.has(link)) expect(text).toMatch(/^It is already spotlighted/)
      else expect(res.isError, text).toBeFalsy()
      seen.add(link)
    }
    // Every matter is now in the list, as outstanding, under the link list_waiting gave.
    const listed = (await call('list_spotlighted')).body.entries
    expect(listed.filter((e) => e.state === 'outstanding').map((e) => e.link).sort()).toEqual([...seen].sort())
  })
})
