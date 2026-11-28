/**
 * The one host contract this browser plugin plugs into.
 *
 * dsh 0.2.2-rc.5 declares `conversation.chat.markdown.fence` as a session-scoped
 * HOC slot: Chat dispatches every language-tagged Markdown fence through it,
 * passing the fence info as owner props, and a registered layer receives the
 * plain code block as `children`. The slot and owner props are derived from the
 * installed `dsh-client-ui-chat` client types, so a contract change fails
 * `tsc` instead of silently leaving the layer waiting for a slot that no
 * longer exists.
 * @module dsh-plugin-markdown/client/slot-contract
 */

import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { HocShare, OwnerOf, PropsLocale, PropsRuntime, SlotMap } from '@deepseek-ai/dsh-client-ui-slots'

/** Owner props Chat supplies for one fence (derived from Chat's own slot declaration). */
export type MermaidFenceOwnerProps = OwnerOf<'conversation.chat.markdown.fence'>

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'dsh-plugin-markdown': 'toggle.source' | 'toggle.diagram' | 'diagram.label'
  }
}

/** Props the framework hands a layer registered on the Chat fence slot. */
export type MermaidFenceSlotProps =
  & PropsRuntime<'conversation.chat.markdown.fence'>
  & HocShare<SlotMap['conversation.chat.markdown.fence']>
  & PropsLocale<'dsh-plugin-markdown'>
