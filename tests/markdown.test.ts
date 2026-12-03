import { describe, expect, test } from 'bun:test'
import { coverKind, md, renderMarkdown, type MarkdownEnv } from '../src/lib/markdown'

describe('纸笺 Markdown', () => {
  test('封面根据实际渲染的图片切换版式，忽略代码和未载入的本地图片', () => {
    expect(coverKind(renderMarkdown('# 标题\n\n副标题\n\n**标签**'))).toBe('text')
    expect(coverKind(renderMarkdown('![封面](https://example.com/cover.jpg)'))).toBe('photo')
    expect(coverKind(renderMarkdown('说明 ![配图](https://example.com/cover.jpg)'))).toBe('photo')
    expect(coverKind(renderMarkdown('`<img src="photo.jpg">`'))).toBe('text')
    const local = '![封面](local-img://img_cover)'
    expect(coverKind(renderMarkdown(local))).toBe('text')
    expect(coverKind(renderMarkdown(local, { images: { img_cover: 'data:image/png;base64,AA==' } }))).toBe('photo')
  })

  test('封面仅为整段加粗的顶层段落添加 cover-tag 类，不误伤带局部加粗的副标题', () => {
    const html = renderMarkdown('# 标题\n\n这里有**重点**说明\n\n**写作 × 设计**\n\n**标签一** 与 **标签二**', { layout: 'cover' })
    expect(html).toContain('<p>这里有<strong>重点</strong>说明</p>')
    expect(html).toContain('<p class="cover-tag"><strong>写作 × 设计</strong></p>')
    expect(html).toContain('<p><strong>标签一</strong> 与 <strong>标签二</strong></p>')
    expect(renderMarkdown('**写作 × 设计**', { layout: 'body' })).not.toContain('cover-tag')
  })

  test('行内高亮可嵌套强调，不改写转义符和代码中的标记', () => {
    const html = renderMarkdown('前文 ==高亮 **重点**== 后文，\\==转义==，`==code==`。')
    expect(html).toContain('<mark>高亮 <strong>重点</strong></mark>')
    expect(html).toContain('==转义==')
    expect(html).toContain('<code>==code==</code>')
    expect(renderMarkdown('====')).not.toContain('<mark>')
    expect(renderMarkdown('==没有结束')).not.toContain('<mark>')
  })

  test('GFM 表格、删除线、自动链接与任务列表', () => {
    const html = renderMarkdown('| 名称 | 状态 |\n| --- | --- |\n| 草稿 | ~~废弃~~ |\n\n- [x] 初稿\n- [ ] 发布\n\nhttps://example.com')
    expect(html).toContain('<table>')
    expect(html).toContain('<td><s>废弃</s></td>')
    expect(html).toContain('href="https://example.com"')
    expect(html.match(/class="task-checkbox"/g)).toHaveLength(2)
    expect(html.match(/ checked>/g)).toHaveLength(1)
  })

  test('清单卡将有序列表编号渲染为真实文本，正文保留原生编号', () => {
    const source = '1. 第一项\n2. 第二项\n3. 第三项'
    const html = renderMarkdown(source, { layout: 'list' })
    expect(Array.from(html.matchAll(/<span class="list-index" aria-hidden="true">(\d+)<\/span>/g), ([, label]) => label))
      .toEqual(['01', '02', '03'])
    const body = renderMarkdown(source, { layout: 'body' })
    expect(body).toContain('<ol>\n<li>第一项</li>')
    expect(body).not.toContain('list-index')
  })

  test('清单编号遵循列表起点，任务项计入顺序但只显示复选框', () => {
    const source = '98. 起点\n    1. 嵌套项\n99. [x] 已完成\n100. [ ] 待完成\n101. 更新\n\n> 1. 引用中的列表\n\n0. 新清单'
    const html = renderMarkdown(source, { layout: 'list' })
    expect(html).toContain('<ol start="98" role="list">')
    expect(html).toContain('<ol start="0" role="list">')
    expect(Array.from(html.matchAll(/<span class="list-index" aria-hidden="true">(\d+)<\/span>/g), ([, label]) => label))
      .toEqual(['98', '101', '00'])
    expect(html.match(/class="task-checkbox"/g)).toHaveLength(2)
  })

  test('清单卡的无序项和任务项共用独立的标记列和正文列', () => {
    const source = '- **第一项**\n- [ ] 待办\n\n  下一段\n\n  - 嵌套项'
    const html = renderMarkdown(source, { layout: 'list' })
    expect(html).toContain('<ul role="list">')
    expect(html).toContain('<span class="list-bullet" aria-hidden="true">•</span><div class="list-item-copy">')
    expect(html).toContain('<span class="list-task-marker"><input class="task-checkbox"')
    expect(html.match(/class="list-item-copy"/g)).toHaveLength(2)
    expect(html).toContain('<p>下一段</p>\n<ul>\n<li>嵌套项</li>\n</ul>\n</div></li>')
  })

  test.each([
    ['NOTE', '笔记'], ['TIP', '提示'], ['IMPORTANT', '重要'], ['WARNING', '注意'], ['CAUTION', '警示'],
  ])('渲染 %s 提示框，保留内容格式', (type, label) => {
    const html = renderMarkdown('> [!' + type + ']\n> **先读这里。**')
    expect(html).toContain('callout-' + type.toLowerCase())
    expect(html).toContain(label)
    expect(html).toContain('<strong>先读这里。</strong>')
    expect(html).not.toContain('[!' + type + ']')
    expect(renderMarkdown('> 普通引用')).not.toContain('callout-label')
  })

  test('对支持的语言做语法高亮并安全回退', () => {
    const html = renderMarkdown('```ts\nconst item = "<img>";\n```')
    expect(html).toContain('<span class="hljs-keyword">const</span>')
    expect(html).toContain('&lt;img&gt;')
    expect(renderMarkdown('```tbd\n<script>\n```')).toContain('&lt;script&gt;')
  })

  test('独立图片显示说明，对缺失本地图片给出占位提示', () => {
    const data = 'data:image/png;base64,AA=='
    const html = renderMarkdown('![图片说明](local-img://img_example "图注")', { images: { img_example: data } })
    expect(html).toContain('<figure>')
    expect(html).toContain('src="' + data + '"')
    expect(html).toContain('<figcaption>图注</figcaption>')
    expect(renderMarkdown('![示例](local-img://img_missing)')).toContain('data-missing-image="img_missing"')
  })

  test('允许安全换行和跨卡片引用链接，不执行原始 HTML', () => {
    const env: MarkdownEnv = {}
    md.parse('[ref]: https://example.com\n', env)
    expect(renderMarkdown('# 标题<br>第二行\n\n[例子][ref]', env)).toContain('href="https://example.com"')
    expect(renderMarkdown('# 标题<br>第二行')).toContain('<br>')
    expect(renderMarkdown('<svg onload=alert(1)>')).toContain('&lt;svg')
    expect(renderMarkdown('[链接](javascript:alert(1))')).not.toContain('href=')
  })
})
