(function () {
  const backdrop = document.getElementById('modal-backdrop');
  const container = document.getElementById('modal-container');

  function openModal({ title, contentHtml, footerHtml = '', wide = false, onMount }) {
    container.className = wide ? 'modal-container wide' : 'modal-container';
    container.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title">${window.Utils.esc(title)}</h2>
        <button type="button" class="icon-btn-plain" id="modal-close-x" aria-label="Close">
          <svg class="icon-md" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M5 5l10 10M15 5L5 15" stroke-linecap="round"></path>
          </svg>
        </button>
      </div>
      <div class="modal-body">${contentHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    `;

    backdrop.classList.remove('hidden');
    document.getElementById('modal-close-x').addEventListener('click', closeModal);

    if (typeof onMount === 'function') {
      onMount(container);
    }
  }

  function closeModal() {
    backdrop.classList.add('hidden');
    container.innerHTML = '';
  }

  function confirmDialog({ title, message, confirmText = 'Delete', danger = true }) {
    return new Promise((resolve) => {
      openModal({
        title,
        contentHtml: `<p style="margin:0;color:var(--text-secondary)">${window.Utils.esc(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn" id="confirm-cancel">Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok">${window.Utils.esc(confirmText)}</button>
        `,
        onMount: (el) => {
          el.querySelector('#confirm-cancel').addEventListener('click', () => {
            closeModal();
            resolve(false);
          });
          el.querySelector('#confirm-ok').addEventListener('click', () => {
            closeModal();
            resolve(true);
          });
        }
      });
    });
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  window.Modal = {
    open: openModal,
    close: closeModal,
    confirm: confirmDialog
  };
})();
