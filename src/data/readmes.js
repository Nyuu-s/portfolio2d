// Long text of a project's details page: src/data/readmes/<slug>.md
// Written by `npm run proj -- edit:desc <file.md> <project>` or `npm run proj -- readme <project>` (from GitHub).
const files = import.meta.glob('./readmes/*.md', { query: '?raw', import: 'default', eager: true })

export const readmeOf = (slug) => files[`./readmes/${slug}.md`] ?? null
