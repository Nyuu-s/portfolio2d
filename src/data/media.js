// What an image-syntax markdown line  ![alt](src)  means in a README. Shared by the site and `npm run proj -- check`.
//   a YouTube link                 -> an embedded player
//   a .mp4 / .webm ... file        -> a video player
//   anything else                  -> an image
// A local src is a file name from src/assets/images (images) or src/assets/videos (videos, subfolders allowed, e.g.
// "ulearning1/start-game.mp4"). Images accept "#half" / "#full" (a smaller / full-width picture).

const VIDEO = /\.(?:mp4|webm|ogv|mov|m4v)$/i
const YOUTUBE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?:[?&#].*)?$/i
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

// -> { kind: 'youtube', id, list } | { kind: 'video' | 'image', url } (web address) | { kind, name, size } (local file)
export function classifyMedia(src = '') {
  const s = String(src).trim()
  const yt = s.match(YOUTUBE)
  if (yt) return { kind: 'youtube', id: yt[1], list: s.match(/[?&]list=([\w-]+)/)?.[1] ?? null }

  const [path, fragment = ''] = [s.split('#')[0], s.split('#').slice(1).join('#')]
  const size = fragment === 'half' ? 'half' : fragment === 'full' ? 'full' : null
  if (EXTERNAL.test(s)) return { kind: VIDEO.test(path.split('?')[0]) ? 'video' : 'image', url: path, size }

  let name = path
  try {
    name = decodeURIComponent(path)
  } catch {
    // keep the raw text
  }
  name = name.replace(/^\.?\//, '')
  return { kind: VIDEO.test(name) ? 'video' : 'image', name, size }
}
