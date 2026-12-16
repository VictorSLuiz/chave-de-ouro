'use strict';

/**
 * Escapes HTML special characters to prevent XSS when rendering user content.
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders the shared mobile-first wireframe shell.
 * @param {{ title: string, activeNav: 'home' | 'novo' | 'sobre' | '', body: string }} options
 * @returns {string}
 */
function renderLayout({ title, activeNav, body }) {
  const navClass = (name) => (activeNav === name ? 'nav-link active' : 'nav-link');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} — Chave de Ouro</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div class="page-wrapper">
    <div class="phone-frame">
      <header class="app-header">
        <a href="/" class="brand" aria-label="Chave de Ouro - Página inicial">
          <svg class="brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="7.5" cy="15.5" r="4.5"></circle>
            <path d="m21 2-9.6 9.6"></path>
            <path d="m15.5 7.5 3 3L22 7l-3-3"></path>
          </svg>
          <span>Chave de Ouro</span>
        </a>
        <nav class="nav-pill" aria-label="Navegação principal">
          <a href="/" class="${navClass('home')}">Home</a>
          <span class="nav-sep" aria-hidden="true">|</span>
          <a href="/novo" class="${navClass('novo')}">Novo</a>
          <span class="nav-sep" aria-hidden="true">|</span>
          <a href="/sobre" class="${navClass('sobre')}">Sobre</a>
        </nav>
      </header>
      <main class="main-content">
        ${body}
      </main>
    </div>
  </div>
  <script src="/app.js"></script>
</body>
</html>`;
}

/**
 * Tela 1: Home - lista de textos cifrados e botão "novo texto".
 * @param {Array<{ id: string, ciphertext: string }>} messages
 * @returns {string}
 */
function renderHome(messages) {
  let listHtml;
  if (messages.length === 0) {
    listHtml = `
      <div class="empty-state">
        <p><strong>Nenhum texto cifrado ainda.</strong></p>
        <p>Clique em <em>novo texto</em> abaixo para criar sua primeira mensagem protegida por senha.</p>
      </div>`;
  } else {
    const cards = messages
      .map((msg) => {
        const preview =
          msg.ciphertext.length > 22
            ? `${msg.ciphertext.slice(0, 22)}...`
            : msg.ciphertext;
        return `
          <a class="message-card" href="/${escapeHtml(msg.id)}" aria-label="Abrir texto cifrado ${escapeHtml(msg.id)}">
            <div class="message-card-top">
              <span class="message-id">ID: ${escapeHtml(msg.id)}</span>
              <span class="message-dots" aria-hidden="true">...</span>
            </div>
            <p class="cipher-preview">${escapeHtml(preview)}</p>
          </a>`;
      })
      .join('');
    listHtml = `<div class="card-list">${cards}</div>`;
  }

  return renderLayout({
    title: 'Home',
    activeNav: 'home',
    body: `
      ${listHtml}
      <div class="actions-stack">
        <a href="/novo" class="btn btn-neutral">novo texto</a>
      </div>
    `,
  });
}

/**
 * Tela 2: Sobre / Como funciona.
 * @returns {string}
 */
function renderAbout() {
  return renderLayout({
    title: 'Sobre',
    activeNav: 'sobre',
    body: `
      <h1 class="screen-title">Sobre / Como funciona</h1>
      <div class="panel-box">
        <div>
          <h2 class="about-section-title">- PARA CRIPTOGRAFAR</h2>
          <ul class="about-list">
            <li>Combine uma senha com seus amigos</li>
            <li>Clique em novo e digite um texto legível e uma senha</li>
            <li>Clique em criptografar</li>
            <li>Compartilhe o link com seus amigos</li>
          </ul>
        </div>
        <div>
          <h2 class="about-section-title">- PARA DESCRIPTOGRAFAR</h2>
          <ul class="about-list">
            <li>Acesse o link</li>
            <li>Digite a senha combinada</li>
            <li>Veja o conteúdo legível</li>
          </ul>
        </div>
        <div class="security-badge">
          Protegido com <strong>AES-256-GCM</strong> e derivação de chave <strong>scrypt</strong>. A senha nunca é armazenada no servidor.
        </div>
      </div>
    `,
  });
}

/**
 * Tela 3: Novo texto legível e senha para criptografar.
 * @param {{ error?: string, texto?: string }} [state]
 * @returns {string}
 */
function renderNewForm(state = {}) {
  const errorBanner = state.error
    ? `<div class="alert alert-error" role="alert">${escapeHtml(state.error)}</div>`
    : '';
  const textoValue = state.texto ? escapeHtml(state.texto) : '';

  return renderLayout({
    title: 'Novo texto',
    activeNav: 'novo',
    body: `
      ${errorBanner}
      <form method="POST" action="/novo" class="main-content" novalidate>
        <div class="field-group">
          <label for="texto-input" class="field-label">Texto legível:</label>
          <textarea
            id="texto-input"
            name="texto"
            class="textarea-input"
            placeholder="Exemplo de frase"
            required
          >${textoValue}</textarea>
        </div>

        <div class="field-group">
          <label for="senha-novo-input" class="field-label">Senha:</label>
          <div class="password-wrap">
            <input
              id="senha-novo-input"
              name="senha"
              type="password"
              class="text-input"
              placeholder="natal123"
              autocomplete="new-password"
              required
            >
            <button
              type="button"
              class="toggle-password-btn"
              data-toggle-password="senha-novo-input"
            >Mostrar</button>
          </div>
        </div>

        <div class="actions-stack">
          <button type="submit" class="btn btn-green">criptografar</button>
        </div>
      </form>
    `,
  });
}

/**
 * Tela 4: Exibe texto cifrado + botões "descriptografar" e "compartilhar link".
 * @param {{ id: string, ciphertext: string }} message
 * @returns {string}
 */
function renderCipherView(message) {
  const safeId = escapeHtml(message.id);
  return renderLayout({
    title: `Texto cifrado (${safeId})`,
    activeNav: '',
    body: `
      <h1 class="screen-title">Texto cifrado:</h1>
      <div class="panel-box">
        <span class="message-id">ID: ${safeId}</span>
        <p class="cipher-full">${escapeHtml(message.ciphertext)}</p>
      </div>
      <div class="actions-stack">
        <a href="/${safeId}/senha" class="btn btn-green">descriptografar</a>
        <button type="button" class="btn btn-blue" data-share-link="/${safeId}">
          compartilhar link
        </button>
      </div>
    `,
  });
}

/**
 * Tela 5: Informa senha para descriptografar.
 * @param {{ id: string, error?: string }} options
 * @returns {string}
 */
function renderPasswordPrompt({ id, error }) {
  const safeId = escapeHtml(id);
  const errorBanner = error
    ? `<div class="alert alert-error" role="alert">${escapeHtml(error)}</div>`
    : '';

  return renderLayout({
    title: `Descriptografar (${safeId})`,
    activeNav: '',
    body: `
      ${errorBanner}
      <form method="POST" action="/${safeId}/senha" class="panel-box" novalidate>
        <div class="field-group">
          <label for="senha-decrypt-input" class="field-label">Senha:</label>
          <div class="password-wrap">
            <input
              id="senha-decrypt-input"
              name="senha"
              type="password"
              class="text-input"
              placeholder="natal123"
              autocomplete="current-password"
              autofocus
              required
            >
            <button
              type="button"
              class="toggle-password-btn"
              data-toggle-password="senha-decrypt-input"
            >Mostrar</button>
          </div>
        </div>
        <button type="submit" class="btn btn-green">descriptografar</button>
      </form>
      <a href="/${safeId}" class="subtle-link">Voltar ao texto cifrado</a>
    `,
  });
}

/**
 * Tela 6: Exibe texto legível revelado + botão "compartilhar texto".
 * @param {{ id: string, plaintext: string }} options
 * @returns {string}
 */
function renderRevealedText({ id, plaintext }) {
  const safeId = escapeHtml(id);
  return renderLayout({
    title: `Texto revelado (${safeId})`,
    activeNav: '',
    body: `
      <h1 class="screen-title">Texto revelado:</h1>
      <div class="panel-box">
        <span class="message-id">ID: ${safeId}</span>
        <p id="revealed-plaintext" class="plain-full">${escapeHtml(plaintext)}</p>
      </div>
      <div class="actions-stack">
        <button type="button" class="btn btn-blue" data-share-text>
          compartilhar texto
        </button>
        <a href="/${safeId}" class="subtle-link">Voltar ao texto cifrado</a>
      </div>
    `,
  });
}

/**
 * Tela 404 para IDs inexistentes ou rotas não encontradas.
 * @param {string} [message]
 * @returns {string}
 */
function renderNotFound(message = 'Texto cifrado não encontrado.') {
  return renderLayout({
    title: 'Não encontrado',
    activeNav: '',
    body: `
      <div class="panel-box">
        <h1 class="screen-title">404 — Não encontrado</h1>
        <p>${escapeHtml(message)}</p>
      </div>
      <div class="actions-stack">
        <a href="/" class="btn btn-neutral">Voltar para Home</a>
      </div>
    `,
  });
}

module.exports = {
  renderHome,
  renderAbout,
  renderNewForm,
  renderCipherView,
  renderPasswordPrompt,
  renderRevealedText,
  renderNotFound,
};
