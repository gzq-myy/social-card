import { topLevelTokens } from './markdown'
import { resolveLayout, splitSlides, trimBlankLines } from './slides'
import type { CardLayout, Layout } from '../types'

export function markdownGroups(source: string): string[] {
  const tokens = topLevelTokens(source)
  if (!tokens.length) return source.trim() ? [source] : []
  const lines = source.split(/\r?\n/)
  const groups: string[] = []
  let start = 0
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index].type === 'heading_open' && index + 1 < tokens.length) continue
    const end = tokens[index + 1]?.map?.[0] ?? lines.length
    const group = trimBlankLines(lines.slice(start, end).join('\n'))
    if (group.trim()) groups.push(group)
    start = end
  }
  return groups
}

type Measure = (markdown: string, layout: CardLayout, index: number, total: number) => Promise<boolean>

export async function autoPaginate(source: string, fits: Measure) {
  const slides = splitSlides(source)
  const pages: Array<{ markdown: string; layout: Layout; renderedLayout: CardLayout }> = []
  let changed = false
  for (const [index, slide] of slides.entries()) {
    const renderedLayout = resolveLayout(slide, index)
    const page = { markdown: slide.markdown, layout: slide.layout, renderedLayout }
    if (renderedLayout === 'cover' || await fits(slide.markdown, renderedLayout, pages.length, slides.length)) {
      pages.push(page)
      continue
    }
    const groups = markdownGroups(slide.markdown)
    let current = ''
    const start = pages.length
    for (const group of groups) {
      const joined = current ? current + '\n\n' + group : group
      if (current && !await fits(joined, renderedLayout, pages.length, slides.length)) {
        pages.push({ ...page, markdown: current })
        current = group
        changed = true
      } else {
        current = joined
      }
    }
    // 分页后第一页的正文可能足够短而被识别成封面。
    if (index === 0 && pages.length > start && resolveLayout(pages[0], 0) === 'cover') {
      pages[0].layout = 'body'
    }
    pages.push({ ...page, markdown: current || slide.markdown })
  }

  let overflow = 0
  for (const [index, page] of pages.entries()) {
    if (!await fits(page.markdown, page.renderedLayout, index, pages.length)) overflow++
  }
  if (!changed) return { markdown: source, count: slides.length, overflow, changed }
  const markdown = pages.map((page) => (
    (page.layout === 'auto' ? '' : '<!-- layout: ' + page.layout + ' -->\n') + page.markdown
  )).join('\n\n---\n\n')
  return { markdown, count: pages.length, overflow, changed }
}
