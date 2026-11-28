/**
 * Shared vocabulary of the browser half: the palette scheme and the render
 * operation the fence layer swaps in for its tests.
 * @module dsh-plugin-markdown/client/types
 */

/** Resolved palette scheme the diagrams follow (from the theme service's active color scheme). */
export type Scheme = 'light' | 'dark'

/**
 * Validate and render one settled Mermaid source.
 * @param source - The fence body supplied by the Chat fence layer.
 * @param scheme - The palette scheme to draw for.
 * @returns The rendered SVG markup, or null when the source is not valid
 * Mermaid or mermaid is unavailable.
 */
export type RenderDiagram = (source: string, scheme: Scheme) => Promise<string | null>
