    /* ============================================================
   STORAGE.JS — localStorage Manager for ExpenseTracker Pro

   This module handles ALL reading and writing to localStorage.
   No other file should touch localStorage directly — they call
   these functions instead. This is called the "single source
   of truth" principle.

   Key used in localStorage: "expensetracker_transactions"
   Format stored: JSON string of an array of transaction objects
   ============================================================ */


/* ============================================================
   SECTION 1: THE STORAGE KEY

   We define the key as a constant so if we ever need to
   rename it, we only change it in ONE place.
   ============================================================ */

const STORAGE_KEY = 'expensetracker_transactions';


/* ============================================================
   SECTION 2: READ — Get all transactions

   Reads the raw JSON string from localStorage,
   parses it into a real JS array, and returns it.
   If nothing is saved yet, returns an empty array [].
   ============================================================ */

function getAllTransactions() {
  // localStorage.getItem() returns a string, or null if key doesn't exist
  const raw = localStorage.getItem(STORAGE_KEY);

  // If nothing saved yet, return an empty array
  if (!raw) {
    return [];
  }

  // JSON.parse() converts the string back into a JavaScript array
  // We wrap in try/catch in case the stored data is somehow corrupted
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error('Storage: Could not parse saved data.', error);
    return []; // Return empty array as a safe fallback
  }
}


/* ============================================================
   SECTION 3: WRITE — Save ALL transactions at once

   This is a "private" helper function (used only inside this file).
   It takes an array of transactions and saves the whole thing.

   We always save the full array, not individual items.
   This keeps things simple and avoids sync issues.
   ============================================================ */

function saveAllTransactions(transactionsArray) {
  // JSON.stringify() converts the JS array into a string
  // e.g. [{id:"1", amount:500}] → '[{"id":"1","amount":500}]'
  const jsonString = JSON.stringify(transactionsArray);
  localStorage.setItem(STORAGE_KEY, jsonString);
}


/* ============================================================
   SECTION 4: CREATE — Add a new transaction

   Takes a single transaction object, adds it to the array,
   then saves the whole updated array.
   ============================================================ */

function addTransaction(transaction) {
  const transactions = getAllTransactions(); // Get current list
  transactions.push(transaction);           // Add new one to the end
  saveAllTransactions(transactions);        // Save the updated list
  return transaction;                       // Return it (useful for the caller)
}


/* ============================================================
   SECTION 5: UPDATE — Edit an existing transaction

   Finds the transaction by its unique ID and replaces it
   with the updated version.
   ============================================================ */

function updateTransaction(updatedTransaction) {
  const transactions = getAllTransactions();

  // .map() loops through every item and returns a new array
  // For each item: if the ID matches, replace it; otherwise keep as-is
  const updated = transactions.map(function (t) {
    if (t.id === updatedTransaction.id) {
      return updatedTransaction; // Replace with new version
    }
    return t; // Keep old version
  });

  saveAllTransactions(updated);
  return updatedTransaction;
}


/* ============================================================
   SECTION 6: DELETE — Remove a transaction by ID

   Filters out the transaction with the matching ID.
   .filter() returns a new array with only items that pass the test.
   ============================================================ */

function deleteTransaction(id) {
  const transactions = getAllTransactions();

  // Keep every transaction EXCEPT the one with the matching id
  const remaining = transactions.filter(function (t) {
    return t.id !== id;
  });

  saveAllTransactions(remaining);
}


/* ============================================================
   SECTION 7: HELPER — Get a single transaction by ID

   Useful when we need to load one transaction into the edit form.
   .find() returns the first item that passes the test, or undefined.
   ============================================================ */

function getTransactionById(id) {
  const transactions = getAllTransactions();
  return transactions.find(function (t) {
    return t.id === id;
  });
}


/* ============================================================
   SECTION 8: HELPER — Calculate summary totals

   Returns an object with totalIncome, totalExpenses, and balance.
   Used by the dashboard to populate the stat cards.

   .reduce() is like a running total — it loops through the array
   and accumulates a result. Here we accumulate income and expenses.
   ============================================================ */

function getSummary() {
  const transactions = getAllTransactions();

  const summary = transactions.reduce(function (acc, t) {
    // acc = accumulator (our running total object)
    // t   = current transaction being processed

    if (t.type === 'income') {
      acc.totalIncome += t.amount;
    } else {
      acc.totalExpenses += t.amount;
    }

    return acc; // Must return the accumulator each time
  }, { totalIncome: 0, totalExpenses: 0 }); // Starting values

  // Calculate balance from the totals
  summary.balance = summary.totalIncome - summary.totalExpenses;
  summary.transactionCount = transactions.length;

  return summary;
}


/* ============================================================
   SECTION 9: CLEAR — Delete ALL data (for testing/reset)

   Use carefully — this wipes everything!
   ============================================================ */

function clearAllTransactions() {
  localStorage.removeItem(STORAGE_KEY);
}


/* ============================================================
   SECTION 10: SEED DATA — Pre-load sample transactions

   When the app first loads with no data, this fills it with
   realistic sample data so the dashboard doesn't look empty.
   Only runs once — checks if data already exists first.
   ============================================================ */

function seedSampleData() {
  // Don't overwrite existing data
  if (getAllTransactions().length > 0) {
    return;
  }

  const today = new Date();

  // Helper to get a date N days ago in "YYYY-MM-DD" format
  function daysAgo(n) {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d.toISOString().split('T')[0];
  }

  const sampleTransactions = [
    {
      id: crypto.randomUUID(),
      type: 'income',
      amount: 45000,
      category: 'salary',
      description: 'Monthly salary',
      date: daysAgo(25),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 2400,
      category: 'food',
      description: 'Weekly groceries',
      date: daysAgo(20),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 899,
      category: 'transport',
      description: 'Monthly metro pass',
      date: daysAgo(18),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'income',
      amount: 8500,
      category: 'freelance',
      description: 'Website project payment',
      date: daysAgo(15),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 1299,
      category: 'entertainment',
      description: 'OTT subscriptions',
      date: daysAgo(12),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 3500,
      category: 'shopping',
      description: 'New headphones',
      date: daysAgo(8),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 750,
      category: 'health',
      description: 'Pharmacy',
      date: daysAgo(5),
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'expense',
      amount: 4200,
      category: 'bills',
      description: 'Electricity + internet bill',
      date: daysAgo(3),
      createdAt: new Date().toISOString(),
    },
  ];

  saveAllTransactions(sampleTransactions);
  console.log('✅ Storage: Sample data loaded.');
}