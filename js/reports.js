/* ============================================================
   REPORTS.JS — Logic for the Reports page

   This file:
   1. Reads transactions from storage.js
   2. Filters by period (month) and type
   3. Calculates summary totals
   4. Groups transactions by category for breakdowns
   5. Renders everything into the page
   ============================================================ */


/* ============================================================
   SECTION 1: SHARED HELPERS
   (Copied from dashboard.js — in a larger app these would
    live in a shared utils.js file)
   ============================================================ */

const CATEGORY_META_R = {
  salary:        { label: '💼 Salary',         badge: 'badge-salary' },
  freelance:     { label: '🖥️ Freelance',      badge: 'badge-freelance' },
  business:      { label: '🏢 Business',        badge: 'badge-business' },
  investment:    { label: '📈 Investment',      badge: 'badge-investment' },
  food:          { label: '🍔 Food',            badge: 'badge-food' },
  transport:     { label: '🚌 Transport',       badge: 'badge-transport' },
  shopping:      { label: '🛍️ Shopping',       badge: 'badge-shopping' },
  entertainment: { label: '🎬 Entertainment',   badge: 'badge-entertainment' },
  bills:         { label: '🧾 Bills',           badge: 'badge-bills' },
  health:        { label: '🏥 Health',          badge: 'badge-health' },
  education:     { label: '📚 Education',       badge: 'badge-education' },
  travel:        { label: '✈️ Travel',          badge: 'badge-travel' },
  other:         { label: '💰 Other',           badge: 'badge-other' },
};

function formatCurrencyR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2,
  }).format(amount);
}

function formatDateR(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function escapeHtmlR(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getCategoryMetaR(value) {
  return CATEGORY_META_R[value] || { label: value, badge: 'badge-other' };
}


/* ============================================================
   SECTION 2: REPORT STATE
   Tracks the active period and type filter selections.
   ============================================================ */

const reportState = {
  period: 'all',   // 'all' or 'YYYY-MM'
  type:   'all',   // 'all', 'income', 'expense'
};


/* ============================================================
   SECTION 3: POPULATE PERIOD DROPDOWN
   Reads all transactions, extracts unique months,
   and builds <option> elements sorted newest first.
   ============================================================ */

function populatePeriodDropdown() {
  const select = document.getElementById('reportPeriod');
  if (!select) return;

  const transactions = getAllTransactions();

  // Collect unique "YYYY-MM" strings from all transaction dates
  const monthSet = new Set();
  transactions.forEach(function (t) {
    // "2026-05-30".slice(0, 7) → "2026-05"
    monthSet.add(t.date.slice(0, 7));
  });

  // Sort months newest first
  const months = [...monthSet].sort((a, b) => b.localeCompare(a));

  // Build option elements
  months.forEach(function (ym) {
    const [year, month] = ym.split('-');
    // Format "2026-05" → "May 2026"
    const label = new Date(Number(year), Number(month) - 1, 1)
      .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const option = document.createElement('option');
    option.value       = ym;
    option.textContent = label;
    select.appendChild(option);
  });
}


/* ============================================================
   SECTION 4: FILTER TRANSACTIONS BY REPORT STATE
   ============================================================ */

function getFilteredTransactions() {
  let transactions = getAllTransactions();

  // Filter by period (month)
  if (reportState.period !== 'all') {
    transactions = transactions.filter(function (t) {
      return t.date.slice(0, 7) === reportState.period;
    });
  }

  // Filter by type
  if (reportState.type !== 'all') {
    transactions = transactions.filter(function (t) {
      return t.type === reportState.type;
    });
  }

  // Sort newest first
  return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
}


/* ============================================================
   SECTION 5: CALCULATE REPORT SUMMARY
   Returns income, expenses, savings, avg, and counts.
   ============================================================ */

function calcReportSummary(transactions) {
  const income   = transactions.filter(t => t.type === 'income');
  const expenses = transactions.filter(t => t.type === 'expense');

  const totalIncome   = income.reduce((s, t) => s + t.amount, 0);
  const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0);
  const netSavings    = totalIncome - totalExpenses;
  const savingsRate   = totalIncome > 0
    ? ((netSavings / totalIncome) * 100).toFixed(1)
    : '0.0';

  const totalCount = transactions.length;
  const avgAmount  = totalCount > 0
    ? transactions.reduce((s, t) => s + t.amount, 0) / totalCount
    : 0;

  return {
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRate,
    incomeCount:   income.length,
    expenseCount:  expenses.length,
    totalCount,
    avgAmount,
  };
}


/* ============================================================
   SECTION 6: GROUP BY CATEGORY
   Takes an array of transactions and returns an array of
   { category, label, icon, total, pct } objects
   sorted by total descending.

   .reduce() builds an object keyed by category,
   then Object.values() converts it to an array.
   ============================================================ */

function groupByCategory(transactions) {
  // Step 1: sum amounts per category
  const grouped = transactions.reduce(function (acc, t) {
    if (!acc[t.category]) {
      acc[t.category] = 0;
    }
    acc[t.category] += t.amount;
    return acc;
  }, {}); // {} = starting accumulator (empty object)

  // Step 2: total of all amounts (for percentage calculation)
  const grandTotal = Object.values(grouped).reduce((s, v) => s + v, 0);

  // Step 3: convert to array with metadata
  return Object.entries(grouped)
    .map(function ([category, total]) {
      const meta = getCategoryMetaR(category);
      const pct  = grandTotal > 0
        ? ((total / grandTotal) * 100).toFixed(1)
        : '0.0';

      return { category, label: meta.label, badge: meta.badge, total, pct };
    })
    .sort((a, b) => b.total - a.total); // Sort highest spend first
}


/* ============================================================
   SECTION 7: BAR COLOUR BASED ON PERCENTAGE
   Green for small %, amber for medium, red for high.
   ============================================================ */

function barColour(pct) {
  const n = parseFloat(pct);
  if (n >= 40) return '#dc2626'; // red
  if (n >= 20) return '#f59e0b'; // amber
  return '#16a34a';              // green
}

function incomeBarColour() {
  return '#16a34a'; // income bars always green
}


/* ============================================================
   SECTION 8: RENDER SUMMARY CARDS
   ============================================================ */

function renderSummaryCards(summary) {
  const grid = document.getElementById('reportSummaryGrid');
  if (!grid) return;

  const savingsClass = summary.netSavings >= 0 ? 'positive' : 'negative';

  grid.innerHTML = `
    <div class="report-summary-card income-card">
      <p class="report-card-label">Total Income</p>
      <p class="report-card-value positive">${formatCurrencyR(summary.totalIncome)}</p>
      <p class="report-card-sub">${summary.incomeCount} transaction${summary.incomeCount !== 1 ? 's' : ''}</p>
    </div>

    <div class="report-summary-card expense-card">
      <p class="report-card-label">Total Expenses</p>
      <p class="report-card-value negative">${formatCurrencyR(summary.totalExpenses)}</p>
      <p class="report-card-sub">${summary.expenseCount} transaction${summary.expenseCount !== 1 ? 's' : ''}</p>
    </div>

    <div class="report-summary-card savings-card">
      <p class="report-card-label">Net Savings</p>
      <p class="report-card-value ${savingsClass}">${formatCurrencyR(summary.netSavings)}</p>
      <p class="report-card-sub">${summary.savingsRate}% savings rate</p>
    </div>

    <div class="report-summary-card avg-card">
      <p class="report-card-label">Avg / Transaction</p>
      <p class="report-card-value">${formatCurrencyR(summary.avgAmount)}</p>
      <p class="report-card-sub">${summary.totalCount} total records</p>
    </div>
  `;
}


/* ============================================================
   SECTION 9: RENDER CATEGORY BREAKDOWN BARS
   ============================================================ */

function renderCategoryBreakdown(containerId, groups, type) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (groups.length === 0) {
    container.innerHTML = '<p class="no-data-msg">No data for this period.</p>';
    return;
  }

  // The highest total — used to scale bar widths relatively
  const maxTotal = groups[0].total;

  container.innerHTML = groups.map(function (g) {
    // Bar width is proportional to the top category (= 100%)
    const barWidth  = maxTotal > 0
      ? ((g.total / maxTotal) * 100).toFixed(1)
      : 0;
    const colour    = type === 'expense' ? barColour(g.pct) : incomeBarColour();
    const amtClass  = type === 'expense' ? 'expense' : 'income';

    // Extract just the emoji from the label for the icon column
    const icon  = g.label.split(' ')[0];
    const name  = g.label.split(' ').slice(1).join(' ');

    return `
      <div class="breakdown-row">
        <span class="breakdown-icon">${icon}</span>
        <span class="breakdown-name">${escapeHtmlR(name)}</span>
        <div class="breakdown-bar-wrap">
          <div class="breakdown-bar" style="width:${barWidth}%; background:${colour};"></div>
        </div>
        <span class="breakdown-pct">${g.pct}%</span>
        <span class="breakdown-amount ${amtClass}">${formatCurrencyR(g.total)}</span>
      </div>
    `;
  }).join('');
}


/* ============================================================
   SECTION 10: RENDER TRANSACTION DETAIL TABLE
   ============================================================ */

function renderReportTable(transactions) {
  const tbody    = document.getElementById('reportTableBody');
  const empty    = document.getElementById('reportTableEmpty');
  const countBdg = document.getElementById('reportTxnCount');

  if (!tbody) return;

  const n = transactions.length;
  if (countBdg) {
    countBdg.textContent = n === 1 ? '1 record' : n + ' records';
  }

  if (n === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  tbody.innerHTML = transactions.map(function (t) {
    const isIncome  = t.type === 'income';
    const meta      = getCategoryMetaR(t.category);
    const amtClass  = isIncome ? 'amount-income' : 'amount-expense';
    const amtPrefix = isIncome ? '+' : '-';
    const typeLabel = isIncome ? 'Income' : 'Expense';

    return `
      <tr>
        <td>
          <div class="txn-desc">${escapeHtmlR(t.description || 'No description')}</div>
        </td>
        <td>
          <span class="category-badge ${meta.badge}">${meta.label}</span>
        </td>
        <td>${formatDateR(t.date)}</td>
        <td>${typeLabel}</td>
        <td>
          <span class="${amtClass}">${amtPrefix}${formatCurrencyR(t.amount)}</span>
        </td>
      </tr>
    `;
  }).join('');
}


/* ============================================================
   SECTION 11: MASTER RENDER FUNCTION
   Calls all render functions in sequence.
   Called on page load and whenever filters change.
   ============================================================ */

function renderReports() {
  const filtered = getFilteredTransactions();
  const summary  = calcReportSummary(filtered);

  // Summary cards
  renderSummaryCards(summary);

  // Category breakdowns — only expense transactions for expense panel
  const expenseTxns = filtered.filter(t => t.type === 'expense');
  const incomeTxns  = filtered.filter(t => t.type === 'income');

  const expenseGroups = groupByCategory(expenseTxns);
  const incomeGroups  = groupByCategory(incomeTxns);

  renderCategoryBreakdown('expenseCategoryBreakdown', expenseGroups, 'expense');
  renderCategoryBreakdown('incomeCategoryBreakdown',  incomeGroups,  'income');

  // Update the labels next to each breakdown panel title
  const totalExpLabel = document.getElementById('totalExpensesLabel');
  const totalIncLabel = document.getElementById('totalIncomeLabel');
  if (totalExpLabel) totalExpLabel.textContent = formatCurrencyR(summary.totalExpenses) + ' total';
  if (totalIncLabel) totalIncLabel.textContent = formatCurrencyR(summary.totalIncome)   + ' total';

  // Detail table
  renderReportTable(filtered);
}


/* ============================================================
   SECTION 12: WIRE UP FILTER CONTROLS
   ============================================================ */

function initReportControls() {
  const periodSel = document.getElementById('reportPeriod');
  const typeSel   = document.getElementById('reportType');

  if (periodSel) {
    periodSel.addEventListener('change', function () {
      reportState.period = this.value;
      renderReports();
    });
  }

  if (typeSel) {
    typeSel.addEventListener('change', function () {
      reportState.type = this.value;
      renderReports();
    });
  }
}


/* ============================================================
   SECTION 13: INITIALISE
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  populatePeriodDropdown();   // Build month options from real data
  initReportControls();       // Wire filter dropdowns
  renderReports();            // Draw everything
});