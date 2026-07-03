/* ============================================================
   DASHBOARD.JS — Renders transaction data into the UI

   This file is responsible for:
   1. Reading transactions from storage
   2. Building table rows dynamically with JavaScript
   3. Formatting dates, amounts, and categories nicely
   4. Handling Delete button clicks (via event delegation)
   5. Refreshing the table after any change
   ============================================================ */


/* ============================================================
   SECTION 1: CATEGORY DISPLAY HELPERS

   Maps the stored category "value" (e.g. "salary") to a
   human-readable label with emoji, and a CSS badge class.
   ============================================================ */

const CATEGORY_META = {
  /* Income */
  salary:      { label: '💼 Salary',        badge: 'badge-salary' },
  freelance:   { label: '🖥️ Freelance',     badge: 'badge-freelance' },
  business:    { label: '🏢 Business',       badge: 'badge-business' },
  investment:  { label: '📈 Investment',     badge: 'badge-investment' },
  /* Expense */
  food:          { label: '🍔 Food',          badge: 'badge-food' },
  transport:     { label: '🚌 Transport',     badge: 'badge-transport' },
  shopping:      { label: '🛍️ Shopping',     badge: 'badge-shopping' },
  entertainment: { label: '🎬 Entertainment', badge: 'badge-entertainment' },
  bills:         { label: '🧾 Bills',         badge: 'badge-bills' },
  health:        { label: '🏥 Health',        badge: 'badge-health' },
  education:     { label: '📚 Education',     badge: 'badge-education' },
  travel:        { label: '✈️ Travel',        badge: 'badge-travel' },
  other:         { label: '💰 Other',         badge: 'badge-other' },
};


/* ============================================================
   SECTION 2: FORMATTING HELPERS

   Small utility functions that take raw data and return
   nicely formatted strings for display.
   ============================================================ */

/**
 * Formats a number as Indian Rupee currency.
 * e.g. 45000 → "₹45,000.00"
 *
 * Intl.NumberFormat is a built-in JS API for locale-aware formatting.
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats a "YYYY-MM-DD" date string into a readable format.
 * e.g. "2026-05-30" → "30 May 2026"
 *
 * We add "T00:00:00" to avoid timezone shift issues —
 * without it, "2026-05-30" parses as UTC midnight which
 * can show as May 29 in IST (UTC+5:30).
 */
function formatDate(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-IN', {
    day:   'numeric',
    month: 'short',
    year:  'numeric',
  });
}

/**
 * Returns the label and badge class for a category value.
 * Falls back gracefully if the category isn't found.
 */
function getCategoryMeta(categoryValue) {
  return CATEGORY_META[categoryValue] || {
    label: categoryValue,    // Show raw value if not mapped
    badge: 'badge-other',
  };
}

/* ============================================================
   SECTION A: UPDATE STAT CARDS

   Reads from getSummary() (storage.js) and writes each
   calculated value into the correct DOM element.
   ============================================================ */

function updateStatCards() {
  // getSummary() is defined in storage.js — it returns:
  // { totalIncome, totalExpenses, balance, transactionCount }
  const summary = getSummary();

  // --- Total Income ---
  const incomeEl = document.getElementById('totalIncome');
  if (incomeEl) {
    incomeEl.textContent = formatCurrency(summary.totalIncome);
  }

  // How many income transactions exist?
  const allTxns   = getAllTransactions();
  const incomeCount = allTxns.filter(t => t.type === 'income').length;
  const expenseCount = allTxns.filter(t => t.type === 'expense').length;

  const incomeCountEl = document.getElementById('incomeCount');
  if (incomeCountEl) {
    incomeCountEl.textContent = incomeCount === 1
      ? '1 transaction'
      : incomeCount + ' transactions';
  }

  // --- Total Expenses ---
  const expensesEl = document.getElementById('totalExpenses');
  if (expensesEl) {
    expensesEl.textContent = formatCurrency(summary.totalExpenses);
  }

  const expenseCountEl = document.getElementById('expenseCount');
  if (expenseCountEl) {
    expenseCountEl.textContent = expenseCount === 1
      ? '1 transaction'
      : expenseCount + ' transactions';
  }

  // --- Balance ---
  // Balance gets a green/red colour depending on positive or negative
  const balanceEl = document.getElementById('currentBalance');
  if (balanceEl) {
    balanceEl.textContent = formatCurrency(summary.balance);

    // Remove both classes first, then add the right one
    balanceEl.classList.remove('value-positive', 'value-negative');

    if (summary.balance >= 0) {
      balanceEl.classList.add('value-positive');
    } else {
      balanceEl.classList.add('value-negative');
    }
  }

  // --- Transaction Count ---
  const countEl = document.getElementById('transactionCount');
  if (countEl) {
    countEl.textContent = summary.transactionCount;
  }
}


/* ============================================================
   SECTION B: UPDATE THIS MONTH SUMMARY BAR

   Filters transactions to the current calendar month,
   calculates income/expenses/savings, and updates the bar.
   ============================================================ */

function updateMonthSummary() {
  const now   = new Date();
  const year  = now.getFullYear();
  const month = now.getMonth(); // 0-indexed: 0 = January, 11 = December

  // Update the month label (e.g. "May 2026")
  const monthLabelEl = document.getElementById('currentMonthLabel');
  if (monthLabelEl) {
    monthLabelEl.textContent = now.toLocaleDateString('en-IN', {
      month: 'long',
      year:  'numeric',
    });
  }

  // Filter to only transactions in the current month
  const allTxns = getAllTransactions();
  const monthTxns = allTxns.filter(function (t) {
    // Parse "2026-05-30" as local date (same timezone fix as formatDate)
    const d = new Date(t.date + 'T00:00:00');
    return d.getFullYear() === year && d.getMonth() === month;
  });

  // Calculate totals for this month using .reduce()
  const monthIncome = monthTxns
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthExpenses = monthTxns
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthSaved = monthIncome - monthExpenses;

  // Update income
  const monthIncomeEl = document.getElementById('monthIncome');
  if (monthIncomeEl) {
    monthIncomeEl.textContent = formatCurrency(monthIncome);
  }

  // Update expenses
  const monthExpensesEl = document.getElementById('monthExpenses');
  if (monthExpensesEl) {
    monthExpensesEl.textContent = formatCurrency(monthExpenses);
  }

  // Update saved — colour changes based on positive/negative
  const monthSavedEl = document.getElementById('monthSaved');
  if (monthSavedEl) {
    monthSavedEl.textContent = formatCurrency(monthSaved);
    monthSavedEl.classList.remove('income-text', 'expense-text');
    monthSavedEl.classList.add(monthSaved >= 0 ? 'income-text' : 'expense-text');
  }

  // Calculate spend rate: what % of income was spent?
  // Guard against division by zero when income is 0
  const spendRate = monthIncome > 0
    ? Math.min((monthExpenses / monthIncome) * 100, 100) // Cap at 100%
    : 0;

  const spendRateEl      = document.getElementById('spendRatePercent');
  const spendRateFillEl  = document.getElementById('spendRateFill');

  if (spendRateEl) {
    spendRateEl.textContent = spendRate.toFixed(1) + '%';
  }

  if (spendRateFillEl) {
    // Animate the bar width
    spendRateFillEl.style.width = spendRate + '%';

    // Colour-code the bar: green → amber → red
    spendRateFillEl.classList.remove('rate-low', 'rate-medium', 'rate-high');
    if (spendRate < 50) {
      spendRateFillEl.classList.add('rate-low');
    } else if (spendRate < 80) {
      spendRateFillEl.classList.add('rate-medium');
    } else {
      spendRateFillEl.classList.add('rate-high');
    }
  }
}


/* ============================================================
   SECTION 3: BUILD A SINGLE TABLE ROW

   Takes one transaction object and returns a complete
   <tr> element (as a string of HTML) ready to inject.

   We use template literals (backtick strings) which allow
   multi-line HTML and embedded expressions: ${variable}
   ============================================================ */

function buildTableRow(transaction) {
  const cat     = getCategoryMeta(transaction.category);
  const isIncome = transaction.type === 'income';

  // Format the amount with + or - prefix
  const amountDisplay = isIncome
    ? '+' + formatCurrency(transaction.amount)
    : '-'  + formatCurrency(transaction.amount);

  const amountClass = isIncome ? 'amount-income' : 'amount-expense';
  const typeLabel   = isIncome ? 'Income' : 'Expense';

  // Return HTML string for one <tr>
  // data-id stores the transaction's ID on the row so we can find it later
  return `
    <tr data-id="${transaction.id}">
      <td>
        <div class="txn-desc">${escapeHtml(transaction.description || 'No description')}</div>
        <div class="txn-type-label">${typeLabel}</div>
      </td>
      <td>
        <span class="category-badge ${cat.badge}">${cat.label}</span>
      </td>
      <td>${formatDate(transaction.date)}</td>
      <td>
        <span class="${amountClass}">${amountDisplay}</span>
      </td>
      <td>
        <div class="actions-cell">
          <button class="action-btn edit-btn"   data-id="${transaction.id}" title="Edit">✏️</button>
          <button class="action-btn delete-btn" data-id="${transaction.id}" title="Delete">🗑️</button>
        </div>
      </td>
    </tr>
  `;
}

/**
 * Security helper: escapeHtml
 *
 * IMPORTANT — always escape user-supplied text before inserting
 * into innerHTML. If someone types <script>alert(1)</script> as
 * a description, this prevents it from executing.
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text; // textContent treats the string as plain text
  return div.innerHTML;   // innerHTML now has &lt; &gt; instead of < >
}

/* ============================================================
   FILTER STATE
   
   A single object that holds the current filter values.
   When any filter changes, we update this object then
   call renderWithFilters() to refresh the table.
   
   This is the "single source of truth" for filter state.
   ============================================================ */

const filterState = {
  search:   '',   // text typed in search box
  type:     '',   // 'income', 'expense', or '' (all)
  category: '',   // category value or '' (all)
  date:     '',   // '7', '30', 'month', 'year', or '' (all)
};


/* ============================================================
   APPLY FILTERS
   
   Takes the full transactions array and returns only the
   ones that pass ALL active filters.
   Multiple filters are AND conditions — a transaction must
   match every active filter to be included.
   ============================================================ */

function applyFilters(transactions) {
  return transactions.filter(function (t) {

    // --- Search filter ---
    // Check if description includes the search term (case-insensitive)
    if (filterState.search) {
      const term = filterState.search.toLowerCase();
      const desc = (t.description || '').toLowerCase();
      const cat  = (t.category   || '').toLowerCase();
      // Match against description OR category label
      if (!desc.includes(term) && !cat.includes(term)) {
        return false; // Exclude this transaction
      }
    }

    // --- Type filter ---
    if (filterState.type && t.type !== filterState.type) {
      return false;
    }

    // --- Category filter ---
    if (filterState.category && t.category !== filterState.category) {
      return false;
    }

    // --- Date filter ---
    if (filterState.date) {
      const txnDate = new Date(t.date + 'T00:00:00');
      const now     = new Date();

      if (filterState.date === '7') {
        // Last 7 days
        const cutoff = new Date(now);
        cutoff.setDate(now.getDate() - 7);
        if (txnDate < cutoff) return false;

      } else if (filterState.date === '30') {
        // Last 30 days
        const cutoff = new Date(now);
        cutoff.setDate(now.getDate() - 30);
        if (txnDate < cutoff) return false;

      } else if (filterState.date === 'month') {
        // This calendar month
        if (
          txnDate.getFullYear() !== now.getFullYear() ||
          txnDate.getMonth()    !== now.getMonth()
        ) return false;

      } else if (filterState.date === 'year') {
        // This calendar year
        if (txnDate.getFullYear() !== now.getFullYear()) return false;
      }
    }

    return true; // Transaction passed all filters — include it
  });
}


/* ============================================================
   CHECK IF ANY FILTER IS ACTIVE
   ============================================================ */

function hasActiveFilters() {
  return (
    filterState.search   !== '' ||
    filterState.type     !== '' ||
    filterState.category !== '' ||
    filterState.date     !== ''
  );
}


/* ============================================================
   UPDATE RESULTS INFO BAR
   
   Shows the count of results and renders active filter chips.
   ============================================================ */

function updateResultsBar(filtered, total) {
  const countEl  = document.getElementById('resultsCount');
  const chipsEl  = document.getElementById('activeFilterChips');
  const clearBtn = document.getElementById('clearFiltersBtn');

  // Results count text
  if (countEl) {
    if (hasActiveFilters()) {
      countEl.textContent = `Showing ${filtered} of ${total} results`;
    } else {
      countEl.textContent = `${total} total records`;
    }
  }

  // Show/hide Clear button
  if (clearBtn) {
    clearBtn.style.display = hasActiveFilters() ? 'inline-flex' : 'none';
  }

  // Rebuild filter chips
  if (!chipsEl) return;
  chipsEl.innerHTML = '';

  // Helper that creates one chip element
  function makeChip(label, onRemove) {
    const chip = document.createElement('span');
    chip.className = 'filter-chip';
    chip.innerHTML = `
      ${escapeHtml(label)}
      <button class="chip-remove" title="Remove filter">×</button>
    `;
    chip.querySelector('.chip-remove').addEventListener('click', onRemove);
    return chip;
  }

  if (filterState.search) {
    chipsEl.appendChild(makeChip(`"${filterState.search}"`, function () {
      filterState.search = '';
      document.getElementById('searchInput').value = '';
      renderWithFilters();
    }));
  }

  if (filterState.type) {
    const label = filterState.type === 'income' ? 'Income' : 'Expense';
    chipsEl.appendChild(makeChip(label, function () {
      filterState.type = '';
      document.getElementById('filterType').value = '';
      renderWithFilters();
    }));
  }

  if (filterState.category) {
    // Find the readable label from the select options
    const sel = document.getElementById('filterCategory');
    const opt = sel ? sel.querySelector(`option[value="${filterState.category}"]`) : null;
    const label = opt ? opt.textContent : filterState.category;
    chipsEl.appendChild(makeChip(label, function () {
      filterState.category = '';
      document.getElementById('filterCategory').value = '';
      renderWithFilters();
    }));
  }

  if (filterState.date) {
    const dateLabels = {
      '7':     'Last 7 days',
      '30':    'Last 30 days',
      'month': 'This month',
      'year':  'This year',
    };
    chipsEl.appendChild(makeChip(dateLabels[filterState.date], function () {
      filterState.date = '';
      document.getElementById('filterDate').value = '';
      renderWithFilters();
    }));
  }
}


/* ============================================================
   RENDER WITH FILTERS APPLIED
   
   This replaces a direct call to renderTransactionTable().
   It applies filters first, then renders only matching rows.
   ============================================================ */

function renderWithFilters() {
  const all      = getAllTransactions();
  const filtered = applyFilters(all);

  // Sort filtered results newest first
  const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

  const tbody      = document.getElementById('transactionTableBody');
  const tableEmpty = document.getElementById('tableEmpty');
  const countBadge = document.getElementById('txnCountBadge');

  if (!tbody) return;

  // Update count badge
  if (countBadge) {
    countBadge.textContent = sorted.length === 1
      ? '1 record'
      : sorted.length + ' records';
  }

  if (sorted.length === 0) {
    tbody.innerHTML = '';
    if (tableEmpty) {
      tableEmpty.style.display = 'block';
      // Different message when filters are active
      tableEmpty.innerHTML = hasActiveFilters()
        ? '<span class="empty-icon">🔍</span><p>No transactions match your filters.</p>'
        : '<span class="empty-icon">📭</span><p>No transactions yet. Click <strong>+ Add Transaction</strong> to get started!</p>';
    }
  } else {
    if (tableEmpty) tableEmpty.style.display = 'none';
    tbody.innerHTML = sorted.map(buildTableRow).join('');
  }

  // Update the results bar with chip info
  updateResultsBar(sorted.length, all.length);
}


/* ============================================================
   DEBOUNCE HELPER
   
   Wraps a function so it only fires AFTER the user has
   stopped calling it for `delay` milliseconds.
   
   Without debounce: search fires on EVERY keystroke.
   With debounce:    search fires 300ms after typing stops.
   
   This prevents unnecessary work and feels snappier.
   ============================================================ */

function debounce(fn, delay) {
  let timer; // Stores the timeout ID between calls

  return function (...args) {
    clearTimeout(timer);           // Cancel the previous pending call
    timer = setTimeout(function () {
      fn.apply(this, args);        // Call the real function after delay
    }, delay);
  };
}


/* ============================================================
   INITIALISE SEARCH & FILTER CONTROLS
   ============================================================ */

function initSearchAndFilters() {
  const searchInput   = document.getElementById('searchInput');
  const filterType    = document.getElementById('filterType');
  const filterCat     = document.getElementById('filterCategory');
  const filterDate    = document.getElementById('filterDate');
  const clearFilters  = document.getElementById('clearFiltersBtn');

  // Search input — debounced so it waits for the user to pause typing
  if (searchInput) {
    const debouncedSearch = debounce(function () {
      filterState.search = searchInput.value.trim();
      renderWithFilters();
    }, 300); // 300ms delay

    searchInput.addEventListener('input', debouncedSearch);
  }

  // Type dropdown
  if (filterType) {
    filterType.addEventListener('change', function () {
      filterState.type = this.value;
      renderWithFilters();
    });
  }

  // Category dropdown
  if (filterCat) {
    filterCat.addEventListener('change', function () {
      filterState.category = this.value;
      renderWithFilters();
    });
  }

  // Date dropdown
  if (filterDate) {
    filterDate.addEventListener('change', function () {
      filterState.date = this.value;
      renderWithFilters();
    });
  }

  // Clear all filters button
  if (clearFilters) {
    clearFilters.addEventListener('click', clearAllFilters);
  }
}

function clearAllFilters() {
  // Reset state object
  filterState.search   = '';
  filterState.type     = '';
  filterState.category = '';
  filterState.date     = '';

  // Reset UI controls
  const searchInput = document.getElementById('searchInput');
  const filterType  = document.getElementById('filterType');
  const filterCat   = document.getElementById('filterCategory');
  const filterDate  = document.getElementById('filterDate');

  if (searchInput) searchInput.value = '';
  if (filterType)  filterType.value  = '';
  if (filterCat)   filterCat.value   = '';
  if (filterDate)  filterDate.value  = '';

  renderWithFilters();
}
/* ============================================================
   SECTION 4: RENDER THE FULL TABLE

   Reads all transactions from storage and builds the table.
   Call this function any time data changes.
   ============================================================ */

function renderTransactionTable() {
  const tbody      = document.getElementById('transactionTableBody');
  const tableEmpty = document.getElementById('tableEmpty');
  const countBadge = document.getElementById('txnCountBadge');

  // Guard: if elements don't exist on this page, do nothing
  if (!tbody) return;

  // Get all transactions (newest first)
  const transactions = getAllTransactions();

  // Sort by date descending (most recent at top)
  // .sort() compares pairs — returning negative puts 'a' before 'b'
  const sorted = [...transactions].sort(function (a, b) {
    return new Date(b.date) - new Date(a.date);
  });

  // Update the record count badge
  const count = sorted.length;
  if (countBadge) {
    countBadge.textContent = count === 1 ? '1 record' : count + ' records';
  }

  // Show empty state if no transactions
  if (count === 0) {
    tbody.innerHTML = '';
    if (tableEmpty) tableEmpty.style.display = 'block';
    return;
  }

  // Hide empty state and render rows
  if (tableEmpty) tableEmpty.style.display = 'none';

  // Build all rows as one HTML string and inject at once
  // (more efficient than appending one row at a time)
  tbody.innerHTML = sorted.map(buildTableRow).join('');
}


/* ============================================================
   SECTION 5: EVENT DELEGATION FOR DELETE & EDIT

   Instead of adding a click listener to every single button,
   we add ONE listener to the <tbody> parent.

   When any button inside tbody is clicked, the event "bubbles up"
   to tbody. We then check what was clicked using event.target.

   This is called EVENT DELEGATION — much more efficient,
   and it works even for rows added after the page loads.
   ============================================================ */

function initTableEvents() {
  const tbody = document.getElementById('transactionTableBody');
  if (!tbody) return;

  tbody.addEventListener('click', function (event) {
    // Find the button that was clicked
    // .closest() walks up the DOM tree to find a matching ancestor
    const deleteBtn = event.target.closest('.delete-btn');
    const editBtn   = event.target.closest('.edit-btn');

    if (deleteBtn) {
      handleDelete(deleteBtn.dataset.id);
    }

    if (editBtn) {
      handleEdit(editBtn.dataset.id);
    }
  });
}


/* ============================================================
   SECTION 6: DELETE HANDLER
   ============================================================ */

function handleDelete(id) {
  // Confirm before deleting — good UX practice
  const confirmed = window.confirm('Are you sure you want to delete this transaction?');
  if (!confirmed) return;

  deleteTransaction(id);        // Remove from localStorage (storage.js)
  renderTransactionTable();     // Re-render the table

  showToast('🗑️ Transaction deleted.');
}


/* ============================================================
   SECTION 7: EDIT HANDLER (Stub — full edit in Milestone 6)

   For now we just log the transaction. We'll build the full
   edit flow (pre-fill the modal form) in a later milestone.
   ============================================================ */

function handleEdit(id) {
  const transaction = getTransactionById(id);
  if (!transaction) return;

  // Tell app.js we are in "edit mode" for this transaction
  setEditMode(transaction);

  // Open the modal (defined in app.js)
  openModal();
}


/* ============================================================
   SECTION 8: CONNECT TO APP.JS

   After a new transaction is saved in app.js, we need to
   re-render the table. We do this by overriding the save
   button's callback to also call renderTransactionTable().

   We export a global refresh function that app.js can call.
   ============================================================ */

// Global function — app.js will call this after saving
function refreshDashboard() {
  renderWithFilters();      
  updateStatCards();
  updateMonthSummary();
  refreshCharts();
}


/* ============================================================
   SECTION 9: INITIALISE
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  renderWithFilters();      // ← was renderTransactionTable()
  initTableEvents();
  initSearchAndFilters();   // ← NEW
  updateStatCards();
  updateMonthSummary();
});