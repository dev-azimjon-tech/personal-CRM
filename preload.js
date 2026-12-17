const { contextBridge, ipcRenderer } = require('electron');

const VALID_CHANNELS = new Set([
  // App & Settings
  'app:getInfo',
  'app:notify',
  'app:openExternal',
  'settings:get',
  'settings:update',

  // Dashboard & Search
  'dashboard:get',
  'search:global',
  'activity:recent',

  // Goals
  'goals:list',
  'goals:get',
  'goals:create',
  'goals:update',
  'goals:delete',
  'goals:addMilestone',
  'goals:toggleMilestone',
  'goals:deleteMilestone',

  // Projects
  'projects:list',
  'projects:get',
  'projects:create',
  'projects:update',
  'projects:delete',
  'projects:addMilestone',
  'projects:toggleMilestone',
  'projects:deleteMilestone',

  // Tasks & Subtasks
  'tasks:list',
  'tasks:get',
  'tasks:create',
  'tasks:update',
  'tasks:toggleComplete',
  'tasks:delete',
  'tasks:addSubtask',
  'tasks:toggleSubtask',
  'tasks:deleteSubtask',

  // Learning & Skills
  'skills:list',
  'skills:create',
  'skills:update',
  'skills:delete',
  'resources:list',
  'resources:create',
  'resources:update',
  'resources:delete',
  'sessions:list',
  'sessions:create',
  'sessions:delete',
  'learning:stats',

  // Finance
  'transactions:list',
  'transactions:create',
  'transactions:update',
  'transactions:delete',
  'budgets:list',
  'budgets:upsert',
  'budgets:delete',
  'savings:list',
  'savings:create',
  'savings:update',
  'savings:delete',
  'finance:overview',

  // Notes & Tags
  'notes:list',
  'notes:get',
  'notes:create',
  'notes:update',
  'notes:togglePin',
  'notes:delete',
  'notes:tags',

  // Habits & Journal
  'habits:list',
  'habits:create',
  'habits:update',
  'habits:delete',
  'habits:toggle',
  'journal:list',
  'journal:getByDate',
  'journal:upsert',
  'journal:delete',

  // Data Management & Backups
  'data:getDbInfo',
  'data:revealDb',
  'data:exportJson',
  'data:importJson',
  'data:createBackup',
  'data:restoreBackup',
  'data:resetAll'
]);

const VALID_EVENTS = new Set([
  'menu:navigate',
  'menu:new-task',
  'menu:global-search',
  'menu:toggle-theme',
  'menu:export-json',
  'menu:create-backup',
  'menu:restore-backup'
]);

function invoke(channel, payload) {
  if (!VALID_CHANNELS.has(channel)) {
    return Promise.reject(new Error(`Unauthorized IPC channel: ${channel}`));
  }
  return ipcRenderer.invoke(channel, payload);
}

function on(channel, callback) {
  if (!VALID_EVENTS.has(channel) || typeof callback !== 'function') {
    return () => {};
  }
  const subscription = (_event, data) => callback(data);
  ipcRenderer.on(channel, subscription);
  return () => ipcRenderer.removeListener(channel, subscription);
}

contextBridge.exposeInMainWorld('crmApi', {
  invoke,
  on
});
