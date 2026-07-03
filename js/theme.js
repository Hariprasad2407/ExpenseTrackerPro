/* ============================================================
   THEME.JS — Dark Mode Manager for ExpenseTracker Pro

   Responsibilities:
   1. Detect system colour preference on first visit
   2. Read saved preference from localStorage
   3. Apply the correct theme on every page load
   4. Toggle between themes when the button is clicked
   5. Persist the user's choice to localStorage
   6. Update Chart.js colours when theme changes
   7. Wire up the mobile sidebar hamburger toggle
   ============================================================ */


/* ============================================================
   SECTION 1: CONSTANTS
   ============================================================ */

const THEME_KEY        = 'expensetracker_theme';   // localStorage key
const DARK_CLASS       = 'dark';                   // Class added to <html>
const THEME_DARK       = 'dark';
const THEME_LIGHT      = 'light';


/* ============================================================
   SECTION 2: CORE THEME FUNCTIONS
   ============================================================ */

/**
 * Returns the saved theme from localStorage.
 * If nothing saved yet, checks the OS/browser preference.
 * Falls back to light if neither is set.
 */
function getSavedTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved;  // User has made an explicit choice before

  // Check OS-level dark mode preference
  // window.matchMedia returns a MediaQueryList object
  // .matches is true if the media query applies right now
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? THEME_DARK : THEME_LIGHT;
}


/**
 * Applies a theme by toggling the 'dark' class on <html>.
 * All CSS variables defined in html.dark {} then take effect.
 */
function applyTheme(theme) {
  const html = document.documentElement; // The <html> element

  if (theme === THEME_DARK) {
    html.classList.add(DARK_CLASS);
  } else {
    html.classList.remove(DARK_CLASS);
  }
}


/**
 * Saves the user's theme choice to localStorage.
 */
function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}


/**
 * Returns 'dark' or 'light' based on current <html> class.
 */
function getCurrentTheme() {
  return document.documentElement.classList.contains(DARK_CLASS)
    ? THEME_DARK
    : THEME_LIGHT;
}


/* ============================================================
   SECTION 3: TOGGLE BUTTON UPDATE
   
   Updates every theme toggle button on the page to reflect
   the current theme. We use querySelectorAll because the
   same toggle might appear in the header on multiple pages.
   ============================================================ */

function updateToggleButtons(theme) {
  const isDark = theme === THEME_DARK;

  // Update all toggle buttons found on the page
  document.querySelectorAll('.theme-toggle-btn').forEach(function (btn) {
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.setAttribute('title',      isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.innerHTML = isDark ? '☀️' : '🌙';
  });

  // Update text labels if present
  document.querySelectorAll('.theme-label').forEach(function (el) {
    el.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  });
}


/* ============================================================
   SECTION 4: CHART.JS THEME UPDATE
   
   Chart.js renders onto a <canvas> element — CSS variables
   don't automatically apply to canvas drawings.
   We need to tell Chart.js to use different colours when
   the theme changes.
   ============================================================ */

function updateChartTheme(theme) {
  const isDark = theme === THEME_DARK;

  // Update Chart.js global defaults
  // These affect all charts rendered after this point
  if (typeof Chart === 'undefined') return; // Chart.js not loaded on this page

  Chart.defaults.color        = isDark ? '#94a3b8' : '#64748b';
  Chart.defaults.borderColor  = isDark ? '#334155' : '#e2e8f0';
  Chart.defaults.backgroundColor = isDark ? '#1e293b' : '#ffffff';

  // Update all existing chart instances so they repaint immediately
  // Chart.instances is an object keyed by canvas ID
  Object.values(Chart.instances).forEach(function (chart) {
    // Update each scale's grid colour
    if (chart.options.scales) {
      Object.values(chart.options.scales).forEach(function (scale) {
        if (scale.grid) {
          scale.grid.color = isDark ? '#334155' : '#f1f5f9';
        }
        if (scale.ticks) {
          scale.ticks.color = isDark ? '#94a3b8' : '#64748b';
        }
      });
    }

    // Update legend label colour
    if (chart.options.plugins?.legend?.labels) {
      chart.options.plugins.legend.labels.color = isDark ? '#94a3b8' : '#64748b';
    }

    // Repaint the chart with new colours
    chart.update();
  });
}


/* ============================================================
   SECTION 5: THE TOGGLE ACTION
   
   Called when the user clicks the theme toggle button.
   Flips the current theme, saves it, updates everything.
   ============================================================ */

function toggleTheme() {
  const current = getCurrentTheme();
  const next    = current === THEME_DARK ? THEME_LIGHT : THEME_DARK;

  applyTheme(next);
  saveTheme(next);
  updateToggleButtons(next);
  updateChartTheme(next);
}


/* ============================================================
   SECTION 6: LISTEN FOR OS THEME CHANGES
   
   If the user changes their OS dark mode setting while
   the app is open, we respond automatically —
   but only if they haven't made an explicit choice yet.
   ============================================================ */

function watchSystemTheme() {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  mediaQuery.addEventListener('change', function (e) {
    // Only follow OS preference if user hasn't manually chosen
    const saved = localStorage.getItem(THEME_KEY);
    if (!saved) {
      const theme = e.matches ? THEME_DARK : THEME_LIGHT;
      applyTheme(theme);
      updateToggleButtons(theme);
      updateChartTheme(theme);
    }
  });
}


/* ============================================================
   SECTION 7: MOBILE SIDEBAR TOGGLE
   (This was the only thing in theme.js before this milestone)
   ============================================================ */

function initSidebarToggle() {
  const menuToggle = document.getElementById('menuToggle');
  const sidebar    = document.getElementById('sidebar');

  if (!menuToggle || !sidebar) return;

  menuToggle.addEventListener('click', function () {
    sidebar.classList.toggle('sidebar-open');
  });

  // Close sidebar when clicking outside it on mobile
  document.addEventListener('click', function (e) {
    if (
      sidebar.classList.contains('sidebar-open') &&
      !sidebar.contains(e.target) &&
      e.target !== menuToggle
    ) {
      sidebar.classList.remove('sidebar-open');
    }
  });
}


/* ============================================================
   SECTION 8: INITIALISE
   
   Runs as soon as this script loads — before DOMContentLoaded
   — so the correct theme is applied before the page renders.
   This prevents the "flash of wrong theme" (FOWT).
   ============================================================ */

// Apply theme IMMEDIATELY (before DOM is ready) to prevent flash
(function () {
  const theme = getSavedTheme();
  applyTheme(theme);
})();

// Wire up interactive elements after DOM is ready
document.addEventListener('DOMContentLoaded', function () {
  const theme = getCurrentTheme();

  // Update toggle button appearance
  updateToggleButtons(theme);

  // Wire up every toggle button on the page
  document.querySelectorAll('.theme-toggle-btn').forEach(function (btn) {
    btn.addEventListener('click', toggleTheme);
  });

  // Mobile sidebar
  initSidebarToggle();

  // Watch for OS preference changes
  watchSystemTheme();

  // Apply chart theme after a brief delay
  // (charts may not be initialised yet when theme.js runs)
  setTimeout(function () {
    updateChartTheme(theme);
  }, 100);
});