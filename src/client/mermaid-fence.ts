/**
 * The Mermaid fence layer component.
 *
 * Chat owns the surrounding code block. While a fence is streaming, this layer
 * renders that code block unchanged; once the message settles it renders the
 * Mermaid SVG instead, with a toggle that puts the original code block back.
 * A source that does not validate (or a failed mermaid chunk) keeps the code
 * block, so an invalid `mermaid` fence is never destroyed.
 *
 * The component is deliberately dependency-injected (`render`, `scheme`, `t`)
 * so its behavior is testable without the browser or the slot runtime; the
 * client entry supplies the real renderer and theme subscription.
 * @module dsh-plugin-markdown/client/mermaid-fence
 */

import { createElement, useEffect, useState, type ReactNode } from 'react'
import type { MermaidFenceSlotProps } from './slot-contract.ts'
import type { RenderDiagram, Scheme } from './types.ts'

/** Props this layer needs from the slot owner plus its client-side dependencies. */
export type MermaidFenceViewProps = Pick<MermaidFenceSlotProps, 'code' | 'streaming' | 'children' | 't'> & {
  /** Palette scheme the theme hook resolved for this render. */
  scheme: Scheme
  /** Mermaid render operation; injected for tests. */
  render: RenderDiagram
}

interface RenderedDiagram {
  source: string
  scheme: Scheme
  svg: string
}

/**
 * Render one fence: the plain code block while streaming/loading/invalid, the
 * diagram plus a source toggle once a settled source renders.
 * @param props - fence props, theme scheme, and the injected render operation.
 * @returns the layer content; `children` is rendered at most once.
 */
export function MermaidFence({ code, streaming, children, scheme, t, render }: MermaidFenceViewProps): ReactNode {
  const [rendered, setRendered] = useState<RenderedDiagram | null>(null)
  const [showSource, setShowSource] = useState(false)

  useEffect(() => {
    // A reused fence slot can receive new code; start it from the diagram view.
    if (!streaming) setShowSource(false)
  }, [code, streaming])

  useEffect(() => {
    if (streaming) return
    let cancelled = false
    // A render from an earlier source/scheme must never stay visible while the
    // new one is pending; readiness is also checked against the current props.
    setRendered(null)
    void render(code, scheme)
      .then(svg => {
        if (cancelled || svg === null) return
        setRendered({ source: code, scheme, svg })
      })
      .catch(() => {
        // The fence keeps its code presentation; the layer owns this failure.
      })
    return () => { cancelled = true }
  }, [code, render, scheme, streaming])

  const ready = !streaming && rendered !== null && rendered.source === code && rendered.scheme === scheme
  if (!ready) return children

  const action = showSource ? t('toggle.diagram') : t('toggle.source')
  const content = showSource
    ? children
    : createElement('div', {
      className: 'dshmd-diagram',
      role: 'img',
      'aria-label': t('diagram.label'),
      dangerouslySetInnerHTML: { __html: rendered.svg },
    })

  return createElement(
    'div',
    { className: showSource ? 'dshmd dshmd-source' : 'dshmd' },
    content,
    createElement('button', {
      type: 'button',
      className: 'dshmd-toggle',
      title: action,
      onClick: () => { setShowSource(value => !value) },
    }, action),
  )
}
