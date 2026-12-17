(function () {
  const HABIT_CATEGORIES = ['Health', 'Fitness', 'Mindfulness', 'Learning', 'Productivity', 'Finance', 'Other'];

  const state = {
    tab: 'habits', // 'habits' | 'journal'
    journalDate: window.Utils.todayISO(),
    journalSearch: ''
  };

  function openHabitModal(habit = null) {
    const { esc, todayISO } = window.Utils;
    const h = habit || { title: '', description: '', frequency: 'daily', category: 'Health', start_date: todayISO() };

    window.Modal.open({
      title: habit ? 'Edit Habit' : 'New Habit',
      contentHtml: `
        <form class="form-grid">
          <div class="form-group full">
            <label class="form-label">Habit Title *</label>
            <input id="hb-title" class="input" type="text" value="${esc(h.title)}" placeholder="e.g., 30 minutes reading, Morning workout" />
          </div>
          <div class="form-group">
            <label class="form-label">Frequency</label>
            <select id="hb-freq" class="select">
              <option value="daily" ${h.frequency === 'daily' ? 'selected' : ''}>Daily</option>
              <option value="weekly" ${h.frequency === 'weekly' ? 'selected' : ''}>Weekly</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="hb-cat" class="select">
              ${HABIT_CATEGORIES.map((c) => `<option value="${c}" ${h.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Start Date</label>
            <input id="hb-start" class="input" type="date" value="${esc(h.start_date)}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <textarea id="hb-desc" class="textarea" rows="2" placeholder="Why this habit matters or minimum daily target...">${esc(h.description)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="hb-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="hb-save">${habit ? 'Save Changes' : 'Create Habit'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#hb-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#hb-title').focus();
        el.querySelector('#hb-save').addEventListener('click', async () => {
          const title = el.querySelector('#hb-title').value.trim();
          if (!title) return window.showToast('Habit title is required.', 'error');
          const payload = {
            title,
            frequency: el.querySelector('#hb-freq').value,
            category: el.querySelector('#hb-cat').value,
            start_date: el.querySelector('#hb-start').value,
            description: el.querySelector('#hb-desc').value
          };
          if (habit) await window.API.updateHabit(habit.id, payload);
          else await window.API.createHabit(payload);
          window.Modal.close();
          window.showToast(habit ? 'Habit updated.' : 'Habit created.', 'success');
          window.App.refreshCurrentView();
        });
      }
    });
  }

  async function renderHabitsTab(tabEl) {
    const habits = await window.API.getHabits({});
    const { esc, todayISO, addDays } = window.Utils;
    const today = todayISO();

    // Build last 14 days array for calendar-style interactive grid
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(today, -i);
      const dayNum = d.slice(8, 10);
      days.push({ date: d, label: dayNum, isToday: d === today });
    }

    const doneToday = habits.filter((h) => h.completedToday).length;
    const avgWeekly = habits.length ? Math.round(habits.reduce((a, h) => a + h.weeklyConsistency, 0) / habits.length) : 0;
    const avgMonthly = habits.length ? Math.round(habits.reduce((a, h) => a + h.monthlyConsistency, 0) / habits.length) : 0;
    const bestStreak = habits.reduce((m, h) => Math.max(m, h.longestStreak), 0);

    tabEl.innerHTML = `
      <section class="grid-4 mb-2">
        <div class="stat-card">
          <div class="stat-label">Today's Completion</div>
          <div class="stat-value">${doneToday}/${habits.length}</div>
          <div class="stat-meta">Active habits completed today</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Weekly Consistency</div>
          <div class="stat-value">${avgWeekly}%</div>
          <div class="stat-meta">Last 7 days average</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Monthly Consistency</div>
          <div class="stat-value">${avgMonthly}%</div>
          <div class="stat-meta">Last 30 days average</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Best Streak</div>
          <div class="stat-value">${bestStreak}</div>
          <div class="stat-meta">Longest recorded streak</div>
        </div>
      </section>

      ${habits.length === 0
        ? `<div class="empty-state">
            <p class="empty-state-title">No habits tracked yet</p>
            <p class="empty-state-desc">Build daily and weekly routines and track streaks without duplicate records.</p>
            <button type="button" class="btn btn-primary btn-sm" id="hb-empty-add">+ Create Habit</button>
          </div>`
        : `<div style="display:flex;flex-direction:column;gap:12px;">
            ${habits.map((h) => {
              const completedSet = new Set(h.completedDates || []);
              return `
                <div class="card">
                  <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
                    <div style="min-width:220px;flex:1;">
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span style="font-weight:650;font-size:15px;">${esc(h.title)}</span>
                        <span class="badge">${esc(h.frequency)}</span>
                        <span class="badge badge-info">${esc(h.category)}</span>
                      </div>
                      ${h.description ? `<div class="text-muted" style="font-size:12.5px;margin-top:3px;">${esc(h.description)}</div>` : ''}
                      <div class="text-muted" style="font-size:12px;margin-top:6px;display:flex;gap:12px;flex-wrap:wrap;">
                        <span>Current streak: <strong>${h.currentStreak}</strong></span>
                        <span>Longest: <strong>${h.longestStreak}</strong></span>
                        <span>Rate: <strong>${h.completionRate}%</strong></span>
                        <span>Weekly: <strong>${h.weeklyConsistency}%</strong></span>
                        <span>Monthly: <strong>${h.monthlyConsistency}%</strong></span>
                      </div>
                    </div>

                    <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                      <div class="habit-grid-row" title="Click any day (last 14 days) to toggle">
                        ${days.map((d) => {
                          const done = completedSet.has(d.date);
                          return `<button type="button" class="habit-day-cell ${done ? 'done' : ''} ${d.isToday ? 'today' : ''}" data-toggle-habit="${h.id}" data-date="${d.date}" title="${d.date}">${d.label}</button>`;
                        }).join('')}
                      </div>

                      <button type="button" class="btn btn-sm ${h.completedToday ? 'btn-primary' : ''}" data-toggle-habit="${h.id}" data-date="${today}">
                        ${h.completedToday ? '✓ Completed Today' : 'Mark Today'}
                      </button>

                      <button type="button" class="btn btn-xs" data-edit-habit="${h.id}">Edit</button>
                      <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-habit="${h.id}">✕</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>`}
    `;

    const emptyAdd = tabEl.querySelector('#hb-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openHabitModal());

    tabEl.querySelectorAll('[data-toggle-habit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.API.toggleHabit(Number(btn.dataset.toggleHabit), btn.dataset.date);
        renderHabitsTab(tabEl);
      });
    });

    tabEl.querySelectorAll('[data-edit-habit]').forEach((btn) => {
      btn.addEventListener('click', () => openHabitModal(habits.find((x) => x.id === Number(btn.dataset.editHabit))));
    });

    tabEl.querySelectorAll('[data-del-habit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await window.Modal.confirm({ title: 'Delete Habit', message: 'Delete this habit and all its completion history?' });
        if (!ok) return;
        await window.API.deleteHabit(Number(btn.dataset.delHabit));
        renderHabitsTab(tabEl);
      });
    });
  }

  async function renderJournalTab(tabEl) {
    const [entry, entries] = await Promise.all([
      window.API.getJournalByDate(state.journalDate),
      window.API.getJournalEntries({ search: state.journalSearch })
    ]);

    const { esc, formatDate } = window.Utils;
    const cur = entry || {
      entry_date: state.journalDate,
      went_well: '',
      learned: '',
      needs_improvement: '',
      plans_tomorrow: '',
      reflections: ''
    };

    tabEl.innerHTML = `
      <div class="notes-layout">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <input id="jr-search" class="input" type="search" placeholder="Search journal entries..." value="${esc(state.journalSearch)}" />
          <div class="notes-list-pane">
            ${entries.length === 0
              ? '<div class="text-muted" style="font-size:13px;padding:12px;">No saved entries yet.</div>'
              : entries.map((e) => `
                <button type="button" class="note-list-item ${e.entry_date === state.journalDate ? 'active' : ''}" data-jr-date="${e.entry_date}">
                  <div class="fw-600">${formatDate(e.entry_date)}</div>
                  <div class="text-muted text-truncate" style="font-size:12px;margin-top:3px;">${esc(e.went_well || e.learned || e.reflections || 'Journal entry')}</div>
                </button>
              `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div style="display:flex;align-items:center;gap:10px;">
              <h3 class="card-title">Daily Journal</h3>
              <input id="jr-date-picker" class="input" type="date" value="${esc(state.journalDate)}" />
            </div>
            <div class="toolbar-group">
              ${entry ? `<button type="button" class="btn btn-danger btn-sm" id="jr-delete">Delete</button>` : ''}
              <button type="button" class="btn btn-primary btn-sm" id="jr-save">Save Entry</button>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">What went well?</label>
              <textarea id="jr-well" class="textarea" rows="3" placeholder="Wins, progress, moments of gratitude...">${esc(cur.went_well)}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">What did I learn?</label>
              <textarea id="jr-learned" class="textarea" rows="3" placeholder="Insights, skills, lessons...">${esc(cur.learned)}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">What needs improvement?</label>
              <textarea id="jr-improve" class="textarea" rows="3" placeholder="Friction points, habits to adjust...">${esc(cur.needs_improvement)}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">Plans for tomorrow</label>
              <textarea id="jr-tomorrow" class="textarea" rows="3" placeholder="Top 1-3 priorities for tomorrow...">${esc(cur.plans_tomorrow)}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">Additional reflections</label>
              <textarea id="jr-reflect" class="textarea" rows="3" placeholder="Open thoughts...">${esc(cur.reflections)}</textarea>
            </div>
          </div>
        </div>
      </div>
    `;

    tabEl.querySelector('#jr-search').addEventListener('input', window.Utils.debounce((e) => {
      state.journalSearch = e.target.value;
      renderJournalTab(tabEl);
    }, 180));

    tabEl.querySelectorAll('[data-jr-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.journalDate = btn.dataset.jrDate;
        renderJournalTab(tabEl);
      });
    });

    tabEl.querySelector('#jr-date-picker').addEventListener('change', (e) => {
      state.journalDate = e.target.value || window.Utils.todayISO();
      renderJournalTab(tabEl);
    });

    tabEl.querySelector('#jr-save').addEventListener('click', async () => {
      await window.API.upsertJournalEntry({
        entry_date: state.journalDate,
        went_well: tabEl.querySelector('#jr-well').value,
        learned: tabEl.querySelector('#jr-learned').value,
        needs_improvement: tabEl.querySelector('#jr-improve').value,
        plans_tomorrow: tabEl.querySelector('#jr-tomorrow').value,
        reflections: tabEl.querySelector('#jr-reflect').value
      });
      window.showToast('Journal entry saved.', 'success');
      renderJournalTab(tabEl);
    });

    const delBtn = tabEl.querySelector('#jr-delete');
    if (delBtn && entry) {
      delBtn.addEventListener('click', async () => {
        const ok = await window.Modal.confirm({ title: 'Delete Journal Entry', message: `Delete journal entry for ${state.journalDate}?` });
        if (!ok) return;
        await window.API.deleteJournalEntry(entry.id);
        window.showToast('Journal entry deleted.', 'info');
        renderJournalTab(tabEl);
      });
    }
  }

  async function renderHabitsPage(container) {
    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="segmented">
            <button type="button" class="segmented-btn ${state.tab === 'habits' ? 'active' : ''}" data-htab="habits">Habit Tracker</button>
            <button type="button" class="segmented-btn ${state.tab === 'journal' ? 'active' : ''}" data-htab="journal">Personal Journal</button>
          </div>
          ${state.tab === 'habits' ? '<button type="button" class="btn btn-primary" id="hb-add-btn">+ New Habit</button>' : ''}
        </div>
        <div id="habits-tab-body"></div>
      </div>
    `;

    const tabBody = container.querySelector('#habits-tab-body');
    if (state.tab === 'habits') {
      await renderHabitsTab(tabBody);
      container.querySelector('#hb-add-btn').addEventListener('click', () => openHabitModal());
    } else {
      await renderJournalTab(tabBody);
    }

    container.querySelectorAll('[data-htab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.htab;
        renderHabitsPage(container);
      });
    });
  }

  window.HabitsModule = { render: renderHabitsPage };
})();
