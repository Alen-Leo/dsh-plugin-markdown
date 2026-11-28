[English](README.md) | 简体中文

# dsh-plugin-markdown

[GitHub](https://github.com/Alen-Leo/dsh-plugin-markdown)

在 dsh 对话的 **Chat** 代码围栏中渲染 **Mermaid 图表**：info string 为 `mermaid` 的围栏在消息落定后替换为 SVG 图表，对话中的其余 Markdown 完全不受影响。

**兼容性**：`engines.dsh` `>=0.2.2-rc.5 <0.3.0`；已在 dsh `0.2.2-rc.5`（Desktop 运行时，Web 界面）验证。

## 功能

- **按语言注册的围栏层** — 注册到 dsh Chat 的 `conversation.chat.markdown.fence` slot，`key: 'mermaid'`。围栏分派、挂载和销毁都由 Chat 负责，本插件只提供这一层。
- **流式安全** — 消息仍在流式输出时渲染 Chat 原生代码块；增长的围栏不会渲染出半成品图表。
- **非法 Mermaid 保留为代码** — 无法解析/渲染的 `mermaid` 围栏保持代码卡片外观；mermaid 自身的错误可视化已被抑制。
- **源码切换** — 悬停按钮在图表与 Chat 原生代码块之间切换。源码模式下可使用宿主复制按钮；图表模式替换代码块。
- **跟随主题** — 按主题服务当前配色使用 mermaid 的 `default`/`dark` 主题渲染，主题切换时重绘。
- **只作用于 Chat 流程** — 该层注册在 Chat 的 Markdown delegate 范围内。Chat 流程内的围栏（包括 Chat 工具详情里的 Markdown）会被增强；使用独立 Markdown 渲染器的界面，例如侧栏文档预览和轨迹检查器，不受影响。
- **懒加载 mermaid** — mermaid 以包内懒加载 chunk（`client.mermaid.js`，经客户端模块系统的 `require.async` 获取）分发，页面启动零开销，首个落定的 `mermaid` 围栏才加载。
- **干净的生命周期** — 字典、样式、slot 层都是 Cordis effect/注册：停用插件即全部移除。

## 安装

**方式 1 — "插件"页面。** Web 与 Desktop 侧边栏都有**插件**入口，用本地路径 `/Users/alen/Code/dsh/dsh-plugin-markdown` 安装。

**方式 2 — 命令行。**

```sh
dsh plugin --profile web add /Users/alen/Code/dsh/dsh-plugin-markdown
```

Host 半即时生效；浏览器半经页面的 HMR 连接送达——Web 刷新页面，Desktop 若图表未渲染则重启应用。

## 已知行为

- **只识别带语言标记的围栏。** 依据是 info string（` ```mermaid `），不做内容嗅探；长得像 Mermaid 但未标注的普通代码块保持原样。这是有意为之：符合 Markdown 语义，也避免误渲染示例代码。
- **只限 Chat 流程。** 不经过 Chat Markdown delegate 的围栏（例如侧栏文档预览、轨迹检查器）不会增强；Chat 内工具结果里的 Markdown 属于 Chat 流程，其中的 `mermaid` 围栏同样生效。
- **非法 Mermaid 保留为代码。** 无法通过 `mermaid.parse`/`render` 的 `mermaid` 围栏保持 Chat 代码块，不注入错误图。
- **复制** — 切换为“查看源码”会恢复 Chat 原生代码块，包括其复制按钮。
- mermaid 打包在插件 bundle 内（约 3.5 MB 懒加载 chunk）；首次落定的 `mermaid` 围栏时从本地 Host 加载一次。

## 结构

```
src/index.ts                    Host 半：无行为标记行（纯浏览器插件）
src/client/index.ts             客户端入口：locale + 样式 + Chat fence 层注册
src/client/mermaid-fence.ts     层组件：流式/加载/失败 -> children；落定 -> 图表 + 切换按钮
src/client/mermaid-renderer.ts  懒加载 mermaid + 主题感知渲染
src/client/slot-contract.ts     本插件使用的 `conversation.chat.markdown.fence` 类型契约
src/client/styles.ts, locales.ts, types.ts
test/mermaid-fence.test.ts      组件行为（流式、非法源码、主题、locale、切换）
test/client-bundle.test.ts      构建产物注册、React external、懒加载 chunk 冒烟
test/e2e/echo-llm/              E2E profile 用的确定性 LLM 适配器夹具
```

Chat 将 `conversation.chat.markdown.fence` 声明为 session 级 HOC slot。客户端入口只注册一个语言层：

```ts
ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
  name: 'conversation.chat.markdown.fence',
  id: 'dsh-plugin-markdown/fence/mermaid',
  key: 'mermaid',
  locale: 'dsh-plugin-markdown',
}, MermaidFenceLayer))
```

该层接收围栏信息（`lang`、`code`、`streaming`、`meta`）和原生代码块 `children`。React 来自宿主共享 module table；mermaid 是唯一被一起打包的依赖。

## 开发

```bash
pnpm install
pnpm test        # typecheck + 构建 + 单元测试：23 个行为/构建产物测试
```

### E2E

`test/e2e/echo-llm/` 是确定性 LLM 适配器（流式输出固定回复：两个合法 Mermaid 围栏、一个非法、一个普通代码块，外加表格/数学/任务列表），全程无需 API key：

```sh
dsh --profile md-e2e web        # 测试 profile：base + web-app + 本插件 + echo-llm
```

发送任意消息，echo 适配器返回带编号小节的固定回复。`md-e2e` profile 经 `dsh plugin --profile md-e2e add …` 创建（见 `test/e2e/echo-llm/`）；其 patch 层把默认 agent 模型路由到 `provider: echo, model: echo-1`。
