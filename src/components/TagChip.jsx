import { TAGS } from '../data/tags'
import { familyOf, tagColor } from '../data/families'

const SIZES = { sm: 'px-2 py-0.5 text-xs', md: 'px-3 py-1 text-sm' }

// variant="color":  always a filled pill (filter bar)
// variant="family": look depends on the tag's family (project cards)
// The fill color comes from tagColor(): per family or per tag, see COLOR_BY in families.js
export default function TagChip({ id, size = 'sm', variant = 'family' }) {
  const t = TAGS[id]
  const style = variant === 'color' ? 'filled' : familyOf(id).style

  if (style === 'text') {
    return <span className="text-xs text-gray-400">{t.label}</span>
  }
  const look =
    style === 'outlined'
      ? 'border border-gray-500 text-gray-300'
      : `text-black ${tagColor(id)}`
  return (
    <span className={`inline-block rounded-full font-semibold ${SIZES[size]} ${look}`}>
      {t.label}
    </span>
  )
}
