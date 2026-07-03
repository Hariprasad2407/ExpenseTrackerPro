/* ============================================================
   CHARTS.JS — Chart.js Integration for ExpenseTracker Pro

   Builds and manages three charts:
     1. pieChart  — expense breakdown by category (doughnut)
     2. barChart  — monthly income vs expense (grouped bar)
     3. lineChart — income vs expense trends (line)

   Each chart is created once, then UPDATED (not recreated)
   when data changes. This avoids the "canvas already in use"
   error Chart.js throws when you try to draw on a canvas
   that already has a chart on it.
   ============================================================ */


/* ============================================================
   SECTION 1: COLOUR PALETTE

   Consistent colours used across all charts.
   Keeping them here means one edit updates every chart.
   ============================================================ */

const CHART_COLORS = {
  income:  '#16a34a',
  expense: '#dc2626',

  // Category colours — order matches most common expense categories
  categories: [
    '#dc2626', // red       — bills
    '#f59e0b', // amber     — shopping
    '#3b82f6', // blue      — food
    '#8b5cf6', // violet    — entertainment
    '#10b981', // emerald   — health
    '#f97316', // orange    — transport
    '#06b6d4', // cyan      — education
    '#ec4899', // pink      — travel
    '#64748b', // slate     — other
  ],

  // Semi-transparent versions for bar chart fills
  incomeAlpha:  'rgba(22, 163, 74,  0.15)',
  expenseAlpha: 'rgba(220, 38,  38, 0.15)',
};


/* ============================================================
   SECTION 2: GLOBAL CHART DEFAULTS

   Chart.js lets you set defaults once so every chart
   inherits them — no need to repeat font/color settings
   in every chart config.
   ============================================================ */

Chart.defaults.font.family  = "'Segoe UI', system-ui, sans-serif";
Chart.defaults.font.size    = 12;
Chart.defaults.color        = '#64748b';
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.pointStyleWidth = 10;
Chart.defaults.plugins.legend.labels.padding = 14;


/* ============================================================
   SECTION 3: CHART INSTANCE STORE

   We store each Chart.js instance here so we can call
   .update() on it later instead of recreating it from scratch.

   null means "not yet created".
   ============================================================ */

const chartInstances = {
  pie:  null,
  bar:  null,
  line: null,
};


/* ============================================================
   SECTION 4: DATA PREPARATION HELPERS

   These functions transform raw transaction arrays
   into the exact shape Chart.js expects.
   ============================================================ */

/**
 * GROUP BY CATEGORY — for the pie chart.
 *
 * Returns { labels, amounts, colours } arrays of equal length.
 * Chart.js needs parallel arrays: labels[0] matches data[0].
 *
 * e.g.
 *   labels:  ['Bills', 'Food', 'Transport']
 *   amounts: [4200,    2400,   899]
 *   colours: ['#dc2626', '#3b82f6', '#f97316']
 */
function buildPieData() {
  const expenses = getAllTransactions().filter(t => t.type === 'expense');

  // Accumulate totals per category
  const totals = expenses.reduce(function (acc, t) {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});

  // Sort by amount descending so the biggest slice comes first
  const sorted = Object.entries(totals)
    .sort((a, b) => b[1] - a[1]);

  // Category display names
  const LABELS = {
    food: 'Food', transport: 'Transport', shopping: 'Shopping',
    entertainment: 'Entertainment', bills: 'Bills', health: 'Health',
    education: 'Education', travel: 'Travel', other: 'Other',
  };

  return {
    labels:  sorted.map(([cat])    => LABELS[cat] || cat),
    amounts: sorted.map(([, amt])  => amt),
    colours: sorted.map((_, i)    => CHART_COLORS.categories[i % CHART_COLORS.categories.length]),
  };
}


/**
 * GROUP BY MONTH — for the bar and line charts.
 *
 * Returns the last N months as labels plus matching
 * income and expense totals.
 *
 * e.g. for N=6:
 *   months:   ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May']
 *   incomes:  [0, 45000, 0, 8500, 0, 53500]
 *   expenses: [0, 2400,  0, 899,  0, 13048]
 */
function buildMonthlyData(monthCount = 6) {
  const transactions = getAllTransactions();

  // Build an array of the last N month keys: ["2025-12", "2026-01", ...]
  const now      = new Date();
  const monthKeys = [];

  for (let i = monthCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    // "YYYY-MM" format — same as what we store in transaction.date
    const key = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0'); // "05" not "5"
    monthKeys.push(key);
  }

  // For each month key, sum income and expense separately
  const incomes  = monthKeys.map(function (ym) {
    return transactions
      .filter(t => t.type === 'income' && t.date.slice(0, 7) === ym)
      .reduce((s, t) => s + t.amount, 0);
  });

  const expenses = monthKeys.map(function (ym) {
    return transactions
      .filter(t => t.type === 'expense' && t.date.slice(0, 7) === ym)
      .reduce((s, t) => s + t.amount, 0);
  });

  // Short month labels for the x-axis: "Jan", "Feb", etc.
  const labels = monthKeys.map(function (ym) {
    const [year, month] = ym.split('-');
    return new Date(Number(year), Number(month) - 1, 1)
      .toLocaleDateString('en-IN', { month: 'short' });
  });

  return { labels, incomes, expenses };
}


/* ============================================================
   SECTION 5: PIE / DOUGHNUT CHART
   ============================================================ */

function initPieChart() {
  const canvas = document.getElementById('pieChart');
  if (!canvas) return;

  const { labels, amounts, colours } = buildPieData();

  // Chart.js config object — this is the main API surface
  const config = {
    type: 'doughnut',   // 'pie' is solid, 'doughnut' has a centre hole

    data: {
      labels,           // Category names — shown in the tooltip and legend
      datasets: [{
        data:                 amounts,
        backgroundColor:      colours,
        borderColor:          '#ffffff', // White gap between slices
        borderWidth:          3,
        hoverBorderWidth:     3,
        hoverOffset:          8,         // Slice pops out on hover
      }],
    },

    options: {
      responsive:          true,
      maintainAspectRatio: false, // We control height via CSS, not aspect ratio

      // Cut-out percentage — how big the centre hole is
      cutout: '60%',

      plugins: {
        legend: {
          position: 'right',   // Legend to the right of the doughnut
          labels: {
            font: { size: 11 },
          },
        },

        tooltip: {
          callbacks: {
            // Custom tooltip shows amount and percentage
            label: function (context) {
              const value = context.parsed;
              const total = context.dataset.data.reduce((s, v) => s + v, 0);
              const pct   = total > 0 ? ((value / total) * 100).toFixed(1) : 0;

              return ` ${formatINR(value)} (${pct}%)`;
            },
          },
        },
      },
    },
  };

  // If a chart already exists on this canvas, update it instead
  if (chartInstances.pie) {
    chartInstances.pie.data.labels              = labels;
    chartInstances.pie.data.datasets[0].data    = amounts;
    chartInstances.pie.data.datasets[0].backgroundColor = colours;
    chartInstances.pie.update();
  } else {
    chartInstances.pie = new Chart(canvas, config);
  }
}


/* ============================================================
   SECTION 6: BAR CHART
   ============================================================ */

function initBarChart() {
  const canvas = document.getElementById('barChart');
  if (!canvas) return;

  const { labels, incomes, expenses } = buildMonthlyData(6);

  const config = {
    type: 'bar',

    data: {
      labels,
      datasets: [
        {
          label:           'Income',
          data:            incomes,
          backgroundColor: CHART_COLORS.income,
          borderRadius:    6,          // Rounded bar tops
          borderSkipped:   false,      // Round all corners
          maxBarThickness: 28,         // Never wider than 28px
        },
        {
          label:           'Expense',
          data:            expenses,
          backgroundColor: CHART_COLORS.expense,
          borderRadius:    6,
          borderSkipped:   false,
          maxBarThickness: 28,
        },
      ],
    },

    options: {
      responsive:          true,
      maintainAspectRatio: false,

      // grouped = side-by-side bars (default)
      // stacked = bars on top of each other
      scales: {
        x: {
          grid: { display: false },    // No vertical gridlines
          ticks: { font: { size: 11 } },
        },
        y: {
          beginAtZero: true,
          grid: {
            color: '#f1f5f9',          // Very light horizontal lines
          },
          ticks: {
            font:     { size: 10 },
            callback: function (value) {
              // Format y-axis labels as ₹45k instead of 45000
              if (value >= 1000) return '₹' + (value / 1000).toFixed(0) + 'k';
              return '₹' + value;
            },
          },
        },
      },

      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return ` ${context.dataset.label}: ${formatINR(context.parsed.y)}`;
            },
          },
        },
      },
    },
  };

  if (chartInstances.bar) {
    chartInstances.bar.data.labels                   = labels;
    chartInstances.bar.data.datasets[0].data         = incomes;
    chartInstances.bar.data.datasets[1].data         = expenses;
    chartInstances.bar.update();
  } else {
    chartInstances.bar = new Chart(canvas, config);
  }
}


/* ============================================================
   SECTION 7: LINE CHART
   ============================================================ */

function initLineChart() {
  const canvas = document.getElementById('lineChart');
  if (!canvas) return;

  const { labels, incomes, expenses } = buildMonthlyData(6);

  const config = {
    type: 'line',

    data: {
      labels,
      datasets: [
        {
          label:           'Income',
          data:            incomes,
          borderColor:     CHART_COLORS.income,
          backgroundColor: CHART_COLORS.incomeAlpha,  // Fill under line
          borderWidth:     2.5,
          pointRadius:     4,
          pointHoverRadius: 6,
          pointBackgroundColor: CHART_COLORS.income,
          tension:         0.4,   // 0 = straight lines, 1 = very curved
          fill:            true,  // Fill area under the line
        },
        {
          label:           'Expense',
          data:            expenses,
          borderColor:     CHART_COLORS.expense,
          backgroundColor: CHART_COLORS.expenseAlpha,
          borderWidth:     2.5,
          pointRadius:     4,
          pointHoverRadius: 6,
          pointBackgroundColor: CHART_COLORS.expense,
          tension:         0.4,
          fill:            true,
        },
      ],
    },

    options: {
      responsive:          true,
      maintainAspectRatio: false,
      interaction: {
        // Show tooltips for both lines when hovering anywhere on that x position
        mode:      'index',
        intersect: false,
      },
      scales: {
        x: {
          grid:  { display: false },
          ticks: { font: { size: 11 } },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#f1f5f9' },
          ticks: {
            font: { size: 10 },
            callback: function (value) {
              if (value >= 1000) return '₹' + (value / 1000).toFixed(0) + 'k';
              return '₹' + value;
            },
          },
        },
      },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return ` ${context.dataset.label}: ${formatINR(context.parsed.y)}`;
            },
          },
        },
      },
    },
  };

  if (chartInstances.line) {
    chartInstances.line.data.labels                   = labels;
    chartInstances.line.data.datasets[0].data         = incomes;
    chartInstances.line.data.datasets[1].data         = expenses;
    chartInstances.line.update();
  } else {
    chartInstances.line = new Chart(canvas, config);
  }
}


/* ============================================================
   SECTION 8: FORMAT HELPER (local to this file)

   Chart.js tooltip callbacks need a formatter.
   We define a simple one here rather than importing
   from dashboard.js (which isn't guaranteed to load first).
   ============================================================ */

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style:                 'currency',
    currency:              'INR',
    minimumFractionDigits: 0,  // No decimals in charts — keeps it clean
    maximumFractionDigits: 0,
  }).format(amount);
}


/* ============================================================
   SECTION 9: PUBLIC REFRESH FUNCTION

   Called by dashboard.js's refreshDashboard() after any
   data change so charts stay in sync.
   ============================================================ */

function refreshCharts() {
  initPieChart();
  initBarChart();
  initLineChart();
}


/* ============================================================
   SECTION 10: INITIALISE ON PAGE LOAD
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  // Small timeout lets the DOM and Chart.js both fully settle
  // before we try to draw on canvases
  setTimeout(function () {
    initPieChart();
    initBarChart();
    initLineChart();
  }, 50);
});

/* ============================================================
   REPORT PAGE CHART INSTANCES
   The reports page has its own canvases with different IDs.
   We store them separately to avoid conflicts.
   ============================================================ */

const reportChartInstances = {
  pie:  null,
  bar:  null,
  line: null,
};

/**
 * Builds a chart on a given canvas ID.
 * Reuses the same config factories but targets report-page canvases.
 */
function initReportCharts() {
  // Helper that swaps canvas ID then delegates to the same data builders
  function makeChart(canvasId, type, dataFn, optionsFn) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, { type, data: dataFn(), options: optionsFn() });
  }

  // Pie
  const pieData = buildPieData();
  const pieCanvas = document.getElementById('reportPieChart');
  if (pieCanvas && !reportChartInstances.pie) {
    reportChartInstances.pie = new Chart(pieCanvas, {
      type: 'doughnut',
      data: {
        labels: pieData.labels,
        datasets: [{
          data: pieData.amounts,
          backgroundColor: pieData.colours,
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 8,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: {
          legend: { position: 'right', labels: { font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
                const pct   = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
                return ` ${formatINR(ctx.parsed)} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  // Bar
  const monthData  = buildMonthlyData(6);
  const barCanvas  = document.getElementById('reportBarChart');
  if (barCanvas && !reportChartInstances.bar) {
    reportChartInstances.bar = new Chart(barCanvas, {
      type: 'bar',
      data: {
        labels: monthData.labels,
        datasets: [
          { label: 'Income',  data: monthData.incomes,  backgroundColor: CHART_COLORS.income,  borderRadius: 6, maxBarThickness: 28 },
          { label: 'Expense', data: monthData.expenses, backgroundColor: CHART_COLORS.expense, borderRadius: 6, maxBarThickness: 28 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, grid: { color: '#f1f5f9' },
            ticks: { callback: v => v >= 1000 ? '₹' + (v/1000).toFixed(0) + 'k' : '₹' + v } },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    });
  }

  // Line
  const lineCanvas = document.getElementById('reportLineChart');
  if (lineCanvas && !reportChartInstances.line) {
    reportChartInstances.line = new Chart(lineCanvas, {
      type: 'line',
      data: {
        labels: monthData.labels,
        datasets: [
          { label: 'Income',  data: monthData.incomes,  borderColor: CHART_COLORS.income,  backgroundColor: CHART_COLORS.incomeAlpha,  borderWidth: 2.5, pointRadius: 4, tension: 0.4, fill: true, pointBackgroundColor: CHART_COLORS.income },
          { label: 'Expense', data: monthData.expenses, borderColor: CHART_COLORS.expense, backgroundColor: CHART_COLORS.expenseAlpha, borderWidth: 2.5, pointRadius: 4, tension: 0.4, fill: true, pointBackgroundColor: CHART_COLORS.expense },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, grid: { color: '#f1f5f9' },
            ticks: { callback: v => v >= 1000 ? '₹' + (v/1000).toFixed(0) + 'k' : '₹' + v } },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    });
  }
}

// Initialise report charts if we're on the reports page
document.addEventListener('DOMContentLoaded', function () {
  setTimeout(initReportCharts, 50);
});