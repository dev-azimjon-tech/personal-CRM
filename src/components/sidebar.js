(function () {
  const NAV_ITEMS = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="4" rx="1.5"/><rect x="11" y="9" width="6" height="8" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/></svg>'
    },
    {
      id: 'goals',
      label: 'Goals',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3.5"/><circle cx="10" cy="10" r="1" fill="currentColor"/></svg>'
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="13" height="13" rx="2.5"/><path d="M7 10.2l2 2 4-4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6.5A1.5 1.5 0 014.5 5h3.7l1.6 1.8h5.7A1.5 1.5 0 0117 8.3v6.2a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 14.5v-8z"/></svg>'
    },
    {
      id: 'learning',
      label: 'Learning & Skills',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 5.5l7-2.5 7 2.5-7 2.5-7-2.5z"/><path d="M5.5 7.5v5c0 1.4 2 2.5 4.5 2.5s4.5-1.1 4.5-2.5v-5"/></svg>'
    },
    {
      id: 'finance',
      label: 'Finance',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M2.5 8.5h15"/><circle cx="14" cy="12" r="1" fill="currentColor"/></svg>'
    },
    {
      id: 'notes',
      label: 'Knowledge & Notes',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 3.5h7.5L16 7v9.5a1 1 0 01-1 1H5a1 1 0 01-1-1v-12a1 1 0 011-1z"/><path d="M12.5 3.5V7H16M7 10.5h6M7 13.5h4.5" stroke-linecap="round"/></svg>'
    },
    {
      id: 'habits',
      label: 'Habits & Journal',
      icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 10.5c1.5-4 4-6 6-6s4.5 2 6 6c-1.5 4-4 6-6 6s-4.5-2-6-6z"/><circle cx="10" cy="10.5" r="2"/></svg>'
    }
  ];

  function renderSidebar({ activeRoute, pendingTasksCount = 0, dbInfo = null }) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const backupText = dbInfo && dbInfo.lastBackupAt
      ? `Last backup: ${window.Utils.formatDate(dbInfo.lastBackupAt)}`
      : 'Local SQLite active';

    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <div class="brand-mark">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1">
            <path d="M5 10.5l3.2 3.2L15 6.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <div class="brand-name">Personal CRM</div>
          <div class="brand-sub">Life Operating System</div>
        </div>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-label">Workspace</div>
        ${NAV_ITEMS.map((item) => {
          const isActive = activeRoute === item.id;
          const badge = item.id === 'tasks' && pendingTasksCount > 0
            ? `<span class="nav-badge">${pendingTasksCount}</span>`
            : '';
          return `
            <button type="button" class="nav-item ${isActive ? 'active' : ''}" data-route="${item.id}">
              ${item.icon}
              <span class="nav-item-label">${item.label}</span>
              ${badge}
            </button>
          `;
        }).join('')}
      </nav>

      <div class="sidebar-footer">
        <button type="button" class="nav-item ${activeRoute === 'settings' ? 'active' : ''}" data-route="settings">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
            <circle cx="10" cy="10" r="2.7"/>
            <path d="M10 3v1.6M10 15.4V17M3 10h1.6M15.4 10H17M5 5l1.1 1.1M13.9 13.9L15 15M15 5l-1.1 1.1M6.1 13.9L5 15" stroke-linecap="round"/>
          </svg>
          <span class="nav-item-label">Settings</span>
        </button>

        <div class="db-status-card" id="sidebar-db-status" title="Open Database & Backup settings">
          <div class="db-status-row">
            <span class="status-dot"></span>
            <span>SQLite Encrypted-Local</span>
          </div>
          <div class="db-status-sub">${window.Utils.esc(backupText)}</div>
        </div>
      </div>
    `;

    sidebar.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.Router.navigate(btn.dataset.route);
      });
    });

    const dbCard = sidebar.querySelector('#sidebar-db-status');
    if (dbCard) {
      dbCard.addEventListener('click', () => {
        window.Router.navigate('settings');
      });
    }
  }

  window.Sidebar = { render: renderSidebar };
})();
