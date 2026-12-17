(function () {
  const state = {
    month: window.Utils.monthISO(),
    tab: 'transactions',
    filterType: 'All',
    filterCategory: 'All',
    search: ''
  };

  const EXPENSE_CATEGORIES = ['Education', 'Transportation', 'Food', 'Entertainment', 'Technology', 'Personal', 'Other'];
  const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Bonus', 'Gift', 'Other'];
  const PAYMENT_METHODS = ['Card', 'Cash', 'Bank Transfer', 'Apple Pay', 'Other'];

  let categoryChart = null;
  let trendChart = null;

  function destroyCharts() {
    if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
    if (trendChart) { trendChart.destroy(); trendChart = null; }
  }

  function openTransactionModal(tx = null, onSaved = null) {
    const { esc, todayISO } = window.Utils;
    const item = tx || {
      type: 'expense',
      transaction_date: todayISO(),
      amount: '',
      category: 'Food',
      description: '',
      payment_method: 'Card'
    };

    const allCats = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

    window.Modal.open({
      title: tx ? 'Edit Transaction' : 'New Transaction',
      contentHtml: `
        <form class="form-grid">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select id="tx-type" class="select">
              <option value="expense" ${item.type === 'expense' ? 'selected' : ''}>Expense</option>
              <option value="income" ${item.type === 'income' ? 'selected' : ''}>Income</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount *</label>
            <input id="tx-amount" class="input" type="number" step="0.01" min="0.01" value="${esc(item.amount)}" placeholder="0.00" />
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input id="tx-date" class="input" type="date" value="${esc(item.transaction_date)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="tx-cat" class="select">
              ${allCats.map((c) => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Method</label>
            <select id="tx-method" class="select">
              ${PAYMENT_METHODS.map((m) => `<option value="${m}" ${item.payment_method === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <input id="tx-desc" class="input" type="text" value="${esc(item.description)}" placeholder="Merchant, note, or source..." />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="tx-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="tx-save">${tx ? 'Save Changes' : 'Save Transaction'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#tx-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#tx-amount').focus();
        el.querySelector('#tx-save').addEventListener('click', async () => {
          const amount = Number(el.querySelector('#tx-amount').value);
          if (!amount || amount <= 0) return window.showToast('Enter a valid positive amount.', 'error');
          const payload = {
            type: el.querySelector('#tx-type').value,
            amount,
            transaction_date: el.querySelector('#tx-date').value,
            category: el.querySelector('#tx-cat').value,
            payment_method: el.querySelector('#tx-method').value,
            description: el.querySelector('#tx-desc').value
          };
          try {
            if (tx) await window.API.updateTransaction(tx.id, payload);
            else await window.API.createTransaction(payload);
            window.Modal.close();
            window.showToast(tx ? 'Transaction updated.' : 'Transaction added.', 'success');
            if (typeof onSaved === 'function') onSaved();
            window.App.refreshCurrentView();
          } catch (err) {
            window.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  function openBudgetModal() {
    const categories = ['Overall', ...EXPENSE_CATEGORIES];
    window.Modal.open({
      title: `Set Budget (${state.month})`,
      contentHtml: `
        <form class="form-grid">
          <div class="form-group">
            <label class="form-label">Month</label>
            <input id="bg-month" class="input" type="month" value="${state.month}" />
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="bg-cat" class="select">
              ${categories.map((c) => `<option value="${c}">${c === 'Overall' ? 'Overall Monthly Budget' : c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Monthly Limit *</label>
            <input id="bg-amount" class="input" type="number" min="0" step="1" placeholder="500" />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="bg-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="bg-save">Save Budget</button>
      `,
      onMount: (el) => {
        el.querySelector('#bg-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#bg-save').addEventListener('click', async () => {
          const amount = Number(el.querySelector('#bg-amount').value);
          if (Number.isNaN(amount) || amount < 0) return window.showToast('Enter a valid budget amount.', 'error');
          await window.API.upsertBudget({
            month: el.querySelector('#bg-month').value || state.month,
            category: el.querySelector('#bg-cat').value,
            amount
          });
          window.Modal.close();
          window.showToast('Budget saved.', 'success');
          window.App.refreshCurrentView();
        });
      }
    });
  }

  function openSavingsModal(goal = null) {
    const { esc } = window.Utils;
    const s = goal || { title: '', target_amount: '', current_amount: 0, target_date: '', notes: '' };
    window.Modal.open({
      title: goal ? 'Edit Savings Goal' : 'New Savings Goal',
      contentHtml: `
        <form class="form-grid">
          <div class="form-group full">
            <label class="form-label">Goal Title *</label>
            <input id="sg-title" class="input" type="text" value="${esc(s.title)}" placeholder="e.g., Emergency Fund, MacBook Upgrade" />
          </div>
          <div class="form-group">
            <label class="form-label">Target Amount *</label>
            <input id="sg-target" class="input" type="number" min="1" step="0.01" value="${esc(s.target_amount)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Current Saved</label>
            <input id="sg-current" class="input" type="number" min="0" step="0.01" value="${Number(s.current_amount) || 0}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Target Date</label>
            <input id="sg-date" class="input" type="date" value="${esc(s.target_date || '')}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Notes</label>
            <textarea id="sg-notes" class="textarea" rows="2">${esc(s.notes)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" id="sg-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="sg-save">${goal ? 'Save Changes' : 'Create Goal'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#sg-cancel').addEventListener('click', () => window.Modal.close());
        el.querySelector('#sg-save').addEventListener('click', async () => {
          const title = el.querySelector('#sg-title').value.trim();
          const target_amount = Number(el.querySelector('#sg-target').value);
          if (!title || !target_amount || target_amount <= 0) {
            return window.showToast('Title and positive target amount are required.', 'error');
          }
          const payload = {
            title,
            target_amount,
            current_amount: Number(el.querySelector('#sg-current').value) || 0,
            target_date: el.querySelector('#sg-date').value || null,
            notes: el.querySelector('#sg-notes').value
          };
          if (goal) await window.API.updateSavingsGoal(goal.id, payload);
          else await window.API.createSavingsGoal(payload);
          window.Modal.close();
          window.showToast('Savings goal saved.', 'success');
          window.App.refreshCurrentView();
        });
      }
    });
  }

  function renderCharts(overview) {
    destroyCharts();
    if (typeof window.Chart !== 'function') return;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#4b5563';
    const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

    const catCanvas = document.getElementById('finance-category-chart');
    if (catCanvas && overview.spendingByCategory.length > 0) {
      const palette = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0284c7', '#6b7280'];
      categoryChart = new window.Chart(catCanvas, {
        type: 'doughnut',
        data: {
          labels: overview.spendingByCategory.map((c) => c.category),
          datasets: [{
            data: overview.spendingByCategory.map((c) => c.total),
            backgroundColor: palette,
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: { position: 'right', labels: { color: textColor, boxWidth: 12, padding: 12 } }
          }
        }
      });
    }

    const trendCanvas = document.getElementById('finance-trend-chart');
    if (trendCanvas) {
      trendChart = new window.Chart(trendCanvas, {
        type: 'bar',
        data: {
          labels: overview.trend.map((t) => t.month),
          datasets: [
            {
              label: 'Income',
              data: overview.trend.map((t) => t.income),
              backgroundColor: 'rgba(16, 185, 129, 0.78)',
              borderRadius: 5
            },
            {
              label: 'Expenses',
              data: overview.trend.map((t) => t.expenses),
              backgroundColor: 'rgba(239, 68, 68, 0.78)',
              borderRadius: 5
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { grid: { display: false }, ticks: { color: textColor } },
            y: { grid: { color: gridColor }, ticks: { color: textColor }, beginAtZero: true }
          },
          plugins: {
            legend: { labels: { color: textColor, boxWidth: 12 } }
          }
        }
      });
    }
  }

  async function renderFinancePage(container) {
    const [overview, transactions] = await Promise.all([
      window.API.getFinanceOverview(state.month),
      window.API.getTransactions({
        month: state.month,
        type: state.filterType,
        category: state.filterCategory,
        search: state.search
      })
    ]);

    const { esc, formatDate, formatMoney } = window.Utils;

    container.innerHTML = `
      <div class="page-container">
        <div class="toolbar">
          <div class="toolbar-group">
            <label class="form-label" for="fin-month" style="margin:0;">Month</label>
            <input id="fin-month" class="input" type="month" value="${state.month}" />
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm" id="fin-add-budget">+ Set Budget</button>
            <button type="button" class="btn btn-sm" id="fin-add-saving">+ Savings Goal</button>
            <button type="button" class="btn btn-primary btn-sm" id="fin-add-tx">+ Add Transaction</button>
          </div>
        </div>

        <section class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Monthly Income</div>
            <div class="stat-value text-success">${formatMoney(overview.monthlyIncome)}</div>
            <div class="stat-meta">${esc(state.month)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Monthly Expenses</div>
            <div class="stat-value text-danger">${formatMoney(overview.monthlyExpenses)}</div>
            <div class="stat-meta">${esc(state.month)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Monthly Net / Balance</div>
            <div class="stat-value ${overview.monthlyNet < 0 ? 'text-danger' : ''}">${formatMoney(overview.monthlyNet)}</div>
            <div class="stat-meta">All-time net: ${formatMoney(overview.totalBalance)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Savings Progress</div>
            <div class="stat-value">${overview.savingsProgress}%</div>
            <div class="stat-meta">${formatMoney(overview.savingsCurrent)} / ${formatMoney(overview.savingsTarget)}</div>
          </div>
        </section>

        <section class="grid-2">
          <div class="card">
            <div class="card-header"><h3 class="card-title">Spending by Category (${esc(state.month)})</h3></div>
            <div class="chart-box">
              ${overview.spendingByCategory.length === 0
                ? '<div class="text-muted" style="padding-top:90px;text-align:center;">No expenses recorded for this month.</div>'
                : '<canvas id="finance-category-chart"></canvas>'}
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3 class="card-title">6-Month Income vs Expenses</h3></div>
            <div class="chart-box"><canvas id="finance-trend-chart"></canvas></div>
          </div>
        </section>

        <div class="toolbar">
          <div class="segmented">
            <button type="button" class="segmented-btn ${state.tab === 'transactions' ? 'active' : ''}" data-ftab="transactions">Transactions (${transactions.length})</button>
            <button type="button" class="segmented-btn ${state.tab === 'budgets' ? 'active' : ''}" data-ftab="budgets">Budgets (${overview.budgets.length})</button>
            <button type="button" class="segmented-btn ${state.tab === 'savings' ? 'active' : ''}" data-ftab="savings">Savings Goals (${overview.savingsGoals.length})</button>
          </div>
        </div>

        <div id="finance-tab-body"></div>
      </div>
    `;

    renderCharts(overview);

    const tabBody = container.querySelector('#finance-tab-body');

    if (state.tab === 'transactions') {
      const allCats = ['All', ...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];
      tabBody.innerHTML = `
        <div class="card mb-2" style="padding:12px 14px;">
          <div class="toolbar">
            <div class="toolbar-group" style="flex:1;">
              <input id="fin-search" class="input" style="min-width:200px;max-width:300px;flex:1;" type="search" placeholder="Search transactions..." value="${esc(state.search)}" />
              <select id="fin-type" class="select">
                <option value="All" ${state.filterType === 'All' ? 'selected' : ''}>All Types</option>
                <option value="income" ${state.filterType === 'income' ? 'selected' : ''}>Income</option>
                <option value="expense" ${state.filterType === 'expense' ? 'selected' : ''}>Expense</option>
              </select>
              <select id="fin-cat" class="select">
                ${allCats.map((c) => `<option value="${c}" ${state.filterCategory === c ? 'selected' : ''}>${c === 'All' ? 'All Categories' : c}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
        ${transactions.length === 0
          ? '<div class="empty-state"><p class="empty-state-title">No transactions found</p><p class="empty-state-desc">Add income or expenses for this month to see your ledger.</p></div>'
          : `<div class="card table-wrap">
              <table class="table">
                <thead>
                  <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Method</th><th style="text-align:right;">Amount</th><th></th></tr>
                </thead>
                <tbody>
                  ${transactions.map((t) => `
                    <tr>
                      <td>${formatDate(t.transaction_date)}</td>
                      <td><span class="badge ${t.type === 'income' ? 'badge-success' : 'badge-danger'}">${t.type}</span></td>
                      <td>${esc(t.category)}</td>
                      <td>${esc(t.description || '—')}</td>
                      <td class="text-muted">${esc(t.payment_method)}</td>
                      <td style="text-align:right;" class="fw-600 ${t.type === 'income' ? 'text-success' : 'text-danger'}">
                        ${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount)}
                      </td>
                      <td style="text-align:right;">
                        <button type="button" class="btn btn-xs" data-edit-tx="${t.id}">Edit</button>
                        <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-tx="${t.id}">✕</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`}
      `;

      tabBody.querySelector('#fin-search').addEventListener('input', window.Utils.debounce((e) => {
        state.search = e.target.value;
        renderFinancePage(container);
      }, 180));
      tabBody.querySelector('#fin-type').addEventListener('change', (e) => { state.filterType = e.target.value; renderFinancePage(container); });
      tabBody.querySelector('#fin-cat').addEventListener('change', (e) => { state.filterCategory = e.target.value; renderFinancePage(container); });
      tabBody.querySelectorAll('[data-edit-tx]').forEach((btn) => {
        btn.addEventListener('click', () => openTransactionModal(transactions.find((x) => x.id === Number(btn.dataset.editTx))));
      });
      tabBody.querySelectorAll('[data-del-tx]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await window.Modal.confirm({ title: 'Delete Transaction', message: 'Remove this transaction record?' });
          if (!ok) return;
          await window.API.deleteTransaction(Number(btn.dataset.delTx));
          renderFinancePage(container);
        });
      });
    } else if (state.tab === 'budgets') {
      tabBody.innerHTML = overview.budgets.length === 0
        ? '<div class="empty-state"><p class="empty-state-title">No budgets set for this month</p><p class="empty-state-desc">Create an overall monthly budget or category limits.</p></div>'
        : `<div class="grid-2">
            ${overview.budgets.map((b) => {
              const over = b.percent > 100;
              const barClass = over ? 'danger' : (b.percent >= 80 ? 'warning' : 'success');
              return `
                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <div class="fw-600" style="font-size:15px;">${esc(b.category)} Budget</div>
                    <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-budget="${b.id}">Remove</button>
                  </div>
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
                    <span>Spent: <strong>${formatMoney(b.spent)}</strong> of ${formatMoney(b.amount)}</span>
                    <span class="fw-600 ${over ? 'text-danger' : ''}">${b.percent}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${barClass}" style="width:${Math.min(100, b.percent)}%"></div></div>
                  <div class="text-muted" style="font-size:12px;margin-top:6px;">
                    ${b.remaining >= 0 ? `${formatMoney(b.remaining)} remaining` : `${formatMoney(Math.abs(b.remaining))} over budget`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>`;

      tabBody.querySelectorAll('[data-del-budget]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await window.API.deleteBudget(Number(btn.dataset.delBudget));
          renderFinancePage(container);
        });
      });
    } else {
      tabBody.innerHTML = overview.savingsGoals.length === 0
        ? '<div class="empty-state"><p class="empty-state-title">No savings goals yet</p><p class="empty-state-desc">Track emergency funds, travel savings, or major purchases.</p></div>'
        : `<div class="grid-2">
            ${overview.savingsGoals.map((s) => `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;">
                  <div>
                    <div class="fw-600" style="font-size:15px;">${esc(s.title)}</div>
                    <div class="card-subtitle">${s.target_date ? `Target: ${formatDate(s.target_date)}` : 'No target date'}</div>
                  </div>
                  <div>
                    <button type="button" class="btn btn-xs" data-edit-saving="${s.id}">Edit</button>
                    <button type="button" class="btn btn-xs btn-ghost text-danger" data-del-saving="${s.id}">✕</button>
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
                  <span>${formatMoney(s.current_amount)} / ${formatMoney(s.target_amount)}</span>
                  <span class="fw-600">${s.progress}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill success" style="width:${s.progress}%"></div></div>
                ${s.notes ? `<div class="text-muted" style="font-size:12px;margin-top:8px;">${esc(s.notes)}</div>` : ''}
              </div>
            `).join('')}
          </div>`;

      tabBody.querySelectorAll('[data-edit-saving]').forEach((btn) => {
        btn.addEventListener('click', () => openSavingsModal(overview.savingsGoals.find((x) => x.id === Number(btn.dataset.editSaving))));
      });
      tabBody.querySelectorAll('[data-del-saving]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await window.Modal.confirm({ title: 'Delete Savings Goal', message: 'Delete this savings goal?' });
          if (!ok) return;
          await window.API.deleteSavingsGoal(Number(btn.dataset.delSaving));
          renderFinancePage(container);
        });
      });
    }

    container.querySelector('#fin-month').addEventListener('change', (e) => {
      state.month = e.target.value || window.Utils.monthISO();
      renderFinancePage(container);
    });
    container.querySelectorAll('[data-ftab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.ftab;
        renderFinancePage(container);
      });
    });
    container.querySelector('#fin-add-tx').addEventListener('click', () => openTransactionModal());
    container.querySelector('#fin-add-budget').addEventListener('click', () => openBudgetModal());
    container.querySelector('#fin-add-saving').addEventListener('click', () => openSavingsModal());
  }

  window.FinanceModule = {
    render: renderFinancePage,
    openTransactionModal,
    destroyCharts
  };
})();
