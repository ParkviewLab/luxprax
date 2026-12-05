// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The figure in the menu bar (design section 4, "The figure in the menu bar",
// with its fit and its glint, settled 4 December 2026): the radiant eye,
// always; whilst anything is due, one yellow block 20 points high holding the
// eye and the count, both in ink, with a near-white glint in the pupil; with
// nothing due, the eye alone in the bar's own colour, the glint a hole. The
// geometry is option C of display-menu-bar-fit-draft-1 and the eye that of
// display-menu-bar-glint-draft-1. Kept free of Electron so that it can be
// tested alone; tray.js draws it.

/** The colours of the drawings. */
export const COLOURS = {
  block: '#f1b935', // the total due's yellow, as in the window
  ink: '#10181b', // the eye and the count whilst anything is due
  glint: '#f4fbfb', // the glint whilst the eye sits in the block
  // The eye with nothing due where the bar's colour cannot be taken from the
  // system, as on Ubuntu, whose top bar is dark in both its light and dark
  // styles: the colour the glint drawing gives the eye on a dark bar. On
  // macOS the eye is a template image, which the system colours itself.
  lightBar: '#f2f2f2',
}

/**
 * The figure's measures, in points. The block is 20 high in the bar's 24, and
 * the eye with its rays sits wholly inside it, centred (option C); the eye
 * alone keeps the same height and place, so that it does not move when the
 * count comes and goes.
 */
export const MEASURES = {
  height: 20,
  eyeX: 1.51, // where the eye's drawing is placed in the block (option C)
  eyeY: 1.845,
  eyeScale: 0.7,
  eyeAloneWidth: 22, // the eye alone: its rays reach from 2 to 20
  countLeft: 24, // the count's left edge, past the rays
  countRight: 4, // room after the count
  countBaseline: 14.3,
  countFont: 'bold 12px system-ui, -apple-system, sans-serif', // the system's own face
}

/** The count the figure shows: none at nought, '99+' above 99. */
export function countText(totalDue) {
  if (!(totalDue > 0)) return null
  return totalDue > 99 ? '99+' : String(Math.floor(totalDue))
}

/**
 * What to draw for a total due on a platform: the count, or none, and whether
 * the image is a template (macOS colours a template image as it draws its own
 * menu-bar items; it is used only for the eye alone).
 * @param {number|null|undefined} totalDue
 * @param {string} platform  process.platform
 */
export function figureState(totalDue, platform) {
  const count = countText(totalDue)
  if (count) return { count, template: false, eye: COLOURS.ink }
  const template = platform === 'darwin'
  return { count: null, template, eye: template ? '#000000' : COLOURS.lightBar }
}

/**
 * Draws the figure on a canvas and returns it as a PNG data URL. It runs in a
 * page (tray.js hands it to a hidden window as its source text), so it must
 * not refer to anything outside itself: the measures and colours come in the
 * spec. A document can be passed in for tests.
 * @param {{count: string|null, template: boolean, eye: string, scale: number,
 *          measures: Object, colours: Object}} spec
 * @param {Document} [doc]
 */
export function drawFigure(spec, doc) {
  const { count, eye, scale, measures: M, colours: C } = spec
  const canvas = (doc || globalThis.document).createElement('canvas')
  const probe = canvas.getContext('2d')
  probe.font = M.countFont
  const countWidth = count ? probe.measureText(count).width : 0
  const width = count ? Math.ceil(M.countLeft + countWidth + M.countRight) : M.eyeAloneWidth
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(M.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  if (count) {
    ctx.fillStyle = C.block
    ctx.fillRect(0, 0, width, M.height)
  }
  // The eye, in the drawings' own units (the glint drawing's group).
  ctx.save()
  ctx.translate(M.eyeX, M.eyeY)
  ctx.scale(M.eyeScale, M.eyeScale)
  ctx.translate(3.5, 3.5)
  const outline = () => {
    ctx.beginPath()
    ctx.moveTo(1.5, 11)
    ctx.bezierCurveTo(4, -0.6, 16, -0.6, 18.5, 11)
    ctx.bezierCurveTo(15, 15.4, 5, 15.4, 1.5, 11)
    ctx.closePath()
  }
  ctx.fillStyle = eye
  ctx.strokeStyle = eye
  // The pupil, cut to the eye's outline.
  ctx.save()
  outline()
  ctx.clip()
  ctx.beginPath()
  ctx.arc(10, 8.15, 4.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.lineWidth = 1.1
  ctx.lineJoin = 'round'
  outline()
  ctx.stroke()
  // Eight rays centred on the pupil.
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.translate(10, 8.15)
    ctx.rotate((i * Math.PI) / 4)
    ctx.translate(-10, -8.15)
    ctx.fillRect(9.35, -4.65, 1.3, 2.2)
    ctx.restore()
  }
  // The glint: near-white in the block; with nothing due, a hole through
  // which the bar shows.
  ctx.beginPath()
  ctx.arc(11.7, 6.55, 1.3, 0, Math.PI * 2)
  if (count) {
    ctx.fillStyle = C.glint
    ctx.fill()
  } else {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
  if (count) {
    ctx.fillStyle = C.ink
    ctx.font = M.countFont
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(count, M.countLeft, M.countBaseline)
  }
  return canvas.toDataURL('image/png')
}

/** The source text that draws one representation of the figure in a page. */
export function drawScript(state, scale) {
  const spec = { ...state, scale, measures: MEASURES, colours: COLOURS }
  return `(${drawFigure.toString()})(${JSON.stringify(spec)})`
}
