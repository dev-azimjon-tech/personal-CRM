const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { app } = require('electron');

const tmpUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-crm-e2e-'));
app.setPath('userData', tmpUserData);

const consoleErrors = [];
let checked = false;

app.on('browser-window-created', (_event, win) => {
  win.webContents.on('console-message', (_e, level, message) => {
    // level 3 = error
    if (level >= 3) {
      consoleErrors.push(message);
    }
  });

  win.webContents.on('did-finish-load', async () => {
    if (checked) return;
    checked = true;

    try {
      // Wait briefly for app.js DOMContentLoaded init
      await new Promise((r) => setTimeout(r, 400));

      const results = await win.webContents.executeJavaScript(`
        (async () => {
          const out = {};
          // 1. Verify initial dashboard loaded
          out.initialTitle = document.getElementById('page-title').textContent;

          // 2. Create real records via window.API (through secure preload IPC)
          const goal = await window.API.createGoal({ title: 'E2E Goal', status: 'In Progress', progress: 50 });
          const proj = await window.API.createProject({ title: 'E2E Project', goal_id: goal.id, status: 'In Progress' });
          const task = await window.API.createTask({ title: 'E2E Task', due_date: window.Utils.todayISO(), project_id: proj.id, goal_id: goal.id, priority: 'High' });
          const skill = await window.API.createSkill({ name: 'E2E Skill', category: 'Programming', progress: 40 });
          await window.API.createResource({ title: 'E2E Course', skill_id: skill.id, status: 'In Progress', progress: 30 });
          await window.API.createStudySession({ session_date: window.Utils.todayISO(), duration_minutes: 45, skill_id: skill.id, description: 'E2E Study' });
          await window.API.createTransaction({ type: 'income', amount: 1500, category: 'Salary', transaction_date: window.Utils.todayISO() });
          await window.API.createTransaction({ type: 'expense', amount: 120, category: 'Food', transaction_date: window.Utils.todayISO() });
          await window.API.createNote({ title: 'E2E Note', category: 'Ideas', content: '# Hello', tags: ['e2e'] });
          await window.API.createHabit({ title: 'E2E Habit', frequency: 'daily', start_date: window.Utils.todayISO() });
          await window.API.upsertJournalEntry({ entry_date: window.Utils.todayISO(), went_well: 'E2E passed' });

          // 3. Navigate through every single route and verify DOM renders cleanly
          const routes = ['dashboard', 'goals', 'tasks', 'projects', 'learning', 'finance', 'notes', 'habits', 'settings'];
          out.renderedRoutes = [];
          for (const r of routes) {
            await window.Router.navigate(r);
            await new Promise((res) => setTimeout(res, 80));
            const title = document.getElementById('page-title').textContent;
            const textLen = document.getElementById('main-content').textContent.trim().length;
            out.renderedRoutes.push({ route: r, title, textLen });
          }

          // 4. Test Dark Mode toggle
          await window.App.setTheme('dark');
          out.themeAfterToggle = document.documentElement.getAttribute('data-theme');

          // 5. Test Global Search palette
          window.GlobalSearch.open();
          const searchInput = document.getElementById('sp-input');
          searchInput.value = 'E2E';
          searchInput.dispatchEvent(new Event('input'));
          await new Promise((res) => setTimeout(res, 250));
          out.searchResultCount = document.querySelectorAll('.search-result-item').length;
          window.GlobalSearch.close();

          // 6. Verify security: nodeIntegration is disabled in renderer
          out.hasRequire = typeof window.require !== 'undefined';
          out.hasProcess = typeof window.process !== 'undefined';

          return out;
        })()
      `);

      assert.strictEqual(results.initialTitle, 'Dashboard');
      assert.strictEqual(results.renderedRoutes.length, 9);
      for (const rr of results.renderedRoutes) {
        assert.ok(rr.textLen > 40, `Route ${rr.route} rendered insufficient content`);
      }
      assert.strictEqual(results.themeAfterToggle, 'dark');
      assert.ok(results.searchResultCount >= 4, `Expected >=4 global search hits, got ${results.searchResultCount}`);
      assert.strictEqual(results.hasRequire, false, 'Renderer must not expose Node require');
      assert.strictEqual(results.hasProcess, false, 'Renderer must not expose Node process');
      assert.strictEqual(consoleErrors.length, 0, `Console errors observed: ${consoleErrors.join('; ')}`);

      console.log('✓ Electron E2E Smoke Test passed across all 9 routes, IPC, dark mode, search, and security checks.');
      app.quit();
    } catch (err) {
      console.error('✗ Electron E2E Smoke Test failed:', err);
      process.exitCode = 1;
      app.quit();
    } finally {
      try {
        fs.rmSync(tmpUserData, { recursive: true, force: true });
      } catch (_) {}
    }
  });
});

require('../main.js');
