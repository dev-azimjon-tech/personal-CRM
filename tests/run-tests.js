const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PersonalCRMDatabase, todayISO, monthISO } = require('../database/database');

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-crm-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const backupPath = path.join(tmpDir, 'backup.sqlite');

  let passed = 0;
  function test(name, fn) {
    return Promise.resolve()
      .then(fn)
      .then(() => {
        passed++;
        console.log(`✓ ${name}`);
      })
      .catch((err) => {
        console.error(`✗ ${name}`);
        throw err;
      });
  }

  let db = new PersonalCRMDatabase(dbPath).init();

  try {
    await test('Database initializes with schema, migrations, and default settings', () => {
      const settings = db.getSettings();
      assert.strictEqual(settings.theme, 'light');
      assert.strictEqual(settings.currency, 'USD');
      assert.strictEqual(db.db.pragma('foreign_keys', { simple: true }), 1);
    });

    let goalId;
    await test('Goals CRUD & milestones work and persist', () => {
      const g = db.createGoal({
        title: 'Build Personal CRM',
        category: 'Career',
        priority: 'High',
        status: 'In Progress',
        progress: 40,
        target_date: '2026-12-31'
      });
      goalId = g.id;
      assert.strictEqual(g.title, 'Build Personal CRM');
      const ms = db.addGoalMilestone(goalId, { title: 'Finish SQLite Layer' });
      const updated = db.toggleGoalMilestone(ms.id);
      assert.strictEqual(updated.milestones[0].completed, 1);
    });

    let projectId;
    await test('Projects connect to goals and calculate progress from tasks', () => {
      const p = db.createProject({
        title: 'CRM Core App',
        goal_id: goalId,
        status: 'In Progress',
        priority: 'High'
      });
      projectId = p.id;
      assert.strictEqual(p.goal_id, goalId);

      const t1 = db.createTask({ title: 'Task 1', project_id: projectId, goal_id: goalId, due_date: todayISO() });
      const t2 = db.createTask({ title: 'Task 2', project_id: projectId, goal_id: goalId });

      let proj = db.getProjectById(projectId);
      assert.strictEqual(proj.tasks.length, 2);
      assert.strictEqual(proj.progress, 0);

      db.toggleTaskComplete(t1.id);
      proj = db.getProjectById(projectId);
      assert.strictEqual(proj.progress, 50);

      db.toggleTaskComplete(t2.id);
      proj = db.getProjectById(projectId);
      assert.strictEqual(proj.progress, 100);

      // Manual progress override
      db.updateProject(projectId, { manual_progress: true, progress: 75 });
      proj = db.getProjectById(projectId);
      assert.strictEqual(proj.progress, 75);
    });

    await test('Tasks views, subtasks, and recurring tasks behave properly', () => {
      const today = todayISO();
      const tInbox = db.createTask({ title: 'Inbox item' });
      const tOverdue = db.createTask({ title: 'Overdue item', due_date: '2020-01-01' });
      const tRec = db.createTask({
        title: 'Daily Standup',
        due_date: today,
        recurrence: 'daily',
        subtasks: [{ title: 'Check calendar' }]
      });

      assert.ok(db.getTasks({ view: 'inbox' }).some((t) => t.id === tInbox.id));
      assert.ok(db.getTasks({ view: 'overdue' }).some((t) => t.id === tOverdue.id));
      assert.ok(db.getTasks({ view: 'today' }).some((t) => t.id === tRec.id));

      const res = db.toggleTaskComplete(tRec.id);
      assert.strictEqual(res.task.status, 'Completed');
      assert.ok(res.spawnedTask, 'Recurring task should spawn next occurrence');
      assert.ok(res.spawnedTask.due_date > today, 'Next occurrence should be scheduled for tomorrow');
      assert.strictEqual(res.spawnedTask.subtasks.length, 1);

      // Reopen completed task
      const reopened = db.toggleTaskComplete(res.task.id);
      assert.strictEqual(reopened.task.status, 'To Do');
    });

    await test('Data persists across database close & reopen', () => {
      db.updateSettings({ theme: 'dark' });
      db.close();
      db = new PersonalCRMDatabase(dbPath).init();
      assert.strictEqual(db.getSettings().theme, 'dark');
      const allTasks = db.getTasks({ view: 'all' });
      assert.ok(allTasks.length >= 5);
    });

    await test('Habit records do not duplicate on repeated completion calls', () => {
      const today = todayISO();
      const h = db.createHabit({ title: 'Read 30 mins', frequency: 'daily', start_date: today });
      db.markHabitCompleted(h.id, today);
      db.markHabitCompleted(h.id, today);
      const count = db.db.prepare('SELECT COUNT(*) AS c FROM habit_records WHERE habit_id = ? AND record_date = ?').get(h.id, today).c;
      assert.strictEqual(count, 1);

      const toggledOff = db.toggleHabitCompletion(h.id, today);
      assert.strictEqual(toggledOff.completed, false);
      const toggledOn = db.toggleHabitCompletion(h.id, today);
      assert.strictEqual(toggledOn.completed, true);
      assert.strictEqual(toggledOn.habit.currentStreak, 1);

      // Journal upsert
      const j = db.upsertJournalEntry({ entry_date: today, went_well: 'Shipped CRM' });
      assert.strictEqual(j.went_well, 'Shipped CRM');
    });

    await test('Finance calculations, budgets, and savings goals are accurate', () => {
      const m = monthISO();
      const d = `${m}-10`;
      db.createTransaction({ type: 'income', amount: 3000, category: 'Salary', transaction_date: d });
      db.createTransaction({ type: 'expense', amount: 250, category: 'Food', transaction_date: d });
      db.createTransaction({ type: 'expense', amount: 150, category: 'Technology', transaction_date: d });
      db.upsertBudget({ month: m, category: 'Food', amount: 500 });
      db.createSavingsGoal({ title: 'Emergency Fund', target_amount: 1000, current_amount: 400 });

      const ov = db.getFinanceOverview(m);
      assert.strictEqual(ov.monthlyIncome, 3000);
      assert.strictEqual(ov.monthlyExpenses, 400);
      assert.strictEqual(ov.monthlyNet, 2600);
      assert.strictEqual(ov.savingsProgress, 40);
      assert.strictEqual(ov.budgets[0].spent, 250);
      assert.strictEqual(ov.budgets[0].percent, 50);
    });

    await test('Learning skills, resources, study sessions, and notes work', () => {
      const sk = db.createSkill({ name: 'SQLite', category: 'Computer Science', proficiency: 'Intermediate', progress: 60 });
      db.createLearningResource({ title: 'SQLite Internals', skill_id: sk.id, status: 'Completed', url: 'https://sqlite.org' });
      db.createStudySession({ session_date: todayISO(), duration_minutes: 90, skill_id: sk.id, description: 'B-Tree study' });

      const stats = db.getLearningStats();
      assert.strictEqual(stats.totalHours, 1.5);
      assert.strictEqual(stats.completedCourses, 1);

      const note = db.createNote({
        title: 'Indexing Notes',
        category: 'Programming',
        content: '# Indexes\nAlways index foreign keys.',
        tags: ['sqlite', 'performance'],
        pinned: true
      });
      assert.strictEqual(note.pinned, 1);
      assert.deepStrictEqual(note.tags, ['performance', 'sqlite']);
    });

    await test('Global search returns grouped matches', () => {
      const results = db.globalSearch('SQLite');
      assert.ok(results.skills.length >= 1);
      assert.ok(results.resources.length >= 1);
      const taskRes = db.globalSearch('Standup');
      assert.ok(taskRes.tasks.length >= 1);
    });

    await test('Backup, validation, restore, JSON export/import, and reset work', async () => {
      await db.createBackup(backupPath);
      const val = db.validateBackup(backupPath);
      assert.strictEqual(val.valid, true);
      assert.ok(val.counts.tasks >= 5);

      const exported = db.exportJson();
      assert.strictEqual(exported.app, 'Personal CRM');

      // Reset everything
      db.resetDatabase();
      assert.strictEqual(db.getTasks({ view: 'all' }).length, 0);
      assert.strictEqual(db.getGoals({}).length, 0);

      // Restore from SQLite backup
      db.restoreBackup(backupPath);
      assert.ok(db.getTasks({ view: 'all' }).length >= 5);

      // Reset and import JSON
      db.resetDatabase();
      db.importJson(exported);
      assert.ok(db.getGoals({}).length >= 1);
    });

    await test('Validation rejects invalid input safely', () => {
      assert.throws(() => db.createTask({ title: '   ' }));
      assert.throws(() => db.createTransaction({ type: 'expense', amount: -10 }));
      assert.throws(() => db.createTask({ title: 'Bad date', due_date: 'not-a-date' }));
    });

    console.log(`\nAll ${passed} database & logic tests passed.`);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
