(function () {
  const state = {
    view: 'today',
    priority: 'All',
    category: 'All',
    status: 'All',
    sort: 'deadline',
    search: ''
  };

  const CATEGORIES = ['Personal', 'Work', 'Study', 'Health', 'Finance', 'Errands', 'Other'];

  async function openTaskModal(taskId = null, defaults = {}, onSaved = null) {
    const [existing, projects, goals] = await Promise.all([
      taskId ? window.API.getTask(taskId) : Promise.resolve(null),
      window.API.getProjects({}),
      window.API.getGoals({})
    ]);

    const t = existing || {
      title: '',
      description: '',
      start_date: '',
      due_date: defaults.due_date !== undefined ? defaults.due_date : '',
      priority: 'Medium',
      category: 'Personal',
      status: 'To Do',
      recurrence: 'none',
      project_id: defaults.project_id || '',
      goal_id: defaults.goal_id || '',
      subtasks: []
    };

    const { esc } = window.Utils;
    let draftSubtasks = (t.subtasks || []).map((s) => ({ ...s }));

    const renderSubtasksList = () => {
      if (draftSubtasks.length === 0) {
        return '<div class="form-hint">No subtasks yet. Add checklist items below.</div>';
      }
      return draftSubtasks
        .map(
          (s, idx) => `
          <div style="display:flex;align-items:center;gap:8px;padding:4px 0;">
            <input type="checkbox" class="sub-draft-check" data-idx="${idx}" ${s.completed ? 'checked' : ''} />
            <span style="flex:1;font-size:13px;${s.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${esc(s.title)}</span>
            <button type="button" class="icon-btn-plain danger sub-draft-del" data-idx="${idx}">✕</button>
          </div>
        `
        )
        .join('');
    };

    window.Modal.open({
      title: existing ? 'Edit Task' : 'New Task',
      wide: true,
      contentHtml: `
        <form id="task-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="tf-title">Task Title *</label>
            <input id="tf-title" class="input" type="text" required placeholder="e.g., Finalize quarterly roadmap" value="${esc(t.title)}" />
          </div>

          <div class="form-group full">
            <label class="form-label" for="tf-desc">Description</label>
            <textarea id="tf-desc" class="textarea" rows="3" placeholder="Optional details, context, or links...">${esc(t.description)}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-start">Start Date</label>
            <input id="tf-start" class="input" type="date" value="${esc(t.start_date || '')}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-due">Due Date</label>
            <input id="tf-due" class="input" type="date" value="${esc(t.due_date || '')}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-priority">Priority</label>
            <select id="tf-priority" class="select">
              ${['Low', 'Medium', 'High'].map((p) => `<option value="${p}" ${t.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-status">Status</label>
            <select id="tf-status" class="select">
              ${['To Do', 'In Progress', 'Completed'].map((s) => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-category">Category</label>
            <select id="tf-category" class="select">
              ${CATEGORIES.map((c) => `<option value="${c}" ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-recurrence">Recurrence</label>
            <select id="tf-recurrence" class="select">
              <option value="none" ${t.recurrence === 'none' ? 'selected' : ''}>None</option>
              <option value="daily" ${t.recurrence === 'daily' ? 'selected' : ''}>Daily</option>
              <option value="weekly" ${t.recurrence === 'weekly' ? 'selected' : ''}>Weekly</option>
              <option value="monthly" ${t.recurrence === 'monthly' ? 'selected' : ''}>Monthly</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-project">Associated Project</label>
            <select id="tf-project" class="select">
              <option value="">None</option>
              ${projects.map((p) => `<option value="${p.id}" ${Number(t.project_id) === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="tf-goal">Associated Goal</label>
            <select id="tf-goal" class="select">
              <option value="">None</option>
              ${goals.map((g) => `<option value="${g.id}" ${Number(t.goal_id) === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
            </select>
          </div>

          <div class="form-group full">
            <label class="form-label">Subtasks</label>
            <div id="tf-subtasks-list" style="margin-bottom:6px;">${renderSubtasksList()}</div>
            <div style="display:flex;gap:8px;">
              <input id="tf-subtask-input" class="input" style="flex:1;" type="text" placeholder="Add a subtask and press Add" />
              <button type="button" class="btn btn-sm" id="tf-subtask-add">Add</button>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="tf-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="tf-save">${existing ? 'Save Changes' : 'Create Task'}</button>
      `,
      onMount: (el) => {
        const listEl = el.querySelector('#tf-subtasks-list');
        const subInput = el.querySelector('#tf-subtask-input');

        const bindSubEvents = () => {
          listEl.querySelectorAll('.sub-draft-check').forEach((chk) => {
            chk.addEventListener('change', async () => {
              const idx = Number(chk.dataset.idx);
              const item = draftSubtasks[idx];
              if (existing && item.id) {
                await window.API.toggleSubtask(item.id);
              }
              item.completed = chk.checked ? 1 : 0;
              listEl.innerHTML = renderSubtasksList();
              bindSubEvents();
            });
          });
          listEl.querySelectorAll('.sub-draft-del').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const idx = Number(btn.dataset.idx);
              const item = draftSubtasks[idx];
              if (existing && item.id) {
                await window.API.deleteSubtask(item.id);
              }
              draftSubtasks.splice(idx, 1);
              listEl.innerHTML = renderSubtasksList();
              bindSubEvents();
            });
          });
        };
        bindSubEvents();

        const addSubHandler = async () => {
          const val = subInput.value.trim();
          if (!val) return;
          if (existing) {
            const added = await window.API.addSubtask(existing.id, val);
            draftSubtasks.push(added);
          } else {
            draftSubtasks.push({ title: val, completed: 0 });
          }
          subInput.value = '';
          listEl.innerHTML = renderSubtasksList();
          bindSubEvents();
        };

        el.querySelector('#tf-subtask-add').addEventListener('click', addSubHandler);
        subInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            addSubHandler();
          }
        });

        el.querySelector('#tf-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#tf-title').focus();

        el.querySelector('#tf-save').addEventListener('click', async () => {
          const title = el.querySelector('#tf-title').value.trim();
          if (!title) {
            window.showToast('Please enter a task title.', 'error');
            return;
          }
          const payload = {
            title,
            description: el.querySelector('#tf-desc').value,
            start_date: el.querySelector('#tf-start').value || null,
            due_date: el.querySelector('#tf-due').value || null,
            priority: el.querySelector('#tf-priority').value,
            status: el.querySelector('#tf-status').value,
            category: el.querySelector('#tf-category').value,
            recurrence: el.querySelector('#tf-recurrence').value,
            project_id: el.querySelector('#tf-project').value || null,
            goal_id: el.querySelector('#tf-goal').value || null
          };

          try {
            if (existing) {
              await window.API.updateTask(existing.id, payload);
              window.showToast('Task updated.', 'success');
            } else {
              payload.subtasks = draftSubtasks;
              await window.API.createTask(payload);
              window.showToast('Task created.', 'success');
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

  async function renderTasksPage(container) {
    const { esc } = window.Utils;
    const views = [
      { id: 'inbox', label: 'Inbox' },
      { id: 'today', label: 'Today' },
      { id: 'upcoming', label: 'Upcoming' },
      { id: 'overdue', label: 'Overdue' },
      { id: 'completed', label: 'Completed' },
      { id: 'all', label: 'All Tasks' }
    ];

    const tasks = await window.API.getTasks({
      view: state.view,
      priority: state.priority,
      category: state.category,
      status: state.status,
      sort: state.sort,
      search: state.search
    });

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="segmented" role="tablist">
            ${views.map((v) => `
              <button type="button" class="segmented-btn ${state.view === v.id ? 'active' : ''}" data-task-view="${v.id}">${v.label}</button>
            `).join('')}
          </div>

          <button type="button" class="btn btn-primary" id="tasks-add-btn">+ New Task</button>
        </div>

        <div class="card" style="padding:12px 14px;">
          <div class="toolbar">
            <div class="toolbar-group" style="flex:1;">
              <input id="tasks-search" class="input" style="min-width:220px;flex:1;max-width:320px;" type="search" placeholder="Search tasks..." value="${esc(state.search)}" />
              <select id="tasks-filter-priority" class="select">
                <option value="All" ${state.priority === 'All' ? 'selected' : ''}>All Priorities</option>
                ${['High', 'Medium', 'Low'].map((p) => `<option value="${p}" ${state.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
              </select>
              <select id="tasks-filter-category" class="select">
                <option value="All" ${state.category === 'All' ? 'selected' : ''}>All Categories</option>
                ${CATEGORIES.map((c) => `<option value="${c}" ${state.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
              <select id="tasks-filter-status" class="select">
                <option value="All" ${state.status === 'All' ? 'selected' : ''}>All Statuses</option>
                ${['To Do', 'In Progress', 'Completed'].map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="toolbar-group">
              <select id="tasks-sort" class="select">
                <option value="deadline" ${state.sort === 'deadline' ? 'selected' : ''}>Sort: Deadline (Earliest)</option>
                <option value="deadline_desc" ${state.sort === 'deadline_desc' ? 'selected' : ''}>Sort: Deadline (Latest)</option>
                <option value="priority" ${state.sort === 'priority' ? 'selected' : ''}>Sort: Priority</option>
                <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
              </select>
            </div>
          </div>
        </div>

        <div class="task-list" id="tasks-list-container">
          ${tasks.length > 0
            ? tasks.map((t) => window.TaskCard.render(t, { showSubtasks: true })).join('')
            : `
              <div class="empty-state">
                <p class="empty-state-title">No tasks in ${esc(views.find((v) => v.id === state.view)?.label || 'this view')}</p>
                <p class="empty-state-desc">Create a task or adjust your filters to see matching items.</p>
                <button type="button" class="btn btn-primary btn-sm" id="tasks-empty-add">+ Create Task</button>
              </div>
            `}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-task-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.taskView;
        renderTasksPage(container);
      });
    });

    const addHandler = () => openTaskModal(null, { due_date: state.view === 'today' ? window.Utils.todayISO() : '' });
    container.querySelector('#tasks-add-btn').addEventListener('click', addHandler);
    const emptyAdd = container.querySelector('#tasks-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', addHandler);

    const searchInput = container.querySelector('#tasks-search');
    searchInput.addEventListener('input', window.Utils.debounce(() => {
      state.search = searchInput.value;
      renderTasksPage(container);
    }, 180));

    container.querySelector('#tasks-filter-priority').addEventListener('change', (e) => {
      state.priority = e.target.value;
      renderTasksPage(container);
    });
    container.querySelector('#tasks-filter-category').addEventListener('change', (e) => {
      state.category = e.target.value;
      renderTasksPage(container);
    });
    container.querySelector('#tasks-filter-status').addEventListener('change', (e) => {
      state.status = e.target.value;
      renderTasksPage(container);
    });
    container.querySelector('#tasks-sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderTasksPage(container);
    });

    bindTaskRowEvents(container, () => renderTasksPage(container));
  }

  function bindTaskRowEvents(container, refreshFn) {
    container.querySelectorAll('[data-action="toggle-task"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await window.API.toggleTaskComplete(Number(btn.dataset.id));
          if (res.spawnedTask) {
            window.showToast(`Task completed. Next ${res.spawnedTask.recurrence} occurrence scheduled.`, 'success');
          }
          window.App.refreshSidebarBadges();
          refreshFn();
        } catch (err) {
          window.showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-action="toggle-subtask"]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        try {
          await window.API.toggleSubtask(Number(chk.dataset.subtaskId));
          refreshFn();
        } catch (err) {
          window.showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-action="edit-task"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openTaskModal(Number(btn.dataset.id), {}, refreshFn);
      });
    });

    container.querySelectorAll('[data-action="delete-task"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await window.Modal.confirm({
          title: 'Delete Task',
          message: 'Are you sure you want to delete this task and its subtasks?'
        });
        if (!ok) return;
        await window.API.deleteTask(Number(btn.dataset.id));
        window.showToast('Task deleted.', 'info');
        window.App.refreshSidebarBadges();
        refreshFn();
      });
    });
  }

  window.TasksModule = {
    render: renderTasksPage,
    openModal: openTaskModal,
    bindTaskRowEvents,
    setView: (v) => { state.view = v; }
  };
})();
