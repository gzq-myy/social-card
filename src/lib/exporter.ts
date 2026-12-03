import type { CardProps } from '../components/CardView'
import { createCardSurface, waitForCard } from './cardSurface'
import { blobDataUrl } from './imageStore'
import type { ImageFormat } from '../types'

const assets = new Map<string, Promise<string>>()
let grainTexture: Promise<string> | undefined

function fetchAsset(url: string) {
  const cached = assets.get(url)
  if (cached) return cached
  const request = fetch(url, { credentials: 'omit', cache: 'force-cache', signal: AbortSignal.timeout(8_000) })
    .then((response) => {
      if (!response.ok) throw new Error('资源无法读取')
      return response.blob()
    })
    .then(blobDataUrl)
    .catch((error: unknown) => {
      assets.delete(url)
      throw error
    })
  assets.set(url, request)
  return request
}

interface FontSlice {
  rule: CSSFontFaceRule
  href: string
  weight: [number, number]
  style: string
  ranges: Array<[number, number]>
  local: boolean
}

function unicodeRanges(value: string): FontSlice['ranges'] {
  return (value || 'U+0-10FFFF').split(',').map((fragment) => {
    const [from, to] = fragment.trim().slice(2).split('-')
    return [Number.parseInt(from.replaceAll('?', '0'), 16), Number.parseInt(to ?? from.replaceAll('?', 'F'), 16)]
  })
}

function fontFamily(name: string) {
  return name.trim().replace(/^['"]|['"]$/g, '').toLowerCase()
}

function fontWeight(value: string) {
  return value === 'bold' ? 700 : Number(value) || 400
}

function weightRank([low, high]: FontSlice['weight'], weight: number) {
  if (low <= weight && weight <= high) return 0
  // 遵循 CSS 对 400–500 区间的字体回退顺序。
  if (weight >= 400 && weight <= 500) {
    if (low > weight && low <= 500) return low - weight
    return high < weight ? 1000 + weight - high : 2000 + low - weight
  }
  if (weight < 400) return high < weight ? weight - high : 1000 + low - weight
  return low > weight ? low - weight : 1000 + weight - high
}

async function fontCss(article: HTMLElement) {
  const families = new Map<string, FontSlice[]>()
  const slices: FontSlice[] = []
  for (const sheet of [...document.styleSheets]) {
    if (!sheet.href) continue
    const address = new URL(sheet.href)
    const local = address.origin === location.origin && address.pathname.endsWith('/fonts/tsanger-jinkai.css')
    if (!local && address.origin !== 'https://fonts.googleapis.com') continue
    let rules: CSSRule[]
    try { rules = [...sheet.cssRules] } catch { continue }
    for (const rule of rules) {
      if (rule.type !== CSSRule.FONT_FACE_RULE) continue
      const face = rule as CSSFontFaceRule
      const family = fontFamily(face.style.getPropertyValue('font-family'))
      const [low = 400, high = low] = face.style.getPropertyValue('font-weight').trim().split(/\s+/).map(fontWeight)
      const slice: FontSlice = {
        rule: face, href: sheet.href, weight: [low, high], local,
        style: face.style.getPropertyValue('font-style') || 'normal',
        ranges: unicodeRanges(face.style.getPropertyValue('unicode-range')),
      }
      const familySlices = families.get(family) ?? []
      familySlices.push(slice)
      families.set(family, familySlices)
      slices.push(slice)
    }
  }

  const selected = new Set<FontSlice>()
  const usage = new Map<string, { names: string[]; weight: number; style: string; points: Set<number> }>()
  for (const element of [article, ...article.querySelectorAll<HTMLElement>('*')]) {
    const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '').join('')
    if (!text.trim()) continue
    const style = getComputedStyle(element)
    const key = JSON.stringify([style.fontFamily, style.fontWeight, style.fontStyle])
    let used = usage.get(key)
    if (!used) {
      used = { names: style.fontFamily.split(',').map(fontFamily), weight: fontWeight(style.fontWeight), style: style.fontStyle, points: new Set() }
      usage.set(key, used)
    }
    for (const character of text) used.points.add(character.codePointAt(0)!)
  }

  for (const { names, weight, style, points } of usage.values()) {
    for (const family of names) {
      const candidates = families.get(family)
      if (!candidates) continue
      const ranked = [...candidates].reverse().sort((a, b) => {
        const styleRank = Number(a.style !== style) - Number(b.style !== style)
        return styleRank || weightRank(a.weight, weight) - weightRank(b.weight, weight)
      })
      for (const point of points) {
        const face = ranked.find(({ ranges }) => ranges.some(([low, high]) => low <= point && point <= high))
        if (face) {
          selected.add(face)
          // 本地字体覆盖的字符不需要再嵌入后面的 Google 备用字体。
          if (face.local) points.delete(point)
        }
      }
      if (!points.size) break
    }
  }

  return (await Promise.all(slices.filter((slice) => selected.has(slice)).map(async ({ rule, href, local }) => {
    const source = rule.style.getPropertyValue('src')
    const rawUrl = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(source)?.[1]
    if (!rawUrl) return ''
    try {
      const data = await fetchAsset(new URL(rawUrl.trim(), href).href)
      return rule.cssText.replace(source, 'url("' + data + '") format("woff2")')
    } catch {
      if (local) throw new Error('仓耳今楷字体加载失败，请重试或切换字体后导出。')
      return ''
    }
  }))).join('\n')
}

async function prepareImages(article: HTMLElement) {
  if (article.querySelector('[data-missing-image]')) throw new Error('有本地图片无法读取，请在编辑器中重新上传。')
  await Promise.all([...article.querySelectorAll<HTMLImageElement>('img')].map(async (image) => {
    if (image.src.startsWith('data:')) return
    try {
      image.src = await fetchAsset(image.src)
    } catch {
      throw new Error('有外链图片无法导出，请下载后用编辑器上传为本地图片。')
    }
  }))
}

async function prepareGrain(article: HTMLElement) {
  const overlay = article.querySelector<HTMLElement>('.paper-grain')
  if (!overlay) return
  const match = /^url\("?(.*?)"?\)$/.exec(getComputedStyle(overlay).backgroundImage)
  if (!match) return
  // 将滤镜先绘制成位图，避免 SVG 截图容器丢失纸纹滤镜引用。
  grainTexture ??= (async () => {
    const image = new Image()
    image.src = match[1]
    await image.decode()
    const tile = document.createElement('canvas')
    tile.width = image.naturalWidth
    tile.height = image.naturalHeight
    const context = tile.getContext('2d')
    if (!context) throw new Error('无法生成纸张纹理。')
    context.drawImage(image, 0, 0)
    return tile.toDataURL()
  })().catch((error: unknown) => {
    grainTexture = undefined
    throw error
  })
  overlay.style.backgroundImage = 'url("' + await grainTexture + '")'
}

async function capture(surface: ReturnType<typeof createCardSurface>, props: CardProps, format: ImageFormat) {
  const article = surface.render(props)
  await Promise.all([prepareImages(article), prepareGrain(article)])
  await waitForCard(article, true)
  const { width, height } = article.getBoundingClientRect()
  const scale = props.settings.scale
  if (height * scale > 32_767 || width * height * scale * scale > 64_000_000) {
    throw new Error('长图超出浏览器画布上限，请选择 2× 或改用固定画幅分页导出。')
  }
  const [cssText, { domToBlob }] = await Promise.all([fontCss(article), import('modern-screenshot')])
  const blob = await domToBlob(article, {
    type: format === 'png' ? 'image/png' : 'image/jpeg',
    width: Math.round(width),
    height: Math.ceil(height),
    scale,
    quality: 0.95,
    backgroundColor: getComputedStyle(article).backgroundColor,
    font: cssText.trim() ? { cssText } : false,
    timeout: 10_000,
  })
  if (!blob.size || blob.type !== 'image/' + format) throw new Error('图片生成失败，请尝试降低导出倍率。')
  return blob
}

export function cardFilename(index: number, layout: CardProps['layout'], format: ImageFormat) {
  return String(index + 1).padStart(2, '0') + '-' + (layout === 'body' ? 'card' : layout) + (format === 'jpeg' ? '.jpg' : '.png')
}

export async function exportCard(props: CardProps, format = props.settings.format) {
  const surface = createCardSurface()
  try {
    return await capture(surface, props, format)
  } finally {
    surface.dispose()
  }
}

export async function exportZip(cards: CardProps[], progress: (done: number, total: number) => void) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const surface = createCardSurface()
  try {
    for (const [index, card] of cards.entries()) {
      const format = card.settings.format
      const blob = await capture(surface, card, format)
      zip.file(cardFilename(index, card.layout, format), await blob.arrayBuffer())
      progress(index + 1, cards.length)
    }
    return await zip.generateAsync({ type: 'blob' })
  } finally {
    surface.dispose()
  }
}

export function copyPng(createBlob: () => Promise<Blob>) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('此浏览器无法写入图片剪贴板，请使用下载。')
  }
  // 在点击产生的用户手势内发起写入，图片可以稍后生成。
  const png = createBlob()
  void png.catch(() => {})
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).catch(async () => {
    await png
    throw new Error('剪贴板写入失败，请允许浏览器访问剪贴板，或使用下载。')
  })
}
