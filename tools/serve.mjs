/* Маленький сервер для разработки. Ведёт себя как GitHub Pages:
   отдаёт файлы как есть, а на несуществующий адрес отвечает страницей 404.html.

   node tools/serve.mjs                    → http://localhost:8000
   PORT=3000 node tools/serve.mjs          → другой порт
   node tools/serve.mjs --base=/flappykitty.online/
       → сайт в подпапке, как на miagpt.github.io/flappykitty.online/
         (так проверяется, что все пути в проекте относительные) */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));

// Проверяем границу папки, а не строковый префикс (соседняя foo-backup — не внутри foo).
function allowed(file) {
  const relative = path.relative(ROOT, file);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)
    && !relative.split(path.sep).some((part) => part.startsWith('.') || part === 'node_modules');
}
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

export function createServer({ base = '/' } = {}) {
  if (!base.startsWith('/')) base = '/' + base;
  if (!base.endsWith('/')) base += '/';

  const send = (res, status, file, head = false) => {
    res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    if (head) return res.end();
    const stream = fs.createReadStream(file);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  };
  const notFound = (res, head = false) => send(res, 404, path.join(ROOT, '404.html'), head);

  return http.createServer((req, res) => {
    const head = req.method === 'HEAD';
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch (e) {
      res.writeHead(400).end(head ? '' : 'Bad request');
      return;
    }
    if (pathname + '/' === base) {
      res.writeHead(301, { Location: base }).end();
      return;
    }
    if (!pathname.startsWith(base)) return notFound(res, head);
    if (pathname.includes('\0')) return notFound(res, head);
    const file = path.resolve(ROOT, pathname.slice(base.length));
    // Проверяем и путь из запроса, и настоящий путь после раскрытия символических ссылок.
    const serve = (target, allowDirectory = true) => {
      if (!allowed(target)) return notFound(res, head);
      fs.realpath(target, (error, real) => {
        if (error || !allowed(real)) return notFound(res, head);
        fs.stat(real, (err, stat) => {
          if (err) return notFound(res, head);
          if (stat.isDirectory()) return allowDirectory ? serve(path.join(real, 'index.html'), false) : notFound(res, head);
          if (!stat.isFile()) return notFound(res, head);
          send(res, 200, real, head);
        });
      });
    };
    serve(file);
  });
}

// запуск из командной строки
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const baseArg = process.argv.find((a) => a.startsWith('--base='));
  const base = baseArg ? baseArg.slice(7) : '/';
  const port = Number(process.env.PORT) || 8000;
  const host = process.env.HOST || '0.0.0.0';
  createServer({ base }).listen(port, host, () => {
    console.log(`Flappy Kitty: http://localhost:${port}${base.startsWith('/') ? base : '/' + base}`);
    console.log('Остановить — Ctrl+C');
  });
}
