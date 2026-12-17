require('dotenv').config();
const express = require('express');

const app = express();
const PORT = process.env.PORT || 80;

// Puxa a variável do .env (local) ou do painel Environment (Render)
const variavelExemplo = process.env.VARIAVEL_EXEMPLO || 'Nenhuma variável definida ainda!';

app.get('/', (req, res) => {
  res.send(`
    <h1>Hello World - Chave de Ouro!</h1>
    <p><strong>Valor de VARIAVEL_EXEMPLO:</strong> ${variavelExemplo}</p>
    <hr>
    <p><small>Dica para devs: configure no arquivo <code>.env</code> na aba <strong>Environment</strong> do Render.</small></p>
    <p><small>16/12/2026 22:52 : Teste para confirmar que um commit na main realiza auto-deploy na plataforma Render</small></p>
  `);
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
