// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { redirecionamentos } from './src/data/redirecionamentos';

const foraDoSitemap = ['design-system', ...Object.keys(redirecionamentos)];

// Produção: https://mistertech.com.br (base "/").
// Testes no GitHub Pages: o CI sobrescreve com --site e --base /mistertech.
export default defineConfig({
  site: 'https://mistertech.com.br',
  trailingSlash: 'always',
  build: { format: 'directory' },

  // Nunca esvaziar a dist/: ela pode ter coisas colocadas à mão que vão para a
  // Hostinger junto com o site. Quem limpa as páginas antigas, sem tocar no
  // resto, é o `npm run build` (scripts/build.mjs).
  vite: { build: { emptyOutDir: false } },

  integrations: [
    sitemap({
      filter: (page) => !foraDoSitemap.some((slug) => page.endsWith(`/${slug}/`)),
    }),
  ],
});
