/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Build do motor de visualização (Cornerstone3D) como UM ÚNICO arquivo HTML.
 *
 * Motivo: a WebView do Android carrega o visualizador a partir de file://,
 * onde não é possível buscar módulos JS, workers nem .wasm por URL relativa.
 * Por isso:
 *   1. os binários WASM dos codecs viram data: URIs (plugin inlineCodecWasm);
 *   2. o worker de decodificação é embutido (import "?worker&inline");
 *   3. o JS final é embutido no index.html (plugin inlineIntoHtml).
 */
import { defineConfig, type Plugin } from 'vite';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { readFileSync } from 'node:fs';


/** Substitui new URL('@cornerstonejs/codec-xxx/...', import.meta.url) por um data: URI do .wasm. */
function inlineCodecWasm(): Plugin {
  const re = /new URL\(\s*['"](@cornerstonejs\/codec-[^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g;
  return {
    name: 'lyria-inline-codec-wasm',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.includes('dicom-image-loader') || !re.test(code)) return null;
      re.lastIndex = 0;
      let out = code;
      for (const m of [...code.matchAll(re)]) {
        const resolved = await this.resolve(m[1], id);
        if (!resolved) throw new Error(`Não foi possível resolver ${m[1]}`);
        const file = resolved.id.split('?')[0];
        const b64 = readFileSync(file).toString('base64');
        out = out.replace(m[0], `new URL("data:application/wasm;base64,${b64}")`);
      }
      return { code: out, map: null };
    },
  };
}

/** Embute os chunks JS gerados dentro do index.html, gerando um arquivo autocontido. */
function inlineIntoHtml(): Plugin {
  return {
    name: 'lyria-inline-into-html',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opts, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName === 'index.html');
      if (!html || html.type !== 'asset') return;
      let source = String(html.source);
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && chunk.isEntry) {
          const tagRe = new RegExp(`<script[^>]*src="[^"]*${chunk.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></script>`);
          const safe = chunk.code.replace(/<\/script/gi, '<\\/script');
          source = source.replace(tagRe, () => `<script type="module">${safe}</script>`);
          delete bundle[name];
        } else if (chunk.type === 'asset' && chunk.fileName.endsWith('.css')) {
          const linkRe = new RegExp(`<link[^>]*href="[^"]*${chunk.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
          source = source.replace(linkRe, () => `<style>${String(chunk.source)}</style>`);
          delete bundle[name];
        }
      }
      html.source = source;
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [inlineCodecWasm(), viteCommonjs(), inlineIntoHtml()],
  // Amostras sintéticas só existem no modo de desenvolvimento.
  publicDir: mode === 'development' ? 'dev-public' : false,
  optimizeDeps: {
    exclude: ['@cornerstonejs/dicom-image-loader'],
    include: ['dicom-parser'],
  },
  worker: {
    format: 'es',
    rolldownOptions: { output: { codeSplitting: false } },
    plugins: () => [inlineCodecWasm(), viteCommonjs()],
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 50000,
    rolldownOptions: {
      output: { codeSplitting: false },
    },
  },
}));
