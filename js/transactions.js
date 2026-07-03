/* ============================================================
   TRANSACTIONS.JS — Full Transactions Page Logic

   This page is self-contained — it has its own:
   - Filter state
   - Render function
   - Modal (add + edit)
   - Delete handler
   - Stats strip updater

   It reads/writes via storage.js (getAllTransactions,
   addTransaction, updateTransaction, deleteTransaction).
   ============================================================ */


/* ============================================================
   SECTION 1: CATEGORY DATA
   ============================================================ */
const CATEGORIES = {
  income: [
    { value: 'salary',     label: '💼 Salary' },
    { value: 'freelance',  label: '🖥️ Freelance' },
    { value: 'business',  label: '🏢 Business' },
    { value: 'investment', label: '📈 Investment' },
    { value: 'other',      label: '💰 Other' },
  ],
  expense: [
    { value: 'food',          label: '🍔 Food' },
    { value: 'transport',     label: '🚌 Transport' },
    { value: 'shopping',      label: '🛍️ Shopping' },
    { value: 'entertainment', label: '🎬 Entertainment' },
    { value: 'bills',         label: '🧾 Bills' },
    { value: 'health',        label: '🏥 Health' },
    { value: 'education',     label: '📚 Education' },
    { value: 'travel',        label: '✈️ Travel' },
    { value: 'other',         label: '💰 Other' },
  ],
};

const CATEGORY_META = {
  salary:        { label: '💼 Salary',        badge: 'badge-salary' },
  freelance:     { label: '🖥️ Freelance',     badge: 'badge-freelance' },
  business:      { label: '🏢 Business',       badge: 'badge-business' },
  investment:    { label: '📈 Investment',     badge: 'badge-investment' },
  food:          { label: '🍔 Food',           badge: 'badge-food' },
  transport:     { label: '🚌 Transport',      badge: 'badge-transport' },
  shopping:      { label: '🛍️ Shopping',      badge: 'badge-shopping' },
  entertainment: { label: '🎬 Entertainment',  badge: 'badge-entertainment' },
  bills:         { label: '🧾 Bills',          badge: 'badge-bills' },
  health:        { label: '🏥 Health',         badge: 'badge-health' },
  education:     { label: '📚 Education',      badge: 'badge-education' },
  travel:        { label: '✈️ Travel',         badge: 'badge-travel' },
  other:         { label: '💰 Other',          badge: 'badge-other' },
};


/* ============================================================
   SECTION 2: FORMATTING HELPERS
   ============================================================ */
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2,
  }).format(amount);
}

function formatCurrencyShort(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR',
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getCategoryMeta(value) {
  return CATEGORY_META[value] || { label: value, badge: 'badge-other' };
}


/* ============================================================
   SECTION 3: FILTER STATE
   ============================================================ */
const filterState = {
  search:   '',
  type:     '',
  category: '',
  date:     '',
  sort:     'date-desc',
};

function hasActiveFilters() {
  return filterState.search !== '' ||
         filterState.type   !== '' ||
         filterState.category !== '' ||
         filterState.date   !== '';
}


/* ============================================================
   SECTION 4: APPLY FILTERS + SORT
   ============================================================ */
function applyFiltersAndSort(transactions) {
  let result = transactions.filter(function (t) {

    // Search filter
    if (filterState.search) {
      const term = filterState.search.toLowerCase();
      const desc = (t.description || '').toLowerCase();
      const cat  = (t.category   || '').toLowerCase();
      if (!desc.includes(term) && !cat.includes(term)) return false;
    }

    // Type filter
    if (filterState.type && t.type !== filterState.type) return false;

    // Category filter
    if (filterState.category && t.category !== filterState.category) return false;

    // Date filter
    if (filterState.date) {
      const txnDate = new Date(t.date + 'T00:00:00');
      const now     = new Date();

      if (filterState.date === '7') {
        const cutoff = new Date(now); cutoff.setDate(now.getDate() - 7);
        if (txnDate < cutoff) return false;
      } else if (filterState.date === '30') {
        const cutoff = new Date(now); cutoff.setDate(now.getDate() - 30);
        if (txnDate < cutoff) return false;
      } else if (filterState.date === 'month') {
        if (txnDate.getFullYear() !== now.getFullYear() ||
            txnDate.getMonth()    !== now.getMonth()) return false;
      } else if (filterState.date === 'year') {
        if (txnDate.getFullYear() !== now.getFullYear()) return false;
      }
    }

    return true;
  });

  // Sort
  result.sort(function (a, b) {
    switch (filterState.sort) {
      case 'date-asc':    return new Date(a.date) - new Date(b.date);
      case 'amount-desc': return b.amount - a.amount;
      case 'amount-asc':  return a.amount - b.amount;
      default:            return new Date(b.date) - new Date(a.date); // date-desc
    }
  });

  return result;
}


/* ============================================================
   SECTION 5: BUILD TABLE ROW
   ============================================================ */
function buildRow(t) {
  const isIncome  = t.type === 'income';
  const meta      = getCategoryMeta(t.category);
  const amtClass  = isIncome ? 'amount-income' : 'amount-expense';
  const amtPrefix = isIncome ? '+' : '-';
  const typeLabel = isIncome ? 'Income' : 'Expense';

  return `
    <tr data-id="${t.id}">
      <td>
        <div class="txn-desc">${escapeHtml(t.description || 'No description')}</div>
      </td>
      <td><span class="category-badge ${meta.badge}">${meta.label}</span></td>
      <td>${formatDate(t.date)}</td>
      <td>${typeLabel}</td>
      <td><span class="${amtClass}">${amtPrefix}${formatCurrency(t.amount)}</span></td>
      <td>
        <div class="actions-cell">
          <button class="action-btn edit-btn"   data-id="${t.id}" title="Edit">✏️</button>
          <button class="action-btn delete-btn" data-id="${t.id}" title="Delete">🗑️</button>
        </div>
      </td>
    </tr>
  `;
}


/* ============================================================
   SECTION 6: RENDER TABLE
   ============================================================ */
function renderTable() {
  const tbody    = document.getElementById('transactionTableBody');
  const empty    = document.getElementById('tableEmpty');
  const badge    = document.getElementById('txnCountBadge');
  if (!tbody) return;

  const all      = getAllTransactions();
  const filtered = applyFiltersAndSort(all);
  const n        = filtered.length;

  if (badge) badge.textContent = n === 1 ? '1 record' : n + ' records';

  if (n === 0) {
    tbody.innerHTML = '';
    if (empty) {
      empty.style.display = 'block';
      empty.querySelector('.empty-state-title').textContent =
        hasActiveFilters() ? 'No transactions match your filters' : 'No transactions yet';
      empty.querySelector('.empty-state-text').innerHTML =
        hasActiveFilters()
          ? 'Try adjusting your filters, or click <strong>+ Add Transaction</strong> to add one.'
          : 'Click <strong>+ Add Transaction</strong> to record your first income or expense.';
    }
  } else {
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = filtered.map(buildRow).join('');
  }

  updateResultsBar(n, all.length);
  updateStatsStrip(all);
}


/* ============================================================
   SECTION 7: STATS STRIP
   ============================================================ */
function updateStatsStrip(transactions) {
  const income   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance  = income - expenses;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  set('statTotal',    transactions.length);
  set('statIncome',   formatCurrencyShort(income));
  set('statExpenses', formatCurrencyShort(expenses));
  set('statBalance',  formatCurrencyShort(balance));

  const balEl = document.getElementById('statBalance');
  if (balEl) {
    balEl.classList.remove('income-text', 'expense-text');
    balEl.classList.add(balance >= 0 ? 'income-text' : 'expense-text');
  }
}


/* ============================================================
   SECTION 8: RESULTS BAR + FILTER CHIPS
   ============================================================ */
function updateResultsBar(filtered, total) {
  const countEl  = document.getElementById('resultsCount');
  const chipsEl  = document.getElementById('activeFilterChips');
  const clearBtn = document.getElementById('clearFiltersBtn');

  if (countEl) {
    countEl.textContent = hasActiveFilters()
      ? `Showing ${filtered} of ${total} results`
      : `${total} total records`;
  }

  if (clearBtn) clearBtn.style.display = hasActiveFilters() ? 'inline-flex' : 'none';

  if (!chipsEl) return;
  chipsEl.innerHTML = '';

  function makeChip(label, onRemove) {
    const chip = document.createElement('span');
    chip.className = 'filter-chip';
    chip.innerHTML = `${escapeHtml(label)}<button class="chip-remove" title="Remove filter">×</button>`;
    chip.querySelector('.chip-remove').addEventListener('click', onRemove);
    return chip;
  }

  if (filterState.search) {
    chipsEl.appendChild(makeChip(`"${filterState.search}"`, function () {
      filterState.search = '';
      document.getElementById('searchInput').value = '';
      renderTable();
    }));
  }

  if (filterState.type) {
    chipsEl.appendChild(makeChip(filterState.type === 'income' ? 'Income' : 'Expense', function () {
      filterState.type = '';
      document.getElementById('filterType').value = '';
      renderTable();
    }));
  }

  if (filterState.category) {
    const sel = document.getElementById('filterCategory');
    const opt = sel ? sel.querySelector(`option[value="${filterState.category}"]`) : null;
    chipsEl.appendChild(makeChip(opt ? opt.textContent : filterState.category, function () {
      filterState.category = '';
      document.getElementById('filterCategory').value = '';
      renderTable();
    }));
  }

  if (filterState.date) {
    const labels = { '7': 'Last 7 days', '30': 'Last 30 days', 'month': 'This month', 'year': 'This year' };
    chipsEl.appendChild(makeChip(labels[filterState.date], function () {
      filterState.date = '';
      document.getElementById('filterDate').value = '';
      renderTable();
    }));
  }
}


/* ============================================================
   SECTION 9: DEBOUNCE
   ============================================================ */
function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}


/* ============================================================
   SECTION 10: INIT FILTERS
   ============================================================ */
function initFilters() {
  const searchInput  = document.getElementById('searchInput');
  const filterType   = document.getElementById('filterType');
  const filterCat    = document.getElementById('filterCategory');
  const filterDate   = document.getElementById('filterDate');
  const sortOrder    = document.getElementById('sortOrder');
  const clearFilters = document.getElementById('clearFiltersBtn');

  if (searchInput) {
    searchInput.addEventListener('input', debounce(function () {
      filterState.search = this.value.trim();
      renderTable();
    }, 300));
  }

  if (filterType) {
    filterType.addEventListener('change', function () {
      filterState.type = this.value; renderTable();
    });
  }

  if (filterCat) {
    filterCat.addEventListener('change', function () {
      filterState.category = this.value; renderTable();
    });
  }

  if (filterDate) {
    filterDate.addEventListener('change', function () {
      filterState.date = this.value; renderTable();
    });
  }

  if (sortOrder) {
    sortOrder.addEventListener('change', function () {
      filterState.sort = this.value; renderTable();
    });
  }

  if (clearFilters) {
    clearFilters.addEventListener('click', function () {
      filterState.search = filterState.type = filterState.category = filterState.date = '';
      if (searchInput) searchInput.value = '';
      if (filterType)  filterType.value  = '';
      if (filterCat)   filterCat.value   = '';
      if (filterDate)  filterDate.value  = '';
      renderTable();
    });
  }
}


/* ============================================================
   SECTION 11: EVENT DELEGATION — DELETE + EDIT
   ============================================================ */
function initTableEvents() {
  const tbody = document.getElementById('transactionTableBody');
  if (!tbody) return;

  tbody.addEventListener('click', function (e) {
    const del  = e.target.closest('.delete-btn');
    const edit = e.target.closest('.edit-btn');

    if (del) {
      const confirmed = window.confirm('Delete this transaction?');
      if (!confirmed) return;
      deleteTransaction(del.dataset.id);
      renderTable();
      showToast('🗑️ Transaction deleted.', 'error');
    }

    if (edit) {
      const t = getTransactionById(edit.dataset.id);
      if (t) { setEditMode(t); openModal(); }
    }
  });
}


/* ============================================================
   SECTION 12: MODAL — OPEN / CLOSE
   ============================================================ */
const modalOverlay = document.getElementById('modalOverlay');
const modalClose   = document.getElementById('modalClose');
const cancelBtn    = document.getElementById('cancelBtn');
const saveBtn      = document.getElementById('saveTransactionBtn');
const typeIncomeBtn  = document.getElementById('typeIncome');
const typeExpenseBtn = document.getElementById('typeExpense');
const typeInput      = document.getElementById('transactionType');
const amountInput    = document.getElementById('transAmount');
const dateInput      = document.getElementById('transDate');
const categorySelect = document.getElementById('transCategory');
const descInput      = document.getElementById('transDescription');
const amountError    = document.getElementById('amountError');
const dateError      = document.getElementById('dateError');
const categoryError  = document.getElementById('categoryError');

let editingId = null;

function openModal() {
  if (modalOverlay) modalOverlay.classList.add('modal-open');
  if (!editingId) {
    resetForm();
    setDefaultDate();
    populateCategories('income');
    if (amountInput) amountInput.focus();
  }
}

function closeModal() {
  if (modalOverlay) modalOverlay.classList.remove('modal-open');
  clearEditMode();
}

function setDefaultDate() {
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
}

function setTransactionType(type) {
  if (typeInput) typeInput.value = type;
  if (type === 'income') {
    typeIncomeBtn.classList.add('active');
    typeExpenseBtn.classList.remove('active');
  } else {
    typeExpenseBtn.classList.add('active');
    typeIncomeBtn.classList.remove('active');
  }
  populateCategories(type);
  clearError(categorySelect, categoryError);
}

function populateCategories(type) {
  if (!categorySelect) return;
  categorySelect.innerHTML = '<option value="">— Select a category —</option>';
  CATEGORIES[type].forEach(function (cat) {
    const opt = document.createElement('option');
    opt.value = cat.value;
    opt.textContent = cat.label;
    categorySelect.appendChild(opt);
  });
}

function showError(inputEl, errorEl) {
  if (inputEl) inputEl.classList.add('input-error');
  if (errorEl) errorEl.classList.add('visible');
}

function clearError(inputEl, errorEl) {
  if (inputEl) inputEl.classList.remove('input-error');
  if (errorEl) errorEl.classList.remove('visible');
}

function validateForm() {
  let valid = true;
  const amount = parseFloat(amountInput ? amountInput.value : '');
  if (!amountInput || !amountInput.value || isNaN(amount) || amount <= 0) {
    showError(amountInput, amountError); valid = false;
  } else { clearError(amountInput, amountError); }

  if (!dateInput || !dateInput.value) {
    showError(dateInput, dateError); valid = false;
  } else { clearError(dateInput, dateError); }

  if (!categorySelect || !categorySelect.value) {
    showError(categorySelect, categoryError); valid = false;
  } else { clearError(categorySelect, categoryError); }

  return valid;
}

function getFormData() {
  return {
    id:          crypto.randomUUID(),
    type:        typeInput ? typeInput.value : 'income',
    amount:      parseFloat(amountInput.value),
    date:        dateInput.value,
    category:    categorySelect.value,
    description: descInput ? descInput.value.trim() : '',
    createdAt:   new Date().toISOString(),
  };
}

function resetForm() {
  if (amountInput) amountInput.value = '';
  if (dateInput)   dateInput.value   = '';
  if (descInput)   descInput.value   = '';
  setTransactionType('income');
  clearError(amountInput, amountError);
  clearError(dateInput, dateError);
  clearError(categorySelect, categoryError);

  const title = document.getElementById('modalTitle');
  if (title) title.textContent = 'Add Transaction';
  if (saveBtn) saveBtn.textContent = 'Save Transaction';
}

function setEditMode(t) {
  editingId = t.id;
  const title = document.getElementById('modalTitle');
  if (title) title.textContent = 'Edit Transaction';
  if (saveBtn) saveBtn.textContent = 'Update Transaction';

  setTransactionType(t.type);
  if (amountInput)    amountInput.value = t.amount;
  if (dateInput)      dateInput.value   = t.date;
  if (descInput)      descInput.value   = t.description || '';
  if (categorySelect) categorySelect.value = t.category;
}

function clearEditMode() {
  editingId = null;
  const title = document.getElementById('modalTitle');
  if (title) title.textContent = 'Add Transaction';
  if (saveBtn) saveBtn.textContent = 'Save Transaction';
}


/* ============================================================
   SECTION 13: MODAL EVENT LISTENERS
   ============================================================ */
if (document.getElementById('addTransactionBtn')) {
  document.getElementById('addTransactionBtn').addEventListener('click', openModal);
}
if (modalClose)  modalClose.addEventListener('click',  closeModal);
if (cancelBtn)   cancelBtn.addEventListener('click',   closeModal);
if (modalOverlay) {
  modalOverlay.addEventListener('click', function (e) {
    if (e.target === modalOverlay) closeModal();
  });
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeModal();
});
if (typeIncomeBtn)  typeIncomeBtn.addEventListener('click',  () => setTransactionType('income'));
if (typeExpenseBtn) typeExpenseBtn.addEventListener('click', () => setTransactionType('expense'));

if (amountInput)    amountInput.addEventListener('input',   () => clearError(amountInput, amountError));
if (dateInput)      dateInput.addEventListener('change',    () => clearError(dateInput, dateError));
if (categorySelect) categorySelect.addEventListener('change', () => clearError(categorySelect, categoryError));

if (saveBtn) {
  saveBtn.addEventListener('click', function () {
    if (!validateForm()) return;

    if (editingId) {
      const original = getTransactionById(editingId);
      const updated  = { ...getFormData(), id: editingId, createdAt: original ? original.createdAt : new Date().toISOString() };
      updateTransaction(updated);
      showToast('✅ Transaction updated!', 'success');
    } else {
      addTransaction(getFormData());
      showToast('✅ Transaction saved!', 'success');
    }

    renderTable();
    closeModal();
  });
}


/* ============================================================
   SECTION 14: TOAST NOTIFICATION
   ============================================================ */
const TOAST_ICONS = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
let toastContainer = null;

function showToast(message, type = 'success', duration = 3500) {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${TOAST_ICONS[type] || '💬'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" aria-label="Dismiss">×</button>
  `;

  toastContainer.appendChild(toast);

  function dismiss() {
    toast.classList.add('toast-hiding');
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 250);
  }

  toast.addEventListener('click', dismiss);
  setTimeout(dismiss, duration);
}


/* ============================================================
   SECTION 15: INITIALISE
   ============================================================ */
document.addEventListener('DOMContentLoaded', function () {
  seedSampleData();        // Load sample data if storage is empty
  initFilters();           // Wire filter controls
  initTableEvents();       // Wire edit/delete buttons
  renderTable();           // Draw the table
});