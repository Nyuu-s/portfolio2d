// A project's `repo` can be "owner/name" or a full GitHub URL (or, in old data, only an owner like "Nyuu-s").
// Plain ES module with no Vite features, so scripts can import it too.

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/
const NAME_RE = /^[A-Za-z0-9._-]+$/

// -> { owner, name } for a GitHub repository, or null (owner only, another host, odd characters).
export function parseRepo(repo) {
  if (typeof repo !== 'string') return null
  let s = repo.trim()
  const isUrl = /^https?:\/\//i.test(s)
  if (isUrl) {
    const m = s.match(/^https?:\/\/(?:www\.)?github\.com\/(.+)$/i)
    if (!m) return null
    s = m[1]
  }
  const [owner, rawName, ...rest] = s.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/')
  if (!owner || !rawName) return null
  if (!isUrl && rest.length) return null // "a/b/c" is not a repo; a URL may continue (/tree/main, /issues...)
  const name = rawName.replace(/\.git$/i, '')
  if (!OWNER_RE.test(owner) || !NAME_RE.test(name) || name === '.' || name === '..') return null
  return { owner, name }
}

// Clean https://github.com/owner/name link, or null when `repo` isn't a GitHub repository.
export function githubUrl(repo) {
  const r = parseRepo(repo)
  return r ? `https://github.com/${r.owner}/${r.name}` : null
}
