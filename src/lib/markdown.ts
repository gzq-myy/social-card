import MarkdownIt from 'markdown-it'
import type Token from 'markdown-it/lib/token.mjs'
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import go from 'highlight.js/lib/languages/go'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import markdown from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import ruby from 'highlight.js/lib/languages/ruby'
import rust from 'highlight.js/lib/languages/rust'
import sql from 'highlight.js/lib/languages/sql'
import swift from 'highlight.js/lib/languages/swift'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import type { CardLayout } from '../types'

const languages = { bash, c, cpp, css, diff, go, java, javascript, json, kotlin, markdown, python, ruby, rust, sql, swift, typescript, xml, yaml }
for (const [name, grammar] of Object.entries(languages)) hljs.registerLanguage(name, grammar)

const callouts = {
  NOTE: { label: '笔记', icon: 'i' },
  TIP: { label: '提示', icon: '✧' },
  IMPORTANT: { label: '重要', icon: '·' },
  WARNING: { label: '注意', icon: '!' },
  CAUTION: { label: '警示', icon: '!' },
}

export interface MarkdownEnv {
  images?: Readonly<Record<string, string>>
  references?: Record<string, { href: string; title: string }>
  layout?: CardLayout
}

const localImage = /^local-img:\/\/(img_[\w-]+)$/
export const md = new MarkdownIt({ html: false, linkify: true })
const validateLink = md.validateLink
md.validateLink = (url) => localImage.test(url) || validateLink(url)

function isSoleStrong(children?: Token[]) {
  if (!children || children.length < 3) return false
  if (children[0].type !== 'strong_open' || children[children.length - 1].type !== 'strong_close') return false
  let depth = 0
  for (let i = 0; i < children.length; i++) {
    const type = children[i].type
    if (type === 'image') return false
    if (type === 'strong_open') depth++
    else if (type === 'strong_close') depth--
    if (depth === 0 && i < children.length - 1) return false
  }
  return depth === 0
}

md.inline.ruler.before('text', 'paper_mark', (state, silent) => {
  const marker = 0x3d
  if (silent || !state.src.startsWith('==', state.pos) || state.src.charCodeAt(state.pos - 1) === marker) return false
  const scanned = state.scanDelims(state.pos, true)
  if (scanned.length !== 2) return false
  state.push('text', '', 0).content = '=='
  state.delimiters.push({
    marker,
    length: 0,
    token: state.tokens.length - 1,
    end: -1,
    open: scanned.can_open,
    close: scanned.can_close,
  })
  state.pos += 2
  return true
})

md.inline.ruler2.after('balance_pairs', 'paper_mark', (state) => {
  const runs = [state.delimiters, ...state.tokens_meta.flatMap((meta) => meta?.delimiters ? [meta.delimiters] : [])]
  for (const delimiters of runs) {
    for (const delimiter of delimiters) {
      if (delimiter.marker !== 0x3d || delimiter.end === -1) continue
      const opener = state.tokens[delimiter.token]
      const closer = state.tokens[delimiters[delimiter.end].token]
      Object.assign(opener, { type: 'mark_open', tag: 'mark', nesting: 1, markup: '==', content: '' })
      Object.assign(closer, { type: 'mark_close', tag: 'mark', nesting: -1, markup: '==', content: '' })
    }
  }
  return true
})

md.inline.ruler.before('text', 'paper_line_break', (state, silent) => {
  const match = /^<br\s*\/?>/i.exec(state.src.slice(state.pos, state.posMax))
  if (!match) return false
  if (!silent) state.push('hardbreak', 'br', 0)
  state.pos += match[0].length
  return true
})

md.core.ruler.after('inline', 'paper_blocks', (state) => {
  const tokens = state.tokens
  const layout = (state.env as MarkdownEnv).layout
  const listLayout = layout === 'list'
  const coverLayout = layout === 'cover'
  let listRow = false
  let nextListIndex: number | undefined
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]
    if (listLayout && token.level === 0) {
      listRow = token.type === 'ordered_list_open' || token.type === 'bullet_list_open'
      if (listRow) token.attrSet('role', 'list')
      nextListIndex = token.type === 'ordered_list_open' ? Number(token.attrGet('start') ?? 1) : undefined
    }
    const children = tokens[index + 1]?.children?.filter((child) => child.type !== 'text' || child.content.trim())
    if (token.type === 'paragraph_open' && !token.hidden && children?.length === 1 && children[0].type === 'image') {
      token.tag = 'figure'
      tokens[index + 2].tag = 'figure'
      children[0].meta = { figure: true }
    } else if (coverLayout && token.type === 'paragraph_open' && !token.hidden && token.level === 0 && isSoleStrong(children)) {
      token.attrJoin('class', 'cover-tag')
    }
    if (token.type === 'blockquote_open' && tokens[index + 1]?.type === 'paragraph_open') {
      const inline = tokens[index + 2]
      const first = inline?.children?.[0]
      const match = first?.type === 'text' && /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+|$)/i.exec(first.content)
      if (match && first && inline.children) {
        const key = match[1].toUpperCase() as keyof typeof callouts
        token.attrSet('data-callout', key.toLowerCase())
        first.content = first.content.slice(match[0].length)
        if (!first.content) {
          inline.children.shift()
          if (inline.children[0]?.type === 'softbreak' || inline.children[0]?.type === 'hardbreak') inline.children.shift()
        }
      }
    }

    if (token.type === 'list_item_open') {
      if (listRow && token.level === 1) {
        token.meta = { listRow, listIndex: nextListIndex === undefined ? undefined : nextListIndex++ }
      }
      const first = tokens[index + 1]?.type === 'paragraph_open' ? tokens[index + 2]?.children?.[0] : undefined
      const match = first?.type === 'text' && /^\[([ xX])\][ \t]+/.exec(first.content)
      if (match && first) {
        token.attrJoin('class', 'task-item')
        token.attrSet('data-checked', match[1].toLowerCase() === 'x' ? 'true' : 'false')
        first.content = first.content.slice(match[0].length)
      }
    } else if (token.type === 'list_item_close' && listRow && token.level === 1) {
      token.meta = { listRow }
    }
  }
})

md.renderer.rules.blockquote_open = (tokens, index, options, _env, self) => {
  const token = tokens[index]
  const name = token.attrGet('data-callout')?.toUpperCase() as keyof typeof callouts | undefined
  if (!name) return self.renderToken(tokens, index, options)
  const { label, icon } = callouts[name]
  return '<blockquote class="callout callout-' + name.toLowerCase() + '"><div class="callout-label"><span class="callout-icon" aria-hidden="true">' + icon + '</span>' + label + '</div>\n'
}

md.renderer.rules.list_item_open = (tokens, index, options, _env, self) => {
  const token = tokens[index]
  const checked = token.attrGet('data-checked')
  const checkbox = checked ? '<input class="task-checkbox" type="checkbox" disabled aria-label="' + (checked === 'true' ? '已完成' : '未完成') + '"' + (checked === 'true' ? ' checked' : '') + '> ' : ''
  const opening = self.renderToken(tokens, index, options)
  if (!token.meta?.listRow) return opening + checkbox

  const listIndex = token.meta?.listIndex
  const marker = checked ? '<span class="list-task-marker">' + checkbox + '</span>'
    : listIndex === undefined ? '<span class="list-bullet" aria-hidden="true">•</span>'
    : '<span class="list-index" aria-hidden="true">' + String(listIndex).padStart(2, '0') + '</span>'
  return opening + marker + '<div class="list-item-copy">'
}

md.renderer.rules.list_item_close = (tokens, index, options, _env, self) => {
  const closing = self.renderToken(tokens, index, options)
  return tokens[index].meta?.listRow ? '</div>' + closing : closing
}

md.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index]
  const language = token.info.trim().split(/\s+/)[0].toLowerCase()
  const highlighted = language && hljs.getLanguage(language)
    ? hljs.highlight(token.content, { language, ignoreIllegals: true }).value
    : md.utils.escapeHtml(token.content)
  const label = language ? '<span class="code-label">' + md.utils.escapeHtml(language) + '</span>' : ''
  return '<pre class="code-block">' + label + '<code class="hljs">' + highlighted + '</code></pre>\n'
}

const renderImage = md.renderer.rules.image!
md.renderer.rules.image = (tokens, index, options, env: MarkdownEnv, self) => {
  const token = tokens[index]
  const src = token.attrGet('src') ?? ''
  const caption = token.meta?.figure && (token.attrGet('title') || self.renderInlineAsText(token.children ?? [], options, env))
  const captionHtml = caption ? '<figcaption>' + md.utils.escapeHtml(caption) + '</figcaption>' : ''
  const match = localImage.exec(src)
  if (!match) {
    token.attrSet('referrerpolicy', 'no-referrer')
    return renderImage(tokens, index, options, env, self) + captionHtml
  }
  const data = env.images?.[match[1]]
  if (!data) {
    const alt = self.renderInlineAsText(token.children ?? [], options, env)
    return '<span class="missing-image" data-missing-image="' + match[1] + '">本地图片 · ' + md.utils.escapeHtml(alt || '图片暂不可用') + '</span>'
  }
  token.attrSet('src', data)
  return renderImage(tokens, index, options, env, self) + captionHtml
}

const openLink = md.renderer.rules.link_open
md.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index].attrSet('target', '_blank')
  tokens[index].attrSet('rel', 'noopener noreferrer')
  return openLink ? openLink(tokens, index, options, env, self) : self.renderToken(tokens, index, options)
}

export function renderMarkdown(source: string, env: MarkdownEnv = {}) {
  return md.render(source, { ...env, references: { ...env.references } })
}

export function coverKind(html: string): 'photo' | 'text' {
  return /<img(?:\s|\/?>)/i.test(html) ? 'photo' : 'text'
}

export function topLevelTokens(source: string) {
  return md.parse(source, {}).filter((token: Token) => token.level === 0 && token.nesting !== -1 && token.map)
}
