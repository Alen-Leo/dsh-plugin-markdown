/**
 * Localized copy of the browser half, registered under the plugin's locale
 * namespace (both built-in languages are mandatory, per the locale contract).
 * @module dsh-plugin-markdown/client/locales
 */

import type { LocaleDictOf } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from './slot-contract.ts'

/** Locale namespace of every string below; also the layer's declared `t` seat. */
export const NAMESPACE = 'dsh-plugin-markdown' as const

export const zh: LocaleDictOf<typeof NAMESPACE> = {
  'toggle.source': '查看源码',
  'toggle.diagram': '查看图表',
  'diagram.label': 'Mermaid 图表',
}

export const en: LocaleDictOf<typeof NAMESPACE> = {
  'toggle.source': 'View source',
  'toggle.diagram': 'View diagram',
  'diagram.label': 'Mermaid diagram',
}
