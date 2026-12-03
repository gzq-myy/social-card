import { layouts } from '../data/presets'
import type { CardLayout, Layout, Slide } from '../types'
import { md, topLevelTokens } from './markdown'

const directive = /^((?:[ \t]*\r?\n)*)[ \t]{0,3}<!--[ \t]*layout:[ \t]*([a-z-]+)[ \t]*-->[ \t]*(?:\r?\n|$)/i

export function readLayout(source: string): Layout {
  const candidate = directive.exec(source)?.[2].toLowerCase()
  return candidate && Object.hasOwn(layouts, candidate) ? candidate as Layout : 'auto'
}

export function stripLayout(source: string) {
  return source.replace(directive, '$1')
}

export function trimBlankLines(source: string) {
  return source.replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g, '')
}

function sections(source: string) {
  const fencedLines = md.parse(source, {})
    .filter(({ type, map }) => (type === 'fence' || type === 'code_block') && map)
    .map(({ map }) => map!)
  const result: Array<{ start: number; end: number; raw: string }> = []
  let start = 0
  let offset = 0
  let line = 0
  let fence = 0
  for (const [value] of source.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    while (fence < fencedLines.length && fencedLines[fence][1] <= line) fence++
    const protectedLine = fence < fencedLines.length && fencedLines[fence][0] <= line
    if (!protectedLine && /^ {0,3}---[ \t]*\r?(?:\n|$)$/.test(value)) {
      result.push({ start, end: offset, raw: source.slice(start, offset) })
      start = offset + value.length
    }
    offset += value.length
    line++
  }
  result.push({ start, end: source.length, raw: source.slice(start) })
  return result
}

export function splitSlides(source: string): Slide[] {
  const parts = sections(source)
  const populated = parts.filter(({ raw }) => raw.trim())
  return (populated.length ? populated : parts.slice(0, 1)).map(({ start, end, raw }) => ({
    start,
    end,
    markdown: trimBlankLines(stripLayout(raw)),
    layout: readLayout(raw),
  }))
}

export function slideAt(slides: Slide[], cursor: number) {
  const next = slides.findIndex((slide) => slide.start > cursor)
  return next === -1 ? slides.length - 1 : Math.max(0, next - 1)
}

export function setSlideLayout(source: string, slide: Slide, layout: Layout) {
  const raw = source.slice(slide.start, slide.end)
  const existing = directive.exec(raw)
  if (!existing && layout === 'auto') return source
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const leading = existing?.[1] ?? /^(?:[ \t]*\r?\n)*/.exec(raw)![0]
  const body = existing ? raw.slice(existing[0].length) : raw.slice(leading.length)
  const keepEmpty = !body.trim() && splitSlides(source).length > 1
  const prefix = layout === 'auto' && !keepEmpty ? '' : '<!-- layout: ' + layout + ' -->' + (body || slide.end < source.length ? newline : '')
  return source.slice(0, slide.start) + leading + prefix + body + source.slice(slide.end)
}

export function editableSlideBody(source: string, slide: Slide) {
  let raw = source.slice(slide.start, slide.end).replaceAll('\r\n', '\n')
  if (slide.start > 0) raw = raw.replace(/^\n/, '')
  if (slide.end < source.length) raw = raw.replace(/\n{1,2}$/, '')
  return stripLayout(raw)
}

function editableSlides(source: string) {
  return splitSlides(source).map((slide) => ({ layout: slide.layout, body: editableSlideBody(source, slide) }))
}

function joinSlides(source: string, slides: ReturnType<typeof editableSlides>) {
  const divider = '\n\n---\n\n'
  const output = slides.map(({ layout, body }, index) => {
    // 分块中的横线属于正文，换成等价的 Markdown 分隔线。
    let content = /^ {0,3}---[ \t]*$/m.test(body) ? sections(body).map(({ raw }) => raw).join('***\n') : body
    if (index < slides.length - 1 && /(?:\x60{3,}|~{3,})/.test(content) && sections(content + divider).length === 1) {
      const fence = md.parse(content, {}).reverse().find(({ type }) => type === 'fence')
      if (fence) content += '\n' + fence.markup
    }
    const prefix = layout !== 'auto' || (slides.length > 1 && !content.trim()) || directive.test(content)
      ? '<!-- layout: ' + layout + ' -->\n' : ''
    return prefix + content
  }).join(divider)
  return source.includes('\r\n') ? output.replaceAll('\n', '\r\n') : output
}

export function updateSlideBody(source: string, index: number, body: string) {
  const slides = editableSlides(source)
  if (!slides[index]) return source
  slides[index] = { ...slides[index], body: stripLayout(body.replaceAll('\r\n', '\n')) }
  return joinSlides(source, slides)
}

export function moveSlide(source: string, from: number, to: number) {
  const slides = editableSlides(source)
  if (from === to || !slides[from] || !slides[to]) return source
  slides.splice(to, 0, slides.splice(from, 1)[0])
  return joinSlides(source, slides)
}

export function insertSlideAfter(source: string, index: number) {
  const slides = editableSlides(source)
  if (index !== -1 && !slides[index]) return source
  slides.splice(index + 1, 0, { layout: 'auto', body: '' })
  return joinSlides(source, slides)
}

export function duplicateSlide(source: string, index: number) {
  const slides = editableSlides(source)
  if (!slides[index]) return source
  slides.splice(index + 1, 0, slides[index])
  return joinSlides(source, slides)
}

export function deleteSlide(source: string, index: number) {
  const slides = editableSlides(source)
  if (slides.length < 2 || !slides[index]) return source
  slides.splice(index, 1)
  return joinSlides(source, slides)
}

export function longMarkdown(source: string) {
  return sections(source).map(({ raw }) => trimBlankLines(stripLayout(raw))).join('\n\n***\n\n')
}

export function resolveLayout(slide: Pick<Slide, 'layout' | 'markdown'>, index: number, long = false): CardLayout {
  if (slide.layout !== 'auto') return slide.layout
  if (long || index !== 0) return 'body'
  const tokens = topLevelTokens(slide.markdown).filter(({ tag }) => tag !== 'figure')
  if (tokens.length > 4 || !tokens.some(({ tag }) => tag === 'h1')) return 'body'
  const lines = slide.markdown.split('\n')
  const text = tokens.map(({ map }) => lines.slice(map![0], map![1]).join('\n')).join('\n')
  return Array.from(text).length <= 260 ? 'cover' : 'body'
}
