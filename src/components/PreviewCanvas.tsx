import { Check, ChevronDown, ChevronLeft, ChevronRight, Clipboard, Download, Focus, LayoutGrid, Maximize, Minus, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { aspects, layouts, themes } from '../data/presets'
import type { AspectId, Layout, ThemeId, ViewMode } from '../types'
import { CardView, type CardProps } from './CardView'

interface Props {
  cards: CardProps[]
  directives: Layout[]
  active: number
  view: ViewMode
  busy: boolean
  overflow: ReadonlySet<number>
  onAspect: (aspect: AspectId) => void
  onView: (view: ViewMode) => void
  onTheme: (theme: ThemeId) => void
  onAppearance: () => void
  onActive: (index: number) => void
  onLayout: (index: number, layout: Layout) => void
  onDownload: (index: number) => void
  onCopy: (index: number) => void
}

export function PreviewCanvas({ cards, directives, active, view, busy, overflow, onAspect, onView, onTheme, onAppearance, onActive, onLayout, onDownload, onCopy }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const current = cards[active] ?? cards[0]
  const aspect = aspects[current.settings.aspect]
  const [dimensions, setDimensions] = useState({ width: 700, height: 640 })
  const [zoom, setZoom] = useState<number | null>(null)

  useLayoutEffect(() => {
    const host = stage.current
    if (!host) return
    const observer = new ResizeObserver(() => {
      if (host.clientWidth && host.clientHeight) setDimensions({ width: host.clientWidth, height: host.clientHeight })
    })
    observer.observe(host)
    return () => observer.disconnect()
  }, [view])

  useLayoutEffect(() => {
    if (view === 'focus') stage.current?.scrollTo(0, 0)
  }, [active, aspect.id, view])

  useLayoutEffect(() => setZoom(null), [aspect.id, view])

  const fit = Math.max(0.15, Math.min(0.90, (dimensions.width - 64) / aspect.width, aspect.height ? (dimensions.height - 65) / aspect.height : Infinity))
  const scale = zoom ?? fit
  const autoColumns = dimensions.width < 580 ? 1 : dimensions.width < 1090 ? 2 : 3
  const gridColumns = zoom === null ? autoColumns : Math.max(1, Math.min(4, Math.floor((dimensions.width - 24) / (aspect.width * zoom + 24))))
  const gridScale = (dimensions.width - 48 - (gridColumns - 1) * 24) / gridColumns / aspect.width
  const shownScale = view === 'focus' ? scale : zoom ?? Math.max(0.15, Math.min(0.68, gridScale))
  const setRelativeZoom = (offset: number) => setZoom(Math.min(1.5, Math.max(0.20, Math.round((shownScale + offset) * 10) / 10)))

  const frame = (card: CardProps) => <PreviewCard key={card.index} card={card} scale={shownScale}
    current={card.index === active && view === 'grid'} layout={directives[card.index]} busy={busy} overflow={overflow.has(card.index)}
    onActive={() => onActive(card.index)} onLayout={(layout) => onLayout(card.index, layout)}
    onDownload={() => onDownload(card.index)} onCopy={() => onCopy(card.index)} />

  const canvasTools = <div className="canvas-status">
    <span className="canvas-dimensions"><Maximize size={12} />{aspect.width} × {aspect.height ?? '自动'}{aspect.height ? ' px' : ''}</span>
    <div className="zoom-tools" aria-label="画布缩放">
      <button className="button icon-button" onClick={() => setRelativeZoom(-0.1)} aria-label="缩小" title="缩小"><Minus size={15} /></button>
      <button className="zoom-number" onClick={() => setZoom(null)} aria-label="适应窗口" title="适应窗口">{Math.round(shownScale * 100)}%</button>
      <button className="button icon-button" onClick={() => setRelativeZoom(0.1)} aria-label="放大" title="放大"><Plus size={15} /></button>
    </div>
  </div>

  return (
    <section className="preview-pane" aria-label="预览">
      <div className="pane-heading preview-heading">
        <div className="preview-style-bar">
          <div className="theme-dots" aria-label="纸张主题" role="group">
            {themes.map((theme) => <button key={theme.id} type="button" className="theme-dot" title={theme.label} aria-label={theme.label}
              aria-pressed={current.settings.theme === theme.id} onClick={() => onTheme(theme.id)}
              style={{ '--dot-paper': theme.paper, '--dot-ink': theme.ink, '--dot-line': theme.hairline } as CSSProperties}>
              {current.settings.theme === theme.id && <Check size={12} strokeWidth={2.4} />}
            </button>)}
          </div>
          <div className="preview-selectors">
            <div className="select-box aspect-select">
              <select aria-label="平台画幅" value={aspect.id} onChange={(event) => onAspect(event.target.value as AspectId)}>
                {Object.values(aspects).map((option) => <option key={option.id} value={option.id}>{option.label}{option.height ? ' ' + option.ratio : ''}</option>)}
              </select><ChevronDown size={14} />
            </div>
            <div className="segmented view-switch" aria-label="预览模式">
              <button aria-pressed={view === 'focus'} onClick={() => onView('focus')} title="单页精修" aria-label="单页精修"><Focus size={14} /><span>单页精修</span></button>
              <button aria-pressed={view === 'grid'} onClick={() => onView('grid')} title="多卡总览" aria-label="多卡总览"><LayoutGrid size={14} /><span>多卡总览</span></button>
            </div>
          </div>
          <button className="button button-outline appearance-button" onClick={onAppearance} title="外观设置" aria-label="外观设置"><SlidersHorizontal size={16} /><span>外观设置</span></button>
        </div>
      </div>
      <div className="preview-workspace">
        <div className={'preview-stage ' + (view === 'focus' ? 'focus-stage' : 'grid-stage')} ref={stage}>
          {view === 'focus' ? <div className="focus-stage-inner">{frame(current)}</div> : (
            <div className="overview-grid" style={{ '--grid-columns': gridColumns, '--grid-card-width': aspect.width * shownScale + 'px' } as CSSProperties}>{cards.map(frame)}</div>
          )}
        </div>
        {canvasTools}
      </div>
      {view === 'focus' && <div className="filmstrip">
        <div className="filmstrip-nav">
          <button className="button icon-button" onClick={() => onActive(active - 1)} disabled={active <= 0} aria-label="上一张" title="上一张"><ChevronLeft size={17} /></button>
          <button className="button icon-button" onClick={() => onActive(active + 1)} disabled={active + 1 >= cards.length} aria-label="下一张" title="下一张"><ChevronRight size={17} /></button>
        </div>
        <div className="thumbnail-list">
          {cards.map((card) => <Thumbnail key={card.index} card={card} active={card.index === active} onClick={() => onActive(card.index)} />)}
        </div>
        <span className="filmstrip-count">{String(active + 1).padStart(2, '0')}<i>/</i>{String(cards.length).padStart(2, '0')}</span>
      </div>}
    </section>
  )
}

interface CardFrameProps {
  card: CardProps
  scale: number
  current: boolean
  layout: Layout
  busy: boolean
  overflow: boolean
  onActive: () => void
  onLayout: (layout: Layout) => void
  onDownload: () => void
  onCopy: () => void
}

function PreviewCard({ card, scale, current, layout, busy, overflow, onActive, onLayout, onDownload, onCopy }: CardFrameProps) {
  const aspect = aspects[card.settings.aspect]
  const surface = useRef<HTMLDivElement>(null)
  const [physicalHeight, setPhysicalHeight] = useState(aspect.height ?? 830)

  useLayoutEffect(() => {
    const article = surface.current?.firstElementChild as HTMLElement | undefined
    if (!article) return
    let mounted = true
    const measure = () => {
      if (!mounted || article.offsetHeight === 0) return
      setPhysicalHeight(article.offsetHeight)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(article)
    const content = article.querySelector('.paper-markdown')
    if (content) observer.observe(content)
    article.addEventListener('load', measure, true)
    article.addEventListener('error', measure, true)
    void document.fonts.ready.then(measure)
    measure()
    return () => {
      mounted = false
      observer.disconnect()
      article.removeEventListener('load', measure, true)
      article.removeEventListener('error', measure, true)
    }
  }, [aspect.height, card])

  return (
    <div className={'preview-card-frame' + (current ? ' active-frame' : '')} style={{ width: aspect.width * scale }}>
      <div className="card-actions">
        <button className="card-index" onClick={onActive} aria-label={'设为当前第 ' + (card.index + 1) + ' 张卡片'}><span>{String(card.index + 1).padStart(2, '0')}</span><span>{layouts[card.layout]}卡</span></button>
        <div className="card-action-group">
          <div className="select-box layout-select">
            <select aria-label={'第 ' + (card.index + 1) + ' 张卡片版式'} value={layout} onChange={(event) => onLayout(event.target.value as Layout)}>
              {(Object.keys(layouts) as Layout[]).map((id) => <option key={id} value={id}>{layouts[id]}</option>)}
            </select><ChevronDown size={12} />
          </div>
          <button className="button icon-button" disabled={busy} onClick={onCopy} title="复制此卡片" aria-label={'复制第 ' + (card.index + 1) + ' 张卡片'}><Clipboard size={14} /></button>
          <button className="button icon-button" disabled={busy} onClick={onDownload} title="下载此卡片" aria-label={'下载第 ' + (card.index + 1) + ' 张卡片'}><Download size={14} /></button>
        </div>
      </div>
      <div className="paper-shadow" onClick={(event) => {
        if (!(event.target as Element).closest('a')) onActive()
      }} style={{ width: aspect.width * scale, height: (aspect.height ?? physicalHeight) * scale }}>
        <div className="paper-scale" ref={surface} style={{ transform: 'scale(' + scale + ')' }}><CardView {...card} /></div>
      </div>
      {overflow && <div className="overflow-warning" title="内容超出画幅 · 可精简文字、调紧凑字阶或一键自动分页"><TriangleAlert size={15} /><span>内容超出画幅 · 可精简文字、调紧凑字阶或一键自动分页</span></div>}
    </div>
  )
}

function Thumbnail({ card, active, onClick }: { card: CardProps; active: boolean; onClick: () => void }) {
  const aspect = aspects[card.settings.aspect]
  const ref = useRef<HTMLDivElement>(null)
  const scale = Math.min(62 / aspect.width, 60 / (aspect.height ?? 830))

  useEffect(() => {
    if (active && ref.current) {
      const button = ref.current
      const strip = button.parentElement
      if (strip && (button.offsetLeft < strip.scrollLeft || button.offsetLeft + button.offsetWidth > strip.scrollLeft + strip.clientWidth)) {
        strip.scrollLeft = button.offsetLeft + button.offsetWidth / 2 - strip.clientWidth / 2
      }
    }
  }, [active])

  return <div className="thumbnail-item" data-active={active} ref={ref}>
    <div className="thumbnail-wrap" aria-hidden="true" inert><div className="thumbnail-paper" style={{ width: aspect.width * scale, height: (aspect.height ?? 830) * scale }}>
      <div className="paper-scale" style={{ transform: 'scale(' + scale + ')' }}><CardView {...card} thumbnails /></div>
    </div></div>
    <span className="thumbnail-label" aria-hidden="true"><b>{String(card.index + 1).padStart(2, '0')}</b>{layouts[card.layout]}</span>
    <button className="thumbnail-button" aria-pressed={active} aria-label={'第 ' + (card.index + 1) + ' 张 · ' + layouts[card.layout]} onClick={onClick} />
  </div>
}
