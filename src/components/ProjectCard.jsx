import { Link } from 'react-router-dom'
import TagChip from './TagChip'
import { STATUS } from '../data/status'
import { TAGS } from '../data/tags'
import { compareTags, familyOf } from '../data/families'
import { formatUpdated } from '../data/dates'
import { githubUrl } from '../data/repo'
import gitIcon from '../assets/git-svgrepo-com.svg'

const THUMB = 'w-28 sm:w-44 flex-shrink-0 self-start rounded-lg'

export default function ProjectCard({ project: p }) {
  const s = STATUS[p.status]
  const updated = formatUpdated(p.updated) // null when the project has no (valid) date: nothing is shown
  const gh = githubUrl(p.repo) // null when there is no GitHub repo (or only an owner): no icon
  const sorted = [...p.tags].sort(compareTags)
  const chips = sorted.filter((t) => familyOf(t).style !== 'text')
  const plain = sorted.filter((t) => familyOf(t).style === 'text')
  return (
    // "Stretched link": the title <Link> stretches an invisible overlay (its ::after) over the whole card, so the card
    // is clickable everywhere while the GitHub icon stays a normal sibling link (no <a> inside an <a>).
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
          {(s || updated || gh) && (
            <span className="ml-auto flex items-center gap-2">
              {(s || updated) && (
                // each part keeps its text on one line; on a narrow card the date drops under the status instead of being squeezed
                <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
                  {s && (
                    <span className={`whitespace-nowrap font-semibold ${s.color}`}>
                      <span aria-hidden="true">● </span>{s.label}
                    </span>
                  )}
                  {updated && <span className="whitespace-nowrap text-gray-500">Updated {updated}</span>}
                </span>
              )}
              {gh && (
                <a
                  href={gh}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${p.title} on GitHub`}
                  title="Open on GitHub"
                  className="relative z-10 shrink-0 rounded opacity-70 outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <img src={gitIcon} alt="" className="h-5 w-5" />
                </a>
              )}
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
    </div>
  )
}
