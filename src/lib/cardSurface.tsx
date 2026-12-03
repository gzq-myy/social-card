import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { CardView, type CardProps } from '../components/CardView'

export function cardOverflows(article: HTMLElement) {
  const inner = article.querySelector<HTMLElement>('.paper-content')
  return !!inner && inner.scrollHeight > inner.clientHeight + 2
}

export function createCardSurface() {
  const host = document.createElement('div')
  host.className = 'card-work-surface'
  host.setAttribute('aria-hidden', 'true')
  document.body.append(host)
  const root = createRoot(host)

  return {
    render(props: CardProps) {
      flushSync(() => root.render(<CardView {...props} />))
      return host.firstElementChild as HTMLElement
    },
    dispose() {
      root.unmount()
      host.remove()
    },
  }
}

export async function waitForCard(article: HTMLElement, strict = false) {
  const images = [...article.querySelectorAll('img')]
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const media = Promise.all(images.map((image) => image.decode().catch(() => {
      if (strict) throw new Error('卡片中的图片无法读取，请检查图片链接或重新上传。')
    })))
    const timeout = new Promise<void>((resolve, reject) => {
      timer = setTimeout(() => {
        if (strict) reject(new Error('等待图片超时，请检查网络或使用本地图片。'))
        else resolve()
      }, strict ? 10_000 : 2_500)
    })
    await Promise.race([media, timeout])
  } finally {
    clearTimeout(timer)
  }
  // 先触发布局，确保离屏卡片使用的字体进入浏览器字体加载队列。
  article.getBoundingClientRect()
  await document.fonts.ready
}
