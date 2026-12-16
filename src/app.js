'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { URLSearchParams } = require('node:url');

const { generateId, encryptText, decryptText } = require('./crypto');
const { MessageStore } = require('./storage');
const {
  renderHome,
  renderAbout,
  renderNewForm,
  renderCipherView,
  renderPasswordPrompt,
  renderRevealedText,
  renderNotFound,
} = require('./views');

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const REVEAL_TTL_MS = 5 * 60 * 1000; // 5 minutes
const VALID_ID_RE = /^[A-Za-z0-9]{6,32}$/;

/**
 * Reads and parses the request body as UTF-8 text within MAX_BODY_BYTES.
 * @param {http.IncomingMessage} req
 * @returns {Promise<string>}
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload muito grande.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', reject);
  });
}

/**
 * Parses a Cookie header into a key-value map.
 * @param {string | undefined} cookieHeader
 * @returns {Record<string, string>}
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

/**
 * Sends an HTML response with baseline security headers.
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {string} html
 * @param {Record<string, string | string[]>} [extraHeaders]
 */
function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'self'; form-action 'self'",
    ...extraHeaders,
  });
  res.end(html);
}

/**
 * Sends a JSON response.
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} payload
 */
function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

/**
 * Sends a 303 See Other redirect.
 * @param {http.ServerResponse} res
 * @param {string} location
 * @param {string[]} [setCookies]
 */
function redirect(res, location, setCookies) {
  const headers = { Location: location };
  if (setCookies && setCookies.length > 0) {
    headers['Set-Cookie'] = setCookies;
  }
  res.writeHead(303, headers);
  res.end();
}

/**
 * Creates a configured Node.js HTTP server for Chave de Ouro.
 * @param {{ storageFile?: string, publicDir?: string }} [options]
 * @returns {http.Server}
 */
function createApp(options = {}) {
  const storageFile =
    options.storageFile || path.join(process.cwd(), 'data', 'messages.json');
  const publicDir =
    options.publicDir || path.join(__dirname, '..', 'public');

  const store = new MessageStore(storageFile);
  /** @type {Map<string, { id: string, plaintext: string, expiresAt: number }>} */
  const revealTokens = new Map();

  function pruneExpiredTokens() {
    const now = Date.now();
    for (const [token, entry] of revealTokens.entries()) {
      if (entry.expiresAt <= now) {
        revealTokens.delete(token);
      }
    }
  }

  function issueRevealToken(id, plaintext) {
    pruneExpiredTokens();
    const token = crypto.randomBytes(24).toString('hex');
    revealTokens.set(token, {
      id,
      plaintext,
      expiresAt: Date.now() + REVEAL_TTL_MS,
    });
    return token;
  }

  function createUniqueEncryptedRecord(texto, senha) {
    const encrypted = encryptText(texto, senha);
    let id = generateId();
    while (store.findById(id)) {
      id = generateId();
    }
    return store.save({ id, ...encrypted });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url || '/', 'http://localhost');
      const pathname = parsedUrl.pathname;
      const method = (req.method || 'GET').toUpperCase();

      // Static assets
      if (method === 'GET' && pathname === '/styles.css') {
        const css = fs.readFileSync(path.join(publicDir, 'styles.css'));
        res.writeHead(200, {
          'Content-Type': 'text/css; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(css);
        return;
      }

      if (method === 'GET' && pathname === '/app.js') {
        const js = fs.readFileSync(path.join(publicDir, 'app.js'));
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(js);
        return;
      }

      if (method === 'GET' && pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }

      // JSON API routes
      if (pathname === '/api/messages' && method === 'GET') {
        const items = store.list().map(({ id, ciphertext, createdAt }) => ({
          id,
          ciphertext,
          createdAt,
        }));
        sendJson(res, 200, { items });
        return;
      }

      if (pathname === '/api/messages' && method === 'POST') {
        const rawBody = await readBody(req);
        let body;
        try {
          body = JSON.parse(rawBody || '{}');
        } catch {
          sendJson(res, 400, { error: 'JSON inválido.' });
          return;
        }
        const texto = typeof body.texto === 'string' ? body.texto.trim() : '';
        const senha = typeof body.senha === 'string' ? body.senha : '';
        if (!texto || !senha) {
          sendJson(res, 400, { error: 'Informe texto e senha.' });
          return;
        }
        const saved = createUniqueEncryptedRecord(texto, senha);
        sendJson(res, 201, {
          id: saved.id,
          ciphertext: saved.ciphertext,
          createdAt: saved.createdAt,
        });
        return;
      }

      const apiDetailMatch = pathname.match(/^\/api\/messages\/([A-Za-z0-9]+)$/);
      if (apiDetailMatch && method === 'GET') {
        const record = store.findById(apiDetailMatch[1]);
        if (!record) {
          sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
          return;
        }
        sendJson(res, 200, {
          id: record.id,
          ciphertext: record.ciphertext,
          createdAt: record.createdAt,
        });
        return;
      }

      const apiDecryptMatch = pathname.match(/^\/api\/messages\/([A-Za-z0-9]+)\/decrypt$/);
      if (apiDecryptMatch && method === 'POST') {
        const record = store.findById(apiDecryptMatch[1]);
        if (!record) {
          sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
          return;
        }
        const rawBody = await readBody(req);
        let body;
        try {
          body = JSON.parse(rawBody || '{}');
        } catch {
          sendJson(res, 400, { error: 'JSON inválido.' });
          return;
        }
        const senha = typeof body.senha === 'string' ? body.senha : '';
        if (!senha) {
          sendJson(res, 400, { error: 'Informe a senha.' });
          return;
        }
        try {
          const texto = decryptText(record, senha);
          sendJson(res, 200, { id: record.id, texto });
        } catch {
          sendJson(res, 401, { error: 'Senha incorreta.' });
        }
        return;
      }

      // HTML Screen 1: Home
      if (method === 'GET' && pathname === '/') {
        const messages = store.list();
        sendHtml(res, 200, renderHome(messages));
        return;
      }

      // HTML Screen 2: Sobre
      if (method === 'GET' && pathname === '/sobre') {
        sendHtml(res, 200, renderAbout());
        return;
      }

      // HTML Screen 3: Novo Texto
      if (method === 'GET' && pathname === '/novo') {
        sendHtml(res, 200, renderNewForm());
        return;
      }

      if (method === 'POST' && pathname === '/novo') {
        const rawBody = await readBody(req);
        const params = new URLSearchParams(rawBody);
        const texto = (params.get('texto') || '').trim();
        const senha = params.get('senha') || '';

        if (!texto) {
          sendHtml(
            res,
            400,
            renderNewForm({ error: 'Digite um texto legível para criptografar.', texto })
          );
          return;
        }

        if (!senha) {
          sendHtml(
            res,
            400,
            renderNewForm({ error: 'Digite uma senha combinada.', texto })
          );
          return;
        }

        const saved = createUniqueEncryptedRecord(texto, senha);
        redirect(res, `/${saved.id}`);
        return;
      }

      // HTML Screen 5: /:id/senha
      const senhaMatch = pathname.match(/^\/([A-Za-z0-9]+)\/senha$/);
      if (senhaMatch) {
        const id = senhaMatch[1];
        if (!VALID_ID_RE.test(id)) {
          sendHtml(res, 404, renderNotFound());
          return;
        }
        const record = store.findById(id);
        if (!record) {
          sendHtml(res, 404, renderNotFound());
          return;
        }

        if (method === 'GET') {
          sendHtml(res, 200, renderPasswordPrompt({ id }), {
            'Cache-Control': 'no-store',
          });
          return;
        }

        if (method === 'POST') {
          const rawBody = await readBody(req);
          const params = new URLSearchParams(rawBody);
          const senha = params.get('senha') || '';

          if (!senha) {
            sendHtml(
              res,
              400,
              renderPasswordPrompt({ id, error: 'Informe a senha para descriptografar.' }),
              { 'Cache-Control': 'no-store' }
            );
            return;
          }

          try {
            const plaintext = decryptText(record, senha);
            const token = issueRevealToken(id, plaintext);
            redirect(res, `/${id}/texto`, [
              `reveal_token=${encodeURIComponent(token)}; Path=/${id}; HttpOnly; SameSite=Lax; Max-Age=300`,
            ]);
          } catch {
            sendHtml(
              res,
              401,
              renderPasswordPrompt({ id, error: 'Senha incorreta. Tente novamente.' }),
              { 'Cache-Control': 'no-store' }
            );
          }
          return;
        }
      }

      // HTML Screen 6: /:id/texto
      const textoMatch = pathname.match(/^\/([A-Za-z0-9]+)\/texto$/);
      if (textoMatch && method === 'GET') {
        const id = textoMatch[1];
        if (!VALID_ID_RE.test(id)) {
          sendHtml(res, 404, renderNotFound());
          return;
        }
        const record = store.findById(id);
        if (!record) {
          sendHtml(res, 404, renderNotFound());
          return;
        }

        pruneExpiredTokens();
        const cookies = parseCookies(req.headers.cookie);
        const token = cookies.reveal_token;
        const revealed = token ? revealTokens.get(token) : null;

        if (!revealed || revealed.id !== id) {
          redirect(res, `/${id}/senha`);
          return;
        }

        sendHtml(
          res,
          200,
          renderRevealedText({ id, plaintext: revealed.plaintext }),
          { 'Cache-Control': 'no-store' }
        );
        return;
      }

      // HTML Screen 4: /:id
      const detailMatch = pathname.match(/^\/([A-Za-z0-9]+)$/);
      if (detailMatch && method === 'GET') {
        const id = detailMatch[1];
        if (!VALID_ID_RE.test(id)) {
          sendHtml(res, 404, renderNotFound());
          return;
        }
        const record = store.findById(id);
        if (!record) {
          sendHtml(res, 404, renderNotFound());
          return;
        }
        sendHtml(res, 200, renderCipherView(record));
        return;
      }

      sendHtml(res, 404, renderNotFound('Página não encontrada.'));
    } catch (err) {
      const statusCode = err && err.statusCode ? err.statusCode : 500;
      sendHtml(res, statusCode, renderNotFound('Ocorreu um erro ao processar a requisição.'));
    }
  });

  return server;
}

module.exports = {
  createApp,
};
