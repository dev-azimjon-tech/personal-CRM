(function () {
  function renderTaskRow(task, options = {}) {
    const { esc, formatDate, priorityBadge, deadlineState } = window.Utils;
    const isCompleted = task.status === 'Completed';
    const dState = deadlineState(task.due_date, isCompleted);
    const subDone = (task.subtasks || []).filter((s) => s.completed).length;
    const subTotal = (task.subtasks || []).length;

    const dueClass = dState === 'overdue' ? 'text-danger fw-600' : (dState === 'today' ? 'text-warning fw-600' : '');

    return `
      <div class="task-row ${isCompleted ? 'completed' : ''}" data-task-id="${task.id}">
        <button type="button" class="task-check ${isCompleted ? 'checked' : ''}" data-action="toggle-task" data-id="${task.id}" title="${isCompleted ? 'Reopen task' : 'Complete task'}">
          ${isCompleted ? '<svg class="icon-xs" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M3.5 8.5l3 3 6-6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}
        </button>

        <div class="task-body">
          <div class="task-title-line">
            <span class="task-title">${esc(task.title)}</span>
            ${priorityBadge(task.priority)}
            ${task.status === 'In Progress' ? '<span class="badge badge-accent">In Progress</span>' : ''}
            ${task.recurrence && task.recurrence !== 'none' ? `<span class="badge">↻ ${esc(task.recurrence)}</span>` : ''}
          </div>
          ${task.description ? `<div class="task-desc">${esc(task.description)}</div>` : ''}
          <div class="task-meta">
            ${task.due_date ? `<span class="${dueClass}">Due ${formatDate(task.due_date)}</span>` : '<span>Inbox (no date)</span>'}
            ${task.category ? `<span>• ${esc(task.category)}</span>` : ''}
            ${task.project_title ? `<span class="badge">${esc(task.project_title)}</span>` : ''}
            ${task.goal_title ? `<span class="badge badge-info">Goal: ${esc(task.goal_title)}</span>` : ''}
            ${subTotal > 0 ? `<span>• Subtasks ${subDone}/${subTotal}</span>` : ''}
          </div>

          ${options.showSubtasks && subTotal > 0 ? `
            <div class="subtask-preview">
              ${task.subtasks.map((s) => `
                <label class="subtask-item ${s.completed ? 'done' : ''}" style="cursor:pointer;">
                  <input type="checkbox" data-action="toggle-subtask" data-subtask-id="${s.id}" ${s.completed ? 'checked' : ''} />
                  <span>${esc(s.title)}</span>
                </label>
              `).join('')}
            </div>
          ` : ''}
        </div>

        ${options.compact ? '' : `
          <div class="toolbar-group">
            <button type="button" class="icon-btn-plain" data-action="edit-task" data-id="${task.id}" title="Edit task">
              <svg class="icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M13.8 3.8l2.4 2.4L7 15.4H4.6V13l9.2-9.2z" stroke-linejoin="round"/></svg>
            </button>
            <button type="button" class="icon-btn-plain danger" data-action="delete-task" data-id="${task.id}" title="Delete task">
              <svg class="icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.5 6h11M8 6V4.2h4V6M6.5 6l.8 10h5.4l.8-10" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </div>
        `}
      </div>
    `;
  }

  window.TaskCard = { render: renderTaskRow };
})();
