import path from 'node:path';
import process from 'node:process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { validateDeploymentEnv } from './scripts/deployment-env.mjs';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') validateDeploymentEnv({ ...loadEnv(mode, process.cwd(), ''), ...process.env });
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    build: { outDir: 'dist', sourcemap: false },
  };
});
