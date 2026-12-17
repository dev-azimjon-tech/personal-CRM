(function () {
  const backdrop = document.getElementById('search-palette-backdrop');
  const palette = document.getElementById('search-palette');
  let flatResults = [];
  let selectedIndex = 0;

  function closeSearch() {
    backdrop.classList.add('hidden');
    palette.innerHTML = '';
    flatResults = [];
  }

  function navigateToResult(item) {
    closeSearch();
    if (item.type === 'task') {
      window.TasksModule.setView('all');
      window.Router.navigate('tasks');
      setTimeout(() => window.TasksModule.openModal(item.id), 60);
    } else if (item.type === 'goal') {
      window.GoalsModule.openDetail(item.id);
    } else if (item.type === 'project') {
      window.ProjectsModule.openDetail(item.id);
    } else if (item.type === 'note') {
      window.NotesModule.openNote(item.id);
    } else if (item.type === 'resource' || item.type === 'skill') {
      window.Router.navigate('learning');
    }
  }

  function renderResults(grouped, query) {
    const resultsEl = palette.querySelector('#sp-results');
    const { esc, statusBadge } = window.Utils;

    flatResults = [];
    const groups = [
      { key: 'tasks', label: 'Tasks', type: 'task', titleKey: 'title', meta: (x) => `${x.priority} · ${x.status}` },
      { key: 'goals', label: 'Goals', type: 'goal', titleKey: 'title', meta: (x) => `${x.progress}% · ${x.status}` },
      { key: 'projects', label: 'Projects', type: 'project', titleKey: 'title', meta: (x) => `${x.progress}% · ${x.status}` },
      { key: 'notes', label: 'Notes', type: 'note', titleKey: 'title', meta: (x) => x.category },
      { key: 'resources', label: 'Learning Resources', type: 'resource', titleKey: 'title', meta: (x) => `${x.provider || 'Resource'} · ${x.status}` },
      { key: 'skills', label: 'Skills', type: 'skill', titleKey: 'name', meta: (x) => `${x.category} · ${x.proficiency}` }
    ];

    let html = '';
    for (const g of groups) {
      const items = grouped[g.key] || [];
      if (items.length === 0) continue;
      html += `<div class="search-group-label">${g.label}</div>`;
      for (const item of items) {
        const idx = flatResults.length;
        flatResults.push({ type: g.type, id: item.id });
        html += `
          <button type="button" class="search-result-item ${idx === selectedIndex ? 'selected' : ''}" data-sr-idx="${idx}">
            <div style="min-width:0;">
              <div class="fw-600 text-truncate">${esc(item[g.titleKey])}</div>
              <div class="text-muted" style="font-size:12px;">${esc(g.meta(item))}</div>
            </div>
            ${item.status ? statusBadge(item.status) : '<span class="badge">Open</span>'}
          </button>
        `;
      }
    }

    if (!html) {
      html = query.trim()
        ? '<div class="text-muted" style="padding:28px;text-align:center;">No matching records found.</div>'
        : '<div class="text-muted" style="padding:28px;text-align:center;">Type to search across tasks, goals, projects, notes, skills, and courses…</div>';
    }

    resultsEl.innerHTML = html;
    resultsEl.querySelectorAll('[data-sr-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = flatResults[Number(btn.dataset.srIdx)];
        if (item) navigateToResult(item);
      });
    });
  }

  function openSearch() {
    palette.innerHTML = `
      <div class="search-palette-input-row">
        <svg class="icon-md text-muted" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="9" cy="9" r="6"></circle>
          <path d="M13.5 13.5L17 17" stroke-linecap="round"></path>
        </svg>
        <input id="sp-input" class="search-palette-input" type="text" placeholder="Search tasks, goals, projects, notes, skills..." />
        <button type="button" class="btn btn-xs" id="sp-esc">ESC</button>
      </div>
      <div id="sp-results" class="search-palette-results">
        <div class="text-muted" style="padding:28px;text-align:center;">Type to search across tasks, goals, projects, notes, skills, and courses…</div>
      </div>
    `;

    backdrop.classList.remove('hidden');
    const input = palette.querySelector('#sp-input');
    input.focus();
    palette.querySelector('#sp-esc').addEventListener('click', closeSearch);

    const runSearch = window.Utils.debounce(async () => {
      const q = input.value;
      selectedIndex = 0;
      const grouped = await window.API.globalSearch(q);
      renderResults(grouped, q);
    }, 120);

    input.addEventListener('input', runSearch);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSearch();
      } else if (e.key === 'ArrowDown' && flatResults.length > 0) {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % flatResults.length;
        palette.querySelectorAll('.search-result-item').forEach((el, i) => el.classList.toggle('selected', i === selectedIndex));
      } else if (e.key === 'ArrowUp' && flatResults.length > 0) {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + flatResults.length) % flatResults.length;
        palette.querySelectorAll('.search-result-item').forEach((el, i) => el.classList.toggle('selected', i === selectedIndex));
      } else if (e.key === 'Enter' && flatResults[selectedIndex]) {
        e.preventDefault();
        navigateToResult(flatResults[selectedIndex]);
      }
    });
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSearch();
  });

  window.GlobalSearch = {
    open: openSearch,
    close: closeSearch
  };
})();
