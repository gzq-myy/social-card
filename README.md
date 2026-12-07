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

## 在铁威马 TOS 上安装（Install on TerraMaster TOS）

纸笺 KamiCard 已打包为 TOS 7 Docker 应用，可从 TOS 应用中心安装（需先安装并启用 DockerEngine）。

手动 Docker 运行：

```bash
docker run -d --name kamicard -p 8417:8080 --user 1000:1000 gzqmyy/kamicard:1.0.0
```

打开 `http://<NAS 地址>:8417` 即可使用。草稿保存在浏览器本地存储中，请及时导出 PNG/ZIP 备份。

中文楷体使用霞鹜文楷（LXGW WenKai，SIL OFL 1.1）。字体文件不随仓库分发，构建时由 `scripts/fetch-fonts.mjs` 从官方发布下载（锁定 v1.530 并校验 SHA256），本地 `bun run dev` / `bun run build` 会自动获取。

KamiCard is also available as a TOS 7 Docker app in the TerraMaster App Center (DockerEngine required). Drafts live in your browser's local storage; export PNG/ZIP to back them up.

## 数据与隐私（Data & privacy）

- 纯静态前端，无后端服务、无账号系统、无数据上传
- 草稿只存在你浏览器的本地存储里；换浏览器或清理站点数据会丢失
- 导出文件直接下载到你的设备
