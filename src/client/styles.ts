/**
 * Stylesheet of the browser half. The layer replaces Chat's code block only
 * after a diagram is ready; values resolve through the app's theme tokens so
 * both palettes stay consistent with the surrounding code cards.
 * @module dsh-plugin-markdown/client/styles
 */

export const STYLES = `
.dshmd { position: relative; }
.dshmd:not(.dshmd-source) {
  padding: 14px 16px;
  background: var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-layer-2));
  border-radius: var(--dsw-radius-lg, 12px);
}
.dshmd-diagram { overflow-x: auto; }
.dshmd-diagram svg { display: block; max-width: 100%; height: auto; margin: 0 auto; }
.dshmd-toggle {
  position: absolute; right: 10px; bottom: 10px; z-index: 1;
  display: inline-flex; align-items: center; height: 24px; padding: 0 10px;
  border: 0; border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.16));
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit; font-size: 12px; line-height: 1; cursor: pointer;
  opacity: 0; transition: opacity 120ms ease;
}
.dshmd:hover .dshmd-toggle,
.dshmd-toggle:focus-visible,
.dshmd-source .dshmd-toggle { opacity: 1; }
@media (hover: none) {
  .dshmd-toggle { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .dshmd-toggle { transition: none; }
}
`
