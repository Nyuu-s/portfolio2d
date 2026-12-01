import { lazy, Suspense } from 'react'

// The markdown renderer is only downloaded when a project that has a README is opened.
const Markdown = lazy(() => import('./Markdown'))

export default function Readme({ text }) {
  return (
    <div className="mx-auto my-5 w-2/3">
      <Suspense fallback={null}>
        <Markdown text={text} />
      </Suspense>
    </div>
  )
}
