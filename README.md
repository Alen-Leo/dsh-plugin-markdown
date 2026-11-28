English | [简体中文](README.zh-CN.md)

# dsh-plugin-markdown

[GitHub](https://github.com/Alen-Leo/dsh-plugin-markdown)

DSH plugin that renders **Mermaid diagrams** in **Chat** code fences. A fence whose info string is `mermaid` becomes an SVG diagram once its message settles; everything else about the conversation's Markdown is untouched.

**Compatibility**: `engines.dsh` `>=0.2.2-rc.5 <0.3.0`; verified against dsh `0.2.2-rc.5` (Desktop runtime, Web UI).

## What it does

- **Language-keyed fence layer** — registers into dsh Chat's `conversation.chat.markdown.fence` slot with `key: 'mermaid'`. Chat owns fence dispatch, mounting, and teardown; this plugin only supplies the layer.
- **Streaming-safe** — while the surrounding message is streaming, the layer renders Chat's plain code block; a growing fence never renders a half-valid diagram.
- **Invalid Mermaid stays code** — a `mermaid` fence that fails to parse/render keeps its code-card presentation. Mermaid's own error visualization is suppressed.
- **Source toggle** — a hover chip switches a settled fence between the diagram and Chat's original code block. In source mode the host copy button is available; the diagram view replaces the code block.
- **Theme-following** — diagrams use mermaid's `default`/`dark` theme from the theme service's active color scheme and re-render when it changes.
- **Chat flow only** — the layer is scoped to Chat's Markdown delegate. Fences rendered inside the Chat flow (including Markdown in Chat tool details) are enhanced; separate surfaces that use their own Markdown renderer, such as the sidebar document preview and the trajectory inspector, are untouched.
- **Lazy mermaid** — mermaid ships as a package-local lazy chunk (`client.mermaid.js`, fetched through the client module system's `require.async`); page boot pays nothing until the first settled `mermaid` fence.
- **Clean lifecycle** — the locale dictionary, stylesheet, and slot layer are Cordis effects/registrations: disabling the plugin removes them.

## Install

**Option 1 — the "Plugins" page.** Web and Desktop expose **Plugins** in the sidebar; install from the local path `/Users/alen/Code/dsh/dsh-plugin-markdown`.

**Option 2 — CLI.**

```sh
dsh plugin --profile web add /Users/alen/Code/dsh/dsh-plugin-markdown
```

The Host half applies live; the browser half arrives through the page's HMR connection — refresh the page on Web, or restart the app on Desktop if a diagram does not render.

## Known behavior

- **Only language-tagged fences.** Detection is the fence's info string (` ```mermaid `), not its content; an unlabeled code block that happens to look like Mermaid is left alone. This is intentional: it follows Markdown semantics and avoids accidental rendering of examples.
- **Chat flow only.** Fences outside Chat's Markdown delegate — for example the sidebar document preview and the trajectory inspector — are not enhanced. Tool-result Markdown shown inside Chat is part of the Chat flow, so a `mermaid` fence there follows the same behavior.
- **Invalid Mermaid stays code.** A `mermaid` fence that fails `mermaid.parse`/`render` keeps Chat's code block; no error diagram is injected.
- **Copy** — switching to **View source** restores Chat's code block, including its copy button.
- mermaid ships inside the plugin bundle (~3.5 MB lazy chunk); it loads from the local Host once, on the first settled `mermaid` fence.

## Architecture

```
src/index.ts                    Host half: no-op marker row (browser-only plugin)
src/client/index.ts             Client entry: locale + styles + Chat fence-layer registration
src/client/mermaid-fence.ts     Layer component: streaming/loading/error -> children; settled -> diagram + toggle
src/client/mermaid-renderer.ts  Lazy mermaid load + theme-aware render
src/client/slot-contract.ts     Typed `conversation.chat.markdown.fence` contract for this plugin
src/client/styles.ts, locales.ts, types.ts
test/mermaid-fence.test.ts      Component behavior (streaming, invalid source, theme, locale, toggle)
test/client-bundle.test.ts      Built-bundle registration, React externalization, lazy-chunk smoke
test/e2e/echo-llm/              Deterministic LLM adapter fixture for the E2E profile
```

Chat declares `conversation.chat.markdown.fence` as a session-scoped HOC slot. The client entry registers one layer:

```ts
ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
  name: 'conversation.chat.markdown.fence',
  id: 'dsh-plugin-markdown/fence/mermaid',
  key: 'mermaid',
  locale: 'dsh-plugin-markdown',
}, MermaidFenceLayer))
```

The layer receives the fence (`lang`, `code`, `streaming`, `meta`) and the plain code block as `children`. React comes from the host's shared module table; mermaid is the only bundled dependency.

## Development

```bash
pnpm install
pnpm test        # typecheck + build + unit tests: 23 behavior/bundle tests
```

### E2E

`test/e2e/echo-llm/` is a deterministic LLM adapter (streams a fixed reply containing two valid Mermaid fences, one invalid, one plain code block, plus tables/math/task lists), so the whole flow runs without an API key:

```sh
dsh --profile md-e2e web        # test profile: base + web-app + this plugin + echo-llm
```

Send any message; the echo adapter replies with labeled sections. The `md-e2e` profile is created via `dsh plugin --profile md-e2e add …` (see `test/e2e/echo-llm/`); its patch layer routes the default agent model to `provider: echo, model: echo-1`.
