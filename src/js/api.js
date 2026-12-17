(function () {
  async function call(channel, payload) {
    if (!window.crmApi || typeof window.crmApi.invoke !== 'function') {
      throw new Error('IPC bridge unavailable.');
    }
    const res = await window.crmApi.invoke(channel, payload);
    if (!res || !res.ok) {
      throw new Error((res && res.error) || 'Operation failed');
    }
    return res.data;
  }

  window.API = {
    getAppInfo: () => call('app:getInfo'),
    notify: (title, body) => call('app:notify', { title, body }),
    openExternal: (url) => call('app:openExternal', url),

    getSettings: () => call('settings:get'),
    updateSettings: (updates) => call('settings:update', updates),

    getDashboard: () => call('dashboard:get'),
    globalSearch: (query) => call('search:global', query),
    getRecentActivity: (limit) => call('activity:recent', limit),

    // Goals
    getGoals: (filters) => call('goals:list', filters),
    getGoal: (id) => call('goals:get', id),
    createGoal: (data) => call('goals:create', data),
    updateGoal: (id, data) => call('goals:update', { id, data }),
    deleteGoal: (id) => call('goals:delete', id),
    addGoalMilestone: (goalId, data) => call('goals:addMilestone', { goalId, data }),
    toggleGoalMilestone: (milestoneId) => call('goals:toggleMilestone', milestoneId),
    deleteGoalMilestone: (milestoneId) => call('goals:deleteMilestone', milestoneId),

    // Projects
    getProjects: (filters) => call('projects:list', filters),
    getProject: (id) => call('projects:get', id),
    createProject: (data) => call('projects:create', data),
    updateProject: (id, data) => call('projects:update', { id, data }),
    deleteProject: (id) => call('projects:delete', id),
    addProjectMilestone: (projectId, data) => call('projects:addMilestone', { projectId, data }),
    toggleProjectMilestone: (milestoneId) => call('projects:toggleMilestone', milestoneId),
    deleteProjectMilestone: (milestoneId) => call('projects:deleteMilestone', milestoneId),

    // Tasks
    getTasks: (filters) => call('tasks:list', filters),
    getTask: (id) => call('tasks:get', id),
    createTask: (data) => call('tasks:create', data),
    updateTask: (id, data) => call('tasks:update', { id, data }),
    toggleTaskComplete: (id) => call('tasks:toggleComplete', id),
    deleteTask: (id) => call('tasks:delete', id),
    addSubtask: (taskId, title) => call('tasks:addSubtask', { taskId, title }),
    toggleSubtask: (subtaskId) => call('tasks:toggleSubtask', subtaskId),
    deleteSubtask: (subtaskId) => call('tasks:deleteSubtask', subtaskId),

    // Learning
    getSkills: (filters) => call('skills:list', filters),
    createSkill: (data) => call('skills:create', data),
    updateSkill: (id, data) => call('skills:update', { id, data }),
    deleteSkill: (id) => call('skills:delete', id),
    getResources: (filters) => call('resources:list', filters),
    createResource: (data) => call('resources:create', data),
    updateResource: (id, data) => call('resources:update', { id, data }),
    deleteResource: (id) => call('resources:delete', id),
    getStudySessions: (filters) => call('sessions:list', filters),
    createStudySession: (data) => call('sessions:create', data),
    deleteStudySession: (id) => call('sessions:delete', id),
    getLearningStats: () => call('learning:stats'),

    // Finance
    getTransactions: (filters) => call('transactions:list', filters),
    createTransaction: (data) => call('transactions:create', data),
    updateTransaction: (id, data) => call('transactions:update', { id, data }),
    deleteTransaction: (id) => call('transactions:delete', id),
    getBudgets: (month) => call('budgets:list', month),
    upsertBudget: (data) => call('budgets:upsert', data),
    deleteBudget: (id) => call('budgets:delete', id),
    getSavingsGoals: () => call('savings:list'),
    createSavingsGoal: (data) => call('savings:create', data),
    updateSavingsGoal: (id, data) => call('savings:update', { id, data }),
    deleteSavingsGoal: (id) => call('savings:delete', id),
    getFinanceOverview: (month) => call('finance:overview', month),

    // Notes
    getNotes: (filters) => call('notes:list', filters),
    getNote: (id) => call('notes:get', id),
    createNote: (data) => call('notes:create', data),
    updateNote: (id, data) => call('notes:update', { id, data }),
    toggleNotePin: (id) => call('notes:togglePin', id),
    deleteNote: (id) => call('notes:delete', id),
    getAllTags: () => call('notes:tags'),

    // Habits & Journal
    getHabits: (filters) => call('habits:list', filters),
    createHabit: (data) => call('habits:create', data),
    updateHabit: (id, data) => call('habits:update', { id, data }),
    deleteHabit: (id) => call('habits:delete', id),
    toggleHabit: (habitId, date) => call('habits:toggle', { habitId, date }),
    getJournalEntries: (filters) => call('journal:list', filters),
    getJournalByDate: (date) => call('journal:getByDate', date),
    upsertJournalEntry: (data) => call('journal:upsert', data),
    deleteJournalEntry: (id) => call('journal:delete', id),

    // Data Management
    getDbInfo: () => call('data:getDbInfo'),
    revealDb: () => call('data:revealDb'),
    exportJson: () => call('data:exportJson'),
    importJson: () => call('data:importJson'),
    createBackup: () => call('data:createBackup'),
    restoreBackup: () => call('data:restoreBackup'),
    resetAll: () => call('data:resetAll')
  };
})();
