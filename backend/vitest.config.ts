import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/guised_up_test',
      JWT_SECRET: 'test-secret-value-1234567890',
      EMBEDDING_PROVIDER: 'mock',
    },
  },
});
