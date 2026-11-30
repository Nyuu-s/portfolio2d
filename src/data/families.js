import { TAGS } from './tags'

// How tags are colored everywhere (filter bar and cards):
//   'family' -> one color per family (the `color` of each family below)
//   'tag'    -> each tag keeps its own `color` from tags.js
// Switch this one word to compare; tags.js colors are left untouched. (`npm run proj` follows it when creating tags.)
export const COLOR_BY = 'family'

// style: how a tag of this family is drawn on project cards
//   filled   -> colored pill (main identity of a project)
//   outlined -> neutral outlined pill
//   text     -> muted plain text, joined with " · "
export const FAMILIES = {
  language:  { label: 'Languages',  order: 0, style: 'filled', color: 'bg-amber-300' },
  kind:      { label: 'Type',       order: 1, style: 'filled', color: 'bg-purple-400' },
  framework: { label: 'Frameworks', order: 2, style: 'filled', color: 'bg-teal-300' },
  // with one color per family, context needs its own fill; outlined is the look when colors are per tag
  context:   { label: 'Context',    order: 3, style: 'outlined', color: 'bg-yellow-300' },
}

const FALLBACK = { label: 'Other', order: 99, style: 'text', color: 'bg-gray-300' }

export const familyKey = (id) => TAGS[id]?.family ?? 'other'
export const familyOf = (id) => FAMILIES[familyKey(id)] ?? FALLBACK

// Background class of a tag's pill.
export const tagColor = (id) => (COLOR_BY === 'family' ? familyOf(id).color : TAGS[id]?.color ?? FALLBACK.color)

// Sort tag ids by family order, then by declaration order in TAGS.
const declared = Object.keys(TAGS)
export const compareTags = (a, b) =>
  familyOf(a).order - familyOf(b).order || declared.indexOf(a) - declared.indexOf(b)

// [{ key, label, tags: [id, ...] }] for the filter bar, only families that have tags.
export const FAMILY_ROWS = [...Object.keys(FAMILIES), 'other']
  .map((key) => ({
    key,
    label: (FAMILIES[key] ?? FALLBACK).label,
    tags: declared.filter((id) => familyKey(id) === key),
  }))
  .filter((row) => row.tags.length)
