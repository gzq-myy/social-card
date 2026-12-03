import { useMemo, type CSSProperties } from 'react'
import { aspects, themes } from '../data/presets'
import { coverKind, renderMarkdown, type MarkdownEnv } from '../lib/markdown'
import type { CardLayout, Settings } from '../types'

export interface CardProps {
  markdown: string
  layout: CardLayout
  settings: Settings
  index: number
  total: number
  env: MarkdownEnv
  thumbnails?: boolean
}

export function CardView({ markdown, layout, settings, index, total, env, thumbnails }: CardProps) {
  const aspect = aspects[settings.aspect]
  const theme = themes.find(({ id }) => id === settings.theme)!
  const html = useMemo(() => renderMarkdown(markdown, { ...env, layout }), [markdown, env, layout])
  const styles = {
    width: aspect.width,
    height: aspect.height ?? undefined,
    '--paper': theme.paper,
    '--elevated': theme.elevated,
    '--ink': theme.ink,
    '--muted': theme.muted,
    '--accent': theme.accent,
    '--paper-line': theme.hairline,
    '--highlight': theme.highlight,
  } as CSSProperties

  return (
    <article
      className={'paper-card layout-' + layout}
      data-theme={settings.theme}
      data-paper={theme.dark ? 'dark' : 'light'}
      data-font={settings.font}
      data-cover={layout === 'cover' ? coverKind(html) : undefined}
      data-density={settings.density}
      data-aspect={settings.aspect}
      style={styles}
      aria-label={thumbnails ? undefined : '第 ' + (index + 1) + ' 张卡片'}
    >
      {settings.grain && <div className="paper-grain" aria-hidden="true" />}
      {settings.header && (settings.series.trim() || settings.date.trim()) && (
        <header className="paper-header">
          {settings.series.trim() && <span className="paper-series">{settings.series.trim()}</span>}
          {settings.date.trim() && <span className="paper-date">{settings.date.trim()}</span>}
        </header>
      )}
      <div className="paper-content">
        {layout === 'quote' && html.trim() && <span className="quote-mark" aria-hidden="true">“</span>}
        <div className="paper-markdown" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      {settings.footer && (settings.avatar || settings.author.trim() || settings.pageNumbers) && (
        <footer className="paper-footer">
          {(settings.avatar || settings.author.trim()) && <span className="paper-author">
            {settings.avatar && <img src={settings.avatar} alt="" />}
            {settings.author.trim()}
          </span>}
          {settings.pageNumbers && <span className="paper-page-number">{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>}
        </footer>
      )}
    </article>
  )
}
