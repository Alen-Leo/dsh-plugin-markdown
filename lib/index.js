// src/index.ts
/**
* Host half of dsh-plugin-markdown.
*
* The plugin's behavior lives entirely in the browser half (package export
* `./client`), which registers a Mermaid layer on Chat's Markdown fence slot.
* This Host row exists so the bundle patch can insert the plugin and the
* client-modules scanner can pick up its `dsh.client` declaration; it
* contributes nothing model-facing.
* @module dsh-plugin-markdown
*/
function apply() {}
export { apply };

//# sourceMappingURL=index.js.map