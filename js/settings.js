/* ============================================================
   SETTINGS.JS — Settings page logic

   Handles:
   1. Profile read / edit / save
   2. Theme pill toggle (Light | Dark | System)
   3. Currency setting (saved for future use)
   4. Data stats strip
   5. Export to JSON
   6. Load sample data
   7. Reset all data
   ============================================================ */

const PROFILE_KEY  = 'expensetracker_profile';
const CURRENCY_KEY = 'expensetracker_currency';


/* ============================================================
   SECTION 1: PROFILE
   ============================================================ */

function loadProfile() {
  const raw = localStorage.getItem(PROFILE_KEY);
  return raw
    ? JSON.parse(raw)
    : { name: 'Student Dev', email: 'student@example.com' };
}

function saveProfile(profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

function renderProfile(profile) {
  const initial = (profile.name || 'S')[0].toUpperCase();

  // Update avatar and name everywhere on the page
  setTextContent('profileName',    profile.name  || 'Student Dev');
  setTextContent('profileEmail',   profile.email || 'student@example.com');
  setTextContent('profileAvatar',  initial);
  setTextContent('avatarInitial',  initial);
  setTextContent('sidebarName',    profile.name  || 'Student Dev');
  setTextContent('aboutDev',       profile.name  || 'Student Dev');
}

function setTextContent(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function initProfileSection() {
  const profile     = loadProfile();
  renderProfile(profile);

  const editBtn     = document.getElementById('editProfileBtn');
  const cancelBtn   = document.getElementById('cancelProfileBtn');
  const saveBtn     = document.getElementById('saveProfileBtn');
  const display     = document.getElementById('profileDisplay');
  const editForm    = document.getElementById('profileEditForm');
  const nameInput   = document.getElementById('inputName');
  const emailInput  = document.getElementById('inputEmail');

  if (!editBtn) return;

  // Show edit form
  editBtn.addEventListener('click', function () {
    nameInput.value  = profile.name  || '';
    emailInput.value = profile.email || '';
    display.style.display  = 'none';
    editForm.style.display = 'flex';
    nameInput.focus();
  });

  // Cancel — revert to display mode
  cancelBtn.addEventListener('click', function () {
    display.style.display  = 'flex';
    editForm.style.display = 'none';
  });

  // Save profile
  saveBtn.addEventListener('click', function () {
    const updated = {
      name:  nameInput.value.trim()  || 'Student Dev',
      email: emailInput.value.trim() || 'student@example.com',
    };

    saveProfile(updated);
    renderProfile(updated);

    display.style.display  = 'flex';
    editForm.style.display = 'none';

    showSettingsToast('✅ Profile saved!', 'success');
  });
}


/* ============================================================
   SECTION 2: THEME PILL TOGGLE
   
   Three states: light | dark | system
   "system" removes the saved preference so OS takes over.
   ============================================================ */

function initThemePillToggle() {
  const container = document.getElementById('themePillToggle');
  if (!container) return;

  // Determine the current active option
  function getActiveOption() {
    const saved = localStorage.getItem('expensetracker_theme');
    if (!saved)            return 'system';
    if (saved === 'dark')  return 'dark';
    return 'light';
  }

  function setActivePill(active) {
    container.querySelectorAll('.theme-pill-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.theme === active);
    });
  }

  // Set initial state
  setActivePill(getActiveOption());

  // Wire up each pill button
  container.querySelectorAll('.theme-pill-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const chosen = btn.dataset.theme;

      if (chosen === 'system') {
        // Remove saved preference — OS will decide
        localStorage.removeItem('expensetracker_theme');

        // Apply OS preference right now
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);

      } else {
        // Save explicit choice and apply it
        localStorage.setItem('expensetracker_theme', chosen);
        document.documentElement.classList.toggle('dark', chosen === 'dark');
      }

      setActivePill(chosen);

      // Update the header toggle button emoji too
      const isDark = document.documentElement.classList.contains('dark');
      document.querySelectorAll('.theme-toggle-btn').forEach(function (toggleBtn) {
        toggleBtn.innerHTML = isDark ? '☀️' : '🌙';
      });
    });
  });
}


/* ============================================================
   SECTION 3: CURRENCY SETTING
   ============================================================ */

function initCurrencySetting() {
  const select = document.getElementById('currencySetting');
  if (!select) return;

  // Load saved currency
  const saved = localStorage.getItem(CURRENCY_KEY);
  if (saved) select.value = saved;

  select.addEventListener('change', function () {
    localStorage.setItem(CURRENCY_KEY, this.value);
    showSettingsToast('✅ Currency saved! (Applies after refresh)', 'info');
  });
}


/* ============================================================
   SECTION 4: DATA STATS STRIP
   Shows total transactions, income, expenses at a glance.
   ============================================================ */

function renderDataStats() {
  const container = document.getElementById('dataStats');
  if (!container) return;

  const summary = getSummary(); // from storage.js

  container.innerHTML = `
    <div class="data-stat-item">
      <div class="data-stat-value">${summary.transactionCount}</div>
      <div class="data-stat-label">Transactions</div>
    </div>
    <div class="data-stat-item">
      <div class="data-stat-value" style="color:var(--color-income)">
        ${formatCurrencySettings(summary.totalIncome)}
      </div>
      <div class="data-stat-label">Total Income</div>
    </div>
    <div class="data-stat-item">
      <div class="data-stat-value" style="color:var(--color-expense)">
        ${formatCurrencySettings(summary.totalExpenses)}
      </div>
      <div class="data-stat-label">Total Expenses</div>
    </div>
  `;
}

function formatCurrencySettings(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR',
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount);
}


/* ============================================================
   SECTION 5: EXPORT DATA AS JSON
   Creates a downloadable .json file from localStorage data.
   ============================================================ */

function initExportBtn() {
  const btn = document.getElementById('exportBtn');
  if (!btn) return;

  btn.addEventListener('click', function () {
    const transactions = getAllTransactions();
    const profile      = loadProfile();

    // Build an export object with metadata
    const exportData = {
      exportedAt:   new Date().toISOString(),
      version:      '1.0.0',
      profile,
      transactions,
    };

    // Convert to formatted JSON string
    const json = JSON.stringify(exportData, null, 2);

    // Create a temporary download link
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');

    a.href     = url;
    a.download = `expensetracker-export-${new Date().toISOString().slice(0,10)}.json`;
    a.click();

    // Clean up the temporary URL
    URL.revokeObjectURL(url);

    showSettingsToast('✅ Data exported successfully!', 'success');
  });
}


/* ============================================================
   SECTION 6: LOAD SAMPLE DATA
   ============================================================ */

function initLoadSampleBtn() {
  const btn = document.getElementById('loadSampleBtn');
  if (!btn) return;

  btn.addEventListener('click', function () {
    const confirmed = window.confirm(
      'This will add the sample transactions to your existing data. Continue?'
    );
    if (!confirmed) return;

    // Re-seed without checking for existing data
    clearAllTransactions();
    seedSampleData();
    renderDataStats();
    showSettingsToast('✅ Sample data loaded!', 'success');
  });
}


/* ============================================================
   SECTION 7: RESET ALL DATA
   ============================================================ */

function initResetBtn() {
  const btn = document.getElementById('resetDataBtn');
  if (!btn) return;

  btn.addEventListener('click', function () {
    const confirmed = window.confirm(
      '⚠️ This will permanently delete ALL transactions. This cannot be undone. Are you sure?'
    );
    if (!confirmed) return;

    clearAllTransactions();
    renderDataStats();
    showSettingsToast('🗑️ All data has been reset.', 'error');
  });
}


/* ============================================================
   SECTION 8: SETTINGS PAGE TOAST
   (Simpler version — settings.js doesn't import app.js)
   ============================================================ */

function showSettingsToast(message, type = 'success') {
  const ICONS = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };

  // Reuse or create container
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${ICONS[type] || '💬'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" aria-label="Dismiss">×</button>
  `;

  container.appendChild(toast);

  function dismiss() {
    toast.classList.add('toast-hiding');
    setTimeout(() => toast.remove(), 250);
  }

  toast.addEventListener('click', dismiss);
  setTimeout(dismiss, 3500);
}


/* ============================================================
   SECTION 9: INITIALISE
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  initProfileSection();
  initThemePillToggle();
  initCurrencySetting();
  renderDataStats();
  initExportBtn();
  initLoadSampleBtn();
  initResetBtn();
});