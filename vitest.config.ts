import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@solana/web3.js': path.resolve(
        __dirname,
        'node_modules/@solana/web3.js/lib/index.esm.js',
      ),
      '@/data': path.resolve(__dirname, 'data'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
