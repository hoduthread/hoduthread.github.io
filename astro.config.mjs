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
