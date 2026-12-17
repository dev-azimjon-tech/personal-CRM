(function () {
  const NOTE_CATEGORIES = ['Programming', 'Education', 'Ideas', 'Research', 'Personal', 'Business', 'Other'];

  const state = {
    category: 'All',
    tag: 'All',
    pinnedOnly: false,
    search: '',
    selectedNoteId: null,
    editorMode: 'edit' // 'edit' | 'preview'
  };

  function openNewNoteModal(onCreated = null) {
    const { esc } = window.Utils;
    window.Modal.open({
      title: 'New Note',
      wide: true,
      contentHtml: `
        <form class="form-grid">
          <div class="form-group full">
            <label class="form-label">Title *</label>
            <input id="nm-title" class="input" type="text" placeholder="Note title..." />
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="nm-cat" class="select">
              ${NOTE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Tags (comma-separated)</label>
            <input id="nm-tags" class="input" type="text" placeholder="architecture, sqlite, ideas" />
          </div>
          <div class="form-group full">
            <label class="form-label">Useful URL (optional)</label>
            <input id="nm-url" class="input" type="url" placeholder="https://..." />
          </div>
          <div class="form-group full">
            <label class="form-label">Content (Markdown supported)</label>
            <textarea id="nm-content" class="textarea" rows="8" placeholder="# Heading&#10;&#10;Write your notes here..."></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="nm-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="nm-save">Create Note</button>
      `,
      onMount: (el) => {
        el.querySelector('#nm-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#nm-title').focus();
        el.querySelector('#nm-save').addEventListener('click', async () => {
          const title = el.querySelector('#nm-title').value.trim();
          if (!title) return window.showToast('Note title is required.', 'error');
          try {
            const created = await window.API.createNote({
              title,
              category: el.querySelector('#nm-cat').value,
              tags: el.querySelector('#nm-tags').value,
              url: el.querySelector('#nm-url').value,
              content: el.querySelector('#nm-content').value
            });
            state.selectedNoteId = created.id;
            window.Modal.close();
            window.showToast('Note created.', 'success');
            if (typeof onCreated === 'function') onCreated(created);
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  async function renderNotesPage(container) {
    const [notes, allTags] = await Promise.all([
      window.API.getNotes({
        category: state.category,
        tag: state.tag,
        pinnedOnly: state.pinnedOnly,
        search: state.search
      }),
      window.API.getAllTags()
    ]);

    if (notes.length > 0 && !notes.some((n) => n.id === state.selectedNoteId)) {
      state.selectedNoteId = notes[0].id;
    } else if (notes.length === 0) {
      state.selectedNoteId = null;
    }

    const activeNote = notes.find((n) => n.id === state.selectedNoteId) || null;
    const { esc, formatDate, renderMarkdown } = window.Utils;

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="toolbar-group" style="flex:1;">
            <input id="notes-search" class="input" style="min-width:200px;max-width:280px;flex:1;" type="search" placeholder="Search notes & URLs..." value="${esc(state.search)}" />
            <select id="notes-cat" class="select">
              <option value="All">All Categories</option>
              ${NOTE_CATEGORIES.map((c) => `<option value="${c}" ${state.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <select id="notes-tag" class="select">
              <option value="All">All Tags</option>
              ${allTags.map((t) => `<option value="${esc(t.name)}" ${state.tag === t.name ? 'selected' : ''}>#${esc(t.name)} (${t.note_count})</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm ${state.pinnedOnly ? 'btn-primary' : ''}" id="notes-pinned-toggle">Pinned</button>
          </div>
          <button type="button" class="btn btn-primary" id="notes-new-btn">+ New Note</button>
        </div>

        ${notes.length === 0
          ? `<div class="empty-state">
              <p class="empty-state-title">No notes found</p>
              <p class="empty-state-desc">Capture ideas, research, code snippets, and useful links offline.</p>
              <button type="button" class="btn btn-primary btn-sm" id="notes-empty-add">+ Create Note</button>
            </div>`
          : `<div class="notes-layout">
              <div class="notes-list-pane">
                ${notes.map((n) => `
                  <button type="button" class="note-list-item ${n.id === state.selectedNoteId ? 'active' : ''}" data-select-note="${n.id}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span class="fw-600 text-truncate" style="font-size:13.5px;">${n.pinned ? '📌 ' : ''}${esc(n.title)}</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                      <span>${esc(n.category)}</span>
                      <span>${formatDate(n.updated_at)}</span>
                    </div>
                    ${n.tags.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${n.tags.slice(0, 3).map((tg) => `<span class="badge">#${esc(tg)}</span>`).join('')}</div>` : ''}
                  </button>
                `).join('')}
              </div>

              <div class="card" style="display:flex;flex-direction:column;gap:12px;">
                ${activeNote ? `
                  <div class="toolbar">
                    <div class="segmented">
                      <button type="button" class="segmented-btn ${state.editorMode === 'edit' ? 'active' : ''}" data-nmode="edit">Edit</button>
                      <button type="button" class="segmented-btn ${state.editorMode === 'preview' ? 'active' : ''}" data-nmode="preview">Markdown Preview</button>
                    </div>
                    <div class="toolbar-group">
                      <button type="button" class="btn btn-sm" id="note-pin-btn">${activeNote.pinned ? 'Unpin' : 'Pin Note'}</button>
                      <button type="button" class="btn btn-primary btn-sm" id="note-save-btn">Save</button>
                      <button type="button" class="btn btn-danger btn-sm" id="note-del-btn">Delete</button>
                    </div>
                  </div>

                  <div class="form-grid">
                    <div class="form-group full">
                      <input id="ne-title" class="input" style="font-size:16px;font-weight:650;height:38px;" type="text" value="${esc(activeNote.title)}" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Category</label>
                      <select id="ne-cat" class="select">
                        ${NOTE_CATEGORIES.map((c) => `<option value="${c}" ${activeNote.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Tags (comma-separated)</label>
                      <input id="ne-tags" class="input" type="text" value="${esc(activeNote.tags.join(', '))}" placeholder="tag1, tag2" />
                    </div>
                    <div class="form-group full">
                      <label class="form-label">Saved URL</label>
                      <div style="display:flex;gap:8px;">
                        <input id="ne-url" class="input" style="flex:1;" type="url" value="${esc(activeNote.url)}" placeholder="https://..." />
                        ${activeNote.url ? `<button type="button" class="btn btn-sm" id="ne-open-url">Open ↗</button>` : ''}
                      </div>
                    </div>
                  </div>

                  ${state.editorMode === 'edit'
                    ? `<textarea id="ne-content" class="textarea" style="flex:1;min-height:280px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;" placeholder="Write Markdown notes...">${esc(activeNote.content)}</textarea>`
                    : `<div class="markdown-preview" style="flex:1;min-height:280px;">${renderMarkdown(activeNote.content)}</div>`}

                  <div class="text-muted" style="font-size:11.5px;display:flex;justify-content:space-between;">
                    <span>Created: ${formatDate(activeNote.created_at)}</span>
                    <span>Last modified: ${formatDate(activeNote.updated_at)}</span>
                  </div>
                ` : ''}
              </div>
            </div>`}
      </div>
    `;

    container.querySelector('#notes-search').addEventListener('input', window.Utils.debounce((e) => {
      state.search = e.target.value;
      renderNotesPage(container);
    }, 180));
    container.querySelector('#notes-cat').addEventListener('change', (e) => { state.category = e.target.value; renderNotesPage(container); });
    container.querySelector('#notes-tag').addEventListener('change', (e) => { state.tag = e.target.value; renderNotesPage(container); });
    container.querySelector('#notes-pinned-toggle').addEventListener('click', () => { state.pinnedOnly = !state.pinnedOnly; renderNotesPage(container); });

    container.querySelector('#notes-new-btn').addEventListener('click', () => openNewNoteModal());
    const emptyAdd = container.querySelector('#notes-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openNewNoteModal());

    container.querySelectorAll('[data-select-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNoteId = Number(btn.dataset.selectNote);
        renderNotesPage(container);
      });
    });

    if (activeNote) {
      const saveCurrent = async (silent = false) => {
        const title = container.querySelector('#ne-title').value.trim();
        if (!title) {
          if (!silent) window.showToast('Title cannot be empty.', 'error');
          return;
        }
        const contentEl = container.querySelector('#ne-content');
        const payload = {
          title,
          category: container.querySelector('#ne-cat').value,
          tags: container.querySelector('#ne-tags').value,
          url: container.querySelector('#ne-url').value,
          content: contentEl ? contentEl.value : activeNote.content
        };
        await window.API.updateNote(activeNote.id, payload);
        if (!silent) {
          window.showToast('Note saved.', 'success');
          renderNotesPage(container);
        }
      };

      container.querySelectorAll('[data-nmode]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (state.editorMode === 'edit') await saveCurrent(true);
          state.editorMode = btn.dataset.nmode;
          renderNotesPage(container);
        });
      });

      container.querySelector('#note-save-btn').addEventListener('click', () => saveCurrent(false));
      container.querySelector('#note-pin-btn').addEventListener('click', async () => {
        await window.API.toggleNotePin(activeNote.id);
        renderNotesPage(container);
      });
      container.querySelector('#note-del-btn').addEventListener('click', async () => {
        const ok = await window.Modal.confirm({ title: 'Delete Note', message: `Delete "${activeNote.title}"?` });
        if (!ok) return;
        await window.API.deleteNote(activeNote.id);
        state.selectedNoteId = null;
        window.showToast('Note deleted.', 'info');
        renderNotesPage(container);
      });

      const openUrlBtn = container.querySelector('#ne-open-url');
      if (openUrlBtn) {
        openUrlBtn.addEventListener('click', () => {
          const u = container.querySelector('#ne-url').value.trim();
          if (u) window.API.openExternal(u).catch((err) => window.showToast(err.message, 'error'));
        });
      }
    }
  }

  window.NotesModule = {
    render: renderNotesPage,
    openNewModal: openNewNoteModal,
    openNote: (id) => {
      state.selectedNoteId = id;
      window.Router.navigate('notes');
    }
  };
})();
