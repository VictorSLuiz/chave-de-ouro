'use strict';

const { readJson, sendJson } = require('../http/helpers');

const publicFields = ({ id, ciphertext, createdAt }) => ({ id, ciphertext, createdAt });

function apiController({ messages }) {
  return {
    list(req, res) {
      sendJson(res, 200, { items: messages.list().map(publicFields) });
    },

    async create(req, res) {
      const body = await readJson(req);
      if (!body) return sendJson(res, 400, { error: 'JSON inválido.' });
      const texto = typeof body.texto === 'string' ? body.texto.trim() : '';
      const senha = typeof body.senha === 'string' ? body.senha : '';
      if (!texto || !senha) return sendJson(res, 400, { error: 'Informe texto e senha.' });
      sendJson(res, 201, publicFields(messages.create(texto, senha)));
    },

    show(req, res, [id]) {
      const record = messages.find(id);
      if (!record) return sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
      sendJson(res, 200, publicFields(record));
    },

    async decrypt(req, res, [id]) {
      const record = messages.find(id);
      if (!record) return sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
      const body = await readJson(req);
      if (!body) return sendJson(res, 400, { error: 'JSON inválido.' });
      const senha = typeof body.senha === 'string' ? body.senha : '';
      if (!senha) return sendJson(res, 400, { error: 'Informe a senha.' });
      try {
        sendJson(res, 200, { id: record.id, texto: messages.decrypt(record, senha) });
      } catch {
        sendJson(res, 401, { error: 'Senha incorreta.' });
      }
    },
  };
}

module.exports = { apiController };
