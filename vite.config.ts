import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'form-react.js' : 'form-react.cjs'),
    },
    rollupOptions: {
      // react, react-dom(하위 경로 포함), @daracl/form 은 번들에 넣지 않는다
      external: (id) => /^(react(?:-dom)?(?:\/|$)|@daracl\/form(?:\/|$))/.test(id),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
  },
});
