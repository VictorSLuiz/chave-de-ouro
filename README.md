# Chave de Ouro

Aplicação web em **Node.js** desenvolvida a partir dos wireframes em Excalidraw ([`docs/02-app-wireframes`](docs/02-app-wireframes)), permitindo criptografar textos com senha combinada, compartilhar um link único e descriptografar apenas com a senha correta.

## Telas e Rotas

1. **Home (`/`)**: Lista os textos cifrados armazenados (`ID` + prévia em hexadecimal) e exibe o botão `novo texto`.
2. **Sobre (`/sobre`)**: Explica o passo a passo para criptografar e descriptografar.
3. **Novo Texto (`/novo`)**: Formulário com `Texto legível:` e `Senha:` para cifrar a mensagem.
4. **Texto Cifrado (`/:id`)**: Exibe o `ID`, o texto cifrado completo e os botões `descriptografar` e `compartilhar link`.
5. **Informar Senha (`/:id/senha`)**: Solicita a senha combinada para liberar o conteúdo.
6. **Texto Revelado (`/:id/texto`)**: Exibe o texto original descriptografado (protegido por token temporário em memória/cookie `HttpOnly`) e o botão `compartilhar texto`.

## Segurança

- Criptografia autenticada **AES-256-GCM** usando módulos nativos do Node.js (`node:crypto`).
- Derivação de chave via **scrypt** com `salt` aleatório de 16 bytes e `iv` único de 12 bytes por mensagem.
- Senhas e textos legíveis **nunca** são persistidos em disco (`data/messages.json` armazena apenas `id`, `ciphertext`, `salt`, `iv`, `authTag` e `createdAt`).
- Sem dependências externas (zero `node_modules`).

## Como executar

Requisito: **Node.js >= 18**

```bash
# Iniciar servidor (padrão: http://localhost:3000)
npm start
# ou
node server.js

# Executar testes automatizados
npm test
# ou
node --test
```

Variáveis de ambiente opcionais:
- `PORT`: porta HTTP (padrão `3000`)
- `HOST`: endereço de bind (padrão `0.0.0.0`)

## Arquitetura (MVC)

```
src/
  models/       crypto.js, storage.js, messages.js (regras), revealTokens.js
  views/        views.js (templates HTML)
  controllers/  pagesController.js (telas), apiController.js (/api/*)
  http/         helpers.js (body, cookies, respostas)
  app.js        tabela de rotas [método, regex, handler]
```
