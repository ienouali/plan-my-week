import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  // Relative paths, so the build works on GitHub Pages under /<repo>/.
  base: './',
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
  },
});
