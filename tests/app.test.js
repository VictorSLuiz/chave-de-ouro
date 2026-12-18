'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { generateId, encryptText, decryptText } = require('../src/models/crypto');
const { MessageStore } = require('../src/models/storage');
const { createApp } = require('../src/app');

test('generateId creates 11-character alphanumeric URL-safe IDs', () => {
  const id = generateId();
  assert.equal(id.length, 11);
  assert.match(id, /^[A-Za-z0-9]{11}$/);
});

test('encryptText and decryptText roundtrip with correct password and reject wrong password', () => {
  const plaintext = 'Exemplo de frase secreta!';
  const password = 'natal123';

  const payload = encryptText(plaintext, password);
  assert.ok(payload.ciphertext.length > 0);
  assert.notEqual(payload.ciphertext, plaintext);

  const decrypted = decryptText(payload, password);
  assert.equal(decrypted, plaintext);

  assert.throws(() => decryptText(payload, 'senha-errada'));
});

test('MessageStore persists and retrieves encrypted entries without plaintext', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chave-de-ouro-store-'));
  const filePath = path.join(tempDir, 'messages.json');
  const store = new MessageStore(filePath);

  assert.deepEqual(store.list(), []);

  const encrypted = encryptText('Segredo', 'natal123');
  store.save({ id: '2PuFyjAs7JA', ...encrypted });

  const items = store.list();
  assert.equal(items.length, 1);
  assert.equal(items[0].id, '2PuFyjAs7JA');
  assert.equal(store.findById('2PuFyjAs7JA').ciphertext, encrypted.ciphertext);
  assert.equal(store.findById('inexistente'), null);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('HTTP flow covers Home, Sobre, Novo, Cifrado, Senha e Texto revelado', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chave-de-ouro-http-'));
  const storageFile = path.join(tempDir, 'messages.json');
  const app = createApp({ storageFile });

  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  const { port } = app.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Home (empty)
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.match(homeHtml, /novo texto/);

    // 2. Sobre
    const sobreRes = await fetch(`${baseUrl}/sobre`);
    assert.equal(sobreRes.status, 200);
    const sobreHtml = await sobreRes.text();
    assert.match(sobreHtml, /Sobre \/ Como funciona/);
    assert.match(sobreHtml, /PARA CRIPTOGRAFAR/);

    // 3. Novo (GET + POST)
    const novoGetRes = await fetch(`${baseUrl}/novo`);
    assert.equal(novoGetRes.status, 200);

    const novoPostRes = await fetch(`${baseUrl}/novo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        texto: 'Exemplo de frase <segura>',
        senha: 'natal123',
      }),
      redirect: 'manual',
    });
    assert.equal(novoPostRes.status, 303);
    const location = novoPostRes.headers.get('location');
    assert.match(location, /^\/[A-Za-z0-9]{11}$/);
    const createdId = location.slice(1);

    // 4. Tela 4 - Exibe texto cifrado
    const cipherRes = await fetch(`${baseUrl}/${createdId}`);
    assert.equal(cipherRes.status, 200);
    const cipherHtml = await cipherRes.text();
    assert.match(cipherHtml, /Texto cifrado:/);
    assert.match(cipherHtml, new RegExp(`ID: ${createdId}`));
    assert.match(cipherHtml, /compartilhar link/);

    // Direct access to /texto without password redirects to /senha
    const directTextoRes = await fetch(`${baseUrl}/${createdId}/texto`, {
      redirect: 'manual',
    });
    assert.equal(directTextoRes.status, 303);
    assert.equal(directTextoRes.headers.get('location'), `/${createdId}/senha`);

    // 5. Tela 5 - Wrong password fails with 401
    const wrongPassRes = await fetch(`${baseUrl}/${createdId}/senha`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ senha: 'errada' }),
    });
    assert.equal(wrongPassRes.status, 401);
    const wrongPassHtml = await wrongPassRes.text();
    assert.match(wrongPassHtml, /Senha incorreta/);

    // 5b. Correct password redirects with HttpOnly cookie to /texto
    const rightPassRes = await fetch(`${baseUrl}/${createdId}/senha`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ senha: 'natal123' }),
      redirect: 'manual',
    });
    assert.equal(rightPassRes.status, 303);
    assert.equal(rightPassRes.headers.get('location'), `/${createdId}/texto`);
    const cookie = rightPassRes.headers.get('set-cookie');
    assert.ok(cookie);

    // 6. Tela 6 - Texto revelado renders escaped plaintext
    const textoRes = await fetch(`${baseUrl}/${createdId}/texto`, {
      headers: { Cookie: cookie.split(';')[0] },
    });
    assert.equal(textoRes.status, 200);
    const textoHtml = await textoRes.text();
    assert.match(textoHtml, /Texto revelado:/);
    assert.match(textoHtml, /Exemplo de frase &lt;segura&gt;/);
    assert.match(textoHtml, /compartilhar texto/);
  } finally {
    await new Promise((resolve) => app.close(resolve));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
