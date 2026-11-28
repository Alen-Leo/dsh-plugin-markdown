/**
 * Production-bundle smoke test: the built `lib/client.js` must register the
 * plugin factory through `window.__ModuleLoader__`, resolve React from the
 * module table instead of bundling a second copy, mount the locale/style
 * effects, and register the Mermaid fence layer. The lazy mermaid chunk must
 * exist, be referenced through `require.async`, and stay out of the entry.
 */

import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, it } from 'node:test'
import { createElement, type ReactElement } from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { JSDOM } from 'jsdom'

const BUNDLE = new URL('../lib/client.js', import.meta.url)
const CHUNK = new URL('../lib/client.mermaid.js', import.meta.url)
const PACKAGE = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  name: string
  files: string[]
}
const nodeRequire = createRequire(import.meta.url)
const FENCE_CODE = 'graph TD\nA --> B'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface FakeContext {
  effects: (() => void)[]
  dicts: Record<string, { zh: Record<string, string>; en: Record<string, string> }>
  required: string[]
  slotKeys: string[]
  registrations: { options: Record<string, unknown>; component: unknown }[]
  styleInjected: () => boolean
  readonly themeState: { scheme: 'light' | 'dark' }
  emitThemeChange: () => void
}

interface LoadOptions {
  /** Stand-in for the package-local lazy mermaid chunk. */
  asyncChunk?: () => Promise<unknown>
}

interface PluginExports {
  inject: string[]
  apply: (ctx: unknown) => void
}

interface Registration {
  id: string
  factory: (require: (spec: string) => unknown) => PluginExports
}

/** Execute the bundle and `apply` it against a fake client context. */
function loadAndApply(options: LoadOptions = {}): { plugin: PluginExports; ctx: FakeContext; document: Document } {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>')
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true, writable: true })

  const themeListeners = new Set<() => void>()
  const themeState: { scheme: 'light' | 'dark' } = { scheme: 'light' }
  const ctx: FakeContext = {
    effects: [],
    dicts: {},
    required: [],
    slotKeys: [],
    registrations: [],
    styleInjected: () => dom.window.document.querySelectorAll('style[data-dsh-markdown]').length === 1,
    themeState,
    emitThemeChange: () => { for (const listener of themeListeners) listener() },
  }
  const harness: { registration: Registration | null } = { registration: null }
  const window = {
    __ModuleLoader__: {
      load(registration: Registration) { harness.registration = registration },
    },
  }
  new Function('window', readFileSync(BUNDLE, 'utf8'))(window)
  const registration = harness.registration
  assert.ok(registration !== null, 'bundle registered a factory')
  assert.equal(registration.id, PACKAGE.name)

  const requireImpl = ((specifier: string): unknown => {
    ctx.required.push(specifier)
    if (specifier === 'react') return nodeRequire('react')
    throw new Error(`unexpected module-table request: ${specifier}`)
  }) as ((specifier: string) => unknown) & { async?: (specifier: string) => Promise<unknown> }
  requireImpl.async = options.asyncChunk ?? (() => Promise.reject(new Error('lazy chunk unavailable')))
  const plugin = registration.factory(requireImpl)
  plugin.apply({
    locale: {
      register: (ns: string, dicts: { zh: Record<string, string>; en: Record<string, string> }) => {
        ctx.dicts[ns] = dicts
        return () => {}
      },
    },
    theme: { getTheme: () => ({ active: { colorScheme: themeState.scheme } }) },
    on: (event: string, listener: () => void) => {
      if (event === 'theme/change') themeListeners.add(listener)
      return () => { themeListeners.delete(listener) }
    },
    slots: {
      inject: (key: string, callback: () => (() => void) | undefined) => {
        ctx.slotKeys.push(key)
        callback()
        return () => {}
      },
      register: (options: Record<string, unknown>, component: unknown) => {
        ctx.registrations.push({ options, component })
        return () => {}
      },
    },
    effect: (fn: () => (() => void) | void) => {
      const dispose = fn() ?? (() => {})
      ctx.effects.push(dispose)
      return dispose
    },
  })
  return { plugin, ctx, document: dom.window.document }
}

/** One registered layer occurrence with the owner props Chat supplies. */
function layerElement(component: unknown, streaming: boolean, code = FENCE_CODE): ReactElement {
  const Layer = component as (props: Record<string, unknown>) => ReactElement
  return createElement(Layer, {
    lang: 'mermaid',
    code,
    streaming,
    meta: undefined,
    children: createElement('pre', null, code),
    t: (key: string): string => key,
  })
}

/** Mount one layer occurrence and flush effects. */
async function mountLayer(component: unknown, streaming = false): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer
  await act(async () => { renderer = create(layerElement(component, streaming)) })
  return renderer
}

/** Let a resolved render promise land. */
async function settle(): Promise<void> {
  await act(async () => { await Promise.resolve() })
}

describe('client bundle', () => {
  it('registers the plugin and its language-keyed Chat fence layer', () => {
    const { plugin, ctx } = loadAndApply()
    assert.deepEqual(plugin.inject, ['slots', 'locale', 'theme'])
    assert.deepEqual(ctx.slotKeys, ['conversation.chat.markdown.fence'])
    assert.equal(ctx.registrations.length, 1)
    const registration = ctx.registrations[0]
    assert.deepEqual(registration?.options, {
      name: 'conversation.chat.markdown.fence',
      id: `${PACKAGE.name}/fence/mermaid`,
      key: 'mermaid',
      locale: 'dsh-plugin-markdown',
    })
    assert.equal(typeof registration?.component, 'function')
  })

  it('resolves the host React instance instead of bundling one', () => {
    const { ctx } = loadAndApply()
    assert.ok(ctx.required.includes('react'), 'factory requested the shared React instance')
  })

  it('mounts both locale dictionaries and the stylesheet', () => {
    const { ctx } = loadAndApply()
    const dicts = ctx.dicts['dsh-plugin-markdown']
    assert.ok(dicts?.zh && dicts.en, 'both dictionaries registered')
    assert.equal(dicts.zh['toggle.source'], '查看源码')
    assert.equal(dicts.en['toggle.diagram'], 'View diagram')
    assert.ok(ctx.styleInjected(), 'stylesheet injected')
    assert.equal(ctx.effects.length, 2, 'locale and style effects are owned by the plugin')
  })

  it('disposing the effects removes the stylesheet', () => {
    const { ctx } = loadAndApply()
    assert.ok(ctx.styleInjected())
    for (const dispose of ctx.effects) dispose()
    assert.equal(ctx.styleInjected(), false)
  })

  it('renders a settled fence through the host React instance and the lazy chunk', async () => {
    const calls = { initialize: [] as Record<string, unknown>[], render: [] as string[] }
    const fakeMermaid = {
      initialize(config: Record<string, unknown>) { calls.initialize.push(config) },
      async render(_id: string, source: string) { calls.render.push(source); return { svg: '<svg>fake</svg>' } },
    }
    let asyncRequests = 0
    const { ctx } = loadAndApply({
      asyncChunk: async () => { asyncRequests++; return { t: { default: fakeMermaid } } },
    })
    const renderer = await mountLayer(ctx.registrations[0]?.component, true)
    try {
      assert.equal(renderer.root.findAllByType('pre').length, 1, 'streaming fence renders the code block')
      assert.equal(calls.render.length, 0, 'mermaid is not called while streaming')
      assert.equal(asyncRequests, 0, 'the lazy chunk is not requested while streaming')

      await act(async () => { renderer.update(layerElement(ctx.registrations[0]?.component, false)) })
      await settle()
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 1, 'settled fence renders the diagram')
      assert.deepEqual(calls.render, [FENCE_CODE])
      assert.deepEqual(calls.initialize[0], {
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme: 'default',
      })
      assert.equal(asyncRequests, 1, 'the lazy chunk is requested once on the first settled fence')

      await act(async () => { ctx.themeState.scheme = 'dark'; ctx.emitThemeChange() })
      await settle()
      assert.equal(calls.initialize.at(-1)?.theme, 'dark', 'theme change re-arms mermaid')
      assert.equal(calls.render.length, 2, 'theme change re-renders the diagram')
      assert.equal(asyncRequests, 1, 'the cached mermaid module is reused across theme changes')
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })
})

describe('renderer failure fallback', () => {
  it('keeps the code block when the lazy chunk rejects', async () => {
    const { ctx } = loadAndApply({ asyncChunk: () => Promise.reject(new Error('missing chunk')) })
    const renderer = await mountLayer(ctx.registrations[0]?.component)
    try {
      await settle()
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0)
      assert.equal(renderer.root.findAllByType('pre').length, 1)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('keeps the code block when require.async is unavailable', async () => {
    const { ctx } = loadAndApply({
      asyncChunk: () => { throw new Error('no require.async in this module table') },
    })
    const renderer = await mountLayer(ctx.registrations[0]?.component)
    try {
      await settle()
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0)
      assert.equal(renderer.root.findAllByType('pre').length, 1)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('retries the lazy chunk after a load failure', async () => {
    let attempts = 0
    const fakeMermaid = {
      initialize() {},
      async render(): Promise<{ svg: string }> { return { svg: '<svg>retry</svg>' } },
    }
    const { ctx } = loadAndApply({
      asyncChunk: async () => {
        attempts++
        if (attempts === 1) throw new Error('transient chunk failure')
        return { t: { default: fakeMermaid } }
      },
    })
    const first = await mountLayer(ctx.registrations[0]?.component)
    try {
      await settle()
      assert.equal(first.root.findAllByType('pre').length, 1, 'first attempt keeps the code block')
    } finally {
      await act(async () => { first.unmount() })
    }

    const second = await mountLayer(ctx.registrations[0]?.component)
    try {
      await settle()
      assert.equal(attempts, 2, 'a later settled fence retries the failed chunk')
      assert.equal(second.root.findAllByProps({ className: 'dshmd-diagram' }).length, 1, 'retry renders the diagram')
    } finally {
      await act(async () => { second.unmount() })
    }
  })

  it('keeps the code block when mermaid render fails', async () => {
    const fakeMermaid = {
      initialize() {},
      async render(): Promise<{ svg: string }> { throw new Error('invalid diagram') },
    }
    const { ctx } = loadAndApply({ asyncChunk: async () => ({ t: { default: fakeMermaid } }) })
    const renderer = await mountLayer(ctx.registrations[0]?.component)
    try {
      await settle()
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0)
      assert.equal(renderer.root.findAllByType('pre').length, 1)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })
})

describe('built bundle invariants', () => {
  it('keeps mermaid out of the entry and references the lazy chunk', () => {
    const entry = readFileSync(BUNDLE, 'utf8')
    assert.ok(entry.length < 100_000, 'entry stays small')
    assert.match(entry, /\.async\(`\.\/client\.mermaid\.js`\)/u)
    assert.doesNotMatch(entry, /require\((["'`])\.\/client\./u, 'no synchronous relative chunk require')
    assert.doesNotMatch(entry, /cytoscape|lodash|mermaidAPI/u, 'mermaid code is not inlined')
    assert.ok(statSync(CHUNK).size > 1_000_000, 'lazy chunk carries mermaid')
  })

  it('registers the package-local chunk and publishes the built files', () => {
    const chunk = readFileSync(CHUNK, 'utf8')
    assert.ok(chunk.includes(`id:\`${PACKAGE.name}\``), 'chunk registration id matches the package')
    assert.match(chunk, /chunk:`client\.mermaid\.js`/u)
    assert.ok(chunk.includes('mermaidAPI'), 'chunk contains the mermaid API')
    for (const pattern of [
      'lib/client.js',
      'lib/client.*.js',
      'lib/client.*.js.map',
      'cordis.patch.yml',
      'locale/*.json',
    ]) {
      assert.ok(PACKAGE.files.includes(pattern), `package files include ${pattern}`)
    }
  })
})
