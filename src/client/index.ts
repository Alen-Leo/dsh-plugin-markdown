/**
 * Browser half of dsh-plugin-markdown: a Chat Markdown fence layer that
 * replaces a settled `mermaid` fence with its diagram.
 *
 * Chat declares `conversation.chat.markdown.fence`; this plugin registers one
 * language-keyed layer into it, so the framework owns fence dispatch, streaming
 * state, React mounting, and teardown. The layer itself renders with the shared
 * React instance from the client module table; mermaid is loaded lazily by the
 * renderer module.
 * @module dsh-plugin-markdown/client
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import { createElement, useSyncExternalStore } from 'react'
import { en, NAMESPACE, zh } from './locales.ts'
import { MermaidFence } from './mermaid-fence.ts'
import { renderDiagram } from './mermaid-renderer.ts'
import type { MermaidFenceSlotProps } from './slot-contract.ts'
import { STYLES } from './styles.ts'
import type { Scheme } from './types.ts'

/** Required client services: the slot registry, dictionaries, and the palette scheme owner. */
export const inject = ['slots', 'locale', 'theme']

const FENCE_SLOT = 'conversation.chat.markdown.fence'

/** Follow the active palette scheme and re-render this layer when it changes. */
function useScheme(ctx: Context): Scheme {
  return useSyncExternalStore(
    onChange => ctx.on('theme/change', onChange),
    () => ctx.theme.getTheme().active.colorScheme,
  )
}

/** Build the registered layer; `t` is the framework-provided locale seat. */
function createFenceLayer(ctx: Context) {
  return function MermaidFenceLayer(props: MermaidFenceSlotProps) {
    const scheme = useScheme(ctx)
    return createElement(MermaidFence, {
      code: props.code,
      streaming: props.streaming,
      children: props.children,
      t: props.t,
      scheme,
      render: renderDiagram,
    })
  }
}

/**
 * Mount the fence layer.
 * @param ctx - client Cordis context owning every registration.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NAMESPACE, { zh, en }), 'markdown: dictionaries')

  ctx.effect(() => {
    // The client tree can boot in a DOM-less Node test harness; styles are
    // browser-only, so skip them there instead of failing the plugin fiber.
    if (typeof document === 'undefined') return () => {}
    if (document.querySelector('style[data-dsh-markdown]') !== null) return () => {}
    const style = document.createElement('style')
    style.setAttribute('data-dsh-markdown', '')
    style.textContent = STYLES
    document.head.append(style)
    return () => { style.remove() }
  }, 'markdown: styles')

  const layer = createFenceLayer(ctx)
  ctx.slots.inject(FENCE_SLOT, () => ctx.slots.register({
    name: FENCE_SLOT,
    id: 'dsh-plugin-markdown/fence/mermaid',
    key: 'mermaid',
    locale: NAMESPACE,
  }, layer))
}
