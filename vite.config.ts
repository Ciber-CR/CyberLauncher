import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import path from 'path';
import { defineConfig } from 'vite';
import electron from 'vite-plugin-electron/simple';
import { electronDevServerUrl } from './scripts/dev-server-url.mjs';

const { version: appVersion } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    rollupOptions: {
      input: {
        launcher: path.resolve(__dirname, 'index.html'),
        toast: path.resolve(__dirname, 'cyberbot-toast.html'),
        desktopCyberBot: path.resolve(__dirname, 'cyberbot-desktop.html'),
      },
    },
  },
  plugins: [
    {
      name: 'production-csp',
      transformIndexHtml(html, context) {
        // The dev server needs the inline React refresh preamble and the HMR socket.
        if (context.server) return html;
        if (/cyberbot-(toast|desktop)\.html$/.test(context.filename)) {
          return html.replace("script-src 'self' 'unsafe-inline';", "script-src 'self';");
        }
        if (/[\\/]index\.html$/.test(context.filename)) {
          // Main window policy: bundled scripts only, inline styles because the UI
          // sets style attributes, data/blob sources for app icons and previews.
          // local-resource: bypasses CSP by privilege, so it needs no entry here.
          const policy = [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self' data:",
            "media-src 'self' data: blob:",
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'none'",
            "frame-src 'none'",
          ].join('; ');
          return html.replace(
            '<meta charset="UTF-8" />',
            `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
          );
        }
        return html;
      },
    },
    react(),
    tailwindcss(),
    electron({
      main: {
        entry: 'electron/main.ts',
        onstart({ startup }) {
          return startup(undefined, {
            env: { ...process.env, VITE_DEV_SERVER_URL: electronDevServerUrl(process.env.VITE_DEV_SERVER_URL) },
          });
        },
        vite: {
          build: {
            rollupOptions: {
              external: ['electron-updater', 'builder-util-runtime', 'node-pty'],
            },
          },
        },
      },
      preload: {
        input: 'electron/preload.ts',
      },
      renderer: {},
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    // Installer output contains executables that Windows can lock while packaging.
    watch: { ignored: ['**/release/**'] },
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    hmr: process.env.DISABLE_HMR !== 'true',
  },
});
