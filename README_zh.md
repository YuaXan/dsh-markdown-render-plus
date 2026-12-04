# dsh-markdown-render-plus

[English](README.md) | 中文

仓库：[YuaXan/dsh-markdown-render-plus](https://github.com/YuaXan/dsh-markdown-render-plus)

[![CI](https://github.com/YuaXan/dsh-markdown-render-plus/actions/workflows/ci.yml/badge.svg)](https://github.com/YuaXan/dsh-markdown-render-plus/actions/workflows/ci.yml)

一个 DSH Web 插件，为 Markdown 文件预览带来 Kramdown 风格的 HTML 与 Mermaid 支持。

纯 Markdown 文档继续使用 DSH 原生渲染器；包含原始 HTML 的文档会切换到按需加载的专用 HTML 渲染器，支持：

- 行内与块级 HTML 标签；
- 块级 HTML 内用空行分隔的 Markdown；
- `markdown="1"`、`markdown="block"`、`markdown="span"`、`markdown="0"`；
- `<details>` / `<summary>`；
- `<img width height>`、`<span style>`、`<kbd>` 等安全行内标签；
- 带沙箱的 `<iframe>`；
- 移除 `<script>` 等主动内容；
- ` ```mermaid ` 图渲染为 SVG。

## 功能支持

| 功能 | 本插件 | 说明 |
| --- | --- | --- |
| 行内 HTML 标签 | 支持 | 清洗后保留属性和行内 `style` |
| 块级 HTML 标签 | 支持 | `div`、`section`、`details`、`table`、`figure` 等容器 |
| 块级标签内加空行解析 Markdown | 支持 | 与 Kramdown / GitHub 行为一致 |
| `markdown="1"` 属性 | 支持 | 同时支持 `block`、`span`、`0` |
| `<details>` / `<summary>` | 支持 | 空行分隔或添加 `markdown` 属性后，内部 Markdown 会解析 |
| `<img>` 设置 width/height | 支持 | 清洗器保留尺寸属性 |
| `<span style="color: …">` | 支持 | 允许行内 CSS，但拒绝 URL 加载和覆盖布局的属性 |
| `<iframe>` | 支持（沙箱） | 仅 HTTP(S)；不授予 `allow-same-origin` |
| `<script>` | 不支持 | 由 DOMPurify 连同事件属性一起移除 |
| Markdown 相对文件链接 | 支持 | 按当前文档解析，在右侧边栏打开目标 |
| Mermaid 图 | 支持 | 按需加载 Mermaid 10.9.1 |

目标是对齐常见 Markdown/HTML 兼容表中 Jekyll/Kramdown 一列的能力，而不是逐字节复刻 Kramdown；差异见[限制](#限制)。

## 安装

环境要求：DSH Web profile，已在 `0.2.2-rc.1` 上验证。

### 从 npm 安装

打开「设置 → 插件 → 添加插件」，填入：

```text
dsh-markdown-render-plus
```

或在终端执行：

```powershell
dsh plugin --profile web add dsh-markdown-render-plus
```

### 从本地目录安装

在插件页填入本包的绝对目录，或在终端执行：

```powershell
dsh plugin --profile web add <本包绝对目录>
```

`dsh plugin` 会把参数转发给 pnpm；Git 地址和本地路径遵循 pnpm 规则。

### 验证

```powershell
dsh plugin --profile web list
```

然后在「设置 → 插件」中确认 **Markdown 渲染增强** 已启用，并打开 `demo.md` 验证 HTML、`details`、`markdown="1"`、图片和 Mermaid。

## 用法

### 行内 HTML

```markdown
A <span style="color: red;">red word</span> and <kbd>Ctrl</kbd> + <kbd>C</kbd>.
```

### details 内的 Markdown

```markdown
<details>
<summary>Show more</summary>

**Markdown works here** when a blank line separates the content.

</details>
```

### 块级 HTML 内的 Markdown

同时支持 CommonMark 的空行规则和 Kramdown 的显式属性：

```markdown
<div>

**Markdown inside a block**

</div>

<div markdown="1">
**Markdown without a blank line**
</div>
```

`markdown="span"` 只解析行内 Markdown，`markdown="0"` 保持原始块；既没有空行也没有属性的块不会解析内部 Markdown。

### 图片与 iframe

```markdown
<img src="diagram.png" alt="Diagram" width="480" height="320">

<iframe src="https://example.com/embed" width="640" height="360"></iframe>
```

本地图片通过 DSH 的认证文件路由解析。iframe 仅允许 HTTP(S) 地址，并强制使用
`sandbox="allow-scripts allow-presentation"` 与
`referrerpolicy="no-referrer"`。

### 相对文件链接

`[English](README.md)` 或 `[报告](reports/v1.md)` 这类链接会按当前文档解析，
并在右侧边栏打开目标文件。页内锚点保持在当前页，HTTP(S)、mailto 等绝对 URL
保持浏览器默认行为。

### Mermaid

````markdown
```mermaid
graph TD
  A --> B
```
````

## 工作原理

- `containsRawHtml()` 会在代码围栏、行内代码和自动链接之外检测原始 HTML。纯 Markdown 文档继续使用 DSH 原生渲染器，保留代码高亮、数学公式和脚注等能力。
- HTML 文档首次使用时加载 `client.html-renderer.js`，其中打包 markdown-it、markdown-it-footnote 和 DOMPurify，输出经过清洗的 HTML。
- 在 markdown-it 解析之前，预处理器会按 Kramdown 的空行规则和 `markdown="…"` 属性处理块级 HTML。
- Mermaid 是独立的 `client.mermaid.js` chunk，仅在文档包含 Mermaid 围栏时请求。
- 通过以 `priority: -1` 注册 document slot，替换内置 Markdown body；侧边栏仍保留渲染器选择和工具栏。

HTML 渲染器是隔离的：纯 Markdown 文档不会下载 markdown-it、DOMPurify 或 Mermaid。

## 安全

HTML 路径不会直接信任作者写的标记：

- `script`、`style`、`form`、`input`、`object`、`embed`、`link`、`meta` 等主动元素会被移除。
- DOMPurify 会剥离事件属性。
- 链接和媒体拒绝 `javascript:`、`vbscript:`、`data:`、`file:`。
- 允许行内 CSS，但拒绝 `url()`、`@import`、`expression()` 以及 `position: fixed` 等覆盖布局的规则。
- iframe 仅允许 HTTP(S)，强制沙箱，且不授予 `allow-same-origin`。

预览不受信任的 Markdown 时，远程图片和 iframe 仍可能发起网络请求。请只预览可信来源的文档；如果发现清洗绕过，请按 [SECURITY.md](SECURITY.md) 报告。

## 限制

- HTML 文档使用 markdown-it，而不是 DSH 原生渲染器，因此在该模式下没有 DSH 的代码高亮、复制按钮、数学公式和部分原生集成。纯 Markdown 文档不受影响。
- 与 Kramdown 是行为对齐，不是逐字节一致；代码围栏里出现同名嵌套标签可能干扰块预处理器。
- `markdown="1"` 支持常见块级容器（`div`、`details`、`section`、`td`、`li` 等），不覆盖特殊自定义元素。
- iframe 需要绝对 HTTP(S) 地址，拒绝相对地址。
- 文件开头的 YAML frontmatter 以原样代码框显示，而不是内置字段列表。
- Mermaid 图是静态 SVG，未启用交互、外部 icon pack。
- DSH 升级可能改变内置 Markdown body id；如果插件失效，更新 `src/client-tail.js` 里的 `MARKDOWN_BODY_ID`。

## 开发

```powershell
npm install
npm run build
npm test
```

`npm run build` 生成并提交三个浏览器产物：

- `client.js`：插件主 bundle（纯 Markdown 路径）；
- `client.html-renderer.js`：按需加载的 markdown-it + DOMPurify 渲染器；
- `client.mermaid.js`：按需加载的 Mermaid bundle。

测试使用 Node test runner 和 jsdom：

```powershell
npm test
```

架构、测试布局和评审清单见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 项目文件

| 文件 | 作用 |
| --- | --- |
| `src/html-detect.mjs` | 选择原生或 HTML 渲染器 |
| `src/html-to-markdown.mjs` | 简单标签的安全 HTML → Markdown 转换器 |
| `src/html-blocks.mjs` | Kramdown 空行与 `markdown="…"` 预处理器 |
| `src/html-renderer-entry.js` | markdown-it + DOMPurify 渲染器 |
| `src/mermaid-fences.mjs` | 按 Mermaid 围栏拆分原生 Markdown |
| `src/markdown-links.mjs` | 解析相对文件链接并路由点击 |
| `src/client-tail.js` | 文档 body、Mermaid host 渲染、slot 与语言资源 |
| `tools/build-client.mjs` | 构建三个浏览器产物 |
| `vendor/mermaid.min.js` | 打包的 Mermaid 10.9.1 |
| `test/` | 转换、检测、块解析、渲染器、Mermaid 与客户端测试 |

## 更新记录

见 [CHANGELOG.md](CHANGELOG.md)。

## 参与贡献

开发、测试和评审流程见 [CONTRIBUTING.md](CONTRIBUTING.md)，社区行为规范见
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 许可

MIT。第三方声明和完整许可证文本见 [THIRD_PARTY.md](THIRD_PARTY.md) 与 `LICENSES/`。
