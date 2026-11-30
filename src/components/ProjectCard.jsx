import { Link } from 'react-router-dom'
import TagChip from './TagChip'
import { STATUS } from '../data/status'
import { TAGS } from '../data/tags'
import { compareTags, familyOf } from '../data/families'
import { formatUpdated } from '../data/dates'
import { githubUrl } from '../data/repo'

const THUMB = 'w-28 sm:w-44 flex-shrink-0 self-start rounded-lg'

export default function ProjectCard({ project: p }) {
  const s = STATUS[p.status]
  const updated = formatUpdated(p.updated) // null when the project has no (valid) date: nothing is shown
  const gh = githubUrl(p.repo) // null when there is no GitHub repo (or only an owner): no "Open repo" button
  const sorted = [...p.tags].sort(compareTags)
  const chips = sorted.filter((t) => familyOf(t).style !== 'text')
  const plain = sorted.filter((t) => familyOf(t).style === 'text')
  return (
    // "Stretched link": the title <Link> stretches an invisible overlay (its ::after) over the whole card, so the card
    // is clickable everywhere while the "Open repo" button stays a normal sibling link (no <a> inside an <a>).
    <div className="relative flex gap-4 -mx-3 p-3 rounded-lg hover:bg-gray-800">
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
          <Link
            to={`/project/details/${p.slug}`}
            className="text-lg font-semibold leading-snug outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-sky-400"
          >
            {p.title}
          </Link>
          {updated && <span className="whitespace-nowrap text-xs text-gray-500">Updated {updated}</span>}
          {s && (
            <span className={`ml-auto whitespace-nowrap text-xs font-semibold ${s.color}`}>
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
          {gh && (
            // same row as the tags, pushed to the far right (it wraps to its own right-aligned line on a narrow card).
            // relative z-10 keeps it above the card's click overlay, so it opens the repo instead of the details page.
            <a
              href={gh}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open repo: ${p.title} on GitHub`}
              title="Opens on GitHub in a new tab"
              className="relative z-10 ml-auto inline-flex items-center gap-1 rounded-md border border-gray-600 px-2 py-px text-xs font-semibold text-gray-200 outline-none hover:border-sky-400 hover:text-white focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              Open repo <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
