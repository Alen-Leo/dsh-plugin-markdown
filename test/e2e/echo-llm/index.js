/**
 * Echo LLM adapter: streams one fixed Markdown reply for any prompt, in slow
 * chunks, so the E2E browser test exercises the streaming gate, settle-time
 * rendering, and the plain-Markdown pass-through of dsh-plugin-markdown
 * without an API key. Test fixture — not part of the plugin.
 * @module dsh-echo-llm
 */

import { LlmAdapter } from '@deepseek-ai/dsh-llm'

/** The fixed reply: every case the browser test must see, labeled for screenshots. */
const REPLY = [
  'Echo adapter reply — markdown rendering checks below.',
  '',
  '## 1. Flowchart（应渲染为图表）',
  '',
  '```mermaid',
  'flowchart TD',
  '  Start([开始]) --> Input{输入合法?}',
  '  Input -- 是 --> Process[处理数据]',
  '  Input -- 否 --> Error[提示错误]',
  '  Process --> Done([完成])',
  '  Error --> Input',
  '```',
  '',
  '## 2. Sequence diagram（应渲染为图表）',
  '',
  '```mermaid',
  'sequenceDiagram',
  '  participant U as 用户',
  '  participant C as 客户端',
  '  participant S as 服务端',
  '  U->>C: 点击渲染',
  '  C->>S: 请求图表数据',
  '  S-->>C: 返回 SVG',
  '  C-->>U: 展示图表',
  '```',
  '',
  '## 3. 无效 mermaid（应保留为代码）',
  '',
  '```mermaid',
  'flowchart TD',
  '  A ::: broken syntax :::',
  '```',
  '',
  '## 4. 普通代码块（应保持代码高亮）',
  '',
  '```ts',
  'const answer: number = 42',
  'console.log(`the answer is ${answer}`)',
  '```',
  '',
  '## 5. 常规 Markdown（表格、任务列表、数学）',
  '',
  '| 功能 | 状态 |',
  '| --- | --- |',
  '| 表格 | 正常 |',
  '| 数学 $E=mc^2$ | 正常 |',
  '',
  '- [x] 已渲染 Mermaid',
  '- [ ] 检查主题切换',
].join('\n')

/** Chunk granularity: split into small pieces so the fence grows across many chunks. */
function* replyChunks(text) {
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    yield lines[i] + (i === lines.length - 1 ? '' : '\n')
  }
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

class EchoAdapter extends LlmAdapter {
  async *stream(options) {
    void options
    let index = 0
    yield { type: 'block-start', index, blockType: 'text' }
    for (const piece of replyChunks(REPLY)) {
      yield { type: 'text-delta', index, text: piece }
      await sleep(30)
    }
    yield { type: 'block-end', index, block: { type: 'text', text: REPLY } }
    yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 100 } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }

  listModels(provider) {
    return Promise.resolve([{ provider, id: 'echo-1', name: 'Echo 1', description: 'Deterministic echo reply (test fixture)' }])
  }
}

export const inject = ['llm']

export function apply(ctx) {
  ctx.llm.registerAdapter(['echo'], new EchoAdapter())
}
