// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import tailwindcss from '@tailwindcss/vite';
import remarkCjkFriendly from 'remark-cjk-friendly';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages 유저 메인 페이지 주소
  site: 'https://hoduthread.github.io',
  base: '/',
  output: 'static',
  redirects: {
    '/diary/2026-12-31-pretzel-sweater-swatch': '/projects/2026-12-pretzel-sweater/',
  },
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    processor: unified({ smartypants: false, remarkPlugins: [remarkCjkFriendly] }),
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
