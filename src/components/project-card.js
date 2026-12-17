(function () {
  function renderProjectCard(project) {
    const { esc, formatDate, statusBadge, priorityBadge, deadlineState } = window.Utils;
    const isCompleted = project.status === 'Completed';
    const dState = deadlineState(project.deadline, isCompleted);
    const fillClass = project.progress >= 100 ? 'success' : '';

    return `
      <div class="card" style="display:flex;flex-direction:column;gap:12px;cursor:pointer;" data-action="open-project" data-id="${project.id}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
          <div style="min-width:0;">
            <div style="font-weight:650;font-size:15px;color:var(--text-primary);" class="text-truncate">${esc(project.title)}</div>
            ${project.goal_title ? `<div class="card-subtitle">Goal: ${esc(project.goal_title)}</div>` : ''}
          </div>
          ${statusBadge(project.status)}
        </div>

        ${project.description ? `<div style="font-size:13px;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${esc(project.description)}</div>` : ''}

        <div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
            <span class="text-muted">Progress ${project.manual_progress ? '(manual)' : '(auto)'}</span>
            <span class="fw-600">${project.progress}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${fillClass}" style="width:${project.progress}%"></div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--text-muted);padding-top:4px;border-top:1px solid var(--border-subtle);">
          <div style="display:flex;align-items:center;gap:8px;">
            ${priorityBadge(project.priority)}
            <span>${project.completed_task_count || 0}/${project.task_count || 0} tasks</span>
          </div>
          <span class="${dState === 'overdue' ? 'text-danger fw-600' : ''}">
            ${project.deadline ? `Due ${formatDate(project.deadline)}` : 'No deadline'}
          </span>
        </div>
      </div>
    `;
  }

  window.ProjectCard = { render: renderProjectCard };
})();
