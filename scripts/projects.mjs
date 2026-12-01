import { readFile, writeFile, readdir, mkdtemp, mkdir, rename, rm as rmDir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { parseRepo } from '../src/data/repo.js'
import { cleanReadme, normalizeNewlines, absolutizeLinks, relativeImages, proseLines } from './readme.mjs'
import { classifyMedia } from '../src/data/media.js'
import { isDateString } from '../src/data/dates.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA = path.join(ROOT, 'src/data/projects.json')
const TAGS_FILE = path.join(ROOT, 'src/data/tags.js')
const FAMILIES_FILE = path.join(ROOT, 'src/data/families.js')
const IMAGES = path.join(ROOT, 'src/assets/images')
const VIDEOS = path.join(ROOT, 'src/assets/videos')
const README_DIR = path.join(ROOT, 'src/data/readmes') // one <slug>.md per project, shown on its details page
const STATUS_FILE = path.join(ROOT, 'src/assets/status.json')

// Valid status keys come from status.json (sorted by "order"), so adding a status there is enough.
const STATUSES = await (async () => {
  try {
    const entries = Object.entries(JSON.parse(await readFile(STATUS_FILE, 'utf8')))
    if (!entries.length) throw new Error('no status defined')
    return entries.sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0)).map(([key]) => key)
  } catch (e) {
    console.error(`Cannot read statuses from src/assets/status.json: ${e.message}`)
    process.exit(1)
  }
})()

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const KEY_RE = /^[a-z][a-z0-9_]*$/
const PALETTE = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan',
  'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
]

// ---------- storage ----------

const load = async () => JSON.parse(await readFile(DATA, 'utf8'))
const tagsText = () => readFile(TAGS_FILE, 'utf8')
const tagKeys = async () => [...(await tagsText()).matchAll(/^\s+(\w+):\s*\{/gm)].map((m) => m[1])
// family keys are the entries of FAMILIES in families.js (language, kind, ...)
// colors only matter per tag when COLOR_BY is 'tag'; with 'family' a tag takes its family's color
const colorByFamily = async () => /COLOR_BY\s*=\s*'family'/.test(await readFile(FAMILIES_FILE, 'utf8'))
const familyColors = async () =>
  Object.fromEntries([...(await readFile(FAMILIES_FILE, 'utf8')).matchAll(/^\s+(\w+):\s*\{\s*label:[^}]*?color:\s*'(bg-[a-z]+-\d{3})'/gm)].map((m) => [m[1], m[2]]))
const familyKeys = async () => [...(await readFile(FAMILIES_FILE, 'utf8')).matchAll(/^\s+(\w+):\s*\{\s*label:/gm)].map((m) => m[1])

const inline = (v) =>
  Array.isArray(v)
    ? `[${v.map(inline).join(', ')}]`
    : v && typeof v === 'object'
      ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }`
      : JSON.stringify(v)

function format(list) {
  const items = list.map((p) => {
    const lines = Object.entries(p).map(([k, v]) =>
      Array.isArray(v) && v.length && typeof v[0] === 'object'
        ? `    ${JSON.stringify(k)}: [\n${v.map((x) => `      ${inline(x)}`).join(',\n')}\n    ]`
        : `    ${JSON.stringify(k)}: ${inline(v)}`
    )
    return `  {\n${lines.join(',\n')}\n  }`
  })
  return `[\n${items.join(',\n')}\n]\n`
}

function validate(list, tags) {
  if (!Array.isArray(list)) return 'expected an array'
  const seen = new Set()
  for (const [i, p] of list.entries()) {
    if (!p || typeof p !== 'object') return `#${i}: not an object`
    if (!SLUG_RE.test(p.slug ?? '')) return `#${i}: invalid slug "${p.slug}"`
    if (seen.has(p.slug)) return `duplicate slug "${p.slug}"`
    seen.add(p.slug)
    for (const k of ['title', 'summary'])
      if (typeof p[k] !== 'string' || !p[k].trim()) return `${p.slug}: "${k}" is required`
    if ('image' in p && typeof p.image !== 'string') return `${p.slug}: "image" must be a string`
    if ('updated' in p && !isDateString(p.updated))
      return `${p.slug}: "updated" must be a real date as YYYY-MM-DD (not a full timestamp like 2026-11-27T10:00:00Z)`
    if ('focus' in p && typeof p.focus !== 'boolean') return `${p.slug}: "focus" must be true or false`
    if (!STATUSES.includes(p.status)) return `${p.slug}: status must be one of ${STATUSES.join(', ')}`
    if (!Array.isArray(p.tags)) return `${p.slug}: tags must be an array`
    const bad = p.tags.filter((t) => !tags.includes(t))
    if (bad.length) return `${p.slug}: unknown tag(s) ${bad.join(', ')}`
  }
  return null
}

async function appendTags(defs) {
  const entries = Object.entries(defs)
  if (!entries.length) return
  const text = await tagsText()
  const end = text.lastIndexOf('}') // closing brace of TAGS (assumes it is the last thing in the file)
  const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  const lines = entries.map(([k, t]) => `  ${k}: { label: ${q(t.label)}, color: ${q(t.color)}, family: ${q(t.family)} },\n`).join('')
  const before = text.slice(0, end)
  await writeFile(TAGS_FILE, (before.endsWith('\n') ? before : before + '\n') + lines + text.slice(end))
}

// newTags: tag definitions to append to tags.js together with the save
async function save(list, tags, newTags = {}) {
  const error = validate(list, [...tags, ...Object.keys(newTags)])
  if (error) throw new Error(error)
  await appendTags(newTags)
  await writeFile(DATA, format(list))
  tags.push(...Object.keys(newTags))
}

// ---------- readmes ----------

const readmeFile = (slug) => path.join(README_DIR, `${slug}.md`)
const readReadme = (slug) => readFile(readmeFile(slug), 'utf8').catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e)))
const writeReadme = async (slug, text) => {
  await mkdir(README_DIR, { recursive: true })
  await writeFile(readmeFile(slug), text)
}
const readmeSlugs = async () =>
  new Set((await readdir(README_DIR).catch(() => [])).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)))

// ---------- prompts ----------

let rl
const ask = async (q, def = '') => {
  rl ??= createInterface({ input: process.stdin, output: process.stdout })
  return (await rl.question(def ? `${q} [${def}]: ` : `${q}: `)).trim() || def
}
const need = async (q) => {
  for (;;) {
    const v = await ask(q)
    if (v) return v
  }
}
const yes = async (q, def = 'n') => (await ask(`${q} (y/n)`, def)).toLowerCase().startsWith('y')
const closePrompt = () => {
  rl?.close()
  rl = null
}

const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

function editor() {
  const env = process.env.VISUAL || process.env.EDITOR
  if (env) return env
  const hasCode = spawnSync('code', ['--version'], { shell: true, stdio: 'ignore' }).status === 0
  return hasCode ? 'code --wait' : process.platform === 'win32' ? 'notepad' : 'nano'
}

// Offers to create every tag in `picked` that doesn't exist yet. Throws if one is refused or invalid.
async function resolveTags(picked, known) {
  const created = {}
  const used = new Set([...(await tagsText()).matchAll(/bg-([a-z]+)-\d{3}/g)].map((m) => m[1]))

  for (const key of picked) {
    if (known.includes(key) || created[key]) continue
    if (!KEY_RE.test(key)) throw new Error(`"${key}" is not a valid tag key (lowercase letters/digits, starting with a letter)`)
    if (!(await yes(`Tag "${key}" doesn't exist. Create it?`, 'y'))) throw new Error(`unknown tag "${key}"`)

    const label = await ask('  Label shown on the site', key.charAt(0).toUpperCase() + key.slice(1))

    const families = await familyKeys()
    let family
    do family = (await ask(`  Family (${families.join(', ')})`, families[0])).toLowerCase()
    while (!families.includes(family))

    let tagColor
    const byFamily = await colorByFamily()
    if (byFamily && (await familyColors())[family]) {
      tagColor = (await familyColors())[family] // not shown on the site, but keeps tags.js complete if you switch back to per-tag colors
    } else {
      const suggested = PALETTE.find((c) => !used.has(c)) ?? PALETTE[0]
      let color
      for (;;) {
        color = (await ask(`  Color (${PALETTE.join(', ')})`, suggested)).toLowerCase()
        if (PALETTE.includes(color)) break
      }
      used.add(color)
      tagColor = `bg-${color}-300`
    }
    created[key] = { label, color: tagColor, family }
  }
  return created
}

// A target is a slug or the number shown by `ls` (1 = first line). An exact slug wins over a number.
// Returns the index in `list`, or -1.
function resolve(list, target) {
  const t = String(target).trim()
  const bySlug = list.findIndex((p) => p.slug === t)
  if (bySlug >= 0) return bySlug
  if (/^\d+$/.test(t)) {
    const i = Number(t) - 1
    if (i >= 0 && i < list.length) return i
  }
  return -1
}

// Inserts a missing optional field just before "body" so saved files stay tidy.
function setField(p, key, value) {
  if (key in p) return { ...p, [key]: value }
  const out = {}
  for (const [k, v] of Object.entries(p)) {
    if (k === 'body') out[key] = value
    out[k] = v
  }
  if (!(key in out)) out[key] = value
  return out
}

const withFocus = (p, on) => {
  const { focus: _old, ...rest } = p
  if (!on) return rest
  const out = {}
  for (const [k, v] of Object.entries(rest)) {
    out[k] = v
    if (k === 'status') out.focus = true
  }
  return out
}

// ---------- commands ----------

async function ls() {
  const [list, readmes] = await Promise.all([load(), readmeSlugs()])
  list.forEach((p, i) =>
    console.log(`${String(i + 1).padStart(2)}. ${p.focus ? '★' : ' '} ${p.slug.padEnd(22)} ${p.status.padEnd(7)} ${p.title}${readmes.has(p.slug) ? '  [readme]' : ''}`)
  )
}

async function add() {
  const [list, tags] = await Promise.all([load(), tagKeys()])

  const title = await need('Title')
  let slug = await ask('Slug', slugify(title))
  while (!SLUG_RE.test(slug) || list.some((p) => p.slug === slug)) slug = await need('Slug invalid or already used, try another')

  const summary = await need('Summary (card text)')

  let status = await ask(`Status (${STATUSES.join('/')})`, 'on')
  while (!STATUSES.includes(status)) status = await ask(`Pick one of ${STATUSES.join('/')}`, 'on')

  let picked, created
  for (;;) {
    picked = [
      ...new Set(
        (await ask(`Tags, comma separated, new ones can be created (${tags.join(', ')})`))
          .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
      ),
    ]
    try {
      created = await resolveTags(picked, tags)
      break
    } catch (e) {
      console.log(`  ${e.message}`)
    }
  }

  const image = await ask('Card image file name in src/assets/images (Enter for none)')
  if (image) {
    const files = (await readdir(IMAGES)).map((f) => f.toLowerCase())
    if (!files.includes(image.toLowerCase())) console.log('  ! not found in src/assets/images (saved anyway)')
  }

  const repo = await ask('GitHub repo owner/name (optional)')
  const focus = await yes('Currently in focus?')

  const p = {
    slug, title, summary, status,
    ...(focus && { focus: true }),
    tags: picked,
    ...(image && { image }),
    ...(repo && { repo }),
  }
  await save([p, ...list], tags, created)
  console.log(`Added "${slug}" at the top.`)
  for (const [k, t] of Object.entries(created)) console.log(`Created tag "${k}" (${t.label}, ${t.color}).`)

  // the details page text is the README: start it with the summary so the page isn't empty
  await writeReadme(slug, `${summary}\n`)
  console.log(`Created src/data/readmes/${slug}.md (the text of its details page).`)
  if (await yes('Open it in your editor now?', 'y')) {
    closePrompt()
    spawnSync(`${editor()} "${readmeFile(slug)}"`, { shell: true, stdio: 'inherit' })
  }
}

async function edit(slugArg) {
  const [list, tags] = await Promise.all([load(), tagKeys()])
  const target = slugArg ?? (await ls(), await need('Slug or number'))
  const i = resolve(list, target)
  if (i < 0) return console.log(`No project "${target}".`)
  const slug = list[i].slug

  const dir = await mkdtemp(path.join(tmpdir(), 'proj-'))
  const file = path.join(dir, `${slug}.json`)
  await writeFile(file, JSON.stringify(list[i], null, 2) + '\n')

  try {
    for (;;) {
      closePrompt()
      spawnSync(`${editor()} "${file}"`, { shell: true, stdio: 'inherit' })
      try {
        const edited = JSON.parse(await readFile(file, 'utf8'))
        const created = await resolveTags([...new Set(Array.isArray(edited.tags) ? edited.tags : [])], tags)
        await save(list.map((p, j) => (j === i ? edited : p)), tags, created)
        console.log(`Saved "${edited.slug}".`)
        if (edited.slug !== slug && (await readReadme(slug)) !== null) {
          if ((await readReadme(edited.slug)) === null) {
            await rename(readmeFile(slug), readmeFile(edited.slug))
            console.log(`Renamed its README to ${edited.slug}.md.`)
          } else console.log(`! src/data/readmes/${slug}.md was left in place: ${edited.slug}.md already exists.`)
        }
        for (const [k, t] of Object.entries(created)) console.log(`Created tag "${k}" (${t.label}, ${t.color}).`)
        return
      } catch (e) {
        console.log(`Not saved: ${e.message}`)
        if (!(await yes('Reopen the editor?', 'y'))) return
      }
    }
  } finally {
    await rmDir(dir, { recursive: true, force: true })
  }
}

async function rm(slugArg) {
  const [list, tags] = await Promise.all([load(), tagKeys()])
  const target = slugArg ?? (await ls(), await need('Slug or number'))
  const p = list[resolve(list, target)]
  if (!p) return console.log(`No project "${target}".`)
  const slug = p.slug
  if (!(await yes(`Delete "${p.title}"?`))) return console.log('Cancelled.')
  await save(list.filter((x) => x !== p), tags)
  const hadReadme = (await readReadme(slug)) !== null
  if (hadReadme) await rmDir(readmeFile(slug), { force: true })
  console.log(`Deleted "${slug}"${hadReadme ? ' and its README' : ''}.`)
}

async function mv(slug, position) {
  const [list, tags] = await Promise.all([load(), tagKeys()])
  const from = resolve(list, slug)
  const to = Number(position) - 1
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= list.length) return usage()
  const [p] = list.splice(from, 1)
  list.splice(to, 0, p)
  await save(list, tags)
  console.log(`Moved "${slug}" to position ${to + 1}.`)
}

async function toggleFocus(slugArg) {
  const [list, tags] = await Promise.all([load(), tagKeys()])
  const target = slugArg ?? (await ls(), await need('Slug or number'))
  const p = list[resolve(list, target)]
  if (!p) return console.log(`No project "${target}".`)
  const slug = p.slug
  const on = !p.focus
  await save(list.map((x) => (x === p ? withFocus(x, on) : x)), tags)
  console.log(`"${slug}" is ${on ? 'now' : 'no longer'} in focus.`)
}

const BULK_TEXT = ['title', 'summary', 'image', 'repo', 'updated']
const BULK_OPTIONAL = ['image', 'repo', 'updated'] // an empty value removes these
const BULK_FIELDS = ['status', 'focus', 'tags', ...BULK_TEXT]
const YES = ['true', 'yes', 'y', 'on', '1']
const NO = ['false', 'no', 'n', 'off', '0']

// edit:<field> <value> <targets>   e.g.  edit:status off 1,5,6,my-slug,9
// All targets are resolved and validated first: if one is wrong nothing is written.
async function bulk(field, value, ...rest) {
  const targets = rest.join(',').split(',').map((s) => s.trim()).filter(Boolean)
  if (!BULK_FIELDS.includes(field) || value === undefined || !targets.length) return usage()

  const [list, tags] = await Promise.all([load(), tagKeys()])

  const idx = []
  const unknown = []
  for (const t of targets) {
    const i = resolve(list, t)
    if (i < 0) unknown.push(t)
    else if (!idx.includes(i)) idx.push(i)
  }
  if (unknown.length) throw new Error(`Unknown project(s): ${unknown.join(', ')} (nothing changed)`)

  let created = {}
  let change
  let show = (p) => String(p[field] ?? '')

  if (field === 'status') {
    if (!STATUSES.includes(value)) throw new Error(`status must be one of ${STATUSES.join(', ')}`)
    change = (p) => ({ ...p, status: value })
  } else if (field === 'focus') {
    const v = value.toLowerCase()
    if (!YES.includes(v) && !NO.includes(v)) throw new Error('focus must be on/off (or true/false)')
    change = (p) => withFocus(p, YES.includes(v))
    show = (p) => (p.focus ? 'on' : 'off')
  } else if (field === 'tags') {
    // "cpp,gui" replaces the tags; "+cpp,-gui" adds / removes (can't mix both styles)
    const toks = value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    const modify = toks.some((t) => /^[+-]/.test(t))
    if (modify && toks.some((t) => !/^[+-]/.test(t))) throw new Error('use either plain tags (replace) or +tag/-tag (add/remove), not both')
    const add = modify ? toks.filter((t) => t[0] === '+').map((t) => t.slice(1)) : toks
    const del = modify ? toks.filter((t) => t[0] === '-').map((t) => t.slice(1)) : []
    created = await resolveTags(add, tags)
    change = (p) => ({
      ...p,
      tags: [...new Set([...(modify ? p.tags.filter((t) => !del.includes(t)) : []), ...add])],
    })
    show = (p) => p.tags.join(',')
  } else {
    if (!value && !BULK_OPTIONAL.includes(field)) throw new Error(`"${field}" can't be empty`)
    change = (p) => {
      if (value) return setField(p, field, value)
      const { [field]: _gone, ...others } = p
      return others
    }
  }

  const next = list.map((p, j) => (idx.includes(j) ? change(p) : p))
  await save(next, tags, created)

  const cut = (s) => (s.length > 40 ? `${s.slice(0, 37)}...` : s)
  for (const j of idx) {
    const [a, b] = [show(list[j]), show(next[j])]
    console.log(`${String(j + 1).padStart(2)}. ${list[j].slug.padEnd(22)} ${a === b ? `${field} unchanged (${cut(b) || 'empty'})` : `${field}: ${cut(a) || 'empty'} -> ${cut(b) || 'empty'}`}`)
  }
  for (const [k, t] of Object.entries(created)) console.log(`Created tag "${k}" (${t.label}, ${t.color}).`)
}

// ---------- sync: last push dates from GitHub ----------

const GITHUB_GRAPHQL = 'https://api.github.com/graphql'
const SYNC_CHUNK = 50 // repositories per request

// repos: [{ owner, name }] -> Map("owner/name" lowercased -> ISO pushedAt, or null when GitHub can't show that repo)
async function pushedDates(repos, token) {
  const out = new Map()
  for (let c = 0; c < repos.length; c += SYNC_CHUNK) {
    const chunk = repos.slice(c, c + SYNC_CHUNK)
    const fields = chunk.map((r, i) => `r${i}: repository(owner: ${JSON.stringify(r.owner)}, name: ${JSON.stringify(r.name)}) { pushedAt }`)

    let res
    try {
      res = await fetch(GITHUB_GRAPHQL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: `{ ${fields.join('\n')} }` }),
        signal: AbortSignal.timeout(15_000),
      })
    } catch (e) {
      throw new Error(`Could not reach GitHub: ${e.name === 'TimeoutError' ? 'no answer after 15 s' : e.message}`)
    }

    const body = await res.json().catch(() => null)
    if (!res.ok) throw new Error(`GitHub answered HTTP ${res.status}${body?.message ? `: ${body.message}` : ''}`)
    if (!body?.data) throw new Error(`Unexpected GitHub answer: ${JSON.stringify(body?.errors ?? body)}`)

    // A repo that doesn't exist / isn't visible to the token comes back as data.rN = null plus an error whose path is ["rN"].
    // An error without such a path (rate limit, bad query...) is a real failure.
    for (const e of body.errors ?? []) {
      const alias = e.path?.[0]
      if (typeof alias !== 'string' || !(alias in body.data)) throw new Error(`GitHub error: ${e.message}`)
    }
    chunk.forEach((r, i) => out.set(`${r.owner}/${r.name}`.toLowerCase(), body.data[`r${i}`]?.pushedAt ?? null))
  }
  return out
}

// idx: indexes (in `list`) of the projects to look at
async function syncDates(list, tags, idx, token, dry) {
  const keyOf = (r) => `${r.owner}/${r.name}`.toLowerCase()
  const refs = list.map((p) => parseRepo(p.repo))
  const unique = [...new Map(idx.map((i) => refs[i]).filter(Boolean).map((r) => [keyOf(r), r])).values()]
  if (!unique.length) return console.log('Dates: none of these projects has a GitHub repo.')

  console.log(`Dates: asking GitHub about ${unique.length} repo${unique.length > 1 ? 's' : ''}...`)
  const pushed = await pushedDates(unique, token)

  const rows = []
  let changed = 0
  const next = list.map((p, i) => {
    if (!idx.includes(i)) return p
    const row = { '#': i + 1, slug: p.slug, repo: p.repo ?? '', before: p.updated ?? '-', after: '-', result: '' }
    if (!refs[i]) {
      if (!p.repo) return p // nothing to sync, not worth a line
      rows.push({ ...row, result: 'skipped: not a GitHub repo' })
      return p
    }
    const date = pushed.get(keyOf(refs[i]))?.slice(0, 10) // "2026-11-27T10:15:30Z" -> "2026-11-27"
    if (!isDateString(date)) {
      rows.push({ ...row, result: 'kept: not found / no access' })
      return p
    }
    row.after = date
    if (date === p.updated) {
      rows.push({ ...row, result: 'unchanged' })
      return p
    }
    changed++
    rows.push({ ...row, result: p.updated ? 'updated' : 'added' })
    return setField(p, 'updated', date)
  })

  console.table(rows)
  if (rows.some((r) => r.result.startsWith('kept')))
    console.log('"not found / no access": the repo is private or misspelled, or the token cannot see it (see the token\'s repository access).')

  if (!changed) return console.log('Dates: nothing to change.')
  if (dry) return console.log(`Dates: dry run, ${changed} project(s) would change, nothing written.`)
  await save(next, tags)
  console.log(`Dates: wrote ${changed} change${changed > 1 ? 's' : ''} to src/data/projects.json.`)
}

// ---------- readme: the long text of the details page ----------

const splitArgs = (args) => ({ flags: args.filter((a) => a.startsWith('--')), pos: args.filter((a) => !a.startsWith('--')) })
const lines = (t) => t.split('\n').length - 1

// edit:desc <file.md> [target] [--raw]    copies a local markdown file in as the project's README
// edit:desc --remove [target]             deletes it
async function desc(...args) {
  const { flags, pos } = splitArgs(args)
  if (flags.some((f) => !['--raw', '--remove'].includes(f))) return usage()
  const remove = flags.includes('--remove')
  const [file, ...rest] = remove ? ['', ...pos] : pos
  if (!remove && !file) return usage()

  const list = await load()
  let targets = rest.join(',').split(',').map((s) => s.trim()).filter(Boolean)
  if (!targets.length) {
    await ls()
    targets = [await need('Slug or number')]
  }
  if (targets.length > 1) throw new Error('edit:desc takes one project at a time')
  const i = resolve(list, targets[0])
  if (i < 0) return console.log(`No project "${targets[0]}".`)
  const slug = list[i].slug

  if (remove) {
    if ((await readReadme(slug)) === null) return console.log(`"${slug}" has no README.`)
    await rmDir(readmeFile(slug), { force: true })
    return console.log(`Removed the README of "${slug}".`)
  }

  let text
  try {
    text = await readFile(path.resolve(file), 'utf8')
  } catch (e) {
    throw new Error(e.code === 'ENOENT' ? `File not found: ${path.resolve(file)}` : e.message)
  }
  const out = flags.includes('--raw') ? normalizeNewlines(text) : cleanReadme(text)
  if (!out.trim()) throw new Error('Nothing left after removing the title and badges (use --raw to keep everything).')
  const existed = (await readReadme(slug)) !== null
  await writeReadme(slug, out)
  console.log(`${existed ? 'Replaced' : 'Saved'} the README of "${slug}" (${lines(out)} lines) -> src/data/readmes/${slug}.md`)

  const rel = relativeImages(out)
  if (rel.length)
    console.log(`! ${rel.length} image path(s) are relative and won't load on the site (use a full URL, or "gh:sync --readme" to pull from GitHub):\n    ${rel.slice(0, 5).join('\n    ')}${rel.length > 5 ? '\n    ...' : ''}`)
}

// GET /repos/{owner}/{name}/readme, raw markdown. Public repos work without a token; private ones need GITHUB_TOKEN.
// -> text, or null when the repo has no README / isn't visible.
async function fetchReadme({ owner, name }, token) {
  let res
  try {
    res = await fetch(`https://api.github.com/repos/${owner}/${name}/readme`, {
      headers: {
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal: AbortSignal.timeout(15_000),
    })
  } catch (e) {
    throw new Error(`Could not reach GitHub: ${e.name === 'TimeoutError' ? 'no answer after 15 s' : e.message}`)
  }
  if (res.status === 404) return null
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(`GitHub answered HTTP ${res.status}${body?.message ? `: ${body.message}` : ''} (${owner}/${name})`)
  }
  return res.text()
}

// An existing README is never overwritten unless --force: it may hold text you wrote or edited.
async function syncReadmes(list, idx, token, { force, dry, raw }) {
  const rows = []
  let failure
  try {
    for (const i of idx) {
      const p = list[i]
      const row = { '#': i + 1, slug: p.slug, repo: p.repo ?? '', result: '' }
      const ref = parseRepo(p.repo)
      if (!ref) {
        if (p.repo) rows.push({ ...row, result: 'skipped: not a GitHub repo' })
        continue
      }
      const current = await readReadme(p.slug)
      if (current !== null && !force) {
        rows.push({ ...row, result: 'kept: has a README (--force replaces it)' })
        continue
      }
      const text = await fetchReadme(ref, token)
      if (text === null) {
        rows.push({ ...row, result: 'no README / no access' })
        continue
      }
      const md = absolutizeLinks(raw ? normalizeNewlines(text) : cleanReadme(text), ref)
      if (!md.trim()) rows.push({ ...row, result: 'empty after cleanup (--raw keeps everything)' })
      else if (md === current) rows.push({ ...row, result: 'unchanged' })
      else if (dry) rows.push({ ...row, result: `would ${current === null ? 'add' : 'replace'} (${lines(md)} lines)` })
      else {
        await writeReadme(p.slug, md)
        rows.push({ ...row, result: `${current === null ? 'added' : 'replaced'} (${lines(md)} lines)` })
      }
    }
  } catch (e) {
    failure = e // still show what was done before the failure
  }

  if (rows.length) console.table(rows)
  else console.log('READMEs: nothing to do.')
  if (rows.some((r) => r.result === 'no README / no access') && !token)
    console.log('No GITHUB_TOKEN set: private repos can only be read with one.')
  if (failure) throw failure
}

// gh:sync <--all | --date | --readme> [targets] [--force] [--dry] [--raw]
async function ghSync(...args) {
  const { flags, pos } = splitArgs(args)
  const opts = new Set(flags)
  if (flags.some((f) => !['--all', '--date', '--readme', '--force', '--dry', '--raw'].includes(f))) return usage()
  const date = opts.has('--all') || opts.has('--date')
  const readmes = opts.has('--all') || opts.has('--readme')
  if (!date && !readmes) return usage()

  const token = process.env.GITHUB_TOKEN?.trim()
  if (date && !token) throw new Error('GITHUB_TOKEN is not set (put GITHUB_TOKEN=... in .env, or export it in your shell).')

  const [list, tags] = await Promise.all([load(), tagKeys()])
  const targets = pos.join(',').split(',').map((s) => s.trim()).filter(Boolean)
  let idx = list.map((_, i) => i)
  if (targets.length) {
    idx = []
    const unknown = []
    for (const t of targets) {
      const i = resolve(list, t)
      if (i < 0) unknown.push(t)
      else if (!idx.includes(i)) idx.push(i)
    }
    if (unknown.length) throw new Error(`Unknown project(s): ${unknown.join(', ')} (nothing changed)`)
  }

  if (date) await syncDates(list, tags, idx, token, opts.has('--dry'))
  if (readmes) await syncReadmes(list, idx, token, { force: opts.has('--force'), dry: opts.has('--dry'), raw: opts.has('--raw') })
  if (opts.has('--dry')) console.log('Dry run: nothing written.')
}

// check: every image / video a README points to exists, and nothing in src/data/readmes is orphaned.
async function check() {
  const [list, imageFiles, videoFiles, slugs] = await Promise.all([
    load(),
    readdir(IMAGES).catch(() => []),
    readdir(VIDEOS, { recursive: true }).catch(() => []),
    readmeSlugs(),
  ])
  const images = new Set(imageFiles.map((f) => f.toLowerCase()))
  const videos = new Set(videoFiles.map((f) => f.replaceAll('\\', '/').toLowerCase()))
  const known = new Set(list.map((p) => p.slug))
  const errors = []
  const warnings = []

  for (const slug of [...slugs].sort()) {
    const at = `${slug}.md`
    const text = await readReadme(slug)
    if (!known.has(slug)) errors.push(`${at}: no project has this slug (project renamed or deleted?)`)
    if (!text.trim()) errors.push(`${at}: empty`)

    const inside = []
    for (const { n, line } of proseLines(text)) {
      for (const m of line.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]*)/g)) {
        const media = classifyMedia(m[1])
        if (media.kind === 'youtube' || media.url) continue // YouTube / web address: not checked offline
        if (!media.name) errors.push(`${at}:${n}: image with an empty address`)
        else if (media.kind === 'video' && !videos.has(media.name.toLowerCase())) errors.push(`${at}:${n}: video not found in src/assets/videos: ${media.name}`)
        else if (media.kind === 'image' && !images.has(media.name.toLowerCase())) errors.push(`${at}:${n}: image not found in src/assets/images: ${media.name}`)
      }
      for (const m of line.matchAll(/(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]*)/g))
        if (!/^(?:https?:|mailto:)/i.test(m[1])) inside.push(`${n}: ${m[1] || '(empty)'}`)
    }
    if (inside.length) warnings.push(`${at}: ${inside.length} link(s) that are not web addresses show as plain text (first: line ${inside[0]})`)
  }

  const without = list.filter((p) => !slugs.has(p.slug)).map((p) => p.slug)
  for (const e of errors) console.log(`error   ${e}`)
  for (const w of warnings) console.log(`warning ${w}`)
  if (without.length) console.log(`info    no README (the card summary is shown instead): ${without.join(', ')}`)
  console.log(`Checked ${slugs.size} README${slugs.size === 1 ? '' : 's'}: ${errors.length} error${errors.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`)
  if (errors.length) process.exitCode = 1
}

function usage() {
  console.log(`Usage: npm run proj -- <command>      (or: node scripts/projects.mjs <command>)

  ls                          list projects with their number (★ = in focus)
  add                         add a project (prompts, can create new tags)
  edit [slug|number]          edit one project as JSON in your editor
  edit:<field> <value> <targets>
                              set one field on several projects at once
  rm [slug|number]            delete a project
  mv <slug|number> <position> move a project (1 = top of the list)
  focus [slug|number]         toggle "currently in focus"
  edit:desc <file.md> [target]
                              use a local markdown file as the project's page text (--raw keeps title/badges, --remove deletes it)
  gh:sync <--all|--date|--readme> [targets]
                              pull from GitHub: --date sets "updated" from the last push (needs GITHUB_TOKEN),
                              --readme fetches README.md into src/data/readmes (never overwrites one unless --force),
                              --all does both. Targets limit it to some projects, default: all. --dry previews.
  check                       check that every image / video used in the READMEs exists

The text of a project's details page is src/data/readmes/<slug>.md (markdown). In it:
  ![alt](shot.webp)                   image from src/assets/images (add #half or #full for a smaller / full-width picture)
  ![](ulearning1/clip.mp4)            video from src/assets/videos
  ![title](https://youtu.be/ID)       YouTube player (a normal watch / share link, playlists with &list=...)

A number is the one printed by "ls". Numbers change when you add, move or delete
projects, so run "ls" first. Targets are comma separated and can mix numbers and slugs.

Bulk fields (edit:<field>):
  status       ${STATUSES.join(' | ')}
  focus        on | off
  tags         cpp,gui  replaces the tags   |   +cpp,-gui  adds / removes
  updated      YYYY-MM-DD ("" removes it)
  title summary image repo     text ("" removes image and repo)

Examples:
  npm run proj -- ls
  npm run proj -- edit 3
  npm run proj -- edit:status off 1,5,6,my-slug,9
  npm run proj -- edit:tags +opengl,-gui 2,4
  npm run proj -- edit:focus on my-slug
  npm run proj -- edit:updated 2026-11-27 3
  npm run proj -- edit:desc ../my-tool/README.md my-slug
  npm run proj -- gh:sync --date --dry
  npm run proj -- gh:sync --readme 3,5
  npm run proj -- gh:sync --all --force my-slug
  npm run proj -- check

Editor: $VISUAL or $EDITOR, else "code --wait", else notepad / nano.`)
}

// ---------- main ----------

const [cmd = '', ...args] = process.argv.slice(2)
const commands = { ls, add, edit, rm, mv, focus: toggleFocus, 'gh:sync': ghSync, check }
const [name, field] = cmd.split(':')

try {
  if (name === 'edit' && field === 'desc') await desc(...args)
  else if (name === 'edit' && field) await bulk(field, ...args)
  else await (commands[cmd] ?? usage)(...args)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  closePrompt()
}
