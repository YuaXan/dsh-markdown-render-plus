---
title: 渲染增强测试
status: draft
---

# Markdown 渲染增强测试

下面是一个带格式、合并单元格和说明的原始 HTML 表格。

<table>
  <caption>尺寸表</caption>
  <tr>
    <th>项目</th>
    <th>要求</th>
  </tr>
  <tr>
    <td><b>净内尺寸</b></td>
    <td>300 x 210 x 100 mm<br>圆角半径 19 mm</td>
  </tr>
  <tr>
    <td colspan="2">合计：<i>暂定</i></td>
  </tr>
</table>

## Kramdown 风格 HTML

行内样式：<span style="color: red; font-weight: 600;">红色文字</span>，
按键：<kbd>Ctrl</kbd> + <kbd>C</kbd>。

<details>
<summary>展开查看</summary>

这里的 **Markdown 加粗** 会解析，列表也会渲染。

- 第一项
- 第二项

</details>

<div markdown="1">
**markdown="1" 强制解析**
</div>

<div>
**没有空行和 markdown 属性，保持原样**
</div>

<img src="icon.svg" alt="icon" width="64" height="64">

## Mermaid 图表

```mermaid
graph TD
    App["移动端 App"]:::app
    API["GET /wifi_status"]:::server
    Internal["读取内部状态"]:::logic
    Check{"FAIL 且仍在重试?"}:::logic
    Connecting["返回 CONNECTING"]:::state
    Actual["返回实际状态"]:::state

    App -->|请求| API
    API --> Internal
    Internal --> Check
    Check -->|是| Connecting
    Check -->|否| Actual
    Connecting --> App
    Actual --> App

    classDef app fill:#bbdefb,color:#0d47a1,stroke:#1565c0,stroke-width:2px;
    classDef server fill:#c8e6c9,color:#1a5e20,stroke:#2e7d32,stroke-width:2px;
    classDef logic fill:#fff3e0,color:#e65100,stroke:#ef6c00,stroke-width:2px;
    classDef state fill:#f3e5f5,color:#7b1fa2,stroke:#6a1b9a,stroke-width:2px;
```

```mermaid
sequenceDiagram
    participant App
    participant Device
    App->>Device: GET /wifi_status
    Device-->>App: CONNECTING
    Note over Device: 内部继续重试
    Device-->>App: CONNECTING
    Device-->>App: CONNECTED
```

## 行内标签

这是 <b>加粗</b>、<i>斜体</i>、<code>a &lt; b</code> 和
<a href="https://example.com/x">安全链接</a>。<br>这是下一行。

<script>alert("不应执行")</script>

## 代码围栏保持原样

```html
<table><tr><td>代码里的表格</td></tr></table>
```

````text
```mermaid
graph TD
    ThisIsCode["这段 Mermaid 在代码围栏里"] --> NotRendered["不会被渲染"]
```
````

## Markdown 表格

| 名称 | 值 |
| --- | --- |
| A | 1 |

## 代码块

<pre><code class="language-js">if (a &lt; b) {
  run();
}</code></pre>

## 列表和引用

<ul>
  <li>第一项</li>
  <li>第二项</li>
</ul>

<blockquote>
  <p>引用第一段</p>
  <p>引用第二段</p>
</blockquote>
