// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The figure in the menu bar on macOS and in the top bar on Ubuntu (design
// section 4), as an Electron Tray whose image tray-figure.js draws. Electron
// cannot draw a vector image or text in the main process, so each image is
// drawn on a canvas in a hidden window made for the purpose and closed at
// once; the figure changes only when the total due does, at most once a
// reading. Selecting the figure brings the window forward.

import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron'
import { drawScript, figureState } from './tray-figure.js'

/** The scales drawn: the ordinary screen and the Retina (macOS) or HiDPI one. */
const SCALES = [1, 2]

let tray = null // kept here, so that the figure is not collected away
let shownKey = null
let drawing = Promise.resolve()
const figureWindows = new Set()

/** Whether a window is one hidden for drawing the figure, not the main one. */
export function isFigureWindow(win) {
  return figureWindows.has(win)
}

/** Draws the figure's representations in a hidden window, which is then closed. */
async function drawImages(state) {
  const win = new BrowserWindow({
    show: false,
    width: 64,
    height: 64,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  })
  figureWindows.add(win)
  try {
    await win.loadURL('about:blank')
    const urls = []
    for (const scale of SCALES) urls.push(await win.webContents.executeJavaScript(drawScript(state, scale)))
    return urls
  } finally {
    figureWindows.delete(win)
    win.destroy()
  }
}

async function imageFor(state) {
  const urls = await drawImages(state)
  const image = nativeImage.createEmpty()
  SCALES.forEach((scaleFactor, i) => image.addRepresentation({ scaleFactor, dataURL: urls[i] }))
  if (state.template) image.setTemplateImage(true)
  return image
}

function tooltip(totalDue) {
  return totalDue > 0 ? `Luxprax: ${totalDue} due` : 'Luxprax: nothing due'
}

/**
 * Shows the figure for a total due, making the Tray the first time. Images
 * are drawn one at a time, and one already shown is not drawn again.
 * @param {number|null} totalDue  null before the first reading
 * @param {{onSelect: () => void}} o  brings the window forward
 */
export function showFigure(totalDue, { onSelect }) {
  const state = figureState(totalDue, process.platform)
  const key = `${state.count}|${state.template}`
  drawing = drawing
    .then(async () => {
      if (key === shownKey && tray) {
        tray.setToolTip(tooltip(totalDue))
        return
      }
      const image = await imageFor(state)
      if (!tray) {
        tray = new Tray(image)
        tray.on('click', () => onSelect())
        // Ubuntu's top bar shows an item's menu where it would otherwise
        // send no click, so there the menu holds what a selection does, and
        // Quit, since Luxprax keeps running there when its window closes.
        if (process.platform === 'linux') {
          tray.setContextMenu(
            Menu.buildFromTemplate([
              { label: 'Show Luxprax', click: () => onSelect() },
              { label: 'Quit Luxprax', click: () => app.quit() },
            ]),
          )
        }
      } else {
        tray.setImage(image)
      }
      shownKey = key
      tray.setToolTip(tooltip(totalDue))
    })
    .catch((err) => console.error('Luxprax: the menu-bar figure could not be drawn:', err))
  return drawing
}
