import { lazy, Suspense } from 'react'

// The markdown renderer is only downloaded when a project that has a README is opened.
const Markdown = lazy(() => import('./Markdown'))

export default function Readme({ text }) {
  return (
    // a long display formula scrolls sideways instead of overflowing the page
    <div className="mx-auto my-5 w-2/3 [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1">
      <Suspense fallback={null}>
        <Markdown text={text} />
      </Suspense>
    </div>
  )
}
