// Pure text helpers for README files (no I/O), used by scripts/projects.mjs.

export const normalizeNewlines = (t) => t.replace(/^﻿/, '').replace(/\r\n?/g, '\n')

// Calls fn on every line that is NOT inside a ``` / ~~~ code fence.
function mapOutsideFences(text, fn) {
  let fence = null
  return text
    .split('\n')
    .map((line, i) => {
      const m = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/)
      if (fence) {
        if (m && m[1][0] === fence.ch && m[1].length >= fence.len && !m[2].trim()) fence = null
        return line
      }
      if (m) {
        fence = { ch: m[1][0], len: m[1].length }
        return line
      }
      return fn(line, i)
    })
    .join('\n')
}

const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i
const BADGE_LINE = /^\s*(?:\[?!\[[^\]]*\]\([^)]*\)(?:\]\([^)]*\))?\s*)+$/
const BADGE_URL = /shields\.io|badgen\.net|badge|travis-ci|codecov\.io|coveralls\.io|circleci|appveyor/i
// a line made only of images AND all of them look like status badges (a screenshot line is real content)
const isBadgeLine = (l) =>
  BADGE_LINE.test(l) && [...l.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]*)/g)].every((m) => BADGE_URL.test(m[1]))
const TITLE_LINE = /^#\s+\S/
const HTML_LINE = /^\s*<.*>\s*$/ // a whole line of HTML (<p align="center">, <img ...>, </p>, <!-- -->): the site drops HTML anyway

// Tidies a README for the details page: the page already shows the project title, so a leading "# Title" and the
// badge lines and HTML header lines around it are dropped. Everything else is kept as is.
export function cleanReadme(text) {
  const lines = normalizeNewlines(text).split('\n')
  let titleDone = false
  let start = 0
  for (; start < lines.length; start++) {
    const l = lines[start]
    if (!l.trim() || isBadgeLine(l) || HTML_LINE.test(l)) continue
    if (!titleDone && TITLE_LINE.test(l)) {
      titleDone = true
      continue
    }
    break
  }
  const body = lines.slice(start).join('\n').trim()
  return body ? `${body}\n` : ''
}

// [{ n: line number, line }] for every line that is not inside a code fence
export function proseLines(text) {
  const out = []
  mapOutsideFences(normalizeNewlines(text), (line, i) => (out.push({ n: i + 1, line }), line))
  return out
}

// Relative image paths in a README (they only work next to the README, not on the portfolio).
export function relativeImages(text) {
  const found = []
  mapOutsideFences(normalizeNewlines(text), (line) => {
    for (const m of line.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]*)/g)) if (m[1] && !ABSOLUTE.test(m[1])) found.push(m[1])
    return line
  })
  return [...new Set(found)]
}

// Turns repo-relative paths into absolute GitHub URLs: images -> raw.githubusercontent.com, links -> github.com/.../blob.
export function absolutizeLinks(text, { owner, name }) {
  const RAW = `https://raw.githubusercontent.com/${owner}/${name}/HEAD/`
  const BLOB = `https://github.com/${owner}/${name}/blob/HEAD/`
  const fix = (url, base) => {
    if (!url || ABSOLUTE.test(url)) return url
    try {
      const href = new URL(url.replace(/^\/+/, ''), base).href
      // "../x" from a README at the repo root would climb out of the repo: drop the leading ../
      return href.startsWith(base) ? href : new URL(url.replace(/^(?:\.{1,2}\/)+/, '').replace(/^\/+/, ''), base).href
    } catch {
      return url
    }
  }
  const TITLE = '((?:\\s+(?:"[^"]*"|\'[^\']*\'))?)'
  const IMAGE = new RegExp(`!\\[([^\\]]*)\\]\\(\\s*<?([^)\\s>]*)>?${TITLE}\\s*\\)`, 'g')
  const WRAPPED = new RegExp(`(!\\[[^\\]]*\\]\\([^)]*\\))\\]\\(\\s*<?([^)\\s>]*)>?${TITLE}\\s*\\)`, 'g') // [![alt](img)](link)
  const LINK = new RegExp(`(?<!!)\\[([^\\]]*)\\]\\(\\s*<?([^)\\s>]*)>?${TITLE}\\s*\\)`, 'g')

  return mapOutsideFences(normalizeNewlines(text), (line) =>
    line
      .replace(IMAGE, (_, alt, url, title) => `![${alt}](${fix(url, RAW)}${title})`)
      .replace(WRAPPED, (_, img, url, title) => `${img}](${fix(url, BLOB)}${title})`)
      .replace(LINK, (_, label, url, title) => `[${label}](${fix(url, BLOB)}${title})`)
  )
}
