import { defineConfig } from 'vite';
import { readFileSync, writeFileSync } from 'fs';
import { exec } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function adminPlugin() {
  return {
    name: 'admin',
    apply: 'serve',
    configureServer(server) {
      const contentPath = resolve(__dirname, 'src/content.json');

      server.middlewares.use((req, res, next) => {
        // Admin UI
        if (req.url === '/admin' || req.url === '/admin/') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(resolve(__dirname, 'admin.html'), 'utf8'));
          return;
        }
        // API: read content
        if (req.url === '/api/admin/content' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(readFileSync(contentPath, 'utf8'));
          return;
        }
        // API: save content
        if (req.url === '/api/admin/content' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              writeFileSync(contentPath, JSON.stringify(parsed, null, 2), 'utf8');
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: e.message }));
            }
          });
          return;
        }
        // API: build
        if (req.url === '/api/admin/build' && req.method === 'POST') {
          exec('npm run build', { cwd: __dirname }, (err, stdout, stderr) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: !err, stdout, stderr: stderr || '' }));
          });
          return;
        }
        // Visual editor UI
        if (req.url === '/visual-editor' || req.url === '/visual-editor/') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(resolve(__dirname, 'visual-editor.html'), 'utf8'));
          return;
        }
        // API: read tokens
        if (req.url === '/api/admin/tokens' && req.method === 'GET') {
          res.setHeader('Content-Type', 'text/css');
          res.end(readFileSync(resolve(__dirname, 'src/tokens.css'), 'utf8'));
          return;
        }
        // API: save tokens
        if (req.url === '/api/admin/tokens' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const tokens = JSON.parse(body);
              const r = parseInt(tokens.accent.slice(1,3), 16);
              const g = parseInt(tokens.accent.slice(3,5), 16);
              const b = parseInt(tokens.accent.slice(5,7), 16);
              const css = `/* Design tokens — edited via localhost:5173/visual-editor */\n:root {\n  --accent: ${tokens.accent};\n  --accent-rgb: ${r}, ${g}, ${b};\n  --bg: ${tokens.bg};\n  --text: ${tokens.text};\n  --font-display: ${tokens.fontDisplay};\n  --font-body: ${tokens.fontBody};\n  --sc-height: ${tokens.scHeight};\n}\n`;
              writeFileSync(resolve(__dirname, 'src/tokens.css'), css, 'utf8');
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: e.message }));
            }
          });
          return;
        }
        next();
      });
    },
  };
}

function fontPreloadPlugin() {
  return {
    name: 'font-preload',
    transformIndexHtml: {
      enforce: 'post',
      transform(html, ctx) {
        if (!ctx.bundle) return html;
        const tags = Object.keys(ctx.bundle)
          .filter(f => f.endsWith('.woff2') && /inter-latin/.test(f))
          .map(f => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: `/${f}` },
            injectTo: 'head',
          }));
        return { html, tags };
      },
    },
  };
}

export default defineConfig({
  build: {
    outDir: 'docs',
  },
  plugins: [fontPreloadPlugin(), adminPlugin()],
});
