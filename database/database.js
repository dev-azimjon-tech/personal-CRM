const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
const TASK_STATUSES = ['To Do', 'In Progress', 'Completed'];
const TASK_RECURRENCES = ['none', 'daily', 'weekly', 'monthly'];
const GOAL_STATUSES = ['Not Started', 'In Progress', 'Completed', 'On Hold'];
const PROJECT_STATUSES = ['Planning', 'In Progress', 'Completed', 'On Hold'];
const SKILL_CATEGORIES = ['Programming', 'Computer Science', 'Mathematics', 'Languages', 'Design', 'Other'];
const SKILL_PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const SKILL_STATUSES = ['Not Started', 'Learning', 'Practicing', 'Mastered', 'Paused'];
const RESOURCE_TYPES = ['Course', 'Book', 'Article', 'Video', 'Documentation', 'Other'];
const RESOURCE_STATUSES = ['Not Started', 'In Progress', 'Completed'];
const NOTE_CATEGORIES = ['Programming', 'Education', 'Ideas', 'Research', 'Personal', 'Business', 'Other'];
const HABIT_FREQUENCIES = ['daily', 'weekly'];
const TRANSACTION_TYPES = ['income', 'expense'];

const DEFAULT_SETTINGS = {
  theme: 'light',
  dateFormat: 'MMM D, YYYY',
  currency: 'USD',
  weekStartDay: 'monday',
  defaultView: 'dashboard',
  windowBounds: JSON.stringify({ width: 1340, height: 860 })
};

function todayISO() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthISO(dateStr) {
  if (dateStr && /^\d{4}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  return todayISO().slice(0, 7);
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonth = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDay);
  return `${targetMonth.getFullYear()}-${String(targetMonth.getMonth() + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function cleanStr(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

function assertRequiredStr(value, fieldName, maxLen = 5000) {
  const s = cleanStr(value);
  if (!s) {
    throw new Error(`${fieldName} is required.`);
  }
  if (s.length > maxLen) {
    throw new Error(`${fieldName} exceeds maximum length of ${maxLen}.`);
  }
  return s;
}

function assertEnum(value, fieldName, allowed, fallback) {
  const v = value === undefined || value === null || value === '' ? fallback : String(value);
  if (!allowed.includes(v)) {
    throw new Error(`Invalid ${fieldName}: ${v}. Allowed: ${allowed.join(', ')}`);
  }
  return v;
}

function assertOptionalDate(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const s = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new Error(`Invalid ${fieldName}: expected YYYY-MM-DD.`);
  }
  return s;
}

function assertOptionalIntId(value, fieldName) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`Invalid ${fieldName}.`);
  }
  return n;
}

function clampProgress(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (Number.isNaN(n)) throw new Error('Progress must be a number.');
  return Math.max(0, Math.min(100, Math.round(n)));
}

function assertPositiveNumber(value, fieldName) {
  const n = Number(value);
  if (Number.isNaN(n) || n <= 0) {
    throw new Error(`${fieldName} must be greater than 0.`);
  }
  return Math.round(n * 100) / 100;
}

function assertNonNegativeNumber(value, fieldName) {
  const n = Number(value);
  if (Number.isNaN(n) || n < 0) {
    throw new Error(`${fieldName} must be 0 or greater.`);
  }
  return Math.round(n * 100) / 100;
}

class PersonalCRMDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  init() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(this.dbPath);
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    this.db.exec(schemaSql);

    this.runMigrations();
    return this;
  }

  runMigrations() {
    const migrationsDir = path.join(__dirname, 'migrations');
    if (!fs.existsSync(migrationsDir)) return;

    const files = fs.readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    const appliedRows = this.db.prepare('SELECT version FROM schema_migrations').all();
    const applied = new Set(appliedRows.map((r) => r.version));

    for (const file of files) {
      const match = /^(\d+)_(.+)\.sql$/.exec(file);
      if (!match) continue;
      const version = Number(match[1]);
      const name = match[2];
      if (applied.has(version)) continue;

      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      const tx = this.db.transaction(() => {
        this.db.exec(sql);
        this.db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(version, name);
      });
      tx();
    }
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  getDatabaseInfo() {
    let sizeBytes = 0;
    try {
      if (fs.existsSync(this.dbPath)) {
        sizeBytes = fs.statSync(this.dbPath).size;
      }
    } catch (_) {
      sizeBytes = 0;
    }
    const lastBackup = this.getSetting('lastBackupAt');
    return {
      path: this.dbPath,
      sizeBytes,
      lastBackupAt: lastBackup || null
    };
  }

  // ==================== SETTINGS ====================
  getSetting(key) {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : (DEFAULT_SETTINGS[key] ?? null);
  }

  getSettings() {
    const rows = this.db.prepare('SELECT key, value FROM settings').all();
    const result = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      result[row.key] = row.value;
    }
    return result;
  }

  updateSettings(updates) {
    if (!updates || typeof updates !== 'object') {
      throw new Error('Invalid settings payload.');
    }
    const allowedKeys = new Set([
      'theme',
      'dateFormat',
      'currency',
      'weekStartDay',
      'defaultView',
      'windowBounds',
      'lastBackupAt',
      'userName'
    ]);
    const stmt = this.db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `);
    const tx = this.db.transaction(() => {
      for (const [k, v] of Object.entries(updates)) {
        if (!allowedKeys.has(k)) continue;
        if (v === undefined || v === null) continue;
        stmt.run(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
    });
    tx();
    return this.getSettings();
  }

  // ==================== ACTIVITY HISTORY ====================
  logActivity(entityType, entityId, action, title, details = '') {
    try {
      this.db.prepare(`
        INSERT INTO activity_history (entity_type, entity_id, action, title, details)
        VALUES (?, ?, ?, ?, ?)
      `).run(entityType, entityId || null, action, cleanStr(title), cleanStr(details));
    } catch (_) {
      // Activity logging should never break primary mutations
    }
  }

  getRecentActivity(limit = 20) {
    return this.db.prepare(`
      SELECT * FROM activity_history
      ORDER BY id DESC
      LIMIT ?
    `).all(Math.max(1, Math.min(100, Number(limit) || 20)));
  }

  // ==================== GOALS ====================
  getGoals(filters = {}) {
    const clauses = [];
    const params = [];

    if (filters.status && filters.status !== 'All') {
      if (filters.status === 'Active') {
        clauses.push("g.status IN ('Not Started', 'In Progress')");
      } else {
        clauses.push('g.status = ?');
        params.push(filters.status);
      }
    }
    if (filters.category && filters.category !== 'All') {
      clauses.push('g.category = ?');
      params.push(filters.category);
    }
    if (filters.priority && filters.priority !== 'All') {
      clauses.push('g.priority = ?');
      params.push(filters.priority);
    }
    if (filters.search) {
      clauses.push('(g.title LIKE ? OR g.description LIKE ? OR g.category LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    let orderBy = 'ORDER BY CASE WHEN g.target_date IS NULL THEN 1 ELSE 0 END, g.target_date ASC, g.id DESC';
    if (filters.sort === 'priority') {
      orderBy = "ORDER BY CASE g.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, g.id DESC";
    } else if (filters.sort === 'progress') {
      orderBy = 'ORDER BY g.progress DESC, g.id DESC';
    } else if (filters.sort === 'newest') {
      orderBy = 'ORDER BY g.id DESC';
    }

    const goals = this.db.prepare(`
      SELECT g.*,
        (SELECT COUNT(*) FROM goal_milestones gm WHERE gm.goal_id = g.id) AS milestone_count,
        (SELECT COUNT(*) FROM goal_milestones gm WHERE gm.goal_id = g.id AND gm.completed = 1) AS completed_milestones,
        (SELECT COUNT(*) FROM projects p WHERE p.goal_id = g.id) AS project_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.goal_id = g.id) AS task_count
      FROM goals g
      ${where}
      ${orderBy}
    `).all(...params);

    const milestoneStmt = this.db.prepare('SELECT * FROM goal_milestones WHERE goal_id = ? ORDER BY sort_order ASC, id ASC');
    for (const goal of goals) {
      goal.milestones = milestoneStmt.all(goal.id);
    }
    return goals;
  }

  getGoalById(id) {
    const goalId = assertOptionalIntId(id, 'Goal ID');
    const goal = this.db.prepare('SELECT * FROM goals WHERE id = ?').get(goalId);
    if (!goal) return null;
    goal.milestones = this.db.prepare('SELECT * FROM goal_milestones WHERE goal_id = ? ORDER BY sort_order ASC, id ASC').all(goalId);
    goal.projects = this.db.prepare('SELECT * FROM projects WHERE goal_id = ? ORDER BY id DESC').all(goalId);
    goal.tasks = this.db.prepare('SELECT * FROM tasks WHERE goal_id = ? ORDER BY id DESC').all(goalId);
    return goal;
  }

  createGoal(data) {
    const title = assertRequiredStr(data.title, 'Goal title', 300);
    const description = cleanStr(data.description);
    const category = cleanStr(data.category, 'Personal') || 'Personal';
    const start_date = assertOptionalDate(data.start_date, 'Start date');
    const target_date = assertOptionalDate(data.target_date, 'Target date');
    const priority = assertEnum(data.priority, 'Priority', TASK_PRIORITIES, 'Medium');
    const status = assertEnum(data.status, 'Status', GOAL_STATUSES, 'Not Started');
    const progress = status === 'Completed' ? 100 : clampProgress(data.progress, 0);
    const notes = cleanStr(data.notes);

    const tx = this.db.transaction(() => {
      const info = this.db.prepare(`
        INSERT INTO goals (title, description, category, start_date, target_date, priority, progress, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(title, description, category, start_date, target_date, priority, progress, status, notes);

      const goalId = info.lastInsertRowid;
      if (Array.isArray(data.milestones)) {
        const msStmt = this.db.prepare(`
          INSERT INTO goal_milestones (goal_id, title, due_date, completed, sort_order)
          VALUES (?, ?, ?, ?, ?)
        `);
        data.milestones.forEach((m, idx) => {
          const mTitle = cleanStr(typeof m === 'string' ? m : m.title);
          if (mTitle) {
            msStmt.run(goalId, mTitle, assertOptionalDate(m.due_date, 'Milestone due date'), m.completed ? 1 : 0, idx);
          }
        });
      }
      this.logActivity('goal', goalId, 'created', title);
      return this.getGoalById(goalId);
    });
    return tx();
  }

  updateGoal(id, data) {
    const goalId = assertOptionalIntId(id, 'Goal ID');
    const existing = this.db.prepare('SELECT * FROM goals WHERE id = ?').get(goalId);
    if (!existing) throw new Error('Goal not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Goal title', 300) : existing.title;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const category = data.category !== undefined ? (cleanStr(data.category) || 'Personal') : existing.category;
    const start_date = data.start_date !== undefined ? assertOptionalDate(data.start_date, 'Start date') : existing.start_date;
    const target_date = data.target_date !== undefined ? assertOptionalDate(data.target_date, 'Target date') : existing.target_date;
    const priority = data.priority !== undefined ? assertEnum(data.priority, 'Priority', TASK_PRIORITIES, existing.priority) : existing.priority;
    const status = data.status !== undefined ? assertEnum(data.status, 'Status', GOAL_STATUSES, existing.status) : existing.status;
    let progress = data.progress !== undefined ? clampProgress(data.progress, existing.progress) : existing.progress;
    if (status === 'Completed' && data.progress === undefined) progress = 100;
    const notes = data.notes !== undefined ? cleanStr(data.notes) : existing.notes;

    this.db.prepare(`
      UPDATE goals
      SET title = ?, description = ?, category = ?, start_date = ?, target_date = ?,
          priority = ?, progress = ?, status = ?, notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, description, category, start_date, target_date, priority, progress, status, notes, goalId);

    this.logActivity('goal', goalId, 'updated', title);
    return this.getGoalById(goalId);
  }

  deleteGoal(id) {
    const goalId = assertOptionalIntId(id, 'Goal ID');
    const existing = this.db.prepare('SELECT title FROM goals WHERE id = ?').get(goalId);
    if (!existing) throw new Error('Goal not found.');
    this.db.prepare('DELETE FROM goals WHERE id = ?').run(goalId);
    this.logActivity('goal', goalId, 'deleted', existing.title);
    return { deleted: true, id: goalId };
  }

  addGoalMilestone(goalId, data) {
    const gId = assertOptionalIntId(goalId, 'Goal ID');
    const existing = this.db.prepare('SELECT id FROM goals WHERE id = ?').get(gId);
    if (!existing) throw new Error('Goal not found.');
    const title = assertRequiredStr(data.title, 'Milestone title', 300);
    const due_date = assertOptionalDate(data.due_date, 'Milestone due date');
    const maxOrder = this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM goal_milestones WHERE goal_id = ?').get(gId).m;
    const info = this.db.prepare(`
      INSERT INTO goal_milestones (goal_id, title, due_date, completed, sort_order)
      VALUES (?, ?, ?, 0, ?)
    `).run(gId, title, due_date, maxOrder + 1);
    return this.db.prepare('SELECT * FROM goal_milestones WHERE id = ?').get(info.lastInsertRowid);
  }

  toggleGoalMilestone(milestoneId) {
    const mId = assertOptionalIntId(milestoneId, 'Milestone ID');
    const m = this.db.prepare('SELECT * FROM goal_milestones WHERE id = ?').get(mId);
    if (!m) throw new Error('Milestone not found.');
    const nextCompleted = m.completed ? 0 : 1;
    const completedAt = nextCompleted ? new Date().toISOString() : null;
    this.db.prepare('UPDATE goal_milestones SET completed = ?, completed_at = ? WHERE id = ?')
      .run(nextCompleted, completedAt, mId);
    return this.getGoalById(m.goal_id);
  }

  deleteGoalMilestone(milestoneId) {
    const mId = assertOptionalIntId(milestoneId, 'Milestone ID');
    const m = this.db.prepare('SELECT goal_id FROM goal_milestones WHERE id = ?').get(mId);
    if (!m) throw new Error('Milestone not found.');
    this.db.prepare('DELETE FROM goal_milestones WHERE id = ?').run(mId);
    return this.getGoalById(m.goal_id);
  }

  // ==================== PROJECTS ====================
  recalculateProjectProgress(projectId) {
    if (!projectId) return;
    const project = this.db.prepare('SELECT id, manual_progress FROM projects WHERE id = ?').get(projectId);
    if (!project || project.manual_progress === 1) return;

    const counts = this.db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
      FROM tasks
      WHERE project_id = ?
    `).get(projectId);

    const progress = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
    this.db.prepare("UPDATE projects SET progress = ?, updated_at = datetime('now') WHERE id = ?").run(progress, projectId);
  }

  getProjects(filters = {}) {
    const clauses = [];
    const params = [];

    if (filters.status && filters.status !== 'All') {
      clauses.push('p.status = ?');
      params.push(filters.status);
    }
    if (filters.goal_id) {
      clauses.push('p.goal_id = ?');
      params.push(Number(filters.goal_id));
    }
    if (filters.search) {
      clauses.push('(p.title LIKE ? OR p.description LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    let orderBy = 'ORDER BY CASE WHEN p.deadline IS NULL THEN 1 ELSE 0 END, p.deadline ASC, p.id DESC';
    if (filters.sort === 'progress') orderBy = 'ORDER BY p.progress DESC, p.id DESC';
    if (filters.sort === 'newest') orderBy = 'ORDER BY p.id DESC';

    return this.db.prepare(`
      SELECT p.*,
        g.title AS goal_title,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'Completed') AS completed_task_count,
        (SELECT COUNT(*) FROM project_milestones pm WHERE pm.project_id = p.id) AS milestone_count,
        (SELECT COUNT(*) FROM project_milestones pm WHERE pm.project_id = p.id AND pm.completed = 1) AS completed_milestone_count
      FROM projects p
      LEFT JOIN goals g ON g.id = p.goal_id
      ${where}
      ${orderBy}
    `).all(...params);
  }

  getProjectById(id) {
    const projectId = assertOptionalIntId(id, 'Project ID');
    const project = this.db.prepare(`
      SELECT p.*, g.title AS goal_title
      FROM projects p
      LEFT JOIN goals g ON g.id = p.goal_id
      WHERE p.id = ?
    `).get(projectId);
    if (!project) return null;

    project.milestones = this.db.prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY sort_order ASC, id ASC').all(projectId);
    project.tasks = this.getTasks({ view: 'all', project_id: projectId });
    return project;
  }

  createProject(data) {
    const title = assertRequiredStr(data.title, 'Project title', 300);
    const description = cleanStr(data.description);
    const start_date = assertOptionalDate(data.start_date, 'Start date');
    const deadline = assertOptionalDate(data.deadline, 'Deadline');
    const priority = assertEnum(data.priority, 'Priority', TASK_PRIORITIES, 'Medium');
    const status = assertEnum(data.status, 'Status', PROJECT_STATUSES, 'Planning');
    const manual_progress = data.manual_progress ? 1 : 0;
    const progress = status === 'Completed' ? 100 : (manual_progress ? clampProgress(data.progress, 0) : 0);
    const goal_id = assertOptionalIntId(data.goal_id, 'Goal ID');
    const notes = cleanStr(data.notes);

    const tx = this.db.transaction(() => {
      const info = this.db.prepare(`
        INSERT INTO projects (title, description, start_date, deadline, priority, status, progress, manual_progress, goal_id, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(title, description, start_date, deadline, priority, status, progress, manual_progress, goal_id, notes);

      const projectId = info.lastInsertRowid;
      if (Array.isArray(data.milestones)) {
        const msStmt = this.db.prepare(`
          INSERT INTO project_milestones (project_id, title, due_date, completed, sort_order)
          VALUES (?, ?, ?, ?, ?)
        `);
        data.milestones.forEach((m, idx) => {
          const mTitle = cleanStr(typeof m === 'string' ? m : m.title);
          if (mTitle) {
            msStmt.run(projectId, mTitle, assertOptionalDate(m.due_date, 'Milestone due date'), m.completed ? 1 : 0, idx);
          }
        });
      }
      this.logActivity('project', projectId, 'created', title);
      return this.getProjectById(projectId);
    });
    return tx();
  }

  updateProject(id, data) {
    const projectId = assertOptionalIntId(id, 'Project ID');
    const existing = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!existing) throw new Error('Project not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Project title', 300) : existing.title;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const start_date = data.start_date !== undefined ? assertOptionalDate(data.start_date, 'Start date') : existing.start_date;
    const deadline = data.deadline !== undefined ? assertOptionalDate(data.deadline, 'Deadline') : existing.deadline;
    const priority = data.priority !== undefined ? assertEnum(data.priority, 'Priority', TASK_PRIORITIES, existing.priority) : existing.priority;
    const status = data.status !== undefined ? assertEnum(data.status, 'Status', PROJECT_STATUSES, existing.status) : existing.status;
    const manual_progress = data.manual_progress !== undefined ? (data.manual_progress ? 1 : 0) : existing.manual_progress;
    const progress = data.progress !== undefined ? clampProgress(data.progress, existing.progress) : existing.progress;
    const goal_id = data.goal_id !== undefined ? assertOptionalIntId(data.goal_id, 'Goal ID') : existing.goal_id;
    const notes = data.notes !== undefined ? cleanStr(data.notes) : existing.notes;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        UPDATE projects
        SET title = ?, description = ?, start_date = ?, deadline = ?, priority = ?,
            status = ?, progress = ?, manual_progress = ?, goal_id = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(title, description, start_date, deadline, priority, status, progress, manual_progress, goal_id, notes, projectId);

      if (manual_progress === 0) {
        this.recalculateProjectProgress(projectId);
      }
      this.logActivity('project', projectId, 'updated', title);
    });
    tx();
    return this.getProjectById(projectId);
  }

  deleteProject(id) {
    const projectId = assertOptionalIntId(id, 'Project ID');
    const existing = this.db.prepare('SELECT title FROM projects WHERE id = ?').get(projectId);
    if (!existing) throw new Error('Project not found.');
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    this.logActivity('project', projectId, 'deleted', existing.title);
    return { deleted: true, id: projectId };
  }

  addProjectMilestone(projectId, data) {
    const pId = assertOptionalIntId(projectId, 'Project ID');
    const existing = this.db.prepare('SELECT id FROM projects WHERE id = ?').get(pId);
    if (!existing) throw new Error('Project not found.');
    const title = assertRequiredStr(data.title, 'Milestone title', 300);
    const due_date = assertOptionalDate(data.due_date, 'Milestone due date');
    const maxOrder = this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM project_milestones WHERE project_id = ?').get(pId).m;
    const info = this.db.prepare(`
      INSERT INTO project_milestones (project_id, title, due_date, completed, sort_order)
      VALUES (?, ?, ?, 0, ?)
    `).run(pId, title, due_date, maxOrder + 1);
    return this.db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(info.lastInsertRowid);
  }

  toggleProjectMilestone(milestoneId) {
    const mId = assertOptionalIntId(milestoneId, 'Milestone ID');
    const m = this.db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(mId);
    if (!m) throw new Error('Milestone not found.');
    const nextCompleted = m.completed ? 0 : 1;
    const completedAt = nextCompleted ? new Date().toISOString() : null;
    this.db.prepare('UPDATE project_milestones SET completed = ?, completed_at = ? WHERE id = ?')
      .run(nextCompleted, completedAt, mId);
    return this.getProjectById(m.project_id);
  }

  deleteProjectMilestone(milestoneId) {
    const mId = assertOptionalIntId(milestoneId, 'Milestone ID');
    const m = this.db.prepare('SELECT project_id FROM project_milestones WHERE id = ?').get(mId);
    if (!m) throw new Error('Milestone not found.');
    this.db.prepare('DELETE FROM project_milestones WHERE id = ?').run(mId);
    return this.getProjectById(m.project_id);
  }

  // ==================== TASKS & SUBTASKS ====================
  getTasks(filters = {}) {
    const today = todayISO();
    const clauses = [];
    const params = [];

    const view = filters.view || 'all';
    if (view === 'inbox') {
      clauses.push("t.due_date IS NULL AND t.status != 'Completed'");
    } else if (view === 'today') {
      clauses.push("t.due_date = ? AND t.status != 'Completed'");
      params.push(today);
    } else if (view === 'upcoming') {
      clauses.push("t.due_date > ? AND t.status != 'Completed'");
      params.push(today);
    } else if (view === 'overdue') {
      clauses.push("t.due_date IS NOT NULL AND t.due_date < ? AND t.status != 'Completed'");
      params.push(today);
    } else if (view === 'completed') {
      clauses.push("t.status = 'Completed'");
    }

    if (filters.priority && filters.priority !== 'All') {
      clauses.push('t.priority = ?');
      params.push(filters.priority);
    }
    if (filters.category && filters.category !== 'All') {
      clauses.push('t.category = ?');
      params.push(filters.category);
    }
    if (filters.status && filters.status !== 'All') {
      clauses.push('t.status = ?');
      params.push(filters.status);
    }
    if (filters.project_id) {
      clauses.push('t.project_id = ?');
      params.push(Number(filters.project_id));
    }
    if (filters.goal_id) {
      clauses.push('t.goal_id = ?');
      params.push(Number(filters.goal_id));
    }
    if (filters.search) {
      clauses.push('(t.title LIKE ? OR t.description LIKE ? OR t.category LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    let orderBy = `ORDER BY
      CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END ASC,
      CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END ASC,
      t.due_date ASC,
      CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ASC,
      t.id DESC`;

    if (filters.sort === 'deadline_desc') {
      orderBy = 'ORDER BY CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END ASC, t.due_date DESC, t.id DESC';
    } else if (filters.sort === 'priority') {
      orderBy = "ORDER BY CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ASC, t.id DESC";
    } else if (filters.sort === 'newest') {
      orderBy = 'ORDER BY t.id DESC';
    }

    const tasks = this.db.prepare(`
      SELECT t.*,
        p.title AS project_title,
        g.title AS goal_title
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN goals g ON g.id = t.goal_id
      ${where}
      ${orderBy}
    `).all(...params);

    if (tasks.length === 0) return [];

    const taskIds = tasks.map((t) => t.id);
    const placeholders = taskIds.map(() => '?').join(',');
    const subtasks = this.db.prepare(`
      SELECT * FROM subtasks WHERE task_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC
    `).all(...taskIds);

    const subMap = new Map();
    for (const s of subtasks) {
      if (!subMap.has(s.task_id)) subMap.set(s.task_id, []);
      subMap.get(s.task_id).push(s);
    }
    for (const task of tasks) {
      task.subtasks = subMap.get(task.id) || [];
    }
    return tasks;
  }

  getTaskById(id) {
    const taskId = assertOptionalIntId(id, 'Task ID');
    const task = this.db.prepare(`
      SELECT t.*, p.title AS project_title, g.title AS goal_title
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN goals g ON g.id = t.goal_id
      WHERE t.id = ?
    `).get(taskId);
    if (!task) return null;
    task.subtasks = this.db.prepare('SELECT * FROM subtasks WHERE task_id = ? ORDER BY sort_order ASC, id ASC').all(taskId);
    return task;
  }

  createTask(data) {
    const title = assertRequiredStr(data.title, 'Task title', 300);
    const description = cleanStr(data.description);
    const start_date = assertOptionalDate(data.start_date, 'Start date');
    const due_date = assertOptionalDate(data.due_date, 'Due date');
    const priority = assertEnum(data.priority, 'Priority', TASK_PRIORITIES, 'Medium');
    const category = cleanStr(data.category, 'Personal') || 'Personal';
    const status = assertEnum(data.status, 'Status', TASK_STATUSES, 'To Do');
    const recurrence = assertEnum(data.recurrence, 'Recurrence', TASK_RECURRENCES, 'none');
    const project_id = assertOptionalIntId(data.project_id, 'Project ID');
    const goal_id = assertOptionalIntId(data.goal_id, 'Goal ID');
    const completed_at = status === 'Completed' ? new Date().toISOString() : null;

    const tx = this.db.transaction(() => {
      const info = this.db.prepare(`
        INSERT INTO tasks (title, description, start_date, due_date, priority, category, status, recurrence, project_id, goal_id, completed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(title, description, start_date, due_date, priority, category, status, recurrence, project_id, goal_id, completed_at);

      const taskId = info.lastInsertRowid;
      if (Array.isArray(data.subtasks)) {
        const subStmt = this.db.prepare('INSERT INTO subtasks (task_id, title, completed, sort_order) VALUES (?, ?, ?, ?)');
        data.subtasks.forEach((s, idx) => {
          const sTitle = cleanStr(typeof s === 'string' ? s : s.title);
          if (sTitle) subStmt.run(taskId, sTitle, s && s.completed ? 1 : 0, idx);
        });
      }
      if (project_id) {
        this.recalculateProjectProgress(project_id);
      }
      this.logActivity('task', taskId, 'created', title);
      return this.getTaskById(taskId);
    });
    return tx();
  }

  updateTask(id, data) {
    const taskId = assertOptionalIntId(id, 'Task ID');
    const existing = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!existing) throw new Error('Task not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Task title', 300) : existing.title;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const start_date = data.start_date !== undefined ? assertOptionalDate(data.start_date, 'Start date') : existing.start_date;
    const due_date = data.due_date !== undefined ? assertOptionalDate(data.due_date, 'Due date') : existing.due_date;
    const priority = data.priority !== undefined ? assertEnum(data.priority, 'Priority', TASK_PRIORITIES, existing.priority) : existing.priority;
    const category = data.category !== undefined ? (cleanStr(data.category) || 'Personal') : existing.category;
    const status = data.status !== undefined ? assertEnum(data.status, 'Status', TASK_STATUSES, existing.status) : existing.status;
    const recurrence = data.recurrence !== undefined ? assertEnum(data.recurrence, 'Recurrence', TASK_RECURRENCES, existing.recurrence) : existing.recurrence;
    const project_id = data.project_id !== undefined ? assertOptionalIntId(data.project_id, 'Project ID') : existing.project_id;
    const goal_id = data.goal_id !== undefined ? assertOptionalIntId(data.goal_id, 'Goal ID') : existing.goal_id;

    let completed_at = existing.completed_at;
    if (status === 'Completed' && existing.status !== 'Completed') {
      completed_at = new Date().toISOString();
    } else if (status !== 'Completed') {
      completed_at = null;
    }

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        UPDATE tasks
        SET title = ?, description = ?, start_date = ?, due_date = ?, priority = ?, category = ?,
            status = ?, recurrence = ?, project_id = ?, goal_id = ?, completed_at = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(title, description, start_date, due_date, priority, category, status, recurrence, project_id, goal_id, completed_at, taskId);

      if (existing.project_id && existing.project_id !== project_id) {
        this.recalculateProjectProgress(existing.project_id);
      }
      if (project_id) {
        this.recalculateProjectProgress(project_id);
      }
      if (status === 'Completed' && existing.status !== 'Completed') {
        this.logActivity('task', taskId, 'completed', title);
      }
    });
    tx();
    return this.getTaskById(taskId);
  }

  toggleTaskComplete(id) {
    const taskId = assertOptionalIntId(id, 'Task ID');
    const existing = this.getTaskById(taskId);
    if (!existing) throw new Error('Task not found.');

    const completing = existing.status !== 'Completed';
    const nextStatus = completing ? 'Completed' : 'To Do';
    const completedAt = completing ? new Date().toISOString() : null;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        UPDATE tasks SET status = ?, completed_at = ?, updated_at = datetime('now') WHERE id = ?
      `).run(nextStatus, completedAt, taskId);

      let spawnedTask = null;
      if (completing && existing.recurrence && existing.recurrence !== 'none') {
        const baseDate = existing.due_date || todayISO();
        let nextDue = baseDate;
        if (existing.recurrence === 'daily') nextDue = addDays(baseDate, 1);
        else if (existing.recurrence === 'weekly') nextDue = addDays(baseDate, 7);
        else if (existing.recurrence === 'monthly') nextDue = addMonths(baseDate, 1);

        const nextStart = existing.start_date
          ? (existing.recurrence === 'daily' ? addDays(existing.start_date, 1)
            : existing.recurrence === 'weekly' ? addDays(existing.start_date, 7)
              : addMonths(existing.start_date, 1))
          : null;

        const info = this.db.prepare(`
          INSERT INTO tasks (title, description, start_date, due_date, priority, category, status, recurrence, project_id, goal_id)
          VALUES (?, ?, ?, ?, ?, ?, 'To Do', ?, ?, ?)
        `).run(
          existing.title,
          existing.description,
          nextStart,
          nextDue,
          existing.priority,
          existing.category,
          existing.recurrence,
          existing.project_id,
          existing.goal_id
        );

        const newId = info.lastInsertRowid;
        if (existing.subtasks && existing.subtasks.length > 0) {
          const subStmt = this.db.prepare('INSERT INTO subtasks (task_id, title, completed, sort_order) VALUES (?, ?, 0, ?)');
          existing.subtasks.forEach((s, idx) => subStmt.run(newId, s.title, idx));
        }
        spawnedTask = this.getTaskById(newId);
      }

      if (existing.project_id) {
        this.recalculateProjectProgress(existing.project_id);
      }
      this.logActivity('task', taskId, completing ? 'completed' : 'reopened', existing.title);
      return { task: this.getTaskById(taskId), spawnedTask };
    });
    return tx();
  }

  deleteTask(id) {
    const taskId = assertOptionalIntId(id, 'Task ID');
    const existing = this.db.prepare('SELECT title, project_id FROM tasks WHERE id = ?').get(taskId);
    if (!existing) throw new Error('Task not found.');
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
      if (existing.project_id) this.recalculateProjectProgress(existing.project_id);
      this.logActivity('task', taskId, 'deleted', existing.title);
    });
    tx();
    return { deleted: true, id: taskId };
  }

  addSubtask(taskId, title) {
    const tId = assertOptionalIntId(taskId, 'Task ID');
    const task = this.db.prepare('SELECT id FROM tasks WHERE id = ?').get(tId);
    if (!task) throw new Error('Task not found.');
    const cleanTitle = assertRequiredStr(title, 'Subtask title', 300);
    const maxOrder = this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM subtasks WHERE task_id = ?').get(tId).m;
    const info = this.db.prepare('INSERT INTO subtasks (task_id, title, completed, sort_order) VALUES (?, ?, 0, ?)')
      .run(tId, cleanTitle, maxOrder + 1);
    return this.db.prepare('SELECT * FROM subtasks WHERE id = ?').get(info.lastInsertRowid);
  }

  toggleSubtask(subtaskId) {
    const sId = assertOptionalIntId(subtaskId, 'Subtask ID');
    const sub = this.db.prepare('SELECT * FROM subtasks WHERE id = ?').get(sId);
    if (!sub) throw new Error('Subtask not found.');
    const nextCompleted = sub.completed ? 0 : 1;
    this.db.prepare('UPDATE subtasks SET completed = ? WHERE id = ?').run(nextCompleted, sId);
    return this.getTaskById(sub.task_id);
  }

  deleteSubtask(subtaskId) {
    const sId = assertOptionalIntId(subtaskId, 'Subtask ID');
    const sub = this.db.prepare('SELECT task_id FROM subtasks WHERE id = ?').get(sId);
    if (!sub) throw new Error('Subtask not found.');
    this.db.prepare('DELETE FROM subtasks WHERE id = ?').run(sId);
    return this.getTaskById(sub.task_id);
  }

  // ==================== LEARNING & SKILLS ====================
  getSkills(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.category && filters.category !== 'All') {
      clauses.push('s.category = ?');
      params.push(filters.category);
    }
    if (filters.status && filters.status !== 'All') {
      clauses.push('s.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      clauses.push('(s.name LIKE ? OR s.description LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM learning_resources lr WHERE lr.skill_id = s.id) AS resource_count,
        (SELECT COALESCE(SUM(ss.duration_minutes), 0) FROM study_sessions ss WHERE ss.skill_id = s.id) AS total_minutes
      FROM skills s
      ${where}
      ORDER BY s.updated_at DESC, s.id DESC
    `).all(...params);
  }

  createSkill(data) {
    const name = assertRequiredStr(data.name, 'Skill name', 200);
    const category = assertEnum(data.category, 'Category', SKILL_CATEGORIES, 'Programming');
    const proficiency = assertEnum(data.proficiency, 'Proficiency', SKILL_PROFICIENCIES, 'Beginner');
    const status = assertEnum(data.status, 'Status', SKILL_STATUSES, 'Learning');
    const progress = status === 'Mastered' ? 100 : clampProgress(data.progress, 0);
    const description = cleanStr(data.description);

    const info = this.db.prepare(`
      INSERT INTO skills (name, category, proficiency, status, progress, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(name, category, proficiency, status, progress, description);
    this.logActivity('skill', info.lastInsertRowid, 'created', name);
    return this.db.prepare('SELECT * FROM skills WHERE id = ?').get(info.lastInsertRowid);
  }

  updateSkill(id, data) {
    const skillId = assertOptionalIntId(id, 'Skill ID');
    const existing = this.db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
    if (!existing) throw new Error('Skill not found.');

    const name = data.name !== undefined ? assertRequiredStr(data.name, 'Skill name', 200) : existing.name;
    const category = data.category !== undefined ? assertEnum(data.category, 'Category', SKILL_CATEGORIES, existing.category) : existing.category;
    const proficiency = data.proficiency !== undefined ? assertEnum(data.proficiency, 'Proficiency', SKILL_PROFICIENCIES, existing.proficiency) : existing.proficiency;
    const status = data.status !== undefined ? assertEnum(data.status, 'Status', SKILL_STATUSES, existing.status) : existing.status;
    let progress = data.progress !== undefined ? clampProgress(data.progress, existing.progress) : existing.progress;
    if (status === 'Mastered' && data.progress === undefined) progress = 100;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;

    this.db.prepare(`
      UPDATE skills
      SET name = ?, category = ?, proficiency = ?, status = ?, progress = ?, description = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(name, category, proficiency, status, progress, description, skillId);
    return this.db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
  }

  deleteSkill(id) {
    const skillId = assertOptionalIntId(id, 'Skill ID');
    const existing = this.db.prepare('SELECT name FROM skills WHERE id = ?').get(skillId);
    if (!existing) throw new Error('Skill not found.');
    this.db.prepare('DELETE FROM skills WHERE id = ?').run(skillId);
    this.logActivity('skill', skillId, 'deleted', existing.name);
    return { deleted: true, id: skillId };
  }

  getLearningResources(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.skill_id) {
      clauses.push('lr.skill_id = ?');
      params.push(Number(filters.skill_id));
    }
    if (filters.status && filters.status !== 'All') {
      clauses.push('lr.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      clauses.push('(lr.title LIKE ? OR lr.provider LIKE ? OR lr.description LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db.prepare(`
      SELECT lr.*, s.name AS skill_name
      FROM learning_resources lr
      LEFT JOIN skills s ON s.id = lr.skill_id
      ${where}
      ORDER BY lr.updated_at DESC, lr.id DESC
    `).all(...params);
  }

  createLearningResource(data) {
    const title = assertRequiredStr(data.title, 'Course/Resource title', 300);
    const url = cleanStr(data.url);
    const certificate_url = cleanStr(data.certificate_url);
    const description = cleanStr(data.description);
    const skill_id = assertOptionalIntId(data.skill_id, 'Skill ID');
    const provider = cleanStr(data.provider);
    const resource_type = assertEnum(data.resource_type, 'Resource type', RESOURCE_TYPES, 'Course');
    const status = assertEnum(data.status, 'Status', RESOURCE_STATUSES, 'Not Started');
    const progress = status === 'Completed' ? 100 : clampProgress(data.progress, 0);
    const completed_at = status === 'Completed' ? new Date().toISOString() : null;

    const info = this.db.prepare(`
      INSERT INTO learning_resources (title, url, certificate_url, description, skill_id, provider, resource_type, progress, status, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, url, certificate_url, description, skill_id, provider, resource_type, progress, status, completed_at);
    this.logActivity('resource', info.lastInsertRowid, 'created', title);
    return this.db.prepare('SELECT lr.*, s.name AS skill_name FROM learning_resources lr LEFT JOIN skills s ON s.id = lr.skill_id WHERE lr.id = ?').get(info.lastInsertRowid);
  }

  updateLearningResource(id, data) {
    const rId = assertOptionalIntId(id, 'Resource ID');
    const existing = this.db.prepare('SELECT * FROM learning_resources WHERE id = ?').get(rId);
    if (!existing) throw new Error('Learning resource not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Title', 300) : existing.title;
    const url = data.url !== undefined ? cleanStr(data.url) : existing.url;
    const certificate_url = data.certificate_url !== undefined ? cleanStr(data.certificate_url) : existing.certificate_url;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const skill_id = data.skill_id !== undefined ? assertOptionalIntId(data.skill_id, 'Skill ID') : existing.skill_id;
    const provider = data.provider !== undefined ? cleanStr(data.provider) : existing.provider;
    const resource_type = data.resource_type !== undefined ? assertEnum(data.resource_type, 'Resource type', RESOURCE_TYPES, existing.resource_type) : existing.resource_type;
    const status = data.status !== undefined ? assertEnum(data.status, 'Status', RESOURCE_STATUSES, existing.status) : existing.status;
    let progress = data.progress !== undefined ? clampProgress(data.progress, existing.progress) : existing.progress;
    if (status === 'Completed' && data.progress === undefined) progress = 100;
    const completed_at = status === 'Completed' ? (existing.completed_at || new Date().toISOString()) : null;

    this.db.prepare(`
      UPDATE learning_resources
      SET title = ?, url = ?, certificate_url = ?, description = ?, skill_id = ?, provider = ?,
          resource_type = ?, progress = ?, status = ?, completed_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, url, certificate_url, description, skill_id, provider, resource_type, progress, status, completed_at, rId);

    return this.db.prepare('SELECT lr.*, s.name AS skill_name FROM learning_resources lr LEFT JOIN skills s ON s.id = lr.skill_id WHERE lr.id = ?').get(rId);
  }

  deleteLearningResource(id) {
    const rId = assertOptionalIntId(id, 'Resource ID');
    const existing = this.db.prepare('SELECT title FROM learning_resources WHERE id = ?').get(rId);
    if (!existing) throw new Error('Learning resource not found.');
    this.db.prepare('DELETE FROM learning_resources WHERE id = ?').run(rId);
    return { deleted: true, id: rId };
  }

  getStudySessions(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.skill_id) {
      clauses.push('ss.skill_id = ?');
      params.push(Number(filters.skill_id));
    }
    if (filters.resource_id) {
      clauses.push('ss.resource_id = ?');
      params.push(Number(filters.resource_id));
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = filters.limit ? `LIMIT ${Math.max(1, Math.min(500, Number(filters.limit)))}` : '';
    return this.db.prepare(`
      SELECT ss.*, s.name AS skill_name, lr.title AS resource_title
      FROM study_sessions ss
      LEFT JOIN skills s ON s.id = ss.skill_id
      LEFT JOIN learning_resources lr ON lr.id = ss.resource_id
      ${where}
      ORDER BY ss.session_date DESC, ss.id DESC
      ${limit}
    `).all(...params);
  }

  createStudySession(data) {
    const session_date = assertOptionalDate(data.session_date, 'Session date') || todayISO();
    const duration_minutes = Math.round(assertPositiveNumber(data.duration_minutes, 'Duration (minutes)'));
    const skill_id = assertOptionalIntId(data.skill_id, 'Skill ID');
    const resource_id = assertOptionalIntId(data.resource_id, 'Resource ID');
    const description = cleanStr(data.description);
    const notes = cleanStr(data.notes);

    const info = this.db.prepare(`
      INSERT INTO study_sessions (session_date, duration_minutes, skill_id, resource_id, description, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(session_date, duration_minutes, skill_id, resource_id, description, notes);

    this.logActivity('study_session', info.lastInsertRowid, 'logged', description || `${duration_minutes}m study session`);
    return this.db.prepare(`
      SELECT ss.*, s.name AS skill_name, lr.title AS resource_title
      FROM study_sessions ss
      LEFT JOIN skills s ON s.id = ss.skill_id
      LEFT JOIN learning_resources lr ON lr.id = ss.resource_id
      WHERE ss.id = ?
    `).get(info.lastInsertRowid);
  }

  deleteStudySession(id) {
    const sId = assertOptionalIntId(id, 'Session ID');
    const existing = this.db.prepare('SELECT id FROM study_sessions WHERE id = ?').get(sId);
    if (!existing) throw new Error('Study session not found.');
    this.db.prepare('DELETE FROM study_sessions WHERE id = ?').run(sId);
    return { deleted: true, id: sId };
  }

  getLearningStats() {
    const today = todayISO();
    const weekStart = addDays(today, -6);
    const currentMonth = monthISO(today);

    const totalMinutes = this.db.prepare('SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM study_sessions').get().m;
    const weeklyMinutes = this.db.prepare('SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM study_sessions WHERE session_date >= ? AND session_date <= ?').get(weekStart, today).m;
    const monthlyMinutes = this.db.prepare("SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM study_sessions WHERE substr(session_date, 1, 7) = ?").get(currentMonth).m;

    const skillsCount = this.db.prepare('SELECT COUNT(*) AS c FROM skills').get().c;
    const activeSkillsCount = this.db.prepare("SELECT COUNT(*) AS c FROM skills WHERE status IN ('Learning', 'Practicing')").get().c;
    const avgSkillProgress = this.db.prepare('SELECT COALESCE(AVG(progress), 0) AS avg FROM skills').get().avg;
    const completedCourses = this.db.prepare("SELECT COUNT(*) AS c FROM learning_resources WHERE status = 'Completed'").get().c;
    const totalCourses = this.db.prepare('SELECT COUNT(*) AS c FROM learning_resources').get().c;

    return {
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      weeklyHours: Math.round((weeklyMinutes / 60) * 10) / 10,
      monthlyHours: Math.round((monthlyMinutes / 60) * 10) / 10,
      skillsCount,
      activeSkillsCount,
      avgSkillProgress: Math.round(avgSkillProgress),
      completedCourses,
      totalCourses,
      recentSessions: this.getStudySessions({ limit: 8 })
    };
  }

  // ==================== FINANCE ====================
  getTransactions(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.type && filters.type !== 'All') {
      clauses.push('type = ?');
      params.push(filters.type);
    }
    if (filters.category && filters.category !== 'All') {
      clauses.push('category = ?');
      params.push(filters.category);
    }
    if (filters.month && filters.month !== 'All') {
      clauses.push('substr(transaction_date, 1, 7) = ?');
      params.push(filters.month);
    }
    if (filters.search) {
      clauses.push('(description LIKE ? OR category LIKE ? OR payment_method LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db.prepare(`
      SELECT * FROM transactions
      ${where}
      ORDER BY transaction_date DESC, id DESC
    `).all(...params);
  }

  createTransaction(data) {
    const type = assertEnum(data.type, 'Transaction type', TRANSACTION_TYPES, 'expense');
    const transaction_date = assertOptionalDate(data.transaction_date, 'Transaction date') || todayISO();
    const amount = assertPositiveNumber(data.amount, 'Amount');
    const category = cleanStr(data.category, 'Other') || 'Other';
    const description = cleanStr(data.description);
    const payment_method = cleanStr(data.payment_method, 'Card') || 'Card';

    const info = this.db.prepare(`
      INSERT INTO transactions (type, transaction_date, amount, category, description, payment_method)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(type, transaction_date, amount, category, description, payment_method);

    this.logActivity('transaction', info.lastInsertRowid, type, description || `${category}: ${amount}`);
    return this.db.prepare('SELECT * FROM transactions WHERE id = ?').get(info.lastInsertRowid);
  }

  updateTransaction(id, data) {
    const tId = assertOptionalIntId(id, 'Transaction ID');
    const existing = this.db.prepare('SELECT * FROM transactions WHERE id = ?').get(tId);
    if (!existing) throw new Error('Transaction not found.');

    const type = data.type !== undefined ? assertEnum(data.type, 'Transaction type', TRANSACTION_TYPES, existing.type) : existing.type;
    const transaction_date = data.transaction_date !== undefined ? (assertOptionalDate(data.transaction_date, 'Transaction date') || existing.transaction_date) : existing.transaction_date;
    const amount = data.amount !== undefined ? assertPositiveNumber(data.amount, 'Amount') : existing.amount;
    const category = data.category !== undefined ? (cleanStr(data.category) || 'Other') : existing.category;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const payment_method = data.payment_method !== undefined ? (cleanStr(data.payment_method) || 'Card') : existing.payment_method;

    this.db.prepare(`
      UPDATE transactions
      SET type = ?, transaction_date = ?, amount = ?, category = ?, description = ?, payment_method = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(type, transaction_date, amount, category, description, payment_method, tId);
    return this.db.prepare('SELECT * FROM transactions WHERE id = ?').get(tId);
  }

  deleteTransaction(id) {
    const tId = assertOptionalIntId(id, 'Transaction ID');
    const existing = this.db.prepare('SELECT id FROM transactions WHERE id = ?').get(tId);
    if (!existing) throw new Error('Transaction not found.');
    this.db.prepare('DELETE FROM transactions WHERE id = ?').run(tId);
    return { deleted: true, id: tId };
  }

  getBudgets(month) {
    const m = monthISO(month);
    const budgets = this.db.prepare('SELECT * FROM budgets WHERE month = ? ORDER BY CASE WHEN category = \'Overall\' THEN 0 ELSE 1 END, category ASC').all(m);
    const spentRows = this.db.prepare(`
      SELECT category, COALESCE(SUM(amount), 0) AS spent
      FROM transactions
      WHERE type = 'expense' AND substr(transaction_date, 1, 7) = ?
      GROUP BY category
    `).all(m);

    const spentByCategory = new Map(spentRows.map((r) => [r.category, r.spent]));
    const totalSpent = spentRows.reduce((acc, r) => acc + r.spent, 0);

    return budgets.map((b) => {
      const spent = b.category === 'Overall' ? totalSpent : (spentByCategory.get(b.category) || 0);
      const percent = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
      return {
        ...b,
        spent: Math.round(spent * 100) / 100,
        remaining: Math.round((b.amount - spent) * 100) / 100,
        percent
      };
    });
  }

  upsertBudget(data) {
    const month = monthISO(data.month);
    const category = assertRequiredStr(data.category, 'Budget category', 100);
    const amount = assertNonNegativeNumber(data.amount, 'Budget amount');

    this.db.prepare(`
      INSERT INTO budgets (month, category, amount)
      VALUES (?, ?, ?)
      ON CONFLICT(month, category) DO UPDATE SET amount = excluded.amount, updated_at = datetime('now')
    `).run(month, category, amount);
    return this.getBudgets(month);
  }

  deleteBudget(id) {
    const bId = assertOptionalIntId(id, 'Budget ID');
    this.db.prepare('DELETE FROM budgets WHERE id = ?').run(bId);
    return { deleted: true, id: bId };
  }

  getSavingsGoals() {
    return this.db.prepare('SELECT * FROM savings_goals ORDER BY id DESC').all().map((s) => ({
      ...s,
      progress: s.target_amount > 0 ? Math.min(100, Math.round((s.current_amount / s.target_amount) * 100)) : 0
    }));
  }

  createSavingsGoal(data) {
    const title = assertRequiredStr(data.title, 'Savings goal title', 200);
    const target_amount = assertPositiveNumber(data.target_amount, 'Target amount');
    const current_amount = assertNonNegativeNumber(data.current_amount ?? 0, 'Current amount');
    const target_date = assertOptionalDate(data.target_date, 'Target date');
    const notes = cleanStr(data.notes);

    const info = this.db.prepare(`
      INSERT INTO savings_goals (title, target_amount, current_amount, target_date, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(title, target_amount, current_amount, target_date, notes);
    return this.db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(info.lastInsertRowid);
  }

  updateSavingsGoal(id, data) {
    const sId = assertOptionalIntId(id, 'Savings goal ID');
    const existing = this.db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(sId);
    if (!existing) throw new Error('Savings goal not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Savings goal title', 200) : existing.title;
    const target_amount = data.target_amount !== undefined ? assertPositiveNumber(data.target_amount, 'Target amount') : existing.target_amount;
    const current_amount = data.current_amount !== undefined ? assertNonNegativeNumber(data.current_amount, 'Current amount') : existing.current_amount;
    const target_date = data.target_date !== undefined ? assertOptionalDate(data.target_date, 'Target date') : existing.target_date;
    const notes = data.notes !== undefined ? cleanStr(data.notes) : existing.notes;

    this.db.prepare(`
      UPDATE savings_goals
      SET title = ?, target_amount = ?, current_amount = ?, target_date = ?, notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, target_amount, current_amount, target_date, notes, sId);
    return this.db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(sId);
  }

  deleteSavingsGoal(id) {
    const sId = assertOptionalIntId(id, 'Savings goal ID');
    this.db.prepare('DELETE FROM savings_goals WHERE id = ?').run(sId);
    return { deleted: true, id: sId };
  }

  getFinanceOverview(month) {
    const m = monthISO(month);
    const monthlyIncome = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'income' AND substr(transaction_date, 1, 7) = ?").get(m).total;
    const monthlyExpenses = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'expense' AND substr(transaction_date, 1, 7) = ?").get(m).total;
    const allIncome = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'income'").get().total;
    const allExpenses = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'expense'").get().total;

    const spendingByCategory = this.db.prepare(`
      SELECT category, COALESCE(SUM(amount), 0) AS total
      FROM transactions
      WHERE type = 'expense' AND substr(transaction_date, 1, 7) = ?
      GROUP BY category
      ORDER BY total DESC
    `).all(m);

    // Last 6 months trend
    const trend = [];
    const [yr, mo] = m.split('-').map(Number);
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(yr, mo - 1 - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const inc = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'income' AND substr(transaction_date, 1, 7) = ?").get(ym).total;
      const exp = this.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'expense' AND substr(transaction_date, 1, 7) = ?").get(ym).total;
      trend.push({ month: ym, income: Math.round(inc * 100) / 100, expenses: Math.round(exp * 100) / 100 });
    }

    const savings = this.getSavingsGoals();
    const savingsTarget = savings.reduce((acc, s) => acc + s.target_amount, 0);
    const savingsCurrent = savings.reduce((acc, s) => acc + s.current_amount, 0);
    const savingsProgress = savingsTarget > 0 ? Math.min(100, Math.round((savingsCurrent / savingsTarget) * 100)) : 0;

    return {
      month: m,
      monthlyIncome: Math.round(monthlyIncome * 100) / 100,
      monthlyExpenses: Math.round(monthlyExpenses * 100) / 100,
      monthlyNet: Math.round((monthlyIncome - monthlyExpenses) * 100) / 100,
      totalBalance: Math.round((allIncome - allExpenses) * 100) / 100,
      savingsTarget: Math.round(savingsTarget * 100) / 100,
      savingsCurrent: Math.round(savingsCurrent * 100) / 100,
      savingsProgress,
      spendingByCategory,
      trend,
      budgets: this.getBudgets(m),
      savingsGoals: savings
    };
  }

  // ==================== NOTES & TAGS ====================
  syncNoteTags(noteId, tagsInput) {
    this.db.prepare('DELETE FROM note_tags WHERE note_id = ?').run(noteId);
    if (!Array.isArray(tagsInput) && typeof tagsInput !== 'string') return;
    const rawTags = Array.isArray(tagsInput)
      ? tagsInput
      : tagsInput.split(',').map((t) => t.trim());
    const uniqueTags = [...new Set(rawTags.map((t) => cleanStr(t)).filter(Boolean))];
    if (uniqueTags.length === 0) return;

    const insertTag = this.db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
    const getTag = this.db.prepare('SELECT id FROM tags WHERE name = ? COLLATE NOCASE');
    const linkTag = this.db.prepare('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)');

    for (const tagName of uniqueTags) {
      insertTag.run(tagName);
      const tagRow = getTag.get(tagName);
      if (tagRow) linkTag.run(noteId, tagRow.id);
    }
  }

  getNotes(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.category && filters.category !== 'All') {
      clauses.push('n.category = ?');
      params.push(filters.category);
    }
    if (filters.pinnedOnly) {
      clauses.push('n.pinned = 1');
    }
    if (filters.tag && filters.tag !== 'All') {
      clauses.push(`EXISTS (
        SELECT 1 FROM note_tags nt
        JOIN tags tg ON tg.id = nt.tag_id
        WHERE nt.note_id = n.id AND tg.name = ? COLLATE NOCASE
      )`);
      params.push(filters.tag);
    }
    if (filters.search) {
      clauses.push('(n.title LIKE ? OR n.content LIKE ? OR n.url LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const notes = this.db.prepare(`
      SELECT n.* FROM notes n
      ${where}
      ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC
    `).all(...params);

    if (notes.length === 0) return [];
    const noteIds = notes.map((n) => n.id);
    const placeholders = noteIds.map(() => '?').join(',');
    const tagRows = this.db.prepare(`
      SELECT nt.note_id, t.name
      FROM note_tags nt
      JOIN tags t ON t.id = nt.tag_id
      WHERE nt.note_id IN (${placeholders})
      ORDER BY t.name ASC
    `).all(...noteIds);

    const tagMap = new Map();
    for (const r of tagRows) {
      if (!tagMap.has(r.note_id)) tagMap.set(r.note_id, []);
      tagMap.get(r.note_id).push(r.name);
    }
    for (const note of notes) {
      note.tags = tagMap.get(note.id) || [];
    }
    return notes;
  }

  getNoteById(id) {
    const noteId = assertOptionalIntId(id, 'Note ID');
    const note = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId);
    if (!note) return null;
    note.tags = this.db.prepare(`
      SELECT t.name FROM note_tags nt JOIN tags t ON t.id = nt.tag_id WHERE nt.note_id = ? ORDER BY t.name ASC
    `).all(noteId).map((r) => r.name);
    return note;
  }

  createNote(data) {
    const title = assertRequiredStr(data.title, 'Note title', 300);
    const content = cleanStr(data.content);
    const category = assertEnum(data.category, 'Note category', NOTE_CATEGORIES, 'Personal');
    const url = cleanStr(data.url);
    const pinned = data.pinned ? 1 : 0;

    const tx = this.db.transaction(() => {
      const info = this.db.prepare(`
        INSERT INTO notes (title, content, category, url, pinned)
        VALUES (?, ?, ?, ?, ?)
      `).run(title, content, category, url, pinned);
      const noteId = info.lastInsertRowid;
      this.syncNoteTags(noteId, data.tags);
      this.logActivity('note', noteId, 'created', title);
      return this.getNoteById(noteId);
    });
    return tx();
  }

  updateNote(id, data) {
    const noteId = assertOptionalIntId(id, 'Note ID');
    const existing = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId);
    if (!existing) throw new Error('Note not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Note title', 300) : existing.title;
    const content = data.content !== undefined ? cleanStr(data.content) : existing.content;
    const category = data.category !== undefined ? assertEnum(data.category, 'Note category', NOTE_CATEGORIES, existing.category) : existing.category;
    const url = data.url !== undefined ? cleanStr(data.url) : existing.url;
    const pinned = data.pinned !== undefined ? (data.pinned ? 1 : 0) : existing.pinned;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        UPDATE notes
        SET title = ?, content = ?, category = ?, url = ?, pinned = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(title, content, category, url, pinned, noteId);
      if (data.tags !== undefined) {
        this.syncNoteTags(noteId, data.tags);
      }
      return this.getNoteById(noteId);
    });
    return tx();
  }

  toggleNotePin(id) {
    const noteId = assertOptionalIntId(id, 'Note ID');
    const existing = this.db.prepare('SELECT pinned FROM notes WHERE id = ?').get(noteId);
    if (!existing) throw new Error('Note not found.');
    const nextPinned = existing.pinned ? 0 : 1;
    this.db.prepare("UPDATE notes SET pinned = ?, updated_at = datetime('now') WHERE id = ?").run(nextPinned, noteId);
    return this.getNoteById(noteId);
  }

  deleteNote(id) {
    const noteId = assertOptionalIntId(id, 'Note ID');
    const existing = this.db.prepare('SELECT title FROM notes WHERE id = ?').get(noteId);
    if (!existing) throw new Error('Note not found.');
    this.db.prepare('DELETE FROM notes WHERE id = ?').run(noteId);
    this.logActivity('note', noteId, 'deleted', existing.title);
    return { deleted: true, id: noteId };
  }

  getAllTags() {
    return this.db.prepare(`
      SELECT t.id, t.name, COUNT(nt.note_id) AS note_count
      FROM tags t
      JOIN note_tags nt ON nt.tag_id = t.id
      GROUP BY t.id
      ORDER BY note_count DESC, t.name ASC
    `).all();
  }

  // ==================== HABITS & JOURNAL ====================
  computeHabitStats(habit, completedDatesSet, today) {
    const start = habit.start_date || today;
    // Current streak (daily)
    let currentStreak = 0;
    if (habit.frequency === 'daily') {
      let cursor = completedDatesSet.has(today) ? today : addDays(today, -1);
      while (completedDatesSet.has(cursor)) {
        currentStreak++;
        cursor = addDays(cursor, -1);
      }
    } else {
      // Weekly habit: count consecutive weeks ending this week or last week with >=1 completion
      let weekCursor = today;
      for (let w = 0; w < 104; w++) {
        const wEnd = addDays(weekCursor, 0);
        const wStart = addDays(weekCursor, -6);
        let found = false;
        for (const d of completedDatesSet) {
          if (d >= wStart && d <= wEnd) {
            found = true;
            break;
          }
        }
        if (found) {
          currentStreak++;
          weekCursor = addDays(weekCursor, -7);
        } else if (w === 0) {
          weekCursor = addDays(weekCursor, -7);
        } else {
          break;
        }
      }
    }

    // Longest streak
    const sortedDates = [...completedDatesSet].sort();
    let longestStreak = 0;
    if (habit.frequency === 'daily') {
      let run = 0;
      let prev = null;
      for (const d of sortedDates) {
        if (prev && addDays(prev, 1) === d) {
          run++;
        } else {
          run = 1;
        }
        if (run > longestStreak) longestStreak = run;
        prev = d;
      }
    } else {
      longestStreak = Math.max(currentStreak, sortedDates.length > 0 ? 1 : 0);
    }

    // Weekly consistency (last 7 days)
    let weekHits = 0;
    for (let i = 0; i < 7; i++) {
      if (completedDatesSet.has(addDays(today, -i))) weekHits++;
    }
    const weeklyConsistency = habit.frequency === 'daily'
      ? Math.round((weekHits / 7) * 100)
      : (weekHits > 0 ? 100 : 0);

    // Monthly consistency (last 30 days or since start_date)
    let monthHits = 0;
    for (let i = 0; i < 30; i++) {
      if (completedDatesSet.has(addDays(today, -i))) monthHits++;
    }
    const monthlyConsistency = habit.frequency === 'daily'
      ? Math.round((monthHits / 30) * 100)
      : Math.min(100, Math.round((monthHits / 4) * 100));

    // Overall completion rate since start_date (capped at 365 days)
    const startDt = new Date(start + 'T00:00:00');
    const todayDt = new Date(today + 'T00:00:00');
    const daysSinceStart = Math.max(1, Math.min(365, Math.floor((todayDt - startDt) / 86400000) + 1));
    const completionRate = habit.frequency === 'daily'
      ? Math.min(100, Math.round((completedDatesSet.size / daysSinceStart) * 100))
      : Math.min(100, Math.round((completedDatesSet.size / Math.max(1, Math.ceil(daysSinceStart / 7))) * 100));

    return {
      completedToday: completedDatesSet.has(today),
      currentStreak,
      longestStreak,
      weeklyConsistency,
      monthlyConsistency,
      completionRate,
      totalCompletions: completedDatesSet.size,
      completedDates: sortedDates
    };
  }

  getHabits(filters = {}) {
    const today = todayISO();
    const where = filters.includeInactive ? '' : 'WHERE active = 1';
    const habits = this.db.prepare(`SELECT * FROM habits ${where} ORDER BY id DESC`).all();
    if (habits.length === 0) return [];

    const records = this.db.prepare('SELECT habit_id, record_date FROM habit_records WHERE completed = 1').all();
    const map = new Map();
    for (const r of records) {
      if (!map.has(r.habit_id)) map.set(r.habit_id, new Set());
      map.get(r.habit_id).add(r.record_date);
    }

    return habits.map((h) => ({
      ...h,
      ...this.computeHabitStats(h, map.get(h.id) || new Set(), today)
    }));
  }

  createHabit(data) {
    const title = assertRequiredStr(data.title, 'Habit title', 200);
    const description = cleanStr(data.description);
    const frequency = assertEnum(data.frequency, 'Frequency', HABIT_FREQUENCIES, 'daily');
    const category = cleanStr(data.category, 'Health') || 'Health';
    const start_date = assertOptionalDate(data.start_date, 'Start date') || todayISO();

    const info = this.db.prepare(`
      INSERT INTO habits (title, description, frequency, category, start_date, active)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(title, description, frequency, category, start_date);
    this.logActivity('habit', info.lastInsertRowid, 'created', title);
    return this.getHabits({ includeInactive: true }).find((h) => h.id === Number(info.lastInsertRowid));
  }

  updateHabit(id, data) {
    const hId = assertOptionalIntId(id, 'Habit ID');
    const existing = this.db.prepare('SELECT * FROM habits WHERE id = ?').get(hId);
    if (!existing) throw new Error('Habit not found.');

    const title = data.title !== undefined ? assertRequiredStr(data.title, 'Habit title', 200) : existing.title;
    const description = data.description !== undefined ? cleanStr(data.description) : existing.description;
    const frequency = data.frequency !== undefined ? assertEnum(data.frequency, 'Frequency', HABIT_FREQUENCIES, existing.frequency) : existing.frequency;
    const category = data.category !== undefined ? (cleanStr(data.category) || 'Health') : existing.category;
    const start_date = data.start_date !== undefined ? (assertOptionalDate(data.start_date, 'Start date') || existing.start_date) : existing.start_date;
    const active = data.active !== undefined ? (data.active ? 1 : 0) : existing.active;

    this.db.prepare(`
      UPDATE habits
      SET title = ?, description = ?, frequency = ?, category = ?, start_date = ?, active = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(title, description, frequency, category, start_date, active, hId);
    return this.getHabits({ includeInactive: true }).find((h) => h.id === hId);
  }

  deleteHabit(id) {
    const hId = assertOptionalIntId(id, 'Habit ID');
    const existing = this.db.prepare('SELECT title FROM habits WHERE id = ?').get(hId);
    if (!existing) throw new Error('Habit not found.');
    this.db.prepare('DELETE FROM habits WHERE id = ?').run(hId);
    this.logActivity('habit', hId, 'deleted', existing.title);
    return { deleted: true, id: hId };
  }

  toggleHabitCompletion(habitId, dateStr) {
    const hId = assertOptionalIntId(habitId, 'Habit ID');
    const habit = this.db.prepare('SELECT id, title FROM habits WHERE id = ?').get(hId);
    if (!habit) throw new Error('Habit not found.');
    const date = assertOptionalDate(dateStr, 'Record date') || todayISO();

    const tx = this.db.transaction(() => {
      const existing = this.db.prepare('SELECT id, completed FROM habit_records WHERE habit_id = ? AND record_date = ?').get(hId, date);
      let completed;
      if (existing) {
        this.db.prepare('DELETE FROM habit_records WHERE id = ?').run(existing.id);
        completed = false;
      } else {
        this.db.prepare('INSERT INTO habit_records (habit_id, record_date, completed) VALUES (?, ?, 1)').run(hId, date);
        completed = true;
        this.logActivity('habit', hId, 'completed', `${habit.title} (${date})`);
      }
      return {
        habitId: hId,
        date,
        completed,
        habit: this.getHabits({ includeInactive: true }).find((h) => h.id === hId)
      };
    });
    return tx();
  }

  markHabitCompleted(habitId, dateStr) {
    const hId = assertOptionalIntId(habitId, 'Habit ID');
    const habit = this.db.prepare('SELECT id, title FROM habits WHERE id = ?').get(hId);
    if (!habit) throw new Error('Habit not found.');
    const date = assertOptionalDate(dateStr, 'Record date') || todayISO();

    this.db.prepare(`
      INSERT INTO habit_records (habit_id, record_date, completed)
      VALUES (?, ?, 1)
      ON CONFLICT(habit_id, record_date) DO UPDATE SET completed = 1
    `).run(hId, date);
    return this.getHabits({ includeInactive: true }).find((h) => h.id === hId);
  }

  getJournalEntries(filters = {}) {
    const clauses = [];
    const params = [];
    if (filters.month && filters.month !== 'All') {
      clauses.push('substr(entry_date, 1, 7) = ?');
      params.push(filters.month);
    }
    if (filters.search) {
      clauses.push('(went_well LIKE ? OR learned LIKE ? OR needs_improvement LIKE ? OR plans_tomorrow LIKE ? OR reflections LIKE ?)');
      const q = `%${cleanStr(filters.search)}%`;
      params.push(q, q, q, q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db.prepare(`SELECT * FROM journal_entries ${where} ORDER BY entry_date DESC`).all(...params);
  }

  getJournalEntryByDate(dateStr) {
    const d = assertOptionalDate(dateStr, 'Journal date') || todayISO();
    return this.db.prepare('SELECT * FROM journal_entries WHERE entry_date = ?').get(d) || null;
  }

  upsertJournalEntry(data) {
    const entry_date = assertOptionalDate(data.entry_date, 'Journal date') || todayISO();
    const went_well = cleanStr(data.went_well);
    const learned = cleanStr(data.learned);
    const needs_improvement = cleanStr(data.needs_improvement);
    const plans_tomorrow = cleanStr(data.plans_tomorrow);
    const reflections = cleanStr(data.reflections);

    this.db.prepare(`
      INSERT INTO journal_entries (entry_date, went_well, learned, needs_improvement, plans_tomorrow, reflections)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(entry_date) DO UPDATE SET
        went_well = excluded.went_well,
        learned = excluded.learned,
        needs_improvement = excluded.needs_improvement,
        plans_tomorrow = excluded.plans_tomorrow,
        reflections = excluded.reflections,
        updated_at = datetime('now')
    `).run(entry_date, went_well, learned, needs_improvement, plans_tomorrow, reflections);

    this.logActivity('journal', null, 'saved', `Journal ${entry_date}`);
    return this.getJournalEntryByDate(entry_date);
  }

  deleteJournalEntry(id) {
    const jId = assertOptionalIntId(id, 'Journal entry ID');
    this.db.prepare('DELETE FROM journal_entries WHERE id = ?').run(jId);
    return { deleted: true, id: jId };
  }

  // ==================== DASHBOARD ====================
  getDashboardData() {
    const today = todayISO();
    const currentMonth = monthISO(today);

    const taskCounts = this.db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status != 'Completed' THEN 1 ELSE 0 END) AS remaining,
        SUM(CASE WHEN due_date IS NOT NULL AND due_date < ? AND status != 'Completed' THEN 1 ELSE 0 END) AS overdue,
        SUM(CASE WHEN due_date = ? AND status != 'Completed' THEN 1 ELSE 0 END) AS due_today
      FROM tasks
    `).get(today, today);

    const todayTasksList = this.getTasks({ view: 'today' }).slice(0, 6);
    const overdueTasksList = this.getTasks({ view: 'overdue' }).slice(0, 4);

    const activeGoals = this.getGoals({ status: 'Active' });
    const upcomingGoalDeadlines = activeGoals
      .filter((g) => g.target_date)
      .sort((a, b) => a.target_date.localeCompare(b.target_date))
      .slice(0, 4);
    const avgGoalProgress = activeGoals.length
      ? Math.round(activeGoals.reduce((acc, g) => acc + g.progress, 0) / activeGoals.length)
      : 0;

    const allActiveProjects = this.getProjects({}).filter((p) => p.status === 'Planning' || p.status === 'In Progress');
    const upcomingMilestones = this.db.prepare(`
      SELECT pm.*, p.title AS project_title
      FROM project_milestones pm
      JOIN projects p ON p.id = pm.project_id
      WHERE pm.completed = 0
      ORDER BY CASE WHEN pm.due_date IS NULL THEN 1 ELSE 0 END, pm.due_date ASC, pm.id ASC
      LIMIT 5
    `).all();
    const avgProjectProgress = allActiveProjects.length
      ? Math.round(allActiveProjects.reduce((acc, p) => acc + p.progress, 0) / allActiveProjects.length)
      : 0;

    const habits = this.getHabits();
    const completedHabitsToday = habits.filter((h) => h.completedToday).length;
    const weeklyHabitConsistency = habits.length
      ? Math.round(habits.reduce((acc, h) => acc + h.weeklyConsistency, 0) / habits.length)
      : 0;

    const learning = this.getLearningStats();
    const finance = this.getFinanceOverview(currentMonth);

    const recentlyCompletedTasks = this.db.prepare(`
      SELECT id, title, completed_at, priority FROM tasks
      WHERE status = 'Completed'
      ORDER BY completed_at DESC, id DESC
      LIMIT 5
    `).all();
    const recentlyUpdatedProjects = this.db.prepare(`
      SELECT id, title, status, progress, updated_at FROM projects
      ORDER BY updated_at DESC, id DESC
      LIMIT 5
    `).all();
    const recentlyCreatedNotes = this.db.prepare(`
      SELECT id, title, category, created_at FROM notes
      ORDER BY created_at DESC, id DESC
      LIMIT 5
    `).all();

    return {
      today,
      tasks: {
        total: taskCounts.total || 0,
        completed: taskCounts.completed || 0,
        remaining: taskCounts.remaining || 0,
        overdue: taskCounts.overdue || 0,
        dueToday: taskCounts.due_today || 0,
        todayList: todayTasksList,
        overdueList: overdueTasksList
      },
      goals: {
        activeCount: activeGoals.length,
        avgProgress: avgGoalProgress,
        activeList: activeGoals.slice(0, 5),
        upcomingDeadlines: upcomingGoalDeadlines
      },
      projects: {
        activeCount: allActiveProjects.length,
        avgProgress: avgProjectProgress,
        activeList: allActiveProjects.slice(0, 5),
        upcomingMilestones
      },
      habits: {
        totalActive: habits.length,
        completedToday: completedHabitsToday,
        weeklyConsistency: weeklyHabitConsistency,
        list: habits.slice(0, 6)
      },
      learning: {
        totalHours: learning.totalHours,
        weeklyHours: learning.weeklyHours,
        activeSkillsCount: learning.activeSkillsCount,
        recentSessions: learning.recentSessions.slice(0, 4)
      },
      finance: {
        monthlyIncome: finance.monthlyIncome,
        monthlyExpenses: finance.monthlyExpenses,
        monthlyNet: finance.monthlyNet,
        totalBalance: finance.totalBalance,
        savingsCurrent: finance.savingsCurrent,
        savingsTarget: finance.savingsTarget,
        savingsProgress: finance.savingsProgress
      },
      recent: {
        completedTasks: recentlyCompletedTasks,
        updatedProjects: recentlyUpdatedProjects,
        createdNotes: recentlyCreatedNotes
      }
    };
  }

  // ==================== GLOBAL SEARCH ====================
  globalSearch(query) {
    const q = cleanStr(query);
    if (!q) {
      return { tasks: [], goals: [], projects: [], notes: [], resources: [], skills: [] };
    }
    const like = `%${q}%`;
    return {
      tasks: this.db.prepare('SELECT id, title, status, priority, due_date FROM tasks WHERE title LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 12').all(like, like),
      goals: this.db.prepare('SELECT id, title, status, progress, target_date FROM goals WHERE title LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 12').all(like, like),
      projects: this.db.prepare('SELECT id, title, status, progress, deadline FROM projects WHERE title LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 12').all(like, like),
      notes: this.db.prepare('SELECT id, title, category, pinned, updated_at FROM notes WHERE title LIKE ? OR content LIKE ? OR url LIKE ? ORDER BY updated_at DESC LIMIT 12').all(like, like, like),
      resources: this.db.prepare('SELECT id, title, provider, status, progress FROM learning_resources WHERE title LIKE ? OR description LIKE ? OR provider LIKE ? ORDER BY id DESC LIMIT 12').all(like, like, like),
      skills: this.db.prepare('SELECT id, name, category, proficiency, progress FROM skills WHERE name LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 12').all(like, like)
    };
  }

  // ==================== BACKUP / EXPORT / IMPORT / RESET ====================
  exportJson() {
    const tables = [
      'goals',
      'goal_milestones',
      'projects',
      'project_milestones',
      'tasks',
      'subtasks',
      'skills',
      'learning_resources',
      'study_sessions',
      'transactions',
      'budgets',
      'savings_goals',
      'notes',
      'tags',
      'note_tags',
      'habits',
      'habit_records',
      'journal_entries',
      'activity_history',
      'settings'
    ];
    const data = {};
    for (const table of tables) {
      data[table] = this.db.prepare(`SELECT * FROM ${table}`).all();
    }
    return {
      app: 'Personal CRM',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data
    };
  }

  importJson(payload) {
    if (!payload || typeof payload !== 'object' || payload.app !== 'Personal CRM' || !payload.data || typeof payload.data !== 'object') {
      throw new Error('Invalid Personal CRM JSON backup format.');
    }

    const d = payload.data;
    const tx = this.db.transaction(() => {
      // Clear in reverse dependency order
      const clearOrder = [
        'activity_history',
        'journal_entries',
        'habit_records',
        'habits',
        'note_tags',
        'tags',
        'notes',
        'savings_goals',
        'budgets',
        'transactions',
        'study_sessions',
        'learning_resources',
        'skills',
        'subtasks',
        'tasks',
        'project_milestones',
        'projects',
        'goal_milestones',
        'goals',
        'settings'
      ];
      for (const table of clearOrder) {
        this.db.prepare(`DELETE FROM ${table}`).run();
      }

      const insertRows = (table, rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const cols = Object.keys(rows[0]);
        if (cols.length === 0) return;
        const colList = cols.map((c) => `"${c.replace(/"/g, '')}"`).join(', ');
        const placeholders = cols.map(() => '?').join(', ');
        const stmt = this.db.prepare(`INSERT INTO ${table} (${colList}) VALUES (${placeholders})`);
        for (const row of rows) {
          stmt.run(...cols.map((c) => row[c]));
        }
      };

      const insertOrder = [
        'goals',
        'goal_milestones',
        'projects',
        'project_milestones',
        'tasks',
        'subtasks',
        'skills',
        'learning_resources',
        'study_sessions',
        'transactions',
        'budgets',
        'savings_goals',
        'notes',
        'tags',
        'note_tags',
        'habits',
        'habit_records',
        'journal_entries',
        'activity_history',
        'settings'
      ];
      for (const table of insertOrder) {
        insertRows(table, d[table]);
      }
    });
    tx();
    return { imported: true, settings: this.getSettings() };
  }

  async createBackup(destPath) {
    if (!destPath || typeof destPath !== 'string') {
      throw new Error('Backup destination path is required.');
    }
    await this.db.backup(destPath);
    this.updateSettings({ lastBackupAt: new Date().toISOString() });
    return { path: destPath, backedUpAt: new Date().toISOString() };
  }

  validateBackup(backupPath) {
    if (!backupPath || !fs.existsSync(backupPath)) {
      throw new Error('Backup file does not exist.');
    }
    let testDb;
    try {
      testDb = new Database(backupPath, { readonly: true, fileMustExist: true });
      const integrity = testDb.pragma('integrity_check', { simple: true });
      if (integrity !== 'ok') {
        throw new Error(`Backup integrity check failed: ${integrity}`);
      }
      const tables = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
      const required = ['goals', 'tasks', 'projects', 'notes', 'habits', 'transactions', 'settings'];
      for (const req of required) {
        if (!tables.includes(req)) {
          throw new Error(`Backup is missing required table: ${req}`);
        }
      }
      const counts = {
        goals: testDb.prepare('SELECT COUNT(*) AS c FROM goals').get().c,
        tasks: testDb.prepare('SELECT COUNT(*) AS c FROM tasks').get().c,
        projects: testDb.prepare('SELECT COUNT(*) AS c FROM projects').get().c,
        notes: testDb.prepare('SELECT COUNT(*) AS c FROM notes').get().c,
        habits: testDb.prepare('SELECT COUNT(*) AS c FROM habits').get().c,
        transactions: testDb.prepare('SELECT COUNT(*) AS c FROM transactions').get().c
      };
      return { valid: true, counts };
    } finally {
      if (testDb) testDb.close();
    }
  }

  restoreBackup(backupPath) {
    this.validateBackup(backupPath);
    const targetPath = this.dbPath;
    this.close();
    try {
      for (const suffix of ['', '-wal', '-shm']) {
        const p = targetPath + suffix;
        if (suffix && fs.existsSync(p)) {
          fs.unlinkSync(p);
        }
      }
      fs.copyFileSync(backupPath, targetPath);
    } finally {
      this.init();
    }
    return { restored: true, settings: this.getSettings() };
  }

  resetDatabase() {
    const tx = this.db.transaction(() => {
      const tables = [
        'activity_history',
        'journal_entries',
        'habit_records',
        'habits',
        'note_tags',
        'tags',
        'notes',
        'savings_goals',
        'budgets',
        'transactions',
        'study_sessions',
        'learning_resources',
        'skills',
        'subtasks',
        'tasks',
        'project_milestones',
        'projects',
        'goal_milestones',
        'goals',
        'settings'
      ];
      for (const table of tables) {
        this.db.prepare(`DELETE FROM ${table}`).run();
      }
      this.db.prepare("DELETE FROM sqlite_sequence").run();
      const stmt = this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
      for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        stmt.run(k, v);
      }
    });
    tx();
    return { reset: true, settings: this.getSettings() };
  }
}

module.exports = {
  PersonalCRMDatabase,
  todayISO,
  monthISO,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_RECURRENCES,
  GOAL_STATUSES,
  PROJECT_STATUSES,
  SKILL_CATEGORIES,
  SKILL_PROFICIENCIES,
  SKILL_STATUSES,
  RESOURCE_TYPES,
  RESOURCE_STATUSES,
  NOTE_CATEGORIES,
  HABIT_FREQUENCIES
};
