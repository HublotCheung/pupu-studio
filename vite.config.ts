/* Hublot_Cheung */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project site is served from /pupu-studio/.
export default defineConfig({
  base: '/pupu-studio/',
  plugins: [react()],
  worker:{format:'es'},
  server: { port: 5173, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.private/**'] } },
  build: { target: 'es2022' },
});
