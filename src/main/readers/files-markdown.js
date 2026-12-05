// SPDX-FileCopyrightText: 2026 Gary Frattarola <garyf@parkviewlab.ai>
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The little Markdown the file readers need: ATX headings and list items,
// with lines inside fenced code (``` or ~~~) passed over, and inline marks
// taken out of a line so that it reads as plain words.

/**
 * @typedef {Object} Line
 * @property {number} line   1-based line in the whole file
 * @property {string} text
 * @property {boolean} code  inside a fenced code block (fence lines included)
 */

/**
 * @param {string} body      the text after the head, if any
 * @param {number} firstLine the 1-based line on which body starts
 * @returns {Line[]}
 */
export function lines(body, firstLine = 1) {
  let fence = null
  return body.split(/\r?\n/).map((text, i) => {
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(text)
    let code = fence !== null
    if (m) {
      if (fence === null) fence = m[1][0]
      else if (m[1][0] === fence) fence = null
      code = true
    }
    return { line: firstLine + i, text, code }
  })
}

/**
 * @param {Line[]} ls
 * @returns {{level: number, text: string, line: number}[]}
 */
export function headings(ls) {
  const out = []
  for (const l of ls) {
    if (l.code) continue
    const m = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(l.text)
    if (m) out.push({ level: m[1].length, text: m[2], line: l.line })
  }
  return out
}

/** A line of Markdown as plain words: links to their text, marks removed. */
export function plain(s) {
  // Links become their text; code spans are then kept as written, and marks
  // are taken out of the text between them.
  return String(s)
    .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/!?\[\[([^\]]*)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split(/(`[^`]*`)/)
    .map((part, i) => (i % 2 ? part.slice(1, -1) : part
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The first sentence of a text, or its first `max` characters, whichever is shorter. */
export function firstSentence(s, max = 200) {
  const one = sentence(plain(s))
  return one.length > max ? one.slice(0, max - 1).trimEnd() + '…' : one
}

/** The first sentence of a text already plain, whole. */
export function sentence(t) {
  const m = /^(.+?[.!?])(?:\s|$)/.exec(t)
  return m && !/\b(?:e\.g|i\.e|etc|cf|vs)\.$/i.test(m[1]) ? m[1] : t
}

/**
 * The top-level items of the lists between two lines (exclusive of `end`).
 * An item runs on to its continuation lines and nested items.
 * @param {Line[]} ls
 * @param {number} start  1-based line to begin at
 * @param {number} end    1-based line to stop before
 * @returns {{line: number, text: string}[]}
 */
export function listItems(ls, start, end) {
  const items = []
  let current = null
  let indent = null
  let afterBlank = false
  for (const l of ls) {
    if (l.line < start || l.line >= end) continue
    const m = /^( *)(?:[-*+]|\d+[.)])[ \t]+(.*)$/.exec(l.text)
    if (m && !l.code && (indent === null || m[1].length <= indent)) {
      indent = m[1].length
      current = { line: l.line, text: m[2] }
      items.push(current)
    } else if (l.text.trim() === '') {
      afterBlank = true
      continue
    } else if (current && afterBlank && !/^\s/.test(l.text)) {
      // An unindented paragraph after a blank line ends the list.
      current = null
    } else if (current) {
      current.text += ' ' + l.text.trim()
    }
    afterBlank = false
  }
  return items.map((i) => ({ line: i.line, text: i.text.trim() }))
}

/** The first paragraph of prose after `after` (a 1-based line), not a heading or list. */
export function firstParagraph(ls, after = 0) {
  const para = []
  for (const l of ls) {
    if (l.line <= after || l.code) {
      if (para.length) break
      continue
    }
    const t = l.text.trim()
    if (t === '' || /^#{1,6}\s/.test(t) || /^<!--/.test(t)) {
      if (para.length) break
      continue
    }
    para.push(t)
  }
  return para.length ? plain(para.join(' ')) : null
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/**
 * Markdown as its words read on Scrinotia's preview, for its Find, which
 * matches the rendered text exactly: code spans keep their content and lose
 * their backticks; links and wikilinks become the text shown for them; images,
 * comments (%%…%%) and HTML tags go; the marks of emphasis, strikethrough and
 * highlight go; escapes and the common entities become their characters; a
 * task box goes. The preview's Find (Scrinotia 0.30.0, R4.7) does not join
 * lines, so text wrapped across source lines is not found there.
 */
export function findText(markdown) {
  const escaped = (c) => String.fromCharCode(0xe000 + c.charCodeAt(0))
  const words = String(markdown ?? '')
    .split(/(?<!\\)(`[^`]*`)/)
    .map((part, i) => (i % 2 ? part.slice(1, -1) : part
      .replace(/\\([!-/:-@[-`{-~])/g, (_, c) => escaped(c))
      .replace(/%%[\s\S]*?%%/g, '')
      .replace(/!\[\[[^\]]*\]\]/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[\[([^\]]*)\]\]/g, (_, body) => wikilinkLabel(body))
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')
      .replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/g, '$1')
      .replace(/(^|[^\p{L}\p{N}_])__(?!\s)(.+?)(?<!\s)__(?![\p{L}\p{N}_])/gu, '$1$2')
      .replace(/\*(?![\s*])(.+?)(?<![\s*])\*/g, '$1')
      .replace(/(^|[^\p{L}\p{N}_])_(?![\s_])(.+?)(?<![\s_])_(?![\p{L}\p{N}_])/gu, '$1$2')
      .replace(/(~~?)(?![\s~])(.+?)(?<![\s~])\1/g, '$2')
      .replace(/==(?!\s)(.+?)(?<!\s)==/g, '$1')
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ENTITIES[e])))
    .join('')
    .replace(/[\ue000-\ue07f]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000))
  return words
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\[[ xX]\]\s+/, '')
}

/** The text Scrinotia shows for a wikilink's body: its alias, else its target with its heading. */
function wikilinkLabel(body) {
  const bar = body.indexOf('|')
  if (bar >= 0) return body.slice(bar + 1)
  const hash = body.indexOf('#')
  const target = (hash < 0 ? body : body.slice(0, hash)).trim()
  const sub = hash < 0 ? null : body.slice(hash + 1).trim()
  if (!target) return `#${sub ?? ''}`
  return sub ? `${target} › ${sub}` : target
}
