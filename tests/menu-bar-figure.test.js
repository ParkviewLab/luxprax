// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, it, expect } from 'vitest'
import { COLOURS, MEASURES, countText, drawFigure, drawScript, figureState } from '../src/main/tray-figure.js'

/** A canvas that records what is drawn on it, with text 7 points to a character. */
function fakeDocument() {
  const calls = []
  const canvas = { width: 0, height: 0, toDataURL: (type) => `data:${type};fake` }
  const ctx = new Proxy(
    { measureText: (text) => ({ width: text.length * 7 }), globalCompositeOperation: 'source-over' },
    {
      get(target, name) {
        if (name in target) return target[name]
        return (...args) => calls.push({ call: name, args, fillStyle: target.fillStyle, op: target.globalCompositeOperation })
      },
      set(target, name, value) {
        target[name] = value
        calls.push({ set: name, value })
        return true
      },
    },
  )
  canvas.getContext = () => ctx
  return { doc: { createElement: () => canvas }, canvas, calls }
}

function draw(totalDue, platform, scale = 1) {
  const f = fakeDocument()
  const url = drawFigure({ ...figureState(totalDue, platform), scale, measures: MEASURES, colours: COLOURS }, f.doc)
  return { ...f, url }
}

describe('the menu-bar figure', () => {
  it('counts nothing at nought, the total above it, and 99+ above 99', () => {
    expect(countText(0)).toBe(null)
    expect(countText(null)).toBe(null)
    expect(countText(1)).toBe('1')
    expect(countText(99)).toBe('99')
    expect(countText(100)).toBe('99+')
  })

  it('is the eye alone with nothing due: a template on macOS, the light-bar colour elsewhere', () => {
    expect(figureState(0, 'darwin')).toEqual({ count: null, template: true, eye: '#000000' })
    expect(figureState(0, 'linux')).toEqual({ count: null, template: false, eye: COLOURS.lightBar })
  })

  it('is the eye and the count in ink on the yellow block whilst anything is due, on either system', () => {
    for (const platform of ['darwin', 'linux']) expect(figureState(3, platform)).toEqual({ count: '3', template: false, eye: COLOURS.ink })
  })

  it('draws the block 20 points high, fitted to the count', () => {
    const { canvas, calls, url } = draw(12, 'darwin')
    expect(url).toBe('data:image/png;fake')
    expect(canvas.height).toBe(20)
    expect(canvas.width).toBe(Math.ceil(MEASURES.countLeft + 14 + MEASURES.countRight))
    const block = calls.find((c) => c.call === 'fillRect')
    expect(block).toMatchObject({ args: [0, 0, canvas.width, 20], fillStyle: COLOURS.block })
    const text = calls.find((c) => c.call === 'fillText')
    expect(text).toMatchObject({ args: ['12', MEASURES.countLeft, MEASURES.countBaseline], fillStyle: COLOURS.ink })
  })

  it('draws twice the pixels at scale 2, the same size in points', () => {
    const one = draw(5, 'darwin', 1).canvas
    const two = draw(5, 'darwin', 2).canvas
    expect(two.width).toBe(one.width * 2)
    expect(two.height).toBe(40)
  })

  it('draws the glint near-white in the block', () => {
    const { calls } = draw(1, 'darwin')
    const fills = calls.filter((c) => c.call === 'fill')
    expect(fills.at(-1)).toMatchObject({ fillStyle: COLOURS.glint, op: 'source-over' })
  })

  it('draws the eye alone without a block or a count, its glint cut out as a hole', () => {
    const { canvas, calls } = draw(0, 'darwin')
    expect(canvas.width).toBe(MEASURES.eyeAloneWidth)
    expect(canvas.height).toBe(20)
    expect(calls.some((c) => c.call === 'fillText')).toBe(false)
    expect(calls.filter((c) => c.call === 'fillRect').every((c) => c.fillStyle === '#000000')).toBe(true)
    expect(calls.filter((c) => c.call === 'fill').at(-1)).toMatchObject({ op: 'destination-out' })
  })

  it('draws eight rays', () => {
    const { calls } = draw(0, 'linux')
    expect(calls.filter((c) => c.call === 'fillRect')).toHaveLength(8)
  })

  it('hands a page source that refers to nothing outside itself', () => {
    const script = drawScript(figureState(4, 'darwin'), 2)
    const f = fakeDocument()
    globalThis.document = f.doc
    try {
      expect(new Function(`return ${script}`)()).toBe('data:image/png;fake')
    } finally {
      delete globalThis.document
    }
    expect(f.canvas.height).toBe(40)
  })
})
