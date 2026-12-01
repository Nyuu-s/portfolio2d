import raw from './projects.json'
import { readmeOf } from './readmes'

const index = (files, dir) =>
  new Map(
    Object.entries(files).map(([path, url]) => [
      path.slice(`../assets/${dir}/`.length).toLowerCase(),
      url,
    ])
  )

const images = index(
  import.meta.glob('../assets/images/*', { eager: true, import: 'default' }),
  'images'
)
const videos = index(
  import.meta.glob('../assets/videos/**/*', { eager: true, import: 'default' }),
  'videos'
)

const lookup = (map, kind, name) => {
  if (!name) return undefined
  const url = map.get(name.toLowerCase())
  if (!url && import.meta.env.DEV) console.warn(`[projects] ${kind} not found: ${name}`)
  return url
}
export const img = (name) => lookup(images, 'image', name)
export const vid = (name) => lookup(videos, 'video', name)

export const normalize = (s) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

// Plain text of a README for the search box: link / image targets and markdown symbols are left out.
const plain = (md) => (md ?? '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_>#|$\\{}]/g, ' ')

export const projects = raw.map((p) => ({
  ...p,
  image: img(p.image),
  searchText: normalize(`${p.title} ${p.summary} ${plain(readmeOf(p.slug))}`),
}))

export const bySlug = new Map(projects.map((p) => [p.slug, p]))
