import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';

// PDF.js asks its worker for named fonts, character maps and image decoders.
// Keep their original names in the build, including license notices.
const pdfResources = {
  name: 'pdf-reader-resources',
  apply: 'build',
  generateBundle() {
    for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
      const directory = new URL(`./node_modules/pdfjs-dist/${folder}/`, import.meta.url);
      for (const name of readdirSync(directory)) {
        this.emitFile({ type: 'asset', fileName: `pdf-resources/${folder}/${name}`, source: readFileSync(new URL(name, directory)) });
      }
    }
  }
};

export default defineConfig({
  plugins: [react(), pdfResources],
  server: {
    port: 3000,
    open: false
  }
});
