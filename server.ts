/**
 * ==============================================================================
 * Lentarium — Сервер среды разработки и превью (Node.js + Express + Vite)
 * Связывает фронтенд на порту 3000 с Python SQLite API на 127.0.0.1:8001.
 * Для продакшена / Docker-контейнера основной точкой входа является FastAPI
 * (backend/main.py).
 * ==============================================================================
 */

import express from 'express';
import http from 'http';
import path from 'path';
import { spawn, type ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const API_PORT = Number(process.env.API_PORT) || 8001;
const IS_PROD = process.env.NODE_ENV === 'production';

let pythonProc: ChildProcess | null = null;

function startPythonBackend(): void {
  pythonProc = spawn('python3', ['-m', 'backend.preview_server'], {
    cwd: __dirname,
    env: { ...process.env, API_HOST: '127.0.0.1', API_PORT: String(API_PORT) },
    stdio: 'inherit',
  });

  pythonProc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[Lentarium] Python API завершился с кодом ${code}`);
    }
  });
}

function stopPythonBackend(): void {
  if (pythonProc && !pythonProc.killed) {
    pythonProc.kill('SIGTERM');
  }
}

process.on('SIGINT', () => {
  stopPythonBackend();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stopPythonBackend();
  process.exit(0);
});

async function startServer(): Promise<void> {
  startPythonBackend();

  const app = express();
  app.set('trust proxy', true);

  // Проксируем все запросы /api/* в Python SQLite API
  app.use('/api', (req, res) => {
    const targetHeaders: http.OutgoingHttpHeaders = { ...req.headers };
    targetHeaders['host'] = `127.0.0.1:${API_PORT}`;
    if (!targetHeaders['x-forwarded-proto']) {
      targetHeaders['x-forwarded-proto'] = req.protocol;
    }
    if (!targetHeaders['x-forwarded-host'] && req.headers.host) {
      targetHeaders['x-forwarded-host'] = req.headers.host;
    }

    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: API_PORT,
        path: req.originalUrl,
        method: req.method,
        headers: targetHeaders,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on('error', (err) => {
      console.error('[Proxy Error]:', err.message);
      if (!res.headersSent) {
        res.status(502).json({ detail: 'Сервер базы данных запускается, повторите запрос' });
      }
    });

    req.pipe(proxyReq, { end: true });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.status(404).sendFile(path.join(distDir, '404.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Lentarium Server] Запущен на http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Ошибка запуска сервера:', err);
  stopPythonBackend();
  process.exit(1);
});
