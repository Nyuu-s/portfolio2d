import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { bySlug } from '../data/projects'
import Blocks from '../components/Blocks'

import { STATUS } from '../data/status'
import { formatUpdated } from '../data/dates'

export default function ProjectDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { key } = useLocation()
  const p = bySlug.get(id)
  if (!p) return <Navigate to="/" replace />

  const s = STATUS[p.status]
  const updated = formatUpdated(p.updated, true) // null when the project has no (valid) date: nothing is shown

  // opened from the list in this session: go back, so the search / tag filters in the URL come back too.
  // opened directly (shared link, reload in a new tab): there is no list behind us, so go to it.
  const backToList = () => (key !== 'default' ? navigate(-1) : navigate('/'))

  return (
    <div className="text-white mt-10 mb-24 mx-auto">
      <h1 className="flex flex-wrap items-baseline justify-center gap-y-1 font-bold w-full text-lg">
        {p.repo
          ? <a className="hover:text-blue-500 underline" href={`https://github.com/${p.repo}`} target="_blank" rel="noopener noreferrer">{p.title}</a>
          : p.title}
        <span className={`px-2 ${s.color}`}>{s.label}</span>
        {updated && <span className="whitespace-nowrap text-sm font-normal text-gray-400">· Updated {updated}</span>}
      </h1>
      <p className="my-5 mx-auto w-2/3">{p.description}</p>
      {p.links?.length > 0 && (
        <ul className="my-5 mx-auto w-2/3">
          {p.links.map((l) => (
            <li key={l.href}><a className="text-sky-400 underline hover:text-blue-500" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
          ))}
        </ul>
      )}
      <Blocks blocks={p.body} />

      {/* stays on screen while you scroll a long page; mb-24 above keeps the end of the page clear of it */}
      <button
        type="button"
        onClick={backToList}
        aria-label="Back to the project list"
        className="fixed bottom-4 left-4 z-10 rounded-full border border-gray-600 bg-gray-800/90 px-4 py-2 font-mono text-sm font-semibold text-white shadow-lg outline-none backdrop-blur hover:bg-gray-700 focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        ← Projects
      </button>
    </div>
  )
}
