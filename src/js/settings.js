(function () {
  async function renderSettingsPage(container) {
    const [settings, dbInfo, appInfo] = await Promise.all([
      window.API.getSettings(),
      window.API.getDbInfo(),
      window.API.getAppInfo()
    ]);

    const { esc, formatBytes, formatDate } = window.Utils;

    container.innerHTML = `
      <div class="page-container">
        <div class="grid-2">
          <!-- Appearance & Preferences -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Appearance & Preferences</h3>
                <div class="card-subtitle">Customize theme, formatting, and startup behavior</div>
              </div>
            </div>

            <div class="form-grid">
              <div class="form-group full">
                <label class="form-label">Theme</label>
                <div class="segmented" style="width:fit-content;">
                  <button type="button" class="segmented-btn ${settings.theme === 'light' ? 'active' : ''}" data-set-theme="light">☀ Light</button>
                  <button type="button" class="segmented-btn ${settings.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">☾ Dark</button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="pref-date">Date Format</label>
                <select id="pref-date" class="select">
                  ${['MMM D, YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY'].map((f) => `
                    <option value="${f}" ${settings.dateFormat === f ? 'selected' : ''}>${f}</option>
                  `).join('')}
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="pref-currency">Currency</label>
                <select id="pref-currency" class="select">
                  ${['USD', 'EUR', 'GBP', 'CAD', 'UZS', 'JPY'].map((c) => `
                    <option value="${c}" ${settings.currency === c ? 'selected' : ''}>${c}</option>
                  `).join('')}
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="pref-week">Week Starts On</label>
                <select id="pref-week" class="select">
                  <option value="monday" ${settings.weekStartDay === 'monday' ? 'selected' : ''}>Monday</option>
                  <option value="sunday" ${settings.weekStartDay === 'sunday' ? 'selected' : ''}>Sunday</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="pref-home">Default Startup View</label>
                <select id="pref-home" class="select">
                  ${[
                    { id: 'dashboard', label: 'Dashboard' },
                    { id: 'tasks', label: 'Tasks' },
                    { id: 'goals', label: 'Goals' },
                    { id: 'projects', label: 'Projects' },
                    { id: 'habits', label: 'Habits & Journal' }
                  ].map((v) => `<option value="${v.id}" ${settings.defaultView === v.id ? 'selected' : ''}>${v.label}</option>`).join('')}
                </select>
              </div>
            </div>

            <div style="margin-top:16px;display:flex;justify-content:flex-end;">
              <button type="button" class="btn btn-primary" id="pref-save">Save Preferences</button>
            </div>
          </div>

          <!-- Data Management & Backup -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Database & Backup</h3>
                <div class="card-subtitle">Offline SQLite storage & portable backups</div>
              </div>
              <span class="badge badge-success">Healthy</span>
            </div>

            <div class="form-group mb-2">
              <label class="form-label">Database Location</label>
              <div style="display:flex;gap:8px;align-items:center;">
                <input class="input selectable" style="flex:1;font-family:ui-monospace,monospace;font-size:12px;" type="text" readonly value="${esc(dbInfo.path)}" />
                <button type="button" class="btn btn-sm" id="data-reveal-db">Reveal</button>
              </div>
              <div class="form-hint">Size: ${formatBytes(dbInfo.sizeBytes)} · Last backup: ${dbInfo.lastBackupAt ? formatDate(dbInfo.lastBackupAt) : 'Never'} · Version ${esc(appInfo.version)}</div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px;">
              <button type="button" class="btn" id="data-create-backup">Create SQLite Backup…</button>
              <button type="button" class="btn" id="data-restore-backup">Restore SQLite Backup…</button>
              <button type="button" class="btn" id="data-export-json">Export JSON…</button>
              <button type="button" class="btn" id="data-import-json">Import JSON…</button>
            </div>
          </div>
        </div>

        <!-- Keyboard Shortcuts Reference -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">macOS Keyboard Shortcuts</h3>
          </div>
          <div class="grid-4" style="font-size:13px;">
            <div><strong>⌘N</strong> — New Task</div>
            <div><strong>⌘K</strong> — Global Search</div>
            <div><strong>⌘1 – ⌘8</strong> — Switch Sections</div>
            <div><strong>⌘,</strong> — Settings</div>
            <div><strong>⌘⇧D</strong> — Toggle Dark Mode</div>
          </div>
        </div>

        <!-- Danger Zone -->
        <div class="card" style="border-color:var(--danger-soft);">
          <div class="card-header">
            <div>
              <h3 class="card-title text-danger">Danger Zone</h3>
              <div class="card-subtitle">Irreversible destructive actions</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <div class="fw-600">Reset Application Data</div>
              <div class="text-muted" style="font-size:12.5px;">Permanently delete all goals, tasks, projects, notes, finance records, habits, and journal entries.</div>
            </div>
            <button type="button" class="btn btn-danger" id="data-reset-all">Reset All Data</button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-set-theme]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.App.setTheme(btn.dataset.setTheme);
        renderSettingsPage(container);
      });
    });

    container.querySelector('#pref-save').addEventListener('click', async () => {
      const updates = {
        dateFormat: container.querySelector('#pref-date').value,
        currency: container.querySelector('#pref-currency').value,
        weekStartDay: container.querySelector('#pref-week').value,
        defaultView: container.querySelector('#pref-home').value
      };
      const next = await window.API.updateSettings(updates);
      window.APP_STATE.settings = next;
      window.showToast('Preferences saved.', 'success');
      window.App.refreshSidebarBadges();
    });

    container.querySelector('#data-reveal-db').addEventListener('click', () => window.API.revealDb());

    container.querySelector('#data-create-backup').addEventListener('click', async () => {
      try {
        const res = await window.API.createBackup();
        if (!res.canceled) {
          window.showToast('Database backup created.', 'success');
          window.App.refreshSidebarBadges();
          renderSettingsPage(container);
        }
      } catch (err) {
        window.showToast(err.message, 'error');
      }
    });

    container.querySelector('#data-restore-backup').addEventListener('click', async () => {
      try {
        const res = await window.API.restoreBackup();
        if (!res.canceled) {
          window.APP_STATE.settings = res.settings;
          window.App.applyTheme(res.settings.theme);
          window.showToast('Database restored successfully.', 'success');
          window.App.refreshSidebarBadges();
          renderSettingsPage(container);
        }
      } catch (err) {
        window.showToast(err.message, 'error');
      }
    });

    container.querySelector('#data-export-json').addEventListener('click', async () => {
      try {
        const res = await window.API.exportJson();
        if (!res.canceled) {
          window.showToast('JSON export saved.', 'success');
        }
      } catch (err) {
        window.showToast(err.message, 'error');
      }
    });

    container.querySelector('#data-import-json').addEventListener('click', async () => {
      try {
        const res = await window.API.importJson();
        if (!res.canceled) {
          window.APP_STATE.settings = res.settings;
          window.App.applyTheme(res.settings.theme);
          window.showToast('JSON data imported.', 'success');
          window.App.refreshSidebarBadges();
          renderSettingsPage(container);
        }
      } catch (err) {
        window.showToast(err.message, 'error');
      }
    });

    container.querySelector('#data-reset-all').addEventListener('click', () => {
      window.Modal.open({
        title: 'Confirm Data Reset',
        contentHtml: `
          <p style="margin:0 0 12px;color:var(--text-secondary);">
            This will permanently erase every record in your local database. Type <strong>RESET</strong> below to continue.
          </p>
          <input id="reset-confirm-input" class="input" style="width:100%;" type="text" placeholder="Type RESET" />
        `,
        footerHtml: `
          <button type="button" class="btn" id="reset-cancel">Cancel</button>
          <button type="button" class="btn btn-danger" id="reset-confirm-btn">Erase Everything</button>
        `,
        onMount: (el) => {
          el.querySelector('#reset-cancel').addEventListener('click', () => window.Modal.close());
          el.querySelector('#reset-confirm-input').focus();
          el.querySelector('#reset-confirm-btn').addEventListener('click', async () => {
            if (el.querySelector('#reset-confirm-input').value.trim() !== 'RESET') {
              return window.showToast('Please type RESET to confirm.', 'error');
            }
            window.Modal.close();
            const res = await window.API.resetAll();
            if (!res.canceled) {
              window.APP_STATE.settings = res.settings;
              window.App.applyTheme(res.settings.theme);
              window.showToast('All application data has been reset.', 'info');
              window.App.refreshSidebarBadges();
              renderSettingsPage(container);
            }
          });
        }
      });
    });
  }

  window.SettingsModule = { render: renderSettingsPage };
})();
