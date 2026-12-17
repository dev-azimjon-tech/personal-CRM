(function () {
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function monthISO() {
    return todayISO().slice(0, 7);
  }

  function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const clean = String(dateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return esc(dateStr);
    const [y, m, d] = clean.split('-').map(Number);
    const fmt = (window.APP_STATE && window.APP_STATE.settings && window.APP_STATE.settings.dateFormat) || 'MMM D, YYYY';
    if (fmt === 'YYYY-MM-DD') return clean;
    if (fmt === 'MM/DD/YYYY') return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`;
    if (fmt === 'DD/MM/YYYY') return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
  }

  function formatMoney(amount) {
    const num = Number(amount) || 0;
    const currency = (window.APP_STATE && window.APP_STATE.settings && window.APP_STATE.settings.currency) || 'USD';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        minimumFractionDigits: currency === 'JPY' || currency === 'UZS' ? 0 : 2,
        maximumFractionDigits: currency === 'JPY' || currency === 'UZS' ? 0 : 2
      }).format(num);
    } catch (_) {
      return `${currency} ${num.toFixed(2)}`;
    }
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  }

  function priorityBadge(priority) {
    const map = {
      High: 'badge-danger',
      Medium: 'badge-warning',
      Low: 'badge-info'
    };
    return `<span class="badge ${map[priority] || ''}">${esc(priority)}</span>`;
  }

  function statusBadge(status) {
    const map = {
      Completed: 'badge-success',
      Mastered: 'badge-success',
      'In Progress': 'badge-accent',
      Learning: 'badge-accent',
      Practicing: 'badge-info',
      Planning: 'badge-info',
      'On Hold': 'badge-warning',
      Paused: 'badge-warning',
      'Not Started': '',
      'To Do': ''
    };
    return `<span class="badge ${map[status] || ''}">${esc(status)}</span>`;
  }

  function deadlineState(dateStr, isCompleted) {
    if (!dateStr || isCompleted) return '';
    const today = todayISO();
    if (dateStr < today) return 'overdue';
    if (dateStr === today) return 'today';
    return '';
  }

  function renderMarkdown(text) {
    if (!text) return '<p class="text-muted">No content yet.</p>';
    let html = esc(text);

    // Code blocks ```...```
    html = html.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);
    // Inline code
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    // Headings
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    // Bold & italic
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    // Checkboxes & bullets
    html = html.replace(/^- \[x\] (.+)$/gm, '<div>☑ $1</div>');
    html = html.replace(/^- \[ \] (.+)$/gm, '<div>☐ $1</div>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    // Line breaks outside block tags
    html = html.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>');
    return `<p>${html}</p>`;
  }

  function debounce(fn, ms = 200) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  function greetingText() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function fullDateDisplay() {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  window.Utils = {
    esc,
    todayISO,
    monthISO,
    addDays,
    formatDate,
    formatMoney,
    formatBytes,
    priorityBadge,
    statusBadge,
    deadlineState,
    renderMarkdown,
    debounce,
    greetingText,
    fullDateDisplay
  };
})();
