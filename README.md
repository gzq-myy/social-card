# 纸笺 · KamiCard

用 Markdown 排版社交平台卡片的浏览器工作室。草稿和样式保存在当前浏览器的 localStorage，本地插入的图片保存在 IndexedDB。

## 本地开发

```sh
bun install
bun run dev
bun test
bunx tsc --noEmit
bun run build
```

Vercel 和 Cloudflare Pages 的构建命令为 `bun run build`，发布目录为 `dist`。应用使用 Google Fonts，字体不可用时回退至系统字体。图片剪贴板需在 HTTPS 或 localhost 上使用。

## 写作和导出

- 独立一行的 `---` 开始新卡片。在自适应长图中，分隔行会渲染为横线。
- 从卡片工具栏切换版式，也可以在卡片开头写入 `<!-- layout: quote -->` 等指令。
- 自动分页保留原有的手动分隔、封面和不可拆分的代码块或表格。从自适应长图启动自动分页时，工作室会切换到小红书 3:4 画幅，撤销时恢复原画幅。
- 可粘贴、拖入或上传本地图片。`.md` 导出保留 `local-img://` 引用，换用其他浏览器时需要重新上传图片。外链图片需要来源服务器允许跨域读取才能导出。
