import { Children, isValidElement } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import remarkGemoji from 'remark-gemoji'
import 'katex/dist/katex.min.css'
import { classifyMedia } from '../data/media'
import { img, vid } from '../data/projects'

// Tailwind look for each markdown element. `node` (added by react-markdown) must not reach the DOM.
const tag = (Tag, cls) =>
  function El({ node: _node, ...props }) {
    return <Tag className={cls} {...props} />
  }

// ![alt](src) in a README: a picture, a video file or a YouTube player, see data/media.js
function Media({ node: _node, src, alt, title }) {
  if (!src) return null
  const m = classifyMedia(src)
  if (m.kind === 'youtube') {
    return (
      <iframe
        className="mx-auto my-2 block aspect-video w-full"
        loading="lazy"
        title={alt || title || 'YouTube video'}
        src={`https://www.youtube-nocookie.com/embed/${m.id}${m.list ? `?list=${m.list}` : ''}`}
        allowFullScreen
      />
    )
  }
  const url = m.url ?? (m.kind === 'video' ? vid(m.name) : img(m.name))
  if (!url) return null // unknown file: `npm run proj -- check` reports it, the dev console warns
  if (m.kind === 'video') {
    return <video className="mx-auto my-2 block w-full" src={url} controls loop playsInline preload="metadata" />
  }
  const size = m.size === 'half' ? 'w-3/4' : m.size === 'full' ? 'w-full' : 'max-w-full'
  return <img src={url} alt={alt ?? ''} title={title} loading="lazy" className={`inline-block rounded align-middle ${size}`} />
}

// Page title is the <h1>, so README headings start one level lower.
const components = {
  h1: tag('h2', 'mt-10 mb-3 text-2xl font-bold'),
  h2: tag('h3', 'mt-8 mb-2 text-xl font-bold'),
  h3: tag('h4', 'mt-6 mb-2 text-lg font-semibold'),
  h4: tag('h5', 'mt-4 mb-1 font-semibold'),
  h5: tag('h6', 'mt-4 mb-1 font-semibold'),
  h6: tag('h6', 'mt-4 mb-1 font-semibold'),
  // a paragraph that is only a picture / video / player is centered; images between words stay inline (badges)
  p: ({ node: _node, children, ...props }) => {
    const kids = Children.toArray(children)
    if (kids.length === 1 && isValidElement(kids[0]) && kids[0].type === Media) return <div className="my-6 text-center">{children}</div>
    return (
      <p className="my-4 leading-relaxed" {...props}>
        {children}
      </p>
    )
  },
  ul: tag('ul', 'my-4 list-disc space-y-1 pl-6'),
  ol: tag('ol', 'my-4 list-decimal space-y-1 pl-6'),
  blockquote: tag('blockquote', 'my-4 border-l-4 border-gray-600 pl-4 text-gray-300'),
  hr: tag('hr', 'my-8 border-gray-700'),
  pre: tag('pre', 'my-4 overflow-x-auto rounded-lg bg-gray-800 p-4 text-sm'),
  th: tag('th', 'border border-gray-700 bg-gray-800 px-3 py-1.5'),
  td: tag('td', 'border border-gray-700 px-3 py-1.5'),
  table: ({ node: _node, ...props }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm" {...props} />
    </div>
  ),
  img: Media,
  // inline code is a pill; code inside a fenced block (it has a newline or a language) keeps the <pre> look
  code: ({ node: _node, className, children, ...props }) => {
    const block = /\n/.test(String(children)) || /language-/.test(className ?? '')
    return (
      <code
        className={block ? `font-mono ${className ?? ''}` : 'rounded bg-gray-800 px-1.5 py-0.5 font-mono text-[0.9em]'}
        {...props}
      >
        {children}
      </code>
    )
  },
  // only real web / mail links are links: a "#anchor" or a relative path would go nowhere on this site
  a: ({ node: _node, href, children, ...props }) =>
    /^(https?:|mailto:)/i.test(href ?? '') ? (
      <a
        href={href}
        target={href.startsWith('mailto:') ? undefined : '_blank'}
        rel="noopener noreferrer"
        className="text-sky-400 underline hover:text-blue-500"
        {...props}
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
}

// remark-gfm: tables, task lists, strikethrough, bare URLs
// remark-math + rehype-katex: $inline$ and $$display$$ math (put $$ on their own lines for a centered formula)
// remark-gemoji: :coffee: -> ☕ (only known GitHub shortcodes, never inside code)
const remarkPlugins = [remarkGfm, remarkMath, remarkGemoji]
const rehypePlugins = [rehypeKatex]

// skipHtml: raw HTML in a README (<p align="center">, <img>...) is dropped instead of being shown as text.
export default function Markdown({ text }) {
  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components} skipHtml>
      {text}
    </ReactMarkdown>
  )
}
