import { Link } from 'react-router-dom'
import TagChip from './TagChip'
import { STATUS } from '../data/status'
import { TAGS } from '../data/tags'
import { compareTags, familyOf } from '../data/families'

const THUMB = 'w-28 sm:w-44 flex-shrink-0 self-start rounded-lg'

export default function ProjectCard({ project: p }) {
  const s = STATUS[p.status]
  const sorted = [...p.tags].sort(compareTags)
  const chips = sorted.filter((t) => familyOf(t).style !== 'text')
  const plain = sorted.filter((t) => familyOf(t).style === 'text')
  return (
    <Link
      to={`/project/details/${p.slug}`}
      className="flex gap-4 -mx-3 p-3 rounded-lg outline-none hover:bg-gray-800 focus-visible:bg-gray-800 focus-visible:ring-2 focus-visible:ring-sky-400"
    >
      {p.image ? (
        <img
          src={p.image}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ aspectRatio: '16 / 9' }}
          className={`${THUMB} object-cover`}
        />
      ) : (
        <div
          aria-hidden="true"
          style={{ aspectRatio: '16 / 9' }}
          className={`${THUMB} flex items-center justify-center bg-gray-800 text-3xl font-bold text-gray-600`}
        >
          {p.title.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="min-w-0 w-full">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-lg font-semibold leading-snug">{p.title}</span>
    {p.repo && <a className="z-50" href={`https://github/${p.repo}`} target="_blank"><img className="w-5 h-5 " src="src/assets/git-svgrepo-com.svg" /></a> }
          {s && (
            <span className={`text-xs font-semibold ml-auto ${s.color}`}>
              <span aria-hidden="true">● </span>{s.label}
            </span>
          )}
        </div>
        <div className="mt-1 text-gray-300">{p.summary}</div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {chips.map((t) => <TagChip key={t} id={t} />)}
          {plain.length > 0 && (
            <span className="text-xs text-gray-400">
              {plain.map((t) => TAGS[t].label).join(' · ')}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
