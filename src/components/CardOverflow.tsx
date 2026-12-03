import { useLayoutEffect, useRef } from 'react'
import { cardOverflows } from '../lib/cardSurface'
import { CardView, type CardProps } from './CardView'

export function CardOverflow({ cards, onChange }: { cards: CardProps[]; onChange: (indices: Set<number>) => void }) {
  const host = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const surface = host.current
    if (!surface) return
    const articles = [...surface.querySelectorAll<HTMLElement>('.paper-card')]
    let frame = 0
    let disposed = false
    const measure = () => {
      if (disposed || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        onChange(new Set(articles.flatMap((article, index) => cardOverflows(article) ? [index] : [])))
      })
    }
    const observer = new ResizeObserver(measure)
    for (const article of articles) {
      observer.observe(article.querySelector('.paper-content')!)
      observer.observe(article.querySelector('.paper-markdown')!)
    }
    surface.addEventListener('load', measure, true)
    surface.addEventListener('error', measure, true)
    document.fonts.addEventListener('loadingdone', measure)
    measure()
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      surface.removeEventListener('load', measure, true)
      surface.removeEventListener('error', measure, true)
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [cards, onChange])

  return <div ref={host} className="card-work-surface" aria-hidden="true" inert>
    {cards[0]?.settings.aspect !== 'long-vertical' && cards.map((card) => <CardView key={card.index} {...card} />)}
  </div>
}
