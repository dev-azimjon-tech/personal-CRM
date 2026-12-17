(function () {
  const state = {
    status: 'All',
    priority: 'All',
    search: '',
    sort: 'target_date',
    selectedGoalId: null
  };

  const GOAL_CATEGORIES = ['Personal', 'Career', 'Education', 'Health', 'Finance', 'Creative', 'Other'];

  async function openGoalModal(goalId = null, onSaved = null) {
    const existing = goalId ? await window.API.getGoal(goalId) : null;
    const g = existing || {
      title: '',
      description: '',
      category: 'Personal',
      start_date: window.Utils.todayISO(),
      target_date: '',
      priority: 'Medium',
      progress: 0,
      status: 'Not Started',
      notes: '',
      milestones: []
    };

    const { esc } = window.Utils;

    window.Modal.open({
      title: existing ? 'Edit Goal' : 'New Goal',
      wide: true,
      contentHtml: `
        <form id="goal-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="gf-title">Goal Title *</label>
            <input id="gf-title" class="input" type="text" required placeholder="e.g., Master Systems Programming" value="${esc(g.title)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="gf-desc">Description</label>
            <textarea id="gf-desc" class="textarea" rows="2" placeholder="Why this goal matters and what success looks like...">${esc(g.description)}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-category">Category</label>
            <select id="gf-category" class="select">
              ${GOAL_CATEGORIES.map((c) => `<option value="${c}" ${g.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-priority">Priority</label>
            <select id="gf-priority" class="select">
              ${['Low', 'Medium', 'High'].map((p) => `<option value="${p}" ${g.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-start">Start Date</label>
            <input id="gf-start" class="input" type="date" value="${esc(g.start_date || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-target">Target Date</label>
            <input id="gf-target" class="input" type="date" value="${esc(g.target_date || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-status">Status</label>
            <select id="gf-status" class="select">
              ${['Not Started', 'In Progress', 'Completed', 'On Hold'].map((s) => `<option value="${s}" ${g.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="gf-progress">Progress (%)</label>
            <input id="gf-progress" class="input" type="number" min="0" max="100" value="${Number(g.progress) || 0}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="gf-notes">Notes</label>
            <textarea id="gf-notes" class="textarea" rows="3" placeholder="Reflections, strategy, resources...">${esc(g.notes)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="gf-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="gf-save">${existing ? 'Save Changes' : 'Create Goal'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#gf-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#gf-title').focus();
        el.querySelector('#gf-save').addEventListener('click', async () => {
          const title = el.querySelector('#gf-title').value.trim();
          if (!title) {
            window.showToast('Goal title is required.', 'error');
            return;
          }
          const payload = {
            title,
            description: el.querySelector('#gf-desc').value,
            category: el.querySelector('#gf-category').value,
            priority: el.querySelector('#gf-priority').value,
            start_date: el.querySelector('#gf-start').value || null,
            target_date: el.querySelector('#gf-target').value || null,
            status: el.querySelector('#gf-status').value,
            progress: Number(el.querySelector('#gf-progress').value) || 0,
            notes: el.querySelector('#gf-notes').value
          };
          try {
            if (existing) {
              await window.API.updateGoal(existing.id, payload);
              window.showToast('Goal updated.', 'success');
            } else {
              await window.API.createGoal(payload);
              window.showToast('Goal created.', 'success');
            }
            window.Modal.close();
            if (typeof onSaved === 'function') onSaved();
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  async function renderGoalDetail(container, goalId) {
    const goal = await window.API.getGoal(goalId);
    if (!goal) {
      state.selectedGoalId = null;
      return renderGoalsPage(container);
    }

    const { esc, formatDate, statusBadge, priorityBadge } = window.Utils;
    window.App.setHeader('Goals', [
      { label: 'Goals', onClick: () => { state.selectedGoalId = null; renderGoalsPage(container); } },
      { label: goal.title }
    ]);

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <button type="button" class="btn btn-sm" id="goal-back-btn">← Back to Goals</button>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm" id="goal-edit-btn">Edit Goal</button>
            <button type="button" class="btn btn-danger btn-sm" id="goal-delete-btn">Delete</button>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div>
              <h2 style="margin:0 0 6px;font-size:20px;">${esc(goal.title)}</h2>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${statusBadge(goal.status)}
                ${priorityBadge(goal.priority)}
                <span class="badge">${esc(goal.category)}</span>
                <span class="text-muted" style="font-size:12.5px;">Start: ${formatDate(goal.start_date)} • Target: ${formatDate(goal.target_date)}</span>
              </div>
            </div>
            <div style="min-width:220px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
                <span class="text-muted">Goal Progress</span>
                <span class="fw-600">${goal.progress}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${goal.progress >= 100 ? 'success' : ''}" style="width:${goal.progress}%"></div>
              </div>
            </div>
          </div>
          ${goal.description ? `<p style="margin:14px 0 0;color:var(--text-secondary);">${esc(goal.description)}</p>` : ''}
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Milestones</h3>
            </div>
            <div id="goal-milestones-list">
              ${goal.milestones.length === 0
                ? '<p class="text-muted" style="font-size:13px;">No milestones yet.</p>'
                : goal.milestones.map((m) => `
                  <div class="list-item-row">
                    <label style="display:flex;align-items:center;gap:9px;cursor:pointer;flex:1;">
                      <input type="checkbox" class="goal-ms-toggle" data-id="${m.id}" ${m.completed ? 'checked' : ''} />
                      <span style="${m.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${esc(m.title)}</span>
                    </label>
                    <span class="text-muted" style="font-size:12px;">${m.due_date ? formatDate(m.due_date) : ''}</span>
                    <button type="button" class="icon-btn-plain danger goal-ms-del" data-id="${m.id}">✕</button>
                  </div>
                `).join('')}
            </div>
            <div style="display:flex;gap:8px;margin-top:12px;">
              <input id="goal-ms-title" class="input" style="flex:1;" type="text" placeholder="Add milestone..." />
              <input id="goal-ms-date" class="input" type="date" />
              <button type="button" class="btn btn-primary btn-sm" id="goal-ms-add">Add</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Notes</h3>
            </div>
            <p class="selectable" style="margin:0;white-space:pre-wrap;color:var(--text-secondary);font-size:13.5px;">${goal.notes ? esc(goal.notes) : 'No notes added yet.'}</p>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Connected Projects (${goal.projects.length})</h3>
              <button type="button" class="btn btn-sm" id="goal-new-project">+ Project</button>
            </div>
            ${goal.projects.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No projects linked to this goal.</p>'
              : goal.projects.map((p) => `
                <div class="list-item-row" style="cursor:pointer;" data-open-project="${p.id}">
                  <div>
                    <div class="fw-600">${esc(p.title)}</div>
                    <div class="text-muted" style="font-size:12px;">Deadline: ${formatDate(p.deadline)}</div>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    ${statusBadge(p.status)}
                    <span class="fw-600" style="font-size:12.5px;">${p.progress}%</span>
                  </div>
                </div>
              `).join('')}
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Connected Tasks (${goal.tasks.length})</h3>
              <button type="button" class="btn btn-sm" id="goal-new-task">+ Task</button>
            </div>
            ${goal.tasks.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No tasks linked to this goal.</p>'
              : `<div class="task-list">${goal.tasks.map((t) => window.TaskCard.render(t, { compact: true })).join('')}</div>`}
          </div>
        </div>
      </div>
    `;

    container.querySelector('#goal-back-btn').addEventListener('click', () => {
      state.selectedGoalId = null;
      renderGoalsPage(container);
    });
    container.querySelector('#goal-edit-btn').addEventListener('click', () => openGoalModal(goal.id));
    container.querySelector('#goal-delete-btn').addEventListener('click', async () => {
      const ok = await window.Modal.confirm({ title: 'Delete Goal', message: `Delete "${goal.title}"? Connected projects and tasks will remain intact.` });
      if (!ok) return;
      await window.API.deleteGoal(goal.id);
      state.selectedGoalId = null;
      window.showToast('Goal deleted.', 'info');
      renderGoalsPage(container);
    });

    container.querySelector('#goal-ms-add').addEventListener('click', async () => {
      const title = container.querySelector('#goal-ms-title').value.trim();
      if (!title) return;
      await window.API.addGoalMilestone(goal.id, {
        title,
        due_date: container.querySelector('#goal-ms-date').value || null
      });
      renderGoalDetail(container, goal.id);
    });
    container.querySelectorAll('.goal-ms-toggle').forEach((chk) => {
      chk.addEventListener('change', async () => {
        await window.API.toggleGoalMilestone(Number(chk.dataset.id));
        renderGoalDetail(container, goal.id);
      });
    });
    container.querySelectorAll('.goal-ms-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.API.deleteGoalMilestone(Number(btn.dataset.id));
        renderGoalDetail(container, goal.id);
      });
    });

    container.querySelector('#goal-new-project').addEventListener('click', () => {
      window.ProjectsModule.openModal(null, { goal_id: goal.id }, () => renderGoalDetail(container, goal.id));
    });
    container.querySelector('#goal-new-task').addEventListener('click', () => {
      window.TasksModule.openModal(null, { goal_id: goal.id }, () => renderGoalDetail(container, goal.id));
    });
    container.querySelectorAll('[data-open-project]').forEach((row) => {
      row.addEventListener('click', () => {
        window.ProjectsModule.openDetail(Number(row.dataset.openProject));
      });
    });
    window.TasksModule.bindTaskRowEvents(container, () => renderGoalDetail(container, goal.id));
  }

  async function renderGoalsPage(container) {
    if (state.selectedGoalId) {
      return renderGoalDetail(container, state.selectedGoalId);
    }
    window.App.setHeader('Goals', []);

    const { esc, formatDate, statusBadge, priorityBadge, deadlineState } = window.Utils;
    const goals = await window.API.getGoals({
      status: state.status,
      priority: state.priority,
      search: state.search,
      sort: state.sort
    });

    const tabs = [
      { id: 'All', label: 'All Goals' },
      { id: 'Active', label: 'Active Goals' },
      { id: 'Completed', label: 'Completed' },
      { id: 'On Hold', label: 'On Hold' }
    ];

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="segmented">
            ${tabs.map((t) => `<button type="button" class="segmented-btn ${state.status === t.id ? 'active' : ''}" data-goal-tab="${t.id}">${t.label}</button>`).join('')}
          </div>
          <button type="button" class="btn btn-primary" id="goals-add-btn">+ New Goal</button>
        </div>

        <div class="card" style="padding:12px 14px;">
          <div class="toolbar">
            <div class="toolbar-group" style="flex:1;">
              <input id="goals-search" class="input" style="min-width:220px;flex:1;max-width:320px;" type="search" placeholder="Search goals..." value="${esc(state.search)}" />
              <select id="goals-priority" class="select">
                <option value="All" ${state.priority === 'All' ? 'selected' : ''}>All Priorities</option>
                ${['High', 'Medium', 'Low'].map((p) => `<option value="${p}" ${state.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
              </select>
            </div>
            <select id="goals-sort" class="select">
              <option value="target_date" ${state.sort === 'target_date' ? 'selected' : ''}>Sort: Target Date</option>
              <option value="priority" ${state.sort === 'priority' ? 'selected' : ''}>Sort: Priority</option>
              <option value="progress" ${state.sort === 'progress' ? 'selected' : ''}>Sort: Progress</option>
              <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
            </select>
          </div>
        </div>

        ${goals.length === 0
          ? `
            <div class="empty-state">
              <p class="empty-state-title">No goals found</p>
              <p class="empty-state-desc">Set long-term objectives and link them to your projects and tasks.</p>
              <button type="button" class="btn btn-primary btn-sm" id="goals-empty-add">+ Create Goal</button>
            </div>
          `
          : `
            <div class="grid-2">
              ${goals.map((g) => {
                const dState = deadlineState(g.target_date, g.status === 'Completed');
                return `
                  <div class="card" style="display:flex;flex-direction:column;gap:12px;cursor:pointer;" data-open-goal="${g.id}">
                    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
                      <div style="min-width:0;">
                        <div style="font-size:15.5px;font-weight:650;" class="text-truncate">${esc(g.title)}</div>
                        <div class="card-subtitle">${esc(g.category)}</div>
                      </div>
                      ${statusBadge(g.status)}
                    </div>

                    ${g.description ? `<div style="font-size:13px;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${esc(g.description)}</div>` : ''}

                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
                        <span class="text-muted">Progress</span>
                        <span class="fw-600">${g.progress}%</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill ${g.progress >= 100 ? 'success' : ''}" style="width:${g.progress}%"></div>
                      </div>
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--text-muted);padding-top:6px;border-top:1px solid var(--border-subtle);">
                      <div style="display:flex;align-items:center;gap:8px;">
                        ${priorityBadge(g.priority)}
                        <span>${g.completed_milestones}/${g.milestone_count} milestones</span>
                        <span>• ${g.project_count} projects</span>
                      </div>
                      <span class="${dState === 'overdue' ? 'text-danger fw-600' : ''}">
                        ${g.target_date ? `Due ${formatDate(g.target_date)}` : 'No target date'}
                      </span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
      </div>
    `;

    container.querySelectorAll('[data-goal-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.status = btn.dataset.goalTab;
        renderGoalsPage(container);
      });
    });

    container.querySelector('#goals-add-btn').addEventListener('click', () => openGoalModal());
    const emptyBtn = container.querySelector('#goals-empty-add');
    if (emptyBtn) emptyBtn.addEventListener('click', () => openGoalModal());

    const searchInput = container.querySelector('#goals-search');
    searchInput.addEventListener('input', window.Utils.debounce(() => {
      state.search = searchInput.value;
      renderGoalsPage(container);
    }, 180));

    container.querySelector('#goals-priority').addEventListener('change', (e) => {
      state.priority = e.target.value;
      renderGoalsPage(container);
    });
    container.querySelector('#goals-sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderGoalsPage(container);
    });

    container.querySelectorAll('[data-open-goal]').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedGoalId = Number(card.dataset.openGoal);
        renderGoalDetail(container, state.selectedGoalId);
      });
    });
  }

  window.GoalsModule = {
    render: renderGoalsPage,
    openModal: openGoalModal,
    openDetail: (id) => {
      state.selectedGoalId = id;
      window.Router.navigate('goals');
    }
  };
})();
