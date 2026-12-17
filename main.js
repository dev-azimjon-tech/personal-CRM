const fs = require('fs');
const path = require('path');
const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  dialog,
  shell,
  Notification,
  nativeTheme
} = require('electron');
const { PersonalCRMDatabase, todayISO } = require('./database/database');

app.setName('Personal CRM');

let mainWindow = null;
let crmDb = null;
let boundsSaveTimer = null;

function getDbFilePath() {
  return path.join(app.getPath('userData'), 'personal-crm.sqlite');
}

function parseBounds(raw) {
  const defaults = { width: 1340, height: 860 };
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw);
    return {
      width: Math.max(960, Math.min(3000, Number(parsed.width) || defaults.width)),
      height: Math.max(640, Math.min(2000, Number(parsed.height) || defaults.height)),
      x: typeof parsed.x === 'number' ? parsed.x : undefined,
      y: typeof parsed.y === 'number' ? parsed.y : undefined,
      isMaximized: Boolean(parsed.isMaximized)
    };
  } catch (_) {
    return defaults;
  }
}

function saveWindowBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || !crmDb) return;
  try {
    const isMaximized = mainWindow.isMaximized();
    const bounds = mainWindow.getNormalBounds();
    crmDb.updateSettings({
      windowBounds: JSON.stringify({
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
        isMaximized
      })
    });
  } catch (_) {
    // Ignore on shutdown
  }
}

function scheduleSaveWindowBounds() {
  clearTimeout(boundsSaveTimer);
  boundsSaveTimer = setTimeout(saveWindowBounds, 300);
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function createApplicationMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              {
                label: 'Settings…',
                accelerator: 'CmdOrCtrl+,',
                click: () => sendToRenderer('menu:navigate', 'settings')
              },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Task',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendToRenderer('menu:new-task')
        },
        {
          label: 'Global Search',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendToRenderer('menu:global-search')
        },
        { type: 'separator' },
        {
          label: 'Create Backup…',
          click: () => sendToRenderer('menu:create-backup')
        },
        {
          label: 'Restore Backup…',
          click: () => sendToRenderer('menu:restore-backup')
        },
        {
          label: 'Export JSON…',
          click: () => sendToRenderer('menu:export-json')
        },
        ...(!isMac ? [{ type: 'separator' }, { role: 'quit' }] : [])
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Dashboard',
          accelerator: 'CmdOrCtrl+1',
          click: () => sendToRenderer('menu:navigate', 'dashboard')
        },
        {
          label: 'Goals',
          accelerator: 'CmdOrCtrl+2',
          click: () => sendToRenderer('menu:navigate', 'goals')
        },
        {
          label: 'Tasks',
          accelerator: 'CmdOrCtrl+3',
          click: () => sendToRenderer('menu:navigate', 'tasks')
        },
        {
          label: 'Projects',
          accelerator: 'CmdOrCtrl+4',
          click: () => sendToRenderer('menu:navigate', 'projects')
        },
        {
          label: 'Learning & Skills',
          accelerator: 'CmdOrCtrl+5',
          click: () => sendToRenderer('menu:navigate', 'learning')
        },
        {
          label: 'Finance',
          accelerator: 'CmdOrCtrl+6',
          click: () => sendToRenderer('menu:navigate', 'finance')
        },
        {
          label: 'Knowledge & Notes',
          accelerator: 'CmdOrCtrl+7',
          click: () => sendToRenderer('menu:navigate', 'notes')
        },
        {
          label: 'Habits & Journal',
          accelerator: 'CmdOrCtrl+8',
          click: () => sendToRenderer('menu:navigate', 'habits')
        },
        { type: 'separator' },
        {
          label: 'Toggle Dark Mode',
          accelerator: 'CmdOrCtrl+Shift+D',
          click: () => sendToRenderer('menu:toggle-theme')
        },
        ...(!app.isPackaged
          ? [
              { type: 'separator' },
              { role: 'reload' },
              { role: 'toggleDevTools' }
            ]
          : []),
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' }, { role: 'front' }]
          : [{ role: 'close' }])
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const settings = crmDb.getSettings();
  const bounds = parseBounds(settings.windowBounds);

  const iconPath = path.join(__dirname, 'assets', 'icons', 'icon.png');
  if (!app.isPackaged && process.platform === 'darwin' && app.dock && fs.existsSync(iconPath)) {
    try {
      app.dock.setIcon(iconPath);
    } catch (_) {
      // Ignore if running headless
    }
  }

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 960,
    minHeight: 640,
    title: 'Personal CRM',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 17 },
    backgroundColor: settings.theme === 'dark' ? '#111318' : '#f7f8fa',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  if (bounds.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('resize', scheduleSaveWindowBounds);
  mainWindow.on('move', scheduleSaveWindowBounds);
  mainWindow.on('close', saveWindowBounds);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Security: prevent arbitrary navigation or popup windows
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const filePrefix = `file://${path.join(__dirname, 'src')}`;
    if (!url.startsWith(filePrefix)) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

function registerIpcHandlers() {
  const handle = (channel, fn) => {
    ipcMain.handle(channel, async (_event, payload) => {
      try {
        const data = await fn(payload);
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message || 'Unexpected error' };
      }
    });
  };

  // App & Settings
  handle('app:getInfo', () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    userData: app.getPath('userData'),
    dbPath: crmDb.dbPath
  }));

  handle('app:notify', ({ title, body }) => {
    if (Notification.isSupported()) {
      new Notification({
        title: String(title || 'Personal CRM'),
        body: String(body || '')
      }).show();
      return { sent: true };
    }
    return { sent: false };
  });

  handle('app:openExternal', (url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
      return { opened: true };
    }
    throw new Error('Only http:// and https:// URLs can be opened.');
  });

  handle('settings:get', () => crmDb.getSettings());
  handle('settings:update', (updates) => {
    const next = crmDb.updateSettings(updates);
    if (updates && updates.theme) {
      nativeTheme.themeSource = updates.theme === 'dark' ? 'dark' : 'light';
    }
    return next;
  });

  // Dashboard & Search
  handle('dashboard:get', () => crmDb.getDashboardData());
  handle('search:global', (query) => crmDb.globalSearch(query));
  handle('activity:recent', (limit) => crmDb.getRecentActivity(limit));

  // Goals
  handle('goals:list', (filters) => crmDb.getGoals(filters || {}));
  handle('goals:get', (id) => crmDb.getGoalById(id));
  handle('goals:create', (data) => crmDb.createGoal(data));
  handle('goals:update', ({ id, data }) => crmDb.updateGoal(id, data));
  handle('goals:delete', (id) => crmDb.deleteGoal(id));
  handle('goals:addMilestone', ({ goalId, data }) => crmDb.addGoalMilestone(goalId, data));
  handle('goals:toggleMilestone', (milestoneId) => crmDb.toggleGoalMilestone(milestoneId));
  handle('goals:deleteMilestone', (milestoneId) => crmDb.deleteGoalMilestone(milestoneId));

  // Projects
  handle('projects:list', (filters) => crmDb.getProjects(filters || {}));
  handle('projects:get', (id) => crmDb.getProjectById(id));
  handle('projects:create', (data) => crmDb.createProject(data));
  handle('projects:update', ({ id, data }) => crmDb.updateProject(id, data));
  handle('projects:delete', (id) => crmDb.deleteProject(id));
  handle('projects:addMilestone', ({ projectId, data }) => crmDb.addProjectMilestone(projectId, data));
  handle('projects:toggleMilestone', (milestoneId) => crmDb.toggleProjectMilestone(milestoneId));
  handle('projects:deleteMilestone', (milestoneId) => crmDb.deleteProjectMilestone(milestoneId));

  // Tasks & Subtasks
  handle('tasks:list', (filters) => crmDb.getTasks(filters || {}));
  handle('tasks:get', (id) => crmDb.getTaskById(id));
  handle('tasks:create', (data) => crmDb.createTask(data));
  handle('tasks:update', ({ id, data }) => crmDb.updateTask(id, data));
  handle('tasks:toggleComplete', (id) => crmDb.toggleTaskComplete(id));
  handle('tasks:delete', (id) => crmDb.deleteTask(id));
  handle('tasks:addSubtask', ({ taskId, title }) => crmDb.addSubtask(taskId, title));
  handle('tasks:toggleSubtask', (subtaskId) => crmDb.toggleSubtask(subtaskId));
  handle('tasks:deleteSubtask', (subtaskId) => crmDb.deleteSubtask(subtaskId));

  // Learning & Skills
  handle('skills:list', (filters) => crmDb.getSkills(filters || {}));
  handle('skills:create', (data) => crmDb.createSkill(data));
  handle('skills:update', ({ id, data }) => crmDb.updateSkill(id, data));
  handle('skills:delete', (id) => crmDb.deleteSkill(id));
  handle('resources:list', (filters) => crmDb.getLearningResources(filters || {}));
  handle('resources:create', (data) => crmDb.createLearningResource(data));
  handle('resources:update', ({ id, data }) => crmDb.updateLearningResource(id, data));
  handle('resources:delete', (id) => crmDb.deleteLearningResource(id));
  handle('sessions:list', (filters) => crmDb.getStudySessions(filters || {}));
  handle('sessions:create', (data) => crmDb.createStudySession(data));
  handle('sessions:delete', (id) => crmDb.deleteStudySession(id));
  handle('learning:stats', () => crmDb.getLearningStats());

  // Finance
  handle('transactions:list', (filters) => crmDb.getTransactions(filters || {}));
  handle('transactions:create', (data) => crmDb.createTransaction(data));
  handle('transactions:update', ({ id, data }) => crmDb.updateTransaction(id, data));
  handle('transactions:delete', (id) => crmDb.deleteTransaction(id));
  handle('budgets:list', (month) => crmDb.getBudgets(month));
  handle('budgets:upsert', (data) => crmDb.upsertBudget(data));
  handle('budgets:delete', (id) => crmDb.deleteBudget(id));
  handle('savings:list', () => crmDb.getSavingsGoals());
  handle('savings:create', (data) => crmDb.createSavingsGoal(data));
  handle('savings:update', ({ id, data }) => crmDb.updateSavingsGoal(id, data));
  handle('savings:delete', (id) => crmDb.deleteSavingsGoal(id));
  handle('finance:overview', (month) => crmDb.getFinanceOverview(month));

  // Notes & Tags
  handle('notes:list', (filters) => crmDb.getNotes(filters || {}));
  handle('notes:get', (id) => crmDb.getNoteById(id));
  handle('notes:create', (data) => crmDb.createNote(data));
  handle('notes:update', ({ id, data }) => crmDb.updateNote(id, data));
  handle('notes:togglePin', (id) => crmDb.toggleNotePin(id));
  handle('notes:delete', (id) => crmDb.deleteNote(id));
  handle('notes:tags', () => crmDb.getAllTags());

  // Habits & Journal
  handle('habits:list', (filters) => crmDb.getHabits(filters || {}));
  handle('habits:create', (data) => crmDb.createHabit(data));
  handle('habits:update', ({ id, data }) => crmDb.updateHabit(id, data));
  handle('habits:delete', (id) => crmDb.deleteHabit(id));
  handle('habits:toggle', ({ habitId, date }) => crmDb.toggleHabitCompletion(habitId, date));
  handle('journal:list', (filters) => crmDb.getJournalEntries(filters || {}));
  handle('journal:getByDate', (date) => crmDb.getJournalEntryByDate(date));
  handle('journal:upsert', (data) => crmDb.upsertJournalEntry(data));
  handle('journal:delete', (id) => crmDb.deleteJournalEntry(id));

  // Data Management & Backups
  handle('data:getDbInfo', () => crmDb.getDatabaseInfo());
  handle('data:revealDb', () => {
    shell.showItemInFolder(crmDb.dbPath);
    return { revealed: true };
  });

  handle('data:exportJson', async () => {
    const defaultName = `Personal-CRM-Export-${todayISO()}.json`;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Personal CRM Data (JSON)',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePath) return { canceled: true };

    const payload = crmDb.exportJson();
    fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { canceled: false, path: res.filePath };
  });

  handle('data:importJson', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Personal CRM Data (JSON)',
      properties: ['openFile'],
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) return { canceled: true };

    const filePath = res.filePaths[0];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || parsed.app !== 'Personal CRM' || !parsed.data) {
      throw new Error('Selected file is not a valid Personal CRM JSON export.');
    }

    const confirm = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancel', 'Import & Replace Current Data'],
      defaultId: 0,
      cancelId: 0,
      title: 'Confirm JSON Import',
      message: 'Replace current data with imported JSON?',
      detail: `File: ${path.basename(filePath)}\nExported: ${parsed.exportedAt || 'Unknown'}\n\nThis will replace all existing records in Personal CRM.`
    });

    if (confirm.response !== 1) return { canceled: true };
    const result = crmDb.importJson(parsed);
    return { canceled: false, ...result };
  });

  handle('data:createBackup', async () => {
    const defaultName = `Personal-CRM-Backup-${todayISO()}.sqlite`;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Create SQLite Database Backup',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }]
    });
    if (res.canceled || !res.filePath) return { canceled: true };

    const out = await crmDb.createBackup(res.filePath);
    if (Notification.isSupported()) {
      new Notification({
        title: 'Backup Created',
        body: `Saved database backup to ${path.basename(res.filePath)}`
      }).show();
    }
    return { canceled: false, ...out };
  });

  handle('data:restoreBackup', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore SQLite Database Backup',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }]
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) return { canceled: true };

    const backupPath = res.filePaths[0];
    const validation = crmDb.validateBackup(backupPath);
    const c = validation.counts;

    const confirm = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancel', 'Restore Backup'],
      defaultId: 0,
      cancelId: 0,
      title: 'Confirm Database Restore',
      message: 'Restore database from backup?',
      detail: `Backup verified successfully (${path.basename(backupPath)}).\n\nContents: ${c.goals} goals, ${c.projects} projects, ${c.tasks} tasks, ${c.notes} notes, ${c.habits} habits, ${c.transactions} transactions.\n\nCurrent database will be replaced.`
    });

    if (confirm.response !== 1) return { canceled: true };
    const restored = crmDb.restoreBackup(backupPath);
    return { canceled: false, ...restored };
  });

  handle('data:resetAll', async () => {
    const confirm = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancel', 'Reset Everything'],
      defaultId: 0,
      cancelId: 0,
      title: 'Reset All Application Data',
      message: 'Are you absolutely sure you want to delete all data?',
      detail: 'All goals, tasks, projects, learning records, transactions, notes, habits, and journal entries will be permanently erased. This cannot be undone.'
    });
    if (confirm.response !== 1) return { canceled: true };
    const result = crmDb.resetDatabase();
    return { canceled: false, ...result };
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    crmDb = new PersonalCRMDatabase(getDbFilePath());
    crmDb.init();

    const settings = crmDb.getSettings();
    nativeTheme.themeSource = settings.theme === 'dark' ? 'dark' : 'light';

    registerIpcHandlers();
    createApplicationMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on('before-quit', () => {
  saveWindowBounds();
  if (crmDb) {
    crmDb.close();
    crmDb = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
