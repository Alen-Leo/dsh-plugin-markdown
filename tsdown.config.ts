/**
 * Build both halves of the plugin:
 *
 * - `lib/index.js` — the Host half (plain ESM library, the Loader entry).
 * - `lib/client.js` — the browser half: a lazy-CJS bundle that registers its
 *   factory through `window.__ModuleLoader__.load({ id, factory })` and
 *   resolves externals through the injected module-table require. mermaid is
 *   bundled behind a dynamic import, which compiles to a package-local
 *   `client.<name>.js` chunk fetched through `require.async` — the same
 *   protocol the harness's own client bundles use (see
 *   `packages/client/tsdown.client.ts` in the harness repository, whose
 *   `asyncChunkRequirePlugin` and banner/footer/intro protocol this config
 *   mirrors).
 */
import { Rolldown, type TsdownPlugin, type UserConfig } from 'tsdown'

const PLUGIN_ID = 'dsh-plugin-markdown'

/** Render package-local dynamic imports through the Client module loader's asynchronous operation. */
function asyncChunkRequirePlugin(): TsdownPlugin {
  return {
    name: 'dsh-client-async-chunk-require',
    renderChunk(code, chunk, outputOptions) {
      if (outputOptions.format !== 'cjs') return null
      const transformed = new Rolldown.RolldownMagicString(code)
      for (const dynamicImport of chunk.dynamicImports) {
        const fileName = dynamicImport.startsWith('./') ? dynamicImport.slice(2) : dynamicImport
        if (!/^client\.[A-Za-z0-9][A-Za-z0-9._-]*\.js$/.test(fileName)) continue
        const specifier = `./${fileName}`
        const call = new RegExp(
          `Promise\\.resolve\\(\\)\\.then\\(\\(\\)\\s*=>\\s*require\\((['"])${specifier.replace(/[.$]/gu, '\\$&')}\\1\\)\\)`,
          'gu',
        )
        const matches = [...code.matchAll(call)]
        // advancedChunks can merge a listed dynamic import into this very
        // chunk, leaving no generated expression; only live expressions transform.
        if (matches.length === 0) continue
        for (const match of matches) {
          transformed.overwrite(match.index, match.index + match[0].length, `require.async(${JSON.stringify(specifier)})`)
        }
      }
      return transformed.hasChanged() ? transformed : null
    },
  }
}

const host: UserConfig = {
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: 'esm',
  platform: 'node',
  target: 'es2024',
  fixedExtension: false,
  dts: false,
  sourcemap: true,
  clean: true,
}

const client: UserConfig = {
  entry: { client: 'src/client/index.ts' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  target: 'es2024',
  dts: false,
  // React is the shell's baseline module-table instance: bundling a second
  // copy would break hooks for the slot component. Mermaid becomes a
  // package-local lazy chunk through the module loader's require.async.
  external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'],
  sourcemap: true,
  minify: true,
  clean: false,
  inputOptions: {
    resolve: { conditionNames: ['production', 'browser', 'import', 'module', 'default'] },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  plugins: [asyncChunkRequirePlugin()],
  outputOptions: {
    entryFileNames: 'client.js',
    chunkFileNames: 'client.[name].js',
    // One self-contained lazy chunk for all third-party code: the client
    // module system resolves a chunk's synchronous sibling requires against a
    // key the resolver never produces, so chunks must not require each other.
    // The entry requests no other module-table rows, so "everything from
    // node_modules" and "everything behind the lazy import" are the same set.
    advancedChunks: {
      groups: [{ name: 'mermaid', test: /node_modules/u, priority: 0, minSize: 0 }],
    },
    sourcemapExcludeSources: false,
    banner: (chunk) => `window.__ModuleLoader__.load({ id: ${JSON.stringify(PLUGIN_ID)}, ${chunk.isEntry ? '' : `chunk: ${JSON.stringify(chunk.fileName)}, `}factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
}

export default [host, client]
