(function () {
  'use strict';

  function showToast(message) {
    let toast = document.getElementById('app-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(function () {
      toast.classList.remove('visible');
    }, 2400);
  }

  async function copyText(text, successMessage) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
      return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
    showToast(successMessage);
  }

  document.addEventListener('click', async function (event) {
    const shareLinkBtn = event.target.closest('[data-share-link]');
    if (shareLinkBtn) {
      const targetUrl = window.location.origin + shareLinkBtn.getAttribute('data-share-link');
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Chave de Ouro — Texto cifrado',
            url: targetUrl,
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await copyText(targetUrl, 'Link copiado!');
      } catch {
        showToast('Não foi possível copiar o link.');
      }
      return;
    }

    const shareTextBtn = event.target.closest('[data-share-text]');
    if (shareTextBtn) {
      const sourceEl = document.getElementById('revealed-plaintext');
      const text = sourceEl ? sourceEl.textContent : '';
      if (!text) return;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Chave de Ouro — Texto revelado',
            text: text,
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await copyText(text, 'Texto copiado!');
      } catch {
        showToast('Não foi possível copiar o texto.');
      }
      return;
    }

    const toggleBtn = event.target.closest('[data-toggle-password]');
    if (toggleBtn) {
      const inputId = toggleBtn.getAttribute('data-toggle-password');
      const input = document.getElementById(inputId);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      toggleBtn.textContent = isHidden ? 'Ocultar' : 'Mostrar';
    }
  });
})();
