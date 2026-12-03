import type { Aspect, AspectId, Layout, Settings, Theme } from '../types'

export const themes: Theme[] = [
  // 卡纸、正文、强调、次要文字和分隔线取自 Kami 的 social-palettes.json。
  { id: 'xuan-ink', label: '宣纸墨蓝', paper: '#f5f4ed', elevated: '#ebe8dc', ink: '#141413', muted: '#6b6a64', accent: '#1B365D', hairline: '#d1d0ca', highlight: 'rgba(27,54,93,0.12)' },
  { id: 'pure-editorial', label: '素笺报刊', paper: '#FFFFFF', elevated: '#F5F5F3', ink: '#141413', muted: '#63635E', accent: '#141413', hairline: 'rgba(20,20,19,0.13)', highlight: 'rgba(20,20,19,0.08)' },
  { id: 'warm-tea', label: '淡茶古籍', paper: '#F3ECE1', elevated: '#E8DEC9', ink: '#2B231B', muted: '#6F6152', accent: '#7A4E2D', hairline: 'rgba(122,78,45,0.16)', highlight: 'rgba(122,78,45,0.14)' },
  { id: 'deep-ink', label: '墨蓝深纸', dark: true, paper: '#1B365D', elevated: '#294366', ink: '#f3f1e8', muted: '#8e9db3', accent: '#b9c6d8', hairline: '#3e5473', highlight: 'rgba(185,198,216,0.16)' },
  { id: 'pine-mist', label: '青松深纸', dark: true, paper: '#1c3a29', elevated: '#294634', ink: '#eef0e6', muted: '#8fa593', accent: '#b5cfa4', hairline: '#3e5747', highlight: 'rgba(181,207,164,0.16)' },
  { id: 'cotton-crimson', label: '朱砂深纸', dark: true, paper: '#5a1f17', elevated: '#652d24', ink: '#f4ebe2', muted: '#bd968a', accent: '#e6bca6', hairline: '#734037', highlight: 'rgba(230,188,166,0.16)' },
  { id: 'espresso', label: '咖啡深纸', dark: true, paper: '#3a2a20', elevated: '#46352a', ink: '#f2e9dc', muted: '#a8957f', accent: '#d9b48a', hairline: '#57493e', highlight: 'rgba(217,180,138,0.16)' },
  { id: 'charcoal-gold', label: '深炭鎏金', dark: true, paper: '#1e1d1b', elevated: '#2b2925', ink: '#f2f0ea', muted: '#a8a49a', accent: '#d4c4a0', hairline: '#403f3c', highlight: 'rgba(212,196,160,0.16)' },
]

export const aspects: Record<AspectId, Aspect> = {
  'xhs-3-4': { id: 'xhs-3-4', label: '小红书', ratio: '3:4', width: 621, height: 830 },
  'xhs-9-16': { id: 'xhs-9-16', label: '小红书满屏', ratio: '9:16', width: 540, height: 960 },
  'x-4-5': { id: 'x-4-5', label: 'X 竖卡', ratio: '4:5', width: 600, height: 750 },
  'x-16-9': { id: 'x-16-9', label: 'X 横卡', ratio: '16:9', width: 800, height: 450 },
  'square-1-1': { id: 'square-1-1', label: '方形', ratio: '1:1', width: 600, height: 600 },
  'long-vertical': { id: 'long-vertical', label: '自适应长图', ratio: '自动', width: 621, height: null },
}

export const layouts: Record<Layout, string> = {
  auto: '自动', cover: '封面', body: '正文', quote: '金句', list: '清单', showcase: '图文',
}

export const defaultSettings: Settings = {
  theme: 'xuan-ink',
  aspect: 'xhs-3-4',
  font: 'kai',
  density: 'standard',
  grain: true,
  header: true,
  series: '编辑手记 · FIELD NOTES',
  date: '2026.12',
  footer: true,
  author: '@纸笺手记',
  avatar: '',
  pageNumbers: true,
  format: 'png',
  scale: 2,
}
