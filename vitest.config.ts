import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default defineConfig((environment) =>
  mergeConfig(
    viteConfig(environment),
    defineConfig({ test: { include: ['src/**/*.test.{ts,tsx}'] } })
  )
);
