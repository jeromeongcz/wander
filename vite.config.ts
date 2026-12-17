import { defineConfig } from 'vite';
import {fileURLToPath} from 'node:url';
import {loadLocalEnvironment,readPort} from './app/server/remote-access.mjs';

// Match the server launcher: root .env, with exported environment taking precedence.
loadLocalEnvironment(fileURLToPath(new URL('.env',import.meta.url)));
const backendPort=readPort(process.env.WANDERER_PORT);

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: `http://127.0.0.1:${backendPort}`, changeOrigin: true } },
  },
});
