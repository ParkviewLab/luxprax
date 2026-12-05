// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { howToOpen, openMatter, scrinotiaLink, versionAtLeast, plistVersion } from '../src/main/opening.js'

// Matters in the shapes the readers give them.
const lib = '/home/u/Library'
const M = {
  tangent: { category: 'tangents', id: `${lib}/Tangents/Discovered Tangents/A tangent.md`, where: { kind: 'file', path: `${lib}/Tangents/Discovered Tangents/A tangent.md` }, facts: {} },
  proposal: { category: 'proposals', id: `${lib}/Proposals/A proposal`, where: { kind: 'book', path: `${lib}/Proposals/A proposal` }, facts: { note: `${lib}/Proposals/A proposal/00 - A proposal.md` } },
  planFile: { category: 'plans', id: '/home/u/dev/plans/2026-11-29-x.md', where: { kind: 'file', path: '/home/u/dev/plans/2026-11-29-x.md' }, facts: {} },
  planBook: { category: 'plans', id: `${lib}/Near-term Plans/B`, where: { kind: 'book', path: `${lib}/Near-term Plans/B` }, facts: { note: `${lib}/Near-term Plans/B/00 - B.md` } },
  idea: { category: 'inflight', id: '/r/x-main/docs/in-flight_ideas.md#An idea', where: { kind: 'file', path: '/r/x-main/docs/in-flight_ideas.md', line: 12, heading: 'An idea' }, facts: {} },
  runbookItem: { category: 'runbooks', id: '/r/dl-main/runbooks/a.md:40', where: { kind: 'file', path: '/r/dl-main/runbooks/a.md', line: 40, heading: 'Open items' }, facts: {} },
  report: { category: 'scheduledRuns', id: `${lib}/Luxprax/Weekly checks/2026-12-04 report.md`, where: { kind: 'file', path: `${lib}/Luxprax/Weekly checks/2026-12-04 report.md` }, facts: {} },
  run: { category: 'scheduledRuns', id: 's1', where: { kind: 'run', url: 'claude://claude.ai/epitaxy/s1' }, facts: { task: 'nightly-sweep', summary: 'Swept three folders.' } },
  pr: { category: 'pullRequests', id: 'ParkviewLab/x#7', where: { kind: 'url', url: 'https://github.com/ParkviewLab/x/pull/7' }, facts: {} },
  issue: { category: 'issues', id: 'garycoding/y#3', where: { kind: 'url', url: 'https://github.com/garycoding/y/issues/3' }, facts: {} },
  unreleasedOrg: { category: 'unreleased', id: 'ParkviewLab/x', where: { kind: 'repository', url: 'https://github.com/ParkviewLab/x/compare/main...develop' }, facts: { repository: 'ParkviewLab/x' } },
  unreleasedOwn: { category: 'unreleased', id: 'garycoding/y', where: { kind: 'repository', url: 'https://github.com/garycoding/y/compare/main...develop' }, facts: { repository: 'garycoding/y' } },
}
const settings = { dashboardAddress: 'http://trixie.local:35850' }
const withScrinotia = { settings, scrinotia: true }

describe('the program and the place for each kind', () => {
  it('opens a tangent’s note in Scrinotia', () => {
    expect(howToOpen(M.tangent, withScrinotia)).toMatchObject({ how: 'scrinotia', target: scrinotiaLink(M.tangent.where.path) })
  })
  it('opens a proposal’s description note, not its folder', () => {
    expect(howToOpen(M.proposal, withScrinotia).place).toEqual({ path: M.proposal.facts.note })
  })
  it('opens a plan’s file, and a Near-term book’s description note', () => {
    expect(howToOpen(M.planFile, withScrinotia).place).toEqual({ path: M.planFile.where.path })
    expect(howToOpen(M.planBook, withScrinotia).place).toEqual({ path: M.planBook.facts.note })
  })
  it('opens an in-flight idea at its heading', () => {
    const plan = howToOpen(M.idea, withScrinotia)
    expect(plan.target).toBe('scrinotia://open?path=%2Fr%2Fx-main%2Fdocs%2Fin-flight_ideas.md&heading=An+idea&line=12')
    expect(new URL(plan.target).searchParams.get('heading')).toBe('An idea')
  })
  it('opens a runbook’s open item at its heading and line', () => {
    const q = new URL(howToOpen(M.runbookItem, withScrinotia).target).searchParams
    expect([q.get('path'), q.get('heading'), q.get('line')]).toEqual(['/r/dl-main/runbooks/a.md', 'Open items', '40'])
  })
  it('opens a weekly report’s note in Scrinotia, and a run in the Claude app', () => {
    expect(howToOpen(M.report, withScrinotia).how).toBe('scrinotia')
    expect(howToOpen(M.run, withScrinotia)).toEqual({ how: 'claude', target: 'claude://claude.ai/epitaxy/s1', fallback: 'From the scheduled task nightly-sweep. Swept three folders.' })
  })
  it('opens pull requests and issues on GitHub', () => {
    expect(howToOpen(M.pr, withScrinotia)).toEqual({ how: 'browser', target: M.pr.where.url })
    expect(howToOpen(M.issue, withScrinotia)).toEqual({ how: 'browser', target: M.issue.where.url })
  })
  it('opens unreleased merges of ParkviewLab at the Dashboard when it was read from there', () => {
    expect(howToOpen(M.unreleasedOrg, { ...withScrinotia, reading: { source: 'dashboard' } })).toEqual({ how: 'browser', target: settings.dashboardAddress })
  })
  it('opens GitHub’s comparison for another account, or when the Dashboard could not be reached', () => {
    expect(howToOpen(M.unreleasedOwn, { ...withScrinotia, reading: { source: 'dashboard' } }).target).toBe(M.unreleasedOwn.where.url)
    expect(howToOpen(M.unreleasedOrg, { ...withScrinotia, reading: { source: 'gh' } }).target).toBe(M.unreleasedOrg.where.url)
  })
  it('hands the file to the system where no Scrinotia is installed', () => {
    expect(howToOpen(M.idea, { settings, scrinotia: false })).toMatchObject({ how: 'file', target: M.idea.where.path })
  })
  it('refuses an address that is not https, and a matter with no place', () => {
    expect(howToOpen({ ...M.pr, where: { kind: 'url', url: 'file:///etc/passwd' } }, withScrinotia).how).toBe('none')
    expect(howToOpen({ ...M.run, where: { kind: 'run', url: 'https://x' } }, withScrinotia).how).toBe('none')
    expect(howToOpen({ ...M.proposal, facts: {} }, withScrinotia).how).toBe('none')
  })
})

describe('carrying it out', () => {
  const sys = (files, { failExternal = false } = {}) => {
    const calls = []
    return {
      calls,
      openExternal: async (u) => {
        calls.push(['external', u])
        if (failExternal) throw new Error('no handler')
      },
      openPath: async (p) => (calls.push(['path', p]), ''),
      exists: (p) => files.includes(p),
    }
  }
  it('hands the Scrinotia link to the system when the file is there', async () => {
    const s = sys([M.tangent.where.path])
    expect(await openMatter(howToOpen(M.tangent, withScrinotia), s)).toEqual({ opened: true, message: null })
    expect(s.calls).toEqual([['external', scrinotiaLink(M.tangent.where.path)]])
  })
  it('opens the folder of a file that has gone, and says what was not found', async () => {
    const s = sys(['/r/x-main/docs'])
    const r = await openMatter(howToOpen(M.idea, withScrinotia), s)
    expect(r.message).toContain('Not found: /r/x-main/docs/in-flight_ideas.md')
    expect(s.calls).toEqual([['path', '/r/x-main/docs']])
  })
  it('says the run’s summary where the Claude app cannot show it', async () => {
    const r = await openMatter(howToOpen(M.run, withScrinotia), sys([], { failExternal: true }))
    expect(r).toEqual({ opened: false, message: 'The Claude app could not show the run. From the scheduled task nightly-sweep. Swept three folders.' })
  })
  it('hands a file to the system’s Markdown program without Scrinotia', async () => {
    const s = sys([M.planFile.where.path])
    await openMatter(howToOpen(M.planFile, { settings, scrinotia: false }), s)
    expect(s.calls).toEqual([['path', M.planFile.where.path]])
  })
})

describe('Scrinotia’s version', () => {
  it('compares versions', () => {
    expect(versionAtLeast('0.29.0', '0.27.0')).toBe(true)
    expect(versionAtLeast('0.27.0', '0.27.0')).toBe(true)
    expect(versionAtLeast('0.26.9', '0.27.0')).toBe(false)
    expect(versionAtLeast('1.0.0-dev0', '0.27.0')).toBe(true)
  })
  it('reads the version from an Info.plist', () => {
    expect(plistVersion('<dict><key>CFBundleShortVersionString</key>\n\t<string>0.29.0</string></dict>')).toBe('0.29.0')
    expect(plistVersion('binary')).toBe(null)
  })
})
