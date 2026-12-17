(function () {
  const state = {
    tab: 'skills',
    category: 'All',
    status: 'All',
    search: ''
  };

  const SKILL_CATEGORIES = ['Programming', 'Computer Science', 'Mathematics', 'Languages', 'Design', 'Other'];
  const PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
  const SKILL_STATUSES = ['Not Started', 'Learning', 'Practicing', 'Mastered', 'Paused'];
  const RESOURCE_TYPES = ['Course', 'Book', 'Article', 'Video', 'Documentation', 'Other'];
  const RESOURCE_STATUSES = ['Not Started', 'In Progress', 'Completed'];

  function openSkillModal(skill = null) {
    const { esc } = window.Utils;
    const s = skill || { name: '', category: 'Programming', proficiency: 'Beginner', status: 'Learning', progress: 0, description: '' };

    window.Modal.open({
      title: skill ? 'Edit Skill' : 'New Skill',
      contentHtml: `
        <form class="form-grid">
          <div class="form-group full">
            <label class="form-label">Skill Name *</label>
            <input id="sk-name" class="input" type="text" value="${esc(s.name)}" placeholder="e.g., TypeScript, Algorithms, Japanese" />
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="sk-cat" class="select">
              ${SKILL_CATEGORIES.map((c) => `<option value="${c}" ${s.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Proficiency</label>
            <select id="sk-prof" class="select">
              ${PROFICIENCIES.map((p) => `<option value="${p}" ${s.proficiency === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="sk-status" class="select">
              ${SKILL_STATUSES.map((st) => `<option value="${st}" ${s.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Progress (%)</label>
            <input id="sk-prog" class="input" type="number" min="0" max="100" value="${Number(s.progress) || 0}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <textarea id="sk-desc" class="textarea" rows="3" placeholder="Focus areas, milestones, practice goals...">${esc(s.description)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="sk-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="sk-save">${skill ? 'Save Changes' : 'Add Skill'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#sk-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#sk-name').focus();
        el.querySelector('#sk-save').addEventListener('click', async () => {
          const name = el.querySelector('#sk-name').value.trim();
          if (!name) return window.showToast('Skill name is required.', 'error');
          const payload = {
            name,
            category: el.querySelector('#sk-cat').value,
            proficiency: el.querySelector('#sk-prof').value,
            status: el.querySelector('#sk-status').value,
            progress: Number(el.querySelector('#sk-prog').value) || 0,
            description: el.querySelector('#sk-desc').value
          };
          try {
            if (skill) await window.API.updateSkill(skill.id, payload);
            else await window.API.createSkill(payload);
            window.Modal.close();
            window.showToast(skill ? 'Skill updated.' : 'Skill added.', 'success');
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  async function openResourceModal(resource = null) {
    const skills = await window.API.getSkills({});
    const { esc } = window.Utils;
    const r = resource || {
      title: '', url: '', certificate_url: '', description: '', skill_id: '', provider: '', resource_type: 'Course', progress: 0, status: 'Not Started'
    };

    window.Modal.open({
      title: resource ? 'Edit Learning Resource' : 'New Course / Resource',
      wide: true,
      contentHtml: `
        <form class="form-grid">
          <div class="form-group full">
            <label class="form-label">Course / Resource Title *</label>
            <input id="lr-title" class="input" type="text" value="${esc(r.title)}" placeholder="e.g., Designing Data-Intensive Applications" />
          </div>
          <div class="form-group">
            <label class="form-label">Provider</label>
            <input id="lr-provider" class="input" type="text" value="${esc(r.provider)}" placeholder="Coursera, MIT OCW, O'Reilly..." />
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select id="lr-type" class="select">
              ${RESOURCE_TYPES.map((t) => `<option value="${t}" ${r.resource_type === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Related Skill</label>
            <select id="lr-skill" class="select">
              <option value="">None</option>
              ${skills.map((s) => `<option value="${s.id}" ${Number(r.skill_id) === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="lr-status" class="select">
              ${RESOURCE_STATUSES.map((st) => `<option value="${st}" ${r.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Progress (%)</label>
            <input id="lr-prog" class="input" type="number" min="0" max="100" value="${Number(r.progress) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label">Resource URL</label>
            <input id="lr-url" class="input" type="url" value="${esc(r.url)}" placeholder="https://..." />
          </div>
          <div class="form-group full">
            <label class="form-label">Certificate URL (optional)</label>
            <input id="lr-cert" class="input" type="url" value="${esc(r.certificate_url)}" placeholder="https://..." />
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <textarea id="lr-desc" class="textarea" rows="2">${esc(r.description)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="lr-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="lr-save">${resource ? 'Save Changes' : 'Add Resource'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#lr-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#lr-title').focus();
        el.querySelector('#lr-save').addEventListener('click', async () => {
          const title = el.querySelector('#lr-title').value.trim();
          if (!title) return window.showToast('Title is required.', 'error');
          const payload = {
            title,
            provider: el.querySelector('#lr-provider').value,
            resource_type: el.querySelector('#lr-type').value,
            skill_id: el.querySelector('#lr-skill').value || null,
            status: el.querySelector('#lr-status').value,
            progress: Number(el.querySelector('#lr-prog').value) || 0,
            url: el.querySelector('#lr-url').value,
            certificate_url: el.querySelector('#lr-cert').value,
            description: el.querySelector('#lr-desc').value
          };
          try {
            if (resource) await window.API.updateResource(resource.id, payload);
            else await window.API.createResource(payload);
            window.Modal.close();
            window.showToast(resource ? 'Resource updated.' : 'Resource added.', 'success');
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  async function openSessionModal() {
    const [skills, resources] = await Promise.all([
      window.API.getSkills({}),
      window.API.getResources({})
    ]);
    const { esc, todayISO } = window.Utils;

    window.Modal.open({
      title: 'Log Study Session',
      contentHtml: `
        <form class="form-grid">
          <div class="form-group">
            <label class="form-label">Date</label>
            <input id="ss-date" class="input" type="date" value="${todayISO()}" />
          </div>
          <div class="form-group">
            <label class="form-label">Duration (minutes) *</label>
            <input id="ss-dur" class="input" type="number" min="1" value="60" />
          </div>
          <div class="form-group">
            <label class="form-label">Related Skill</label>
            <select id="ss-skill" class="select">
              <option value="">None</option>
              ${skills.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Related Course / Resource</label>
            <select id="ss-res" class="select">
              <option value="">None</option>
              ${resources.map((r) => `<option value="${r.id}">${esc(r.title)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Topic / Description</label>
            <input id="ss-desc" class="input" type="text" placeholder="What did you study or practice?" />
          </div>
          <div class="form-group full">
            <label class="form-label">Notes</label>
            <textarea id="ss-notes" class="textarea" rows="3" placeholder="Key takeaways..."></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="ss-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="ss-save">Log Session</button>
      `,
      onMount: (el) => {
        el.querySelector('#ss-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#ss-save').addEventListener('click', async () => {
          const duration = Number(el.querySelector('#ss-dur').value);
          if (!duration || duration <= 0) return window.showToast('Duration must be greater than 0 minutes.', 'error');
          try {
            await window.API.createStudySession({
              session_date: el.querySelector('#ss-date').value,
              duration_minutes: duration,
              skill_id: el.querySelector('#ss-skill').value || null,
              resource_id: el.querySelector('#ss-res').value || null,
              description: el.querySelector('#ss-desc').value,
              notes: el.querySelector('#ss-notes').value
            });
            window.Modal.close();
            window.showToast('Study session logged.', 'success');
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  async function renderLearningPage(container) {
    const [stats, skills, resources, sessions] = await Promise.all([
      window.API.getLearningStats(),
      window.API.getSkills({ category: state.category, status: state.status, search: state.search }),
      window.API.getResources({ search: state.search }),
      window.API.getStudySessions({ limit: 100 })
    ]);

    const { esc, formatDate, statusBadge } = window.Utils;

    container.innerHTML = `
      <div class="page-container">
        <section class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Total Study Hours</div>
            <div class="stat-value">${stats.totalHours}h</div>
            <div class="stat-meta">All-time logged study</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Weekly / Monthly</div>
            <div class="stat-value">${stats.weeklyHours}h <span style="font-size:13px;font-weight:500;color:var(--text-muted);">7d</span></div>
            <div class="stat-meta">${stats.monthlyHours}h this month</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Skills Progress</div>
            <div class="stat-value">${stats.avgSkillProgress}%</div>
            <div class="stat-meta">${stats.activeSkillsCount} active of ${stats.skillsCount} skills</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Completed Courses</div>
            <div class="stat-value">${stats.completedCourses}/${stats.totalCourses}</div>
            <div class="stat-meta">Certificates & resources</div>
          </div>
        </section>

        <div class="toolbar">
          <div class="segmented">
            <button type="button" class="segmented-btn ${state.tab === 'skills' ? 'active' : ''}" data-ltab="skills">Skills (${skills.length})</button>
            <button type="button" class="segmented-btn ${state.tab === 'resources' ? 'active' : ''}" data-ltab="resources">Courses & Resources (${resources.length})</button>
            <button type="button" class="segmented-btn ${state.tab === 'sessions' ? 'active' : ''}" data-ltab="sessions">Study Sessions (${sessions.length})</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm" id="learn-log-session">+ Log Session</button>
            <button type="button" class="btn btn-sm" id="learn-add-resource">+ Add Resource</button>
            <button type="button" class="btn btn-primary btn-sm" id="learn-add-skill">+ Add Skill</button>
          </div>
        </div>

        <div id="learning-tab-content"></div>
      </div>
    `;

    const tabEl = container.querySelector('#learning-tab-content');

    if (state.tab === 'skills') {
      tabEl.innerHTML = `
        <div class="card mb-2" style="padding:12px 14px;">
          <div class="toolbar">
            <div class="toolbar-group" style="flex:1;">
              <input id="learn-search" class="input" style="min-width:200px;max-width:300px;flex:1;" type="search" placeholder="Search skills..." value="${esc(state.search)}" />
              <select id="learn-cat" class="select">
                <option value="All">All Categories</option>
                ${SKILL_CATEGORIES.map((c) => `<option value="${c}" ${state.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
              <select id="learn-status" class="select">
                <option value="All">All Statuses</option>
                ${SKILL_STATUSES.map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
        ${skills.length === 0
          ? '<div class="empty-state"><p class="empty-state-title">No skills tracked yet</p><p class="empty-state-desc">Add technical, creative, or language skills to track your mastery.</p></div>'
          : `<div class="grid-3">
              ${skills.map((s) => `
                <div class="card" style="display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <div style="font-weight:650;font-size:15px;">${esc(s.name)}</div>
                      <div class="card-subtitle">${esc(s.category)} · ${esc(s.proficiency)}</div>
                    </div>
                    ${statusBadge(s.status)}
                  </div>
                  ${s.description ? `<div style="font-size:12.5px;color:var(--text-secondary);">${esc(s.description)}</div>` : ''}
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                      <span class="text-muted">Mastery</span>
                      <span class="fw-600">${s.progress}%</span>
                    </div>
                    <div class="progress-track"><div class="progress-fill ${s.progress >= 100 ? 'success' : ''}" style="width:${s.progress}%"></div></div>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-muted);padding-top:6px;border-top:1px solid var(--border-subtle);">
                    <span>${Math.round((s.total_minutes / 60) * 10) / 10}h · ${s.resource_count} resources</span>
                    <div>
                      <button type="button" class="btn btn-xs" data-edit-skill="${s.id}">Edit</button>
                      <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-skill="${s.id}">Delete</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>`}
      `;

      tabEl.querySelector('#learn-search').addEventListener('input', window.Utils.debounce((e) => {
        state.search = e.target.value;
        renderLearningPage(container);
      }, 180));
      tabEl.querySelector('#learn-cat').addEventListener('change', (e) => { state.category = e.target.value; renderLearningPage(container); });
      tabEl.querySelector('#learn-status').addEventListener('change', (e) => { state.status = e.target.value; renderLearningPage(container); });
      tabEl.querySelectorAll('[data-edit-skill]').forEach((btn) => {
        btn.addEventListener('click', () => openSkillModal(skills.find((x) => x.id === Number(btn.dataset.editSkill))));
      });
      tabEl.querySelectorAll('[data-del-skill]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await window.Modal.confirm({ title: 'Delete Skill', message: 'Remove this skill from your tracker?' });
          if (!ok) return;
          await window.API.deleteSkill(Number(btn.dataset.delSkill));
          renderLearningPage(container);
        });
      });
    } else if (state.tab === 'resources') {
      tabEl.innerHTML = resources.length === 0
        ? '<div class="empty-state"><p class="empty-state-title">No learning resources yet</p><p class="empty-state-desc">Add courses, books, documentation, and certificates.</p></div>'
        : `<div class="grid-2">
            ${resources.map((r) => `
              <div class="card" style="display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div>
                    <div style="font-weight:650;font-size:15px;">${esc(r.title)}</div>
                    <div class="card-subtitle">${esc(r.resource_type)} ${r.provider ? `· ${esc(r.provider)}` : ''} ${r.skill_name ? `· Skill: ${esc(r.skill_name)}` : ''}</div>
                  </div>
                  ${statusBadge(r.status)}
                </div>
                ${r.description ? `<div style="font-size:12.5px;color:var(--text-secondary);">${esc(r.description)}</div>` : ''}
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                    <span class="text-muted">Completion</span>
                    <span class="fw-600">${r.progress}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${r.progress >= 100 ? 'success' : ''}" style="width:${r.progress}%"></div></div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px solid var(--border-subtle);">
                  <div style="display:flex;gap:6px;">
                    ${r.url ? `<button type="button" class="btn btn-xs" data-open-url="${esc(r.url)}">Open Link ↗</button>` : ''}
                    ${r.certificate_url ? `<button type="button" class="btn btn-xs" data-open-url="${esc(r.certificate_url)}">Certificate ↗</button>` : ''}
                  </div>
                  <div>
                    <button type="button" class="btn btn-xs" data-edit-res="${r.id}">Edit</button>
                    <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-res="${r.id}">Delete</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>`;

      tabEl.querySelectorAll('[data-open-url]').forEach((btn) => {
        btn.addEventListener('click', () => window.API.openExternal(btn.dataset.openUrl));
      });
      tabEl.querySelectorAll('[data-edit-res]').forEach((btn) => {
        btn.addEventListener('click', () => openResourceModal(resources.find((x) => x.id === Number(btn.dataset.editRes))));
      });
      tabEl.querySelectorAll('[data-del-res]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await window.Modal.confirm({ title: 'Delete Resource', message: 'Delete this learning resource?' });
          if (!ok) return;
          await window.API.deleteResource(Number(btn.dataset.delRes));
          renderLearningPage(container);
        });
      });
    } else {
      tabEl.innerHTML = sessions.length === 0
        ? '<div class="empty-state"><p class="empty-state-title">No study sessions logged</p><p class="empty-state-desc">Log focused study blocks to measure weekly and monthly learning hours.</p></div>'
        : `<div class="card table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Duration</th>
                  <th>Skill / Course</th>
                  <th>Description</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${sessions.map((ss) => `
                  <tr>
                    <td>${formatDate(ss.session_date)}</td>
                    <td><span class="badge badge-accent">${ss.duration_minutes} min</span></td>
                    <td>${esc(ss.skill_name || '—')} ${ss.resource_title ? `<span class="text-muted">/ ${esc(ss.resource_title)}</span>` : ''}</td>
                    <td>
                      <div>${esc(ss.description || '—')}</div>
                      ${ss.notes ? `<div class="text-muted" style="font-size:12px;">${esc(ss.notes)}</div>` : ''}
                    </td>
                    <td style="text-align:right;">
                      <button type="button" class="icon-btn-plain danger" data-del-session="${ss.id}" title="Delete session">✕</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>`;

      tabEl.querySelectorAll('[data-del-session]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await window.API.deleteStudySession(Number(btn.dataset.delSession));
          renderLearningPage(container);
        });
      });
    }

    container.querySelectorAll('[data-ltab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.ltab;
        renderLearningPage(container);
      });
    });
    container.querySelector('#learn-add-skill').addEventListener('click', () => openSkillModal());
    container.querySelector('#learn-add-resource').addEventListener('click', () => openResourceModal());
    container.querySelector('#learn-log-session').addEventListener('click', () => openSessionModal());
  }

  window.LearningModule = { render: renderLearningPage };
})();
