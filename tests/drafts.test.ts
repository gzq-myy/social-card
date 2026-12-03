import { describe, expect, test } from 'bun:test'
import { defaultSettings, themes } from '../src/data/presets'
import { templates } from '../src/data/templates'
import { createDraft, fileTitle, normalizeSettings, normalizeStorage } from '../src/lib/drafts'

describe('本地草稿和设置', () => {
  test('缺失或损坏的设置使用有效默认值', () => {
    expect(normalizeSettings(null)).toEqual(defaultSettings)
    expect(normalizeSettings({ aspect: '__proto__', theme: 'custom', scale: '3', format: 'gif', font: '', density: 'auto', grain: 1 })).toEqual(defaultSettings)
  })

  test('仓耳今楷是新草稿默认字体，已存宋体和无衬线设置保留', () => {
    expect(defaultSettings.font).toBe('kai')
    expect(normalizeSettings({ font: 'unknown' }).font).toBe('kai')
    expect(normalizeSettings({ font: 'kai' }).font).toBe('kai')
    expect(normalizeSettings({ font: 'serif' }).font).toBe('serif')
    expect(normalizeSettings({ font: 'sans' }).font).toBe('sans')
    expect(createDraft(templates[0]).settings.font).toBe('kai')
  })

  test('保留有效的主题、枚举、字符串和显式关闭状态', () => {
    const avatar = 'data:image/png;base64,AA=='
    expect(normalizeSettings({
      theme: 'warm-tea', aspect: 'long-vertical', font: 'sans', density: 'relaxed', format: 'jpeg', scale: 3,
      grain: false, header: false, footer: false, pageNumbers: false, avatar, series: '', date: '2026', author: '',
    })).toEqual({
      theme: 'warm-tea', aspect: 'long-vertical', font: 'sans', density: 'relaxed', format: 'jpeg', scale: 3,
      grain: false, header: false, footer: false, pageNumbers: false, avatar, series: '', date: '2026', author: '',
    })
    expect(normalizeSettings({ avatar: 'https://example.com/avatar.jpg' }).avatar).toBe('')
    expect(normalizeSettings({ author: '纸'.repeat(120) }).author.length).toBe(100)
  })

  test('仅保留有效且唯一的草稿，修复当前草稿索引', () => {
    const valid = { id: 'a', title: '手记', markdown: '# 你好', settings: { header: false }, updatedAt: 42 }
    const state = normalizeStorage({ version: 0, activeId: 'missing', drafts: [null, {}, valid, { ...valid, title: '重复' }, { id: 'b', markdown: '', updatedAt: Infinity }] })
    expect(state.version).toBe(1)
    expect(state.activeId).toBe('a')
    expect(state.drafts).toHaveLength(2)
    expect(state.drafts[0]).toMatchObject({ ...valid, settings: { ...defaultSettings, header: false } })
    expect(state.drafts[1]).toMatchObject({ markdown: '', updatedAt: 0 })
    expect(normalizeStorage({ ...state, activeId: 'b' }).activeId).toBe('b')
  })

  test('首次打开载入起步模板，新建空白草稿有独立的设置', () => {
    const state = normalizeStorage({})
    expect(state.drafts.map(({ markdown }) => markdown)).toEqual(templates.map(({ markdown }) => markdown))
    const draft = createDraft()
    expect(draft.markdown).toBe('')
    expect(draft.id).not.toBe(state.activeId)
    expect(draft.settings).not.toBe(defaultSettings)
    expect(fileTitle('  a/b?.  ')).toBe('a-b-')
  })

  test('八款纸张可以恢复，旧的主题 ID 继续映射到原有主题', () => {
    const ids = ['xuan-ink', 'pine-mist', 'cotton-crimson', 'charcoal-gold', 'pure-editorial', 'warm-tea', 'deep-ink', 'espresso'] as const
    expect(new Set(themes.map(({ id }) => id))).toEqual(new Set(ids))
    for (const id of ids) expect(normalizeSettings({ theme: id }).theme).toBe(id)
  })

  test('宣纸和深炭使用 Kami 社交卡片的五个原色', () => {
    expect(themes.find(({ id }) => id === 'xuan-ink')).toMatchObject({
      paper: '#f5f4ed', ink: '#141413', accent: '#1B365D', muted: '#6b6a64', hairline: '#d1d0ca',
    })
    expect(themes.find(({ id }) => id === 'charcoal-gold')).toMatchObject({
      paper: '#1e1d1b', ink: '#f2f0ea', accent: '#d4c4a0', muted: '#a8a49a', hairline: '#403f3c', dark: true,
    })
    expect(templates[0].markdown.split('\n')[0]).toBe('# 把想法写成一张卡片')
  })
})
