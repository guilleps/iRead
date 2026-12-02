// Servidor de medios SOLO para desarrollo local.
// Guarda imágenes y clips de video en `storage/media/` (ignorada por git) y los sirve
// con soporte de Range (necesario para adelantar/retroceder videos).
// Angular lo usa a través del proxy `/media` (ver proxy.conf.json).
// TODO: reemplazar por el endpoint de subida del backend.
//
//   POST   /media/files          cuerpo = archivo binario, Content-Type = tipo MIME → 201 { url }
//   GET    /media/files/:name    descarga / streaming (Range)
//   DELETE /media/files/:name    elimina el archivo
//   GET    /media/health         comprobación rápida de que el servidor está activo

import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync, statSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';

const HOST = '127.0.0.1';
const PORT = Number(process.env.MEDIA_PORT ?? 4300);
const ROOT = resolve(import.meta.dirname, '..', 'storage', 'media');
const MAX_BYTES = 500 * 1024 * 1024; // 500 MB
const FILES_PREFIX = '/media/files';

const EXTENSION_BY_TYPE = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const TYPE_BY_EXTENSION = Object.fromEntries(
  Object.entries(EXTENSION_BY_TYPE).map(([type, ext]) => [ext, type]),
);
const SAFE_NAME = /^[a-f0-9-]{36}\.(mp4|webm|mov|jpg|png|webp|gif)$/;

mkdirSync(ROOT, { recursive: true });

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

function upload(req, res) {
  const type = (req.headers['content-type'] ?? '').split(';')[0].trim();
  const extension = EXTENSION_BY_TYPE[type];
  if (!extension) return json(res, 415, { error: `Tipo de archivo no permitido: ${type}` });

  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_BYTES) return json(res, 413, { error: 'El archivo supera los 500 MB' });

  const name = `${randomUUID()}${extension}`;
  const path = join(ROOT, name);
  const out = createWriteStream(path);
  let received = 0;
  let failed = false;

  const fail = (status, error) => {
    if (failed) return;
    failed = true;
    out.destroy();
    unlink(path).catch(() => {});
    json(res, status, { error });
  };

  req.on('data', (chunk) => {
    received += chunk.length;
    if (received > MAX_BYTES) {
      fail(413, 'El archivo supera los 500 MB');
      req.destroy();
    }
  });
  req.on('error', () => fail(400, 'Subida interrumpida'));
  out.on('error', () => fail(500, 'No se pudo guardar el archivo'));
  out.on('finish', () => {
    if (!failed) json(res, 201, { url: `${FILES_PREFIX}/${name}`, size: received });
  });
  req.pipe(out);
}

function serve(req, res, name) {
  const path = join(ROOT, name);
  let size;
  try {
    size = statSync(path).size;
  } catch {
    return json(res, 404, { error: 'No encontrado' });
  }
  const headers = {
    'Content-Type': TYPE_BY_EXTENSION[extname(name)] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (!range) {
    res.writeHead(200, { ...headers, 'Content-Length': size });
    return createReadStream(path).pipe(res);
  }

  let start = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
  let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : size - 1;
  start = Math.max(0, start);
  end = Math.min(end, size - 1);
  if (start > end) {
    res.writeHead(416, { 'Content-Range': `bytes */${size}` });
    return res.end();
  }
  res.writeHead(206, {
    ...headers,
    'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': end - start + 1,
  });
  createReadStream(path, { start, end }).pipe(res);
}

async function remove(res, name) {
  try {
    await unlink(join(ROOT, name));
    res.writeHead(204).end();
  } catch {
    json(res, 404, { error: 'No encontrado' });
  }
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', `http://${HOST}`);

  if (pathname === '/media/health') return json(res, 200, { ok: true });
  if (pathname === FILES_PREFIX && req.method === 'POST') return upload(req, res);

  if (pathname.startsWith(`${FILES_PREFIX}/`)) {
    const name = pathname.slice(FILES_PREFIX.length + 1);
    if (!SAFE_NAME.test(name)) return json(res, 400, { error: 'Nombre de archivo inválido' });
    if (req.method === 'GET' || req.method === 'HEAD') return serve(req, res, name);
    if (req.method === 'DELETE') return remove(res, name);
  }

  json(res, 404, { error: 'No encontrado' });
})
  .on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.log(`El servidor de medios ya está corriendo en el puerto ${PORT}.`);
      process.exit(0);
    }
    throw error;
  })
  .listen(PORT, HOST, () => {
    console.log(`Servidor de medios en http://${HOST}:${PORT} → ${ROOT}`);
  });
