(function () {
  window.APP_STATE = {
    settings: {
      theme: 'light',
      dateFormat: 'MMM D, YYYY',
      currency: 'USD',
      weekStartDay: 'monday',
      defaultView: 'dashboard'
    }
  };

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.innerHTML = t === 'dark'
        ? '<svg class="icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="3.8"/><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3" stroke-linecap="round"/></svg>'
        : '<svg class="icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M16.2 12.6A6.8 6.8 0 017.4 3.8a7 7 0 108.8 8.8z" stroke-linejoin="round"/></svg>';
    }
  }

  async function setTheme(theme) {
    const next = await window.API.updateSettings({ theme });
    window.APP_STATE.settings = next;
    applyTheme(next.theme);
    if (window.Router.getCurrentRoute() === 'finance') {
      refreshCurrentView();
    }
  }

  function setHeader(title, breadcrumbs = []) {
    const titleEl = document.getElementById('page-title');
    const bcEl = document.getElementById('breadcrumbs');
    if (titleEl) titleEl.textContent = title;
    if (bcEl) {
      if (!breadcrumbs || breadcrumbs.length === 0) {
        bcEl.innerHTML = '';
      } else {
        bcEl.innerHTML = breadcrumbs
          .map((b, idx) => {
            const sep = idx > 0 ? '<span>/</span>' : '';
            if (b.onClick) {
              return `${sep}<span class="breadcrumb-link" data-bc-idx="${idx}">${window.Utils.esc(b.label)}</span>`;
            }
            return `${sep}<span>${window.Utils.esc(b.label)}</span>`;
          })
          .join('');
        bcEl.querySelectorAll('[data-bc-idx]').forEach((el) => {
          el.addEventListener('click', () => {
            const item = breadcrumbs[Number(el.dataset.bcIdx)];
            if (item && item.onClick) item.onClick();
          });
        });
      }
    }
  }

  async function refreshSidebarBadges() {
    try {
      const [tasks, dbInfo] = await Promise.all([
        window.API.getTasks({ view: 'all' }),
        window.API.getDbInfo()
      ]);
      const pending = tasks.filter((t) => t.status !== 'Completed').length;
      window.Sidebar.render({
        activeRoute: window.Router.getCurrentRoute(),
        pendingTasksCount: pending,
        dbInfo
      });
    } catch (_) {
      window.Sidebar.render({ activeRoute: window.Router.getCurrentRoute() });
    }
  }

  function refreshCurrentView() {
    window.Router.navigate(window.Router.getCurrentRoute());
  }

  function bindGlobalEvents() {
    document.getElementById('global-search-trigger').addEventListener('click', () => window.GlobalSearch.open());
    document.getElementById('quick-new-task-btn').addEventListener('click', () => window.TasksModule.openModal());
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      setTheme(cur === 'dark' ? 'light' : 'dark');
    });

    // Keyboard shortcuts fallback in renderer
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        window.GlobalSearch.close();
        window.Modal.close();
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === 'k') {
          e.preventDefault();
          window.GlobalSearch.open();
        } else if (k === 'n') {
          e.preventDefault();
          window.TasksModule.openModal();
        } else if (k === ',') {
          e.preventDefault();
          window.Router.navigate('settings');
        } else if (k === '1') {
          e.preventDefault();
          window.Router.navigate('dashboard');
        } else if (k === '2') {
          e.preventDefault();
          window.Router.navigate('goals');
        } else if (k === '3') {
          e.preventDefault();
          window.Router.navigate('tasks');
        } else if (k === '4') {
          e.preventDefault();
          window.Router.navigate('projects');
        } else if (k === '5') {
          e.preventDefault();
          window.Router.navigate('learning');
        } else if (k === '6') {
          e.preventDefault();
          window.Router.navigate('finance');
        } else if (k === '7') {
          e.preventDefault();
          window.Router.navigate('notes');
        } else if (k === '8') {
          e.preventDefault();
          window.Router.navigate('habits');
        }
      }
    });

    // Native macOS Menu IPC events
    if (window.crmApi && typeof window.crmApi.on === 'function') {
      window.crmApi.on('menu:navigate', (route) => window.Router.navigate(route));
      window.crmApi.on('menu:new-task', () => window.TasksModule.openModal());
      window.crmApi.on('menu:global-search', () => window.GlobalSearch.open());
      window.crmApi.on('menu:toggle-theme', () => {
        const cur = document.documentElement.getAttribute('data-theme');
        setTheme(cur === 'dark' ? 'light' : 'dark');
      });
      window.crmApi.on('menu:create-backup', async () => {
        const res = await window.API.createBackup();
        if (!res.canceled) {
          window.showToast('Database backup created.', 'success');
          refreshSidebarBadges();
        }
      });
      window.crmApi.on('menu:restore-backup', async () => {
        const res = await window.API.restoreBackup();
        if (!res.canceled) {
          window.APP_STATE.settings = res.settings;
          applyTheme(res.settings.theme);
          window.showToast('Database restored.', 'success');
          refreshCurrentView();
        }
      });
      window.crmApi.on('menu:export-json', async () => {
        const res = await window.API.exportJson();
        if (!res.canceled) window.showToast('JSON exported.', 'success');
      });
    }
  }

  async function init() {
    try {
      const settings = await window.API.getSettings();
      window.APP_STATE.settings = settings;
      applyTheme(settings.theme);
      bindGlobalEvents();
      await window.Router.navigate(settings.defaultView || 'dashboard');
    } catch (err) {
      console.error('Initialization error:', err);
      document.getElementById('main-content').innerHTML = `
        <div class="card">
          <h2 class="text-danger">Failed to initialize Personal CRM</h2>
          <p>${window.Utils.esc(err.message)}</p>
        </div>
      `;
    }
  }

  window.App = {
    applyTheme,
    setTheme,
    setHeader,
    refreshSidebarBadges,
    refreshCurrentView
  };

  document.addEventListener('DOMContentLoaded', init);
})();
