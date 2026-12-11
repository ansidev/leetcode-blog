import fs from 'node:fs'

import mdx from '@astrojs/mdx'
import partytown from '@astrojs/partytown'
import sitemap from '@astrojs/sitemap'
import vue from '@astrojs/vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import compress from 'astro-compress'

import { loadEnv } from './dotenv.config'

loadEnv()

const baseURL = process.env.ASTRO_BASE_URL || ''

if (baseURL.length === 0) {
  console.log('Missing environment variable \'ASTRO_BASE_URL\'.')
  process.exit(1)
}

// https://astro.build/config
export default defineConfig({
  site: baseURL,
  integrations: [
    partytown({
      config: {
        forward: ['dataLayer.push'],
      },
    }),
    sitemap(),
    compress(),
    mdx(),
    vue(),
  ],
  vite: {
    plugins: [
      rawFonts(['.ttf', '.woff']),
      tailwindcss()
    ],
    optimizeDeps: {
      exclude: [
        '@resvg/resvg-js',
      ],
    },
  },
})

// vite plugin to import fonts
function rawFonts(ext) {
  return {
    name: 'vite-plugin-raw-fonts',
    transform(_, id) {
      if (ext.some((e) => id.endsWith(e))) {
        const buffer = fs.readFileSync(id)
        return {
          code: `export default ${JSON.stringify(buffer)}`,
          map: null,
        }
      }
    },
  }
}
