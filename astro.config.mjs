// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import remarkCjkFriendly from 'remark-cjk-friendly';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages 유저 메인 페이지 주소
  site: 'https://hoduthread.github.io',
  base: '/',
  output: 'static',
  vite: {
    plugins: [/** @type {any} */ (tailwindcss())],
  },
  markdown: {
    smartypants: false,
    remarkPlugins: [remarkCjkFriendly],
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
