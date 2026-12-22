import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

// Serves and copies the plain static HTML/CSS/JS/PWA files verbatim
// so Vite dev mode (AI Studio preview) behaves identically to GitHub Pages
// without wrapping CSS files in JS modules.
function plainStaticApp() {
  const dirs = ['css', 'js', 'icons'];
  const files = ['index.html', 'manifest.webmanifest', 'sw.js', 'README.md', 'samsaram-malayalam-aac.zip'];
  return {
    name: 'plain-static-app',
    configureServer(server: {
      middlewares: {
        use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b: Buffer | string) => void }, next: () => void) => void) => void;
      };
    }) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/css/styles.css') {
          const cssPath = path.resolve(__dirname, 'css/styles.css');
          if (fs.existsSync(cssPath)) {
            res.setHeader('Content-Type', 'text/css; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(fs.readFileSync(cssPath));
            return;
          }
        }
        if (cleanUrl === '/samsaram-malayalam-aac.zip') {
          const zipPath = path.resolve(__dirname, 'samsaram-malayalam-aac.zip');
          if (fs.existsSync(zipPath)) {
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', 'attachment; filename="samsaram-malayalam-aac.zip"');
            res.setHeader('Cache-Control', 'no-store');
            res.end(fs.readFileSync(zipPath));
            return;
          }
        }
        next();
      });
    },
    closeBundle(error?: Error) {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;
      const hashedAssets = path.resolve(distDir, 'assets');
      if (fs.existsSync(hashedAssets)) {
        fs.rmSync(hashedAssets, { recursive: true, force: true });
      }
      for (const d of dirs) {
        const src = path.resolve(__dirname, d);
        if (fs.existsSync(src)) {
          fs.cpSync(src, path.resolve(distDir, d), { recursive: true, force: true });
        }
      }
      for (const f of files) {
        const src = path.resolve(__dirname, f);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.resolve(distDir, f));
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [plainStaticApp()],
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
