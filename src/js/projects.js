(function () {
  const state = {
    status: 'All',
    search: '',
    sort: 'deadline',
    selectedProjectId: null,
    activeTab: 'overview'
  };

  async function openProjectModal(projectId = null, defaults = {}, onSaved = null) {
    const [existing, goals] = await Promise.all([
      projectId ? window.API.getProject(projectId) : Promise.resolve(null),
      window.API.getGoals({})
    ]);

    const p = existing || {
      title: '',
      description: '',
      start_date: window.Utils.todayISO(),
      deadline: '',
      priority: 'Medium',
      status: 'Planning',
      progress: 0,
      manual_progress: 0,
      goal_id: defaults.goal_id || '',
      notes: ''
    };

    const { esc } = window.Utils;

    window.Modal.open({
      title: existing ? 'Edit Project' : 'New Project',
      wide: true,
      contentHtml: `
        <form id="project-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="pf-title">Project Title *</label>
            <input id="pf-title" class="input" type="text" required placeholder="e.g., Personal CRM Desktop App" value="${esc(p.title)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="pf-desc">Description</label>
            <textarea id="pf-desc" class="textarea" rows="2" placeholder="Project scope and objectives...">${esc(p.description)}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-start">Start Date</label>
            <input id="pf-start" class="input" type="date" value="${esc(p.start_date || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-deadline">Deadline</label>
            <input id="pf-deadline" class="input" type="date" value="${esc(p.deadline || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-priority">Priority</label>
            <select id="pf-priority" class="select">
              ${['Low', 'Medium', 'High'].map((pr) => `<option value="${pr}" ${p.priority === pr ? 'selected' : ''}>${pr}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-status">Status</label>
            <select id="pf-status" class="select">
              ${['Planning', 'In Progress', 'Completed', 'On Hold'].map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-goal">Related Goal</label>
            <select id="pf-goal" class="select">
              <option value="">None</option>
              ${goals.map((g) => `<option value="${g.id}" ${Number(p.goal_id) === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-progress">Progress Override</label>
            <div style="display:flex;align-items:center;gap:10px;height:34px;">
              <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;">
                <input id="pf-manual" type="checkbox" ${p.manual_progress ? 'checked' : ''} />
                <span>Manual</span>
              </label>
              <input id="pf-progress" class="input" style="width:90px;" type="number" min="0" max="100" value="${Number(p.progress) || 0}" ${p.manual_progress ? '' : 'disabled'} />
            </div>
          </div>
          <div class="form-group full">
            <label class="form-label" for="pf-notes">Notes</label>
            <textarea id="pf-notes" class="textarea" rows="3" placeholder="Architecture notes, references...">${esc(p.notes)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="pf-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="pf-save">${existing ? 'Save Changes' : 'Create Project'}</button>
      `,
      onMount: (el) => {
        const manualChk = el.querySelector('#pf-manual');
        const progInput = el.querySelector('#pf-progress');
        manualChk.addEventListener('change', () => {
          progInput.disabled = !manualChk.checked;
        });

        el.querySelector('#pf-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#pf-title').focus();

        el.querySelector('#pf-save').addEventListener('click', async () => {
          const title = el.querySelector('#pf-title').value.trim();
          if (!title) {
            window.showToast('Project title is required.', 'error');
            return;
          }
          const payload = {
            title,
            description: el.querySelector('#pf-desc').value,
            start_date: el.querySelector('#pf-start').value || null,
            deadline: el.querySelector('#pf-deadline').value || null,
            priority: el.querySelector('#pf-priority').value,
            status: el.querySelector('#pf-status').value,
            goal_id: el.querySelector('#pf-goal').value || null,
            manual_progress: manualChk.checked,
            progress: Number(progInput.value) || 0,
            notes: el.querySelector('#pf-notes').value
          };
          try {
            if (existing) {
              await window.API.updateProject(existing.id, payload);
              window.showToast('Project updated.', 'success');
            } else {
              await window.API.createProject(payload);
              window.showToast('Project created.', 'success');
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

  async function renderProjectDetail(container, projectId) {
    const project = await window.API.getProject(projectId);
    if (!project) {
      state.selectedProjectId = null;
      return renderProjectsPage(container);
    }

    const { esc, formatDate, statusBadge, priorityBadge } = window.Utils;
    window.App.setHeader('Projects', [
      { label: 'Projects', onClick: () => { state.selectedProjectId = null; renderProjectsPage(container); } },
      { label: project.title }
    ]);

    const completedTasks = project.tasks.filter((t) => t.status === 'Completed').length;

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <button type="button" class="btn btn-sm" id="proj-back-btn">← Back to Projects</button>
          <div class="segmented">
            ${['overview', 'tasks', 'milestones', 'notes'].map((tab) => `
              <button type="button" class="segmented-btn ${state.activeTab === tab ? 'active' : ''}" data-proj-tab="${tab}">
                ${tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            `).join('')}
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm" id="proj-edit-btn">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" id="proj-delete-btn">Delete</button>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div>
              <h2 style="margin:0 0 6px;font-size:20px;">${esc(project.title)}</h2>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${statusBadge(project.status)}
                ${priorityBadge(project.priority)}
                ${project.goal_title ? `<span class="badge badge-info">Goal: ${esc(project.goal_title)}</span>` : ''}
                <span class="text-muted" style="font-size:12.5px;">Start: ${formatDate(project.start_date)} • Deadline: ${formatDate(project.deadline)}</span>
              </div>
            </div>
            <div style="min-width:220px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
                <span class="text-muted">Completion (${completedTasks}/${project.tasks.length} tasks)</span>
                <span class="fw-600">${project.progress}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${project.progress >= 100 ? 'success' : ''}" style="width:${project.progress}%"></div>
              </div>
            </div>
          </div>
        </div>

        <div id="proj-tab-body"></div>
      </div>
    `;

    const tabBody = container.querySelector('#proj-tab-body');
    if (state.activeTab === 'overview') {
      tabBody.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-header"><h3 class="card-title">Overview</h3></div>
            <p class="selectable" style="margin:0;color:var(--text-secondary);white-space:pre-wrap;">${project.description ? esc(project.description) : 'No description provided.'}</p>
          </div>
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Upcoming Milestones</h3>
              <button type="button" class="btn btn-xs" id="goto-ms-tab">Manage</button>
            </div>
            ${project.milestones.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No milestones yet.</p>'
              : project.milestones.map((m) => `
                <div class="list-item-row">
                  <span style="${m.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${m.completed ? '☑' : '☐'} ${esc(m.title)}</span>
                  <span class="text-muted" style="font-size:12px;">${m.due_date ? formatDate(m.due_date) : ''}</span>
                </div>
              `).join('')}
          </div>
        </div>
      `;
      const gotoMs = tabBody.querySelector('#goto-ms-tab');
      if (gotoMs) gotoMs.addEventListener('click', () => { state.activeTab = 'milestones'; renderProjectDetail(container, project.id); });
    } else if (state.activeTab === 'tasks') {
      tabBody.innerHTML = `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Project Tasks (${project.tasks.length})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="proj-add-task">+ Add Task</button>
          </div>
          ${project.tasks.length === 0
            ? '<p class="text-muted" style="font-size:13px;">No tasks linked to this project yet.</p>'
            : `<div class="task-list">${project.tasks.map((t) => window.TaskCard.render(t, { showSubtasks: true })).join('')}</div>`}
        </div>
      `;
      tabBody.querySelector('#proj-add-task').addEventListener('click', () => {
        window.TasksModule.openModal(null, { project_id: project.id, goal_id: project.goal_id || '' }, () => renderProjectDetail(container, project.id));
      });
      window.TasksModule.bindTaskRowEvents(tabBody, () => renderProjectDetail(container, project.id));
    } else if (state.activeTab === 'milestones') {
      tabBody.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Milestones</h3></div>
          ${project.milestones.length === 0
            ? '<p class="text-muted" style="font-size:13px;">No milestones yet.</p>'
            : project.milestones.map((m) => `
              <div class="list-item-row">
                <label style="display:flex;align-items:center;gap:9px;cursor:pointer;flex:1;">
                  <input type="checkbox" class="proj-ms-toggle" data-id="${m.id}" ${m.completed ? 'checked' : ''} />
                  <span style="${m.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${esc(m.title)}</span>
                </label>
                <span class="text-muted" style="font-size:12px;">${m.due_date ? formatDate(m.due_date) : ''}</span>
                <button type="button" class="icon-btn-plain danger proj-ms-del" data-id="${m.id}">✕</button>
              </div>
            `).join('')}
          <div style="display:flex;gap:8px;margin-top:14px;">
            <input id="proj-ms-title" class="input" style="flex:1;" type="text" placeholder="Milestone title..." />
            <input id="proj-ms-date" class="input" type="date" />
            <button type="button" class="btn btn-primary btn-sm" id="proj-ms-add">Add Milestone</button>
          </div>
        </div>
      `;
      tabBody.querySelector('#proj-ms-add').addEventListener('click', async () => {
        const title = tabBody.querySelector('#proj-ms-title').value.trim();
        if (!title) return;
        await window.API.addProjectMilestone(project.id, {
          title,
          due_date: tabBody.querySelector('#proj-ms-date').value || null
        });
        renderProjectDetail(container, project.id);
      });
      tabBody.querySelectorAll('.proj-ms-toggle').forEach((chk) => {
        chk.addEventListener('change', async () => {
          await window.API.toggleProjectMilestone(Number(chk.dataset.id));
          renderProjectDetail(container, project.id);
        });
      });
      tabBody.querySelectorAll('.proj-ms-del').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await window.API.deleteProjectMilestone(Number(btn.dataset.id));
          renderProjectDetail(container, project.id);
        });
      });
    } else if (state.activeTab === 'notes') {
      tabBody.innerHTML = `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Project Notes</h3>
            <button type="button" class="btn btn-primary btn-sm" id="proj-save-notes">Save Notes</button>
          </div>
          <textarea id="proj-notes-editor" class="textarea" rows="10" style="width:100%;" placeholder="Write project specifications, decisions, or meeting notes...">${esc(project.notes)}</textarea>
        </div>
      `;
      tabBody.querySelector('#proj-save-notes').addEventListener('click', async () => {
        await window.API.updateProject(project.id, { notes: tabBody.querySelector('#proj-notes-editor').value });
        window.showToast('Project notes saved.', 'success');
      });
    }

    container.querySelector('#proj-back-btn').addEventListener('click', () => {
      state.selectedProjectId = null;
      renderProjectsPage(container);
    });
    container.querySelectorAll('[data-proj-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.projTab;
        renderProjectDetail(container, project.id);
      });
    });
    container.querySelector('#proj-edit-btn').addEventListener('click', () => openProjectModal(project.id));
    container.querySelector('#proj-delete-btn').addEventListener('click', async () => {
      const ok = await window.Modal.confirm({ title: 'Delete Project', message: `Delete "${project.title}"?` });
      if (!ok) return;
      await window.API.deleteProject(project.id);
      state.selectedProjectId = null;
      window.showToast('Project deleted.', 'info');
      renderProjectsPage(container);
    });
  }

  async function renderProjectsPage(container) {
    if (state.selectedProjectId) {
      return renderProjectDetail(container, state.selectedProjectId);
    }
    window.App.setHeader('Projects', []);

    const { esc } = window.Utils;
    const projects = await window.API.getProjects({
      status: state.status,
      search: state.search,
      sort: state.sort
    });

    const statuses = ['All', 'Planning', 'In Progress', 'Completed', 'On Hold'];

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="segmented">
            ${statuses.map((s) => `<button type="button" class="segmented-btn ${state.status === s ? 'active' : ''}" data-proj-status="${s}">${s}</button>`).join('')}
          </div>
          <button type="button" class="btn btn-primary" id="projects-add-btn">+ New Project</button>
        </div>

        <div class="card" style="padding:12px 14px;">
          <div class="toolbar">
            <input id="projects-search" class="input" style="min-width:240px;max-width:360px;flex:1;" type="search" placeholder="Search projects..." value="${esc(state.search)}" />
            <select id="projects-sort" class="select">
              <option value="deadline" ${state.sort === 'deadline' ? 'selected' : ''}>Sort: Deadline</option>
              <option value="progress" ${state.sort === 'progress' ? 'selected' : ''}>Sort: Progress</option>
              <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
            </select>
          </div>
        </div>

        ${projects.length === 0
          ? `
            <div class="empty-state">
              <p class="empty-state-title">No projects found</p>
              <p class="empty-state-desc">Organize multi-step initiatives with tasks, milestones, and linked goals.</p>
              <button type="button" class="btn btn-primary btn-sm" id="projects-empty-add">+ Create Project</button>
            </div>
          `
          : `<div class="grid-3">${projects.map((p) => window.ProjectCard.render(p)).join('')}</div>`}
      </div>
    `;

    container.querySelectorAll('[data-proj-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.status = btn.dataset.projStatus;
        renderProjectsPage(container);
      });
    });

    container.querySelector('#projects-add-btn').addEventListener('click', () => openProjectModal());
    const emptyBtn = container.querySelector('#projects-empty-add');
    if (emptyBtn) emptyBtn.addEventListener('click', () => openProjectModal());

    const searchInput = container.querySelector('#projects-search');
    searchInput.addEventListener('input', window.Utils.debounce(() => {
      state.search = searchInput.value;
      renderProjectsPage(container);
    }, 180));

    container.querySelector('#projects-sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderProjectsPage(container);
    });

    container.querySelectorAll('[data-action="open-project"]').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedProjectId = Number(card.dataset.id);
        state.activeTab = 'overview';
        renderProjectDetail(container, state.selectedProjectId);
      });
    });
  }

  window.ProjectsModule = {
    render: renderProjectsPage,
    openModal: openProjectModal,
    openDetail: (id) => {
      state.selectedProjectId = id;
      state.activeTab = 'overview';
      window.Router.navigate('projects');
    }
  };
})();
