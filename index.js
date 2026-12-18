require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 80;

// Puxa a variável do .env (local) ou do painel Environment (Render)
const variavelExemplo = process.env.VARIAVEL_EXEMPLO || 'Nenhuma variável definida ainda!';

// Conexão usando a DB_EXTERNA_DATABASE_URL configurada no .env ou no Render
const pool = new Pool({
  connectionString: process.env.DB_EXTERNA_DATABASE_URL,
  ssl: process.env.DB_EXTERNA_DATABASE_URL ? { rejectUnauthorized: false } : false,
});

app.get('/', async (req, res) => {
  try {
    // Realiza query no banco de dados
    const resultado = await pool.query('SELECT * FROM public.mensagens LIMIT 10;');

    // Só envia o HTML de sucesso se a consulta funcionar
    res.send(`
      <h1>Hello World - Chave de Ouro!</h1>
      <p><strong>Valor de VARIAVEL_EXEMPLO:</strong> ${variavelExemplo}</p>
      <hr>
      <p><small>Dica para devs: configure no arquivo <code>.env</code> na aba <strong>Environment</strong> do Render.</small></p>
      <p><small>16/12/2026 22:52 : Teste para confirmar que um commit na main realiza auto-deploy na plataforma Render</small></p>
      <hr>
      <h2>Teste conexão com o PostgreSQL</h2>
      <p>✅ Conexão funcionando! (${resultado.rowCount} registros retornados)</p>
      <pre>${JSON.stringify(resultado.rows, null, 2)}</pre>
    `);
  } catch (erro) {
    console.error('Erro de conexão com o banco:', erro);
    res.status(500).send(`
      <h2>❌ Falha ao conectar no PostgreSQL</h2>
      <p><strong>Motivo:</strong> ${erro.message}</p>
    `);
  }
});


app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});





