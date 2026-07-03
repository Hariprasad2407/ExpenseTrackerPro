/* ============================================================
   APP.JS — Main Application Logic
   
   This file handles:
   1. Opening and closing the modal
   2. The Income/Expense type toggle
   3. Populating category dropdown
   4. Form validation
   5. Reading form data and logging it (storage comes in Milestone 3)
   ============================================================ */


/* ============================================================
   SECTION 1: CATEGORY DATA
   
   These are the available categories for each transaction type.
   Stored as arrays (lists) of objects with value and label.
   ============================================================ */

const CATEGORIES = {
  income: [
    { value: 'salary',      label: '💼 Salary' },
    { value: 'freelance',   label: '🖥️ Freelance' },
    { value: 'business',    label: '🏢 Business' },
    { value: 'investment',  label: '📈 Investment' },
    { value: 'other',       label: '💰 Other' },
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
  ]
};


/* ============================================================
   SECTION 2: GRAB ELEMENTS FROM THE DOM
   
   We store references to HTML elements so we don't have to
   search for them repeatedly. Think of these as variables
   that "point to" specific elements on the page.
   ============================================================ */

// Modal elements
const modalOverlay      = document.getElementById('modalOverlay');
const modalClose        = document.getElementById('modalClose');
const cancelBtn         = document.getElementById('cancelBtn');
const addTransactionBtn = document.getElementById('addTransactionBtn');

// Type toggle buttons
const typeIncomeBtn  = document.getElementById('typeIncome');
const typeExpenseBtn = document.getElementById('typeExpense');
const typeInput      = document.getElementById('transactionType'); // hidden input

// Form fields
const amountInput      = document.getElementById('transAmount');
const dateInput        = document.getElementById('transDate');
const categorySelect   = document.getElementById('transCategory');
const descriptionInput = document.getElementById('transDescription');

// Error messages
const amountError   = document.getElementById('amountError');
const dateError     = document.getElementById('dateError');
const categoryError = document.getElementById('categoryError');

// Save button
const saveBtn = document.getElementById('saveTransactionBtn');

/* ============================================================
   TOAST NOTIFICATION SYSTEM

   Usage:
     showToast('Message')                         → success
     showToast('Message', 'error')                → error
     showToast('Message', 'info')                 → info
     showToast('Message', 'warning')              → warning
     showToast('Message', 'success', 5000)        → 5-second duration
   ============================================================ */

// Icons for each toast type
const TOAST_ICONS = {
  success: '✅',
  error:   '❌',
  info:    'ℹ️',
  warning: '⚠️',
};

// Create the container once and reuse it
let toastContainer = null;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

function showToast(message, type = 'success', duration = 3500) {
  const container = getToastContainer();

  // Build the toast element
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${TOAST_ICONS[type] || '💬'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" aria-label="Dismiss">×</button>
  `;

  // Add to container
  container.appendChild(toast);

  // Auto-dismiss function — animates out then removes from DOM
  function dismiss() {
    toast.classList.add('toast-hiding');
    // Wait for the slide-out animation to finish (250ms)
    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 250);
  }

  // Click anywhere on toast or the × to dismiss early
  toast.addEventListener('click', dismiss);

  // Auto-dismiss after duration
  setTimeout(dismiss, duration);
}

/* ============================================================
   EDIT MODE STATE
   
   When the user clicks ✏️ on a row:
   - editingId is set to that transaction's ID
   - The modal opens with fields pre-filled
   - Saving calls updateTransaction() instead of addTransaction()
   
   When the user clicks "+ Add Transaction":
   - editingId is null (normal add mode)
   ============================================================ */

let editingId = null; // null = add mode, string = edit mode


/**
 * Called by dashboard.js when Edit is clicked.
 * Pre-fills the modal form with the transaction's values.
 */
function setEditMode(transaction) {
  editingId = transaction.id;

  // Update modal title to show "Edit" instead of "Add"
  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) modalTitle.textContent = 'Edit Transaction';

  // Update save button label
  if (saveBtn) saveBtn.textContent = 'Update Transaction';

  // Set the type toggle
  setTransactionType(transaction.type);

  // Pre-fill form fields
  amountInput.value      = transaction.amount;
  dateInput.value        = transaction.date;
  descriptionInput.value = transaction.description || '';

  // Set category after populateCategories() has run
  // (setTransactionType calls populateCategories internally)
  categorySelect.value = transaction.category;
}


/**
 * Resets back to "add" mode — called when modal closes or resets.
 */
function clearEditMode() {
  editingId = null;

  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) modalTitle.textContent = 'Add Transaction';

  if (saveBtn) saveBtn.textContent = 'Save Transaction';
}

/* ============================================================
   SECTION 3: MODAL OPEN / CLOSE
   
   openModal()  — shows the modal by adding the CSS class
   closeModal() — hides the modal by removing the CSS class
   ============================================================ */

function openModal() {
  modalOverlay.classList.add('modal-open'); // CSS fades it in
  resetForm();                              // Clear any previous input
  setDefaultDate();                         // Set today's date automatically
  populateCategories('income');             // Default to income categories
  amountInput.focus();                      // Auto-focus the amount field
}

window.openModal = openModal;

function closeModal() {
  modalOverlay.classList.remove('modal-open');
  clearEditMode(); // ← Reset edit state when modal closes
}

// Set today's date as the default value in the date picker
function setDefaultDate() {
  // new Date() = right now
  // toISOString() = "2026-05-30T12:34:56.789Z"
  // .split('T')[0] = "2026-05-30" (the part date inputs need)
  dateInput.value = new Date().toISOString().split('T')[0];
}

// Open modal when "Add Transaction" button is clicked
addTransactionBtn.addEventListener('click', openModal);

// Close modal when X button is clicked
modalClose.addEventListener('click', closeModal);

// Close modal when Cancel button is clicked
cancelBtn.addEventListener('click', closeModal);

// Close modal when user clicks the dark overlay (outside the modal box)
modalOverlay.addEventListener('click', function (event) {
  // event.target = the element that was actually clicked
  // We only close if they clicked the overlay itself, not the modal box inside it
  if (event.target === modalOverlay) {
    closeModal();
  }
});

// Close modal when Escape key is pressed (good UX practice)
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeModal();
  }
});


/* ============================================================
   SECTION 4: TYPE TOGGLE (Income / Expense)
   
   When the user clicks Income or Expense:
   1. Update which button looks "active"
   2. Update the hidden input value
   3. Repopulate the category dropdown
   ============================================================ */

function setTransactionType(type) {
  // Update hidden input so we know the current type
  typeInput.value = type;

  if (type === 'income') {
    // Make Income button active, Expense button inactive
    typeIncomeBtn.classList.add('active');
    typeExpenseBtn.classList.remove('active');
  } else {
    // Make Expense button active, Income button inactive
    typeExpenseBtn.classList.add('active');
    typeIncomeBtn.classList.remove('active');
  }

  // Swap the category options
  populateCategories(type);

  // Clear any category validation error
  clearError(categorySelect, categoryError);
}

// Wire up the toggle buttons
typeIncomeBtn.addEventListener('click', function () {
  setTransactionType('income');
});

typeExpenseBtn.addEventListener('click', function () {
  setTransactionType('expense');
});


/* ============================================================
   SECTION 5: POPULATE CATEGORY DROPDOWN
   
   Clears the <select> element and rebuilds it
   with the right categories for the chosen type.
   ============================================================ */

function populateCategories(type) {
  // Clear all existing options first
  categorySelect.innerHTML = '<option value="">— Select a category —</option>';

  // Get the array for this type from our CATEGORIES object
  const categories = CATEGORIES[type]; // e.g. CATEGORIES['income']

  // Loop through each category and create an <option> element
  categories.forEach(function (cat) {
    const option = document.createElement('option'); // Create <option>
    option.value     = cat.value;  // e.g. "salary"
    option.textContent = cat.label; // e.g. "💼 Salary"
    categorySelect.appendChild(option); // Add to <select>
  });
}


/* ============================================================
   SECTION 6: FORM VALIDATION
   
   Before saving, we check that required fields are filled in.
   
   showError()  — marks a field red and shows error text
   clearError() — removes the red and hides error text
   validateForm() — runs all checks, returns true if valid
   ============================================================ */

function showError(inputEl, errorEl) {
  inputEl.classList.add('input-error');   // Red border
  errorEl.classList.add('visible');       // Show error message text
}

function clearError(inputEl, errorEl) {
  inputEl.classList.remove('input-error');
  errorEl.classList.remove('visible');
}

function validateForm() {
  let isValid = true; // Assume valid, set to false if any check fails

  // Check amount: must exist and be > 0
  const amount = parseFloat(amountInput.value);
  if (!amountInput.value || isNaN(amount) || amount <= 0) {
    showError(amountInput, amountError);
    isValid = false;
  } else {
    clearError(amountInput, amountError);
  }

  // Check date: must not be empty
  if (!dateInput.value) {
    showError(dateInput, dateError);
    isValid = false;
  } else {
    clearError(dateInput, dateError);
  }

  // Check category: must not be the placeholder ""
  if (!categorySelect.value) {
    showError(categorySelect, categoryError);
    isValid = false;
  } else {
    clearError(categorySelect, categoryError);
  }

  return isValid; // true = all good, false = something is wrong
}

// Clear errors as the user types (real-time feedback)
amountInput.addEventListener('input', function () {
  clearError(amountInput, amountError);
});

dateInput.addEventListener('change', function () {
  clearError(dateInput, dateError);
});

categorySelect.addEventListener('change', function () {
  clearError(categorySelect, categoryError);
});


/* ============================================================
   SECTION 7: COLLECTING FORM DATA
   
   Reads all form field values and bundles them into an object.
   This object will be saved to localStorage in Milestone 3.
   ============================================================ */

function getFormData() {
  return {
    // crypto.randomUUID() generates a unique ID like "a1b2-c3d4-..."
    // Every transaction needs a unique ID so we can edit/delete it later
    id:          crypto.randomUUID(),

    type:        typeInput.value,          // "income" or "expense"
    amount:      parseFloat(amountInput.value), // Convert string to number
    date:        dateInput.value,          // "2026-05-30"
    category:    categorySelect.value,     // "salary", "food", etc.
    description: descriptionInput.value.trim(), // Remove extra spaces

    // Save the timestamp when this transaction was created
    createdAt:   new Date().toISOString(),
  };
}


/* ============================================================
   SECTION 8: SAVE BUTTON
   
   When the user clicks "Save Transaction":
   1. Validate the form
   2. If valid, collect data
   3. Log it to console (in Milestone 3 we'll save to localStorage)
   4. Close the modal
   ============================================================ */

saveBtn.addEventListener('click', function () {
  const isValid = validateForm();
  if (!isValid) return;

  if (editingId) {
    // --- EDIT MODE: update existing transaction ---
    const updated = {
      ...getFormData(),        // Get all form values
      id:        editingId,    // Keep the original ID
      createdAt: getTransactionById(editingId).createdAt, // Keep original date
    };
    updateTransaction(updated);     // storage.js
    showToast('✅ Transaction updated!');

  } else {
    // --- ADD MODE: create new transaction ---
    const transaction = getFormData();
    addTransaction(transaction);    // storage.js
    showToast('✅ Transaction saved!');
  }

  refreshDashboard();   // Re-render table + stat cards
  closeModal();
});


/* ============================================================
   SECTION 9: RESET FORM
   
   Called when the modal opens to clear any leftover values.
   ============================================================ */

function resetForm() {
  // Reset all input values
  amountInput.value      = '';
  dateInput.value        = '';
  descriptionInput.value = '';

  // Reset type toggle back to Income
  setTransactionType('income');

  // Clear all error states
  clearError(amountInput,    amountError);
  clearError(dateInput,      dateError);
  clearError(categorySelect, categoryError);
}


/* ============================================================
   INITIALIZATION
   Runs once when the page first loads.
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  // Load sample data if localStorage is empty
  seedSampleData();

  // Log current data so you can verify it's working
  const all = getAllTransactions();
  console.log('📦 Transactions in storage:', all.length, all);

  const summary = getSummary();
  console.log('📊 Summary:', summary);
});