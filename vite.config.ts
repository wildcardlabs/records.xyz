import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// vitest's defineConfig is vite's plus the `test` block
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // agent worktrees live under .claude/; their copies of the tests are not ours
  test: { exclude: ['**/node_modules/**', '**/.claude/**'] },
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(import.meta.dirname, './src') },
      // cn with the app's type scale and corners (src/lib/cn.ts); cn/config stays the package's
      { find: /^cn$/, replacement: path.resolve(import.meta.dirname, './src/lib/cn.ts') },
    ],
  },
})
