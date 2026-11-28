/**
 * Mermaid renderer: validates and renders one fence source through the
 * lazily loaded mermaid module. The Chat fence layer decides when to call it
 * (a settled `mermaid` fence only), so this module owns no DOM detection.
 * @module dsh-plugin-markdown/client/mermaid-renderer
 */

import type { RenderDiagram, Scheme } from './types.ts'

/** The mermaid v11 API surface this plugin uses. */
interface MermaidApi {
  initialize(config: Record<string, unknown>): void
  render(id: string, text: string): Promise<{ svg: string }>
}

let mermaidPromise: Promise<MermaidApi | null> | null = null
let initializedScheme: Scheme | null = null
let renderSequence = 0

/**
 * Import the mermaid module once; repeated calls share one task. The source
 * `import('mermaid')` compiles to a package-local lazy chunk fetched through
 * the module loader's `require.async`, so the page pays for mermaid only after
 * a settled `mermaid` fence appears. The sync `try` matters: when the module
 * table cannot serve chunks, `require.async` itself is absent and throws
 * before any promise exists.
 * @returns the API, or null when the chunk fails to load.
 */
function startLoad(): Promise<MermaidApi | null> {
  try {
    return import('mermaid')
      .then(module => (module.default ?? module) as MermaidApi)
      .catch(() => fail())
  } catch {
    return fail()
  }
}

/** Drop the cached task so a later call retries after the environment recovers. */
function fail(): Promise<MermaidApi | null> {
  mermaidPromise = null
  return Promise.resolve(null)
}

function loadMermaid(): Promise<MermaidApi | null> {
  mermaidPromise ??= startLoad()
  return mermaidPromise
}

/** Apply the palette scheme to mermaid's global config; initialize merges, so a switch re-arms the theme. */
function ensureScheme(mermaid: MermaidApi, scheme: Scheme): void {
  if (initializedScheme === scheme) return
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    // Failed renders stay silent: the fence keeps its code presentation and
    // mermaid must not append its own error visualization to the page.
    suppressErrorRendering: true,
    theme: scheme === 'dark' ? 'dark' : 'default',
  })
  initializedScheme = scheme
}

/**
 * Validate and render one Mermaid source.
 * @param source - The fence body supplied by the Chat fence layer.
 * @param scheme - The palette scheme to draw for.
 * @returns The SVG markup, or null when the source is not valid Mermaid or
 * the module/chunk is unavailable.
 */
export const renderDiagram: RenderDiagram = async (source, scheme) => {
  const mermaid = await loadMermaid()
  if (mermaid === null) return null
  try {
    ensureScheme(mermaid, scheme)
    const id = `dshmd-svg-${++renderSequence}`
    const { svg } = await mermaid.render(id, source)
    return svg
  } catch {
    // Parse errors, render failures, and config failures all keep the fence's
    // code presentation.
    return null
  }
}
