(function () {
  async function renderDashboard(container) {
    const data = await window.API.getDashboard();
    const { esc, formatDate, formatMoney, greetingText, fullDateDisplay, statusBadge } = window.Utils;

    const motivationalPool = [
      'Small consistent steps compound into remarkable results.',
      'Focus on high-leverage work before busyness takes over.',
      'Clarity comes from action, not endless planning.',
      'Protect your deep work blocks and track what matters.'
    ];
    const motto = motivationalPool[new Date().getDate() % motivationalPool.length];

    container.innerHTML = `
      <div class="page-container">
        <!-- A. Welcome Section & I. Quick Actions -->
        <section class="welcome-banner">
          <div>
            <h2 class="welcome-title">${greetingText()}</h2>
            <p class="welcome-sub">${esc(fullDateDisplay())} — ${esc(motto)}</p>
          </div>
          <div class="quick-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="qa-add-task">+ Add Task</button>
            <button type="button" class="btn btn-sm" id="qa-add-goal">+ Add Goal</button>
            <button type="button" class="btn btn-sm" id="qa-add-project">+ Add Project</button>
            <button type="button" class="btn btn-sm" id="qa-add-note">+ Add Note</button>
            <button type="button" class="btn btn-sm" id="qa-add-tx">+ Add Transaction</button>
          </div>
        </section>

        <!-- B. Today's Overview + G. Finance + E. Habits + F. Learning KPI Strip -->
        <section class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Tasks Overview</div>
            <div class="stat-value">${data.tasks.remaining} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">remaining</span></div>
            <div class="stat-meta">
              <span class="text-success">${data.tasks.completed} done</span>
              <span>•</span>
              <span class="${data.tasks.overdue > 0 ? 'text-danger fw-600' : ''}">${data.tasks.overdue} overdue</span>
              <span>•</span>
              <span>${data.tasks.total} total</span>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-label">Goals & Projects</div>
            <div class="stat-value">${data.goals.activeCount} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">goals</span> · ${data.projects.activeCount} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">projects</span></div>
            <div class="stat-meta">
              <span>Goals avg ${data.goals.avgProgress}%</span>
              <span>•</span>
              <span>Projects avg ${data.projects.avgProgress}%</span>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-label">Habits & Learning</div>
            <div class="stat-value">${data.habits.completedToday}/${data.habits.totalActive} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">today</span></div>
            <div class="stat-meta">
              <span>${data.habits.weeklyConsistency}% weekly</span>
              <span>•</span>
              <span>${data.learning.weeklyHours}h study (7d)</span>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-label">Monthly Finance</div>
            <div class="stat-value ${data.finance.monthlyNet < 0 ? 'text-danger' : ''}">${formatMoney(data.finance.monthlyNet)}</div>
            <div class="stat-meta">
              <span class="text-success">+${formatMoney(data.finance.monthlyIncome)}</span>
              <span>•</span>
              <span class="text-danger">-${formatMoney(data.finance.monthlyExpenses)}</span>
            </div>
          </div>
        </section>

        <!-- Today's Tasks & Habit Quick Check -->
        <section class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Today's Focus (${data.tasks.dueToday})</h3>
                <div class="card-subtitle">${data.tasks.overdue > 0 ? `${data.tasks.overdue} overdue task(s) need attention` : 'Due today'}</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="tasks">View all</button>
            </div>
            ${data.tasks.todayList.length === 0 && data.tasks.overdueList.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No tasks due today. Use + Add Task to schedule your day.</p>'
              : `<div class="task-list">
                  ${[...data.tasks.overdueList, ...data.tasks.todayList].slice(0, 6).map((t) => window.TaskCard.render(t, { compact: true })).join('')}
                </div>`}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Daily Habits</h3>
                <div class="card-subtitle">Weekly consistency: ${data.habits.weeklyConsistency}%</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="habits">Habits & Journal</button>
            </div>
            ${data.habits.list.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No active habits yet.</p>'
              : data.habits.list.map((h) => `
                <div class="list-item-row">
                  <div>
                    <div class="fw-600" style="font-size:13.5px;">${esc(h.title)}</div>
                    <div class="text-muted" style="font-size:12px;">Streak: ${h.currentStreak} • Weekly: ${h.weeklyConsistency}%</div>
                  </div>
                  <button type="button" class="btn btn-xs ${h.completedToday ? 'btn-primary' : ''}" data-dash-habit="${h.id}">
                    ${h.completedToday ? '✓ Done' : 'Complete'}
                  </button>
                </div>
              `).join('')}
          </div>
        </section>

        <!-- Goals & Projects Overview -->
        <section class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Active Goals</h3>
                <div class="card-subtitle">Average completion: ${data.goals.avgProgress}%</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="goals">All Goals</button>
            </div>
            ${data.goals.activeList.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No active goals.</p>'
              : data.goals.activeList.map((g) => `
                <div style="margin-bottom:12px;cursor:pointer;" data-dash-goal="${g.id}">
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                    <span class="fw-600">${esc(g.title)}</span>
                    <span class="text-muted">${g.progress}% ${g.target_date ? `· ${formatDate(g.target_date)}` : ''}</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${g.progress}%"></div></div>
                </div>
              `).join('')}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Active Projects & Milestones</h3>
                <div class="card-subtitle">Average progress: ${data.projects.avgProgress}%</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="projects">All Projects</button>
            </div>
            ${data.projects.activeList.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No active projects.</p>'
              : data.projects.activeList.map((p) => `
                <div style="margin-bottom:12px;cursor:pointer;" data-dash-project="${p.id}">
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                    <span class="fw-600">${esc(p.title)}</span>
                    <span class="text-muted">${p.progress}% · ${p.completed_task_count}/${p.task_count} tasks</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${p.progress}%"></div></div>
                </div>
              `).join('')}
            ${data.projects.upcomingMilestones.length > 0 ? `
              <div style="border-top:1px solid var(--border-subtle);padding-top:10px;margin-top:8px;">
                <div class="stat-label" style="margin-bottom:6px;">Upcoming Milestones</div>
                ${data.projects.upcomingMilestones.slice(0, 3).map((m) => `
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:3px 0;">
                    <span>• ${esc(m.title)} <span class="text-muted">(${esc(m.project_title)})</span></span>
                    <span class="text-muted">${m.due_date ? formatDate(m.due_date) : ''}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </section>

        <!-- Learning, Finance & Recent Activity -->
        <section class="grid-3">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Learning Overview</h3>
                <div class="card-subtitle">${data.learning.totalHours}h total · ${data.learning.activeSkillsCount} active skills</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="learning">Open</button>
            </div>
            ${data.learning.recentSessions.length === 0
              ? '<p class="text-muted" style="font-size:13px;">No study sessions logged yet.</p>'
              : data.learning.recentSessions.map((s) => `
                <div class="list-item-row">
                  <div style="min-width:0;">
                    <div class="text-truncate fw-600" style="font-size:13px;">${esc(s.skill_name || s.resource_title || s.description || 'Study session')}</div>
                    <div class="text-muted" style="font-size:11.5px;">${formatDate(s.session_date)}</div>
                  </div>
                  <span class="badge badge-accent">${s.duration_minutes}m</span>
                </div>
              `).join('')}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Finance Snapshot</h3>
                <div class="card-subtitle">Total balance: ${formatMoney(data.finance.totalBalance)}</div>
              </div>
              <button type="button" class="btn btn-xs" data-nav="finance">Open</button>
            </div>
            <div class="list-item-row">
              <span class="text-muted">Monthly Income</span>
              <span class="text-success fw-600">${formatMoney(data.finance.monthlyIncome)}</span>
            </div>
            <div class="list-item-row">
              <span class="text-muted">Monthly Expenses</span>
              <span class="text-danger fw-600">${formatMoney(data.finance.monthlyExpenses)}</span>
            </div>
            <div style="margin-top:12px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
                <span class="text-muted">Savings Goals Progress</span>
                <span class="fw-600">${data.finance.savingsProgress}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill success" style="width:${data.finance.savingsProgress}%"></div></div>
              <div class="text-muted" style="font-size:11.5px;margin-top:4px;">${formatMoney(data.finance.savingsCurrent)} of ${formatMoney(data.finance.savingsTarget)}</div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Recent Activity</h3>
            </div>
            ${data.recent.completedTasks.length === 0 && data.recent.updatedProjects.length === 0 && data.recent.createdNotes.length === 0
              ? '<p class="text-muted" style="font-size:13px;">Your recent updates will appear here.</p>'
              : `
                ${data.recent.completedTasks.slice(0, 3).map((t) => `
                  <div class="list-item-row">
                    <span class="text-truncate" style="font-size:12.5px;">✓ ${esc(t.title)}</span>
                    <span class="badge badge-success">Task</span>
                  </div>
                `).join('')}
                ${data.recent.updatedProjects.slice(0, 2).map((p) => `
                  <div class="list-item-row">
                    <span class="text-truncate" style="font-size:12.5px;">📁 ${esc(p.title)}</span>
                    ${statusBadge(p.status)}
                  </div>
                `).join('')}
                ${data.recent.createdNotes.slice(0, 2).map((n) => `
                  <div class="list-item-row">
                    <span class="text-truncate" style="font-size:12.5px;">📝 ${esc(n.title)}</span>
                    <span class="badge">${esc(n.category)}</span>
                  </div>
                `).join('')}
              `}
          </div>
        </section>
      </div>
    `;

    // Quick actions
    container.querySelector('#qa-add-task').addEventListener('click', () => window.TasksModule.openModal(null, { due_date: data.today }));
    container.querySelector('#qa-add-goal').addEventListener('click', () => window.GoalsModule.openModal());
    container.querySelector('#qa-add-project').addEventListener('click', () => window.ProjectsModule.openModal());
    container.querySelector('#qa-add-note').addEventListener('click', () => window.NotesModule.openNewModal());
    container.querySelector('#qa-add-tx').addEventListener('click', () => window.FinanceModule.openTransactionModal());

    // Navigation shortcuts
    container.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => window.Router.navigate(btn.dataset.nav));
    });
    container.querySelectorAll('[data-dash-goal]').forEach((el) => {
      el.addEventListener('click', () => window.GoalsModule.openDetail(Number(el.dataset.dashGoal)));
    });
    container.querySelectorAll('[data-dash-project]').forEach((el) => {
      el.addEventListener('click', () => window.ProjectsModule.openDetail(Number(el.dataset.dashProject)));
    });

    // Complete habit directly from dashboard
    container.querySelectorAll('[data-dash-habit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.API.toggleHabit(Number(btn.dataset.dashHabit), data.today);
        renderDashboard(container);
      });
    });

    // Task checkboxes inside dashboard
    window.TasksModule.bindTaskRowEvents(container, () => renderDashboard(container));
  }

  window.DashboardModule = { render: renderDashboard };
})();
