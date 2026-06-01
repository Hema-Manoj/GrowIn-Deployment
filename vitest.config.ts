import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';
import { join } from 'path';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': join(__dirname, ''),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: [
      'tests/unit/**/*.test.{ts,tsx,js}',
      'tests/unit/**/*.spec.{ts,tsx,js}',
      'tests/integration/**/*.test.{ts,tsx,js}',
      'tests/integration/**/*.spec.{ts,tsx,js}',
    ],
  },
});
