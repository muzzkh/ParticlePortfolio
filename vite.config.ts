import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
// @ts-expect-error plain JavaScript, vendored from arrakis
import { introHtml } from './src/desert/build/introHtml.js'

// Custom domain (www.muzzamilkhan.com) serves from the site root,
// so a "/" base works in both dev and production.
//
// Two pages, both vendored from muzzkh/arrakis by scripts/sync-desert.sh:
// index.html, the interactive desert résumé (three.js, src/desert/), and
// management/index.html, the editor at /management.
export default defineConfig({
  base: '/',
  // the intro's words, written into index.html from the content
  plugins: [introHtml(fileURLToPath(new URL('./src/data/site.json', import.meta.url)))],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        management: fileURLToPath(new URL('./management/index.html', import.meta.url)),
      },
    },
  },
})
