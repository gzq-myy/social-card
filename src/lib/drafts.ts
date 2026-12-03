import { aspects, defaultSettings, themes } from '../data/presets'
import { templates, type Template } from '../data/templates'
import type { Draft, Settings, StudioData } from '../types'

export const storageKey = 'kamicard.studio.v1'

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function normalizeSettings(value: unknown): Settings {
  const input = record(value)
  const settings = { ...defaultSettings }
  const theme = themes.find(({ id }) => id === input.theme)
  if (theme) settings.theme = theme.id
  const aspect = Object.values(aspects).find(({ id }) => id === input.aspect)
  if (aspect) settings.aspect = aspect.id
  if (input.font === 'kai' || input.font === 'serif' || input.font === 'sans') settings.font = input.font
  if (input.density === 'compact' || input.density === 'standard' || input.density === 'relaxed') settings.density = input.density
  if (input.format === 'png' || input.format === 'jpeg') settings.format = input.format
  if (input.scale === 2 || input.scale === 3) settings.scale = input.scale

  for (const key of ['grain', 'header', 'footer', 'pageNumbers'] as const) {
    if (typeof input[key] === 'boolean') settings[key] = input[key]
  }
  for (const key of ['series', 'date', 'author'] as const) {
    if (typeof input[key] === 'string') settings[key] = input[key].slice(0, 100)
  }
  if (typeof input.avatar === 'string' && input.avatar.length <= 200_000 && /^data:image\/(?:png|jpe?g|webp);base64,[\w+/]+=*$/i.test(input.avatar)) {
    settings.avatar = input.avatar
  }
  return settings
}

export function createDraft(template?: Template): Draft {
  return {
    id: crypto.randomUUID(),
    title: template?.title ?? '未命名草稿',
    markdown: template?.markdown ?? '',
    settings: { ...defaultSettings, ...template?.settings },
    updatedAt: Date.now(),
  }
}

export function normalizeStorage(value: unknown): StudioData {
  const input = record(value)
  const drafts: Draft[] = []
  const seen = new Set<string>()
  if (Array.isArray(input.drafts)) {
    for (const item of input.drafts) {
      const draft = record(item)
      if (typeof draft.id !== 'string' || !draft.id.trim() || seen.has(draft.id) || typeof draft.markdown !== 'string') continue
      seen.add(draft.id)
      drafts.push({
        id: draft.id,
        title: typeof draft.title === 'string' ? draft.title.slice(0, 100) : '未命名草稿',
        markdown: draft.markdown,
        settings: normalizeSettings(draft.settings),
        updatedAt: typeof draft.updatedAt === 'number' && Number.isFinite(draft.updatedAt) && draft.updatedAt >= 0 && draft.updatedAt <= 8.64e15 ? draft.updatedAt : 0,
      })
    }
  }
  if (!drafts.length) drafts.push(...templates.map(createDraft))
  const activeId = typeof input.activeId === 'string' && seen.has(input.activeId) ? input.activeId : drafts[0].id
  return { version: 1, activeId, drafts }
}

export function loadStudio(): StudioData {
  try {
    const raw = localStorage.getItem(storageKey)
    return normalizeStorage(raw ? JSON.parse(raw) : null)
  } catch {
    return normalizeStorage(null)
  }
}

export function saveStudio(studio: StudioData) {
  localStorage.setItem(storageKey, JSON.stringify(studio))
}

export function fileTitle(title: string) {
  return title.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/, '').slice(0, 90) || '未命名草稿'
}

export function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
