export type ThemeId = 'xuan-ink' | 'pine-mist' | 'cotton-crimson' | 'charcoal-gold' | 'pure-editorial' | 'warm-tea' | 'deep-ink' | 'espresso'
export type AspectId = 'xhs-3-4' | 'xhs-9-16' | 'x-4-5' | 'x-16-9' | 'square-1-1' | 'long-vertical'
export type Layout = 'auto' | 'cover' | 'body' | 'quote' | 'list' | 'showcase'
export type CardLayout = Exclude<Layout, 'auto'>
export type FontStyle = 'kai' | 'serif' | 'sans'
export type Density = 'compact' | 'standard' | 'relaxed'
export type ImageFormat = 'png' | 'jpeg'
export type ExportScale = 2 | 3
export type ViewMode = 'focus' | 'grid'

export interface Theme {
  id: ThemeId
  label: string
  dark?: true
  paper: string
  elevated: string
  ink: string
  muted: string
  accent: string
  hairline: string
  highlight: string
}

export interface Aspect {
  id: AspectId
  label: string
  ratio: string
  width: number
  height: number | null
}

export interface Settings {
  theme: ThemeId
  aspect: AspectId
  font: FontStyle
  density: Density
  grain: boolean
  header: boolean
  series: string
  date: string
  footer: boolean
  author: string
  avatar: string
  pageNumbers: boolean
  format: ImageFormat
  scale: ExportScale
}

export interface Draft {
  id: string
  title: string
  markdown: string
  settings: Settings
  updatedAt: number
}

export interface StudioData {
  version: 1
  activeId: string
  drafts: Draft[]
}

export interface Slide {
  start: number
  end: number
  markdown: string
  layout: Layout
}
