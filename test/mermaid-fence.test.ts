/**
 * MermaidFence behavior: streaming defers to the code block, a settled valid
 * fence renders the diagram, invalid/rejected sources keep the code block, the
 * source toggle round-trips, and scheme/locale changes re-render the layer.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createElement, type ReactNode } from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { MermaidFence, type MermaidFenceViewProps } from '../src/client/mermaid-fence.ts'
import type { RenderDiagram, Scheme } from '../src/client/types.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const LABELS = {
  'toggle.source': 'View source',
  'toggle.diagram': 'View diagram',
  'diagram.label': 'Mermaid diagram',
} as const

const t: MermaidFenceViewProps['t'] = key => LABELS[key as keyof typeof LABELS] ?? key

function fence(overrides: Partial<MermaidFenceViewProps> = {}): MermaidFenceViewProps {
  const children: ReactNode = createElement('pre', null, 'graph TD\nA --> B')
  return {
    code: 'graph TD\nA --> B',
    streaming: false,
    children,
    scheme: 'light',
    t,
    render: async () => '<svg>diagram</svg>',
    ...overrides,
  }
}

/** Render and flush effects inside one act() call. */
async function mount(props: MermaidFenceViewProps): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer
  await act(async () => { renderer = create(createElement(MermaidFence, props)) })
  return renderer
}

/** Re-render and flush effects. */
async function update(renderer: ReactTestRenderer, props: MermaidFenceViewProps): Promise<void> {
  await act(async () => { renderer.update(createElement(MermaidFence, props)) })
}

/** Let a resolved render promise land. */
async function settle(): Promise<void> {
  await act(async () => { await Promise.resolve() })
}

function buttonOf(renderer: ReactTestRenderer) {
  return renderer.root.findByType('button')
}

function isDshmd(node: unknown): boolean {
  const className = (node as { props?: { className?: unknown } } | null)?.props?.className
  return typeof className === 'string' && className.split(' ').includes('dshmd')
}

describe('MermaidFence streaming gate', () => {
  it('renders the code block and never calls mermaid while streaming', async () => {
    const calls: string[] = []
    const renderer = await mount(fence({
      streaming: true,
      render: async source => { calls.push(source); return '<svg>late</svg>' },
    }))
    try {
      assert.equal(isDshmd(renderer.toJSON()), false)
      assert.equal(renderer.root.findAllByType('button').length, 0)
      assert.deepEqual(calls, [])
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('renders the diagram once the same fence settles', async () => {
    const calls: string[] = []
    const render = async (source: string, scheme: Scheme) => {
      calls.push(`${scheme}:${source}`)
      return '<svg>settled</svg>'
    }
    const renderer = await mount(fence({ streaming: true, render }))
    try {
      await update(renderer, fence({ streaming: false, render }))
      await settle()
      assert.deepEqual(calls, ['light:graph TD\nA --> B'])
      assert.equal(isDshmd(renderer.toJSON()), true)
      const diagram = renderer.root.findByProps({ className: 'dshmd-diagram' })
      assert.equal((diagram.props.dangerouslySetInnerHTML as { __html: string }).__html, '<svg>settled</svg>')
      assert.equal(diagram.props['aria-label'], LABELS['diagram.label'])
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })
})

describe('MermaidFence rendering', () => {
  it('keeps the code block for an invalid source', async () => {
    const renderer = await mount(fence({ render: async () => null }))
    try {
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), false)
      assert.equal(renderer.root.findAllByType('button').length, 0)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('keeps the code block when the render promise rejects', async () => {
    const renderer = await mount(fence({ render: async () => { throw new Error('mermaid failed') } }))
    try {
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), false)
      assert.equal(renderer.root.findAllByType('button').length, 0)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('does not show a previous diagram while a changed source renders', async () => {
    const { render, resolve } = deferredRender()
    const renderer = await mount(fence({ render }))
    try {
      await act(async () => { resolve('<svg>first</svg>') })
      assert.equal(isDshmd(renderer.toJSON()), true)
      const { render: secondRender } = deferredRender()
      await update(renderer, fence({ code: 'flowchart LR\nA --> B', render: secondRender }))
      assert.equal(isDshmd(renderer.toJSON()), false, 'stale diagram is not shown for the new code')
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('re-renders with the new theme scheme', async () => {
    const calls: string[] = []
    const render = async (_source: string, scheme: Scheme) => {
      calls.push(scheme)
      return `<svg>${scheme}</svg>`
    }
    const renderer = await mount(fence({ render }))
    try {
      await settle()
      assert.deepEqual(calls, ['light'])
      await update(renderer, fence({ render, scheme: 'dark' }))
      await settle()
      assert.deepEqual(calls, ['light', 'dark'])
      const diagram = renderer.root.findByProps({ className: 'dshmd-diagram' })
      assert.equal((diagram.props.dangerouslySetInnerHTML as { __html: string }).__html, '<svg>dark</svg>')
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('updates the toggle copy and diagram label on a locale change', async () => {
    const zh: MermaidFenceViewProps['t'] = key => ({
      'toggle.source': '查看源码',
      'toggle.diagram': '查看图表',
      'diagram.label': 'Mermaid 图表',
    } as Record<string, string>)[key] ?? key
    const renderer = await mount(fence({ t: zh }))
    try {
      await settle()
      assert.equal(buttonOf(renderer).props.children, '查看源码')
      assert.equal(renderer.root.findByProps({ className: 'dshmd-diagram' }).props['aria-label'], 'Mermaid 图表')
      await update(renderer, fence({ t }))
      await settle()
      assert.equal(buttonOf(renderer).props.children, 'View source')
      assert.equal(renderer.root.findByProps({ className: 'dshmd-diagram' }).props['aria-label'], 'Mermaid diagram')
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('ignores a render result that lands after unmount', async () => {
    const { render, resolve } = deferredRender()
    const renderer = await mount(fence({ render }))
    await act(async () => { renderer.unmount() })
    await act(async () => { resolve('<svg>late</svg>') })
    assert.equal(renderer.toJSON(), null, 'unmounted tree stays unmounted')
  })

  it('reverts to the code block when a later source is invalid', async () => {
    let calls = 0
    const render = async () => (calls++ === 0 ? '<svg>first</svg>' : null)
    const renderer = await mount(fence({ render }))
    try {
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), true)
      await update(renderer, fence({ code: 'not mermaid', render }))
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), false, 'stale diagram is replaced by the code block')
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('reverts to the code block when a later render rejects', async () => {
    let calls = 0
    const render = async () => {
      if (calls++ === 0) return '<svg>first</svg>'
      throw new Error('second render failed')
    }
    const renderer = await mount(fence({ render }))
    try {
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), true)
      await update(renderer, fence({ code: 'flowchart LR\nA --> B', render }))
      await settle()
      assert.equal(isDshmd(renderer.toJSON()), false, 'failed re-render keeps the code block')
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })
})

describe('MermaidFence source toggle', () => {
  it('switches between the diagram and the original code block', async () => {
    const renderer = await mount(fence())
    try {
      await settle()
      const first = buttonOf(renderer)
      assert.equal(first.props.children, 'View source')
      assert.equal(first.props.title, 'View source')
      await act(async () => { first.props.onClick() })
      assert.equal(isDshmd(renderer.toJSON()), true)
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 0, 'diagram hidden in source mode')
      assert.equal(renderer.root.findAllByType('pre').length, 1, 'original code block restored')
      assert.equal(buttonOf(renderer).props.children, 'View diagram')

      await act(async () => { buttonOf(renderer).props.onClick() })
      assert.equal(renderer.root.findAllByType('pre').length, 0)
      assert.equal(renderer.root.findAllByProps({ className: 'dshmd-diagram' }).length, 1)
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })

  it('starts a newly delivered source in the diagram view', async () => {
    const render = async () => '<svg>diagram</svg>'
    const renderer = await mount(fence({ render }))
    try {
      await settle()
      await act(async () => { buttonOf(renderer).props.onClick() })
      assert.equal(renderer.root.findAllByType('pre').length, 1, 'source mode active')
      await update(renderer, fence({ code: 'flowchart LR\nA --> B', render }))
      await settle()
      assert.equal(renderer.root.findAllByType('pre').length, 0, 'new source defaults to the diagram')
    } finally {
      await act(async () => { renderer.unmount() })
    }
  })
})

/** A render operation resolved by the test, for ordering assertions. */
function deferredRender(): { render: RenderDiagram; resolve: (svg: string | null) => void } {
  let resolve!: (svg: string | null) => void
  const render: RenderDiagram = () => new Promise<string | null>(resolved => { resolve = resolved })
  return { render, resolve: svg => resolve(svg) }
}
