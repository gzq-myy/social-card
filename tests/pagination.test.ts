import { describe, expect, test } from 'bun:test'
import { autoPaginate, markdownGroups } from '../src/lib/pagination'
import { splitSlides } from '../src/lib/slides'

describe('自动分页', () => {
  test('标题和下一个块保持在一起，代码与表格不可拆分', () => {
    const code = '```md\n---\n```'
    const table = '| A |\n| --- |\n| 1 |'
    expect(markdownGroups('## 引言\n\n一段文字\n\n## 代码\n\n' + code + '\n\n' + table)).toEqual(['## 引言\n\n一段文字', '## 代码\n\n' + code, table])
    expect(markdownGroups('## 前言\n\n### 小节\n\n内容')).toEqual(['## 前言\n\n### 小节\n\n内容'])
  })

  test('以实际测量结果贪心装箱，保留封面和手选版式', async () => {
    const source = '# 封面\n\n说明\n\n---\n\n<!-- layout: list -->\n## 一\n\n段落一\n\n## 二\n\n段落二\n\n## 三\n\n段落三'
    const result = await autoPaginate(source, async (markdown, layout) => layout === 'cover' || (markdown.match(/##/g) ?? []).length <= 1)
    expect(result).toMatchObject({ changed: true, count: 4, overflow: 0 })
    const slides = splitSlides(result.markdown)
    expect(slides[0].markdown).toBe('# 封面\n\n说明')
    expect(slides.slice(1).map(({ layout }) => layout)).toEqual(['list', 'list', 'list'])
    expect(slides[2].markdown).toBe('## 二\n\n段落二')
  })

  test('保留单个超出画幅的块，报告仍有溢出的卡片', async () => {
    const source = '## 代码\n\n```\n大块代码\n```\n\n后续段落'
    const result = await autoPaginate(source, async (markdown) => !markdown.includes('大块代码'))
    expect(result).toMatchObject({ changed: true, count: 2, overflow: 1 })
    expect(splitSlides(result.markdown)[0].markdown).toBe('## 代码\n\n```\n大块代码\n```')
  })

  test('无需分页时保留原文空行和换行风格', async () => {
    const source = '  \r\n## 正文\r\n\r\n要点\r\n'
    expect(await autoPaginate(source, async () => true)).toEqual({ markdown: source, changed: false, count: 1, overflow: 0 })
  })
})
