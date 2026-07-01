export const hbsHelpers = {
  // Score badge class
  scoreBadgeClass(score) {
    if (score == null) return 'score-mid';
    if (score >= 80) return 'score-good';
    if (score >= 50) return 'score-mid';
    return 'score-bad';
  },

  // Score color for CSS
  scoreColor(score) {
    if (score == null) return '#f59e0b';
    if (score >= 80) return '#10b981';
    if (score >= 50) return '#f59e0b';
    return '#ef4444';
  },

  // Truncate URL
  truncateUrl(url) {
    if (!url) return '';
    return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40);
  },

  // Comparison helpers
  gte(a, b) { return a >= b; },
  lt(a, b)  { return a < b; },
  gt(a, b)  { return a > b; },
  lte(a, b) { return a <= b; },
  eq(a, b)  { return a === b; },
  and(a, b) { return a && b; },

  // ifEqual block helper
  ifEqual(a, b, options) {
    return a === b ? options.fn(this) : options.inverse(this);
  },

  // Increment / Decrement for pagination
  inc(n) { return n + 1; },
  dec(n) { return n - 1; },

  // JSON stringify
  json(obj) { return JSON.stringify(obj); },

  // Date format
  formatDate(date) {
    if (!date) return '—';
    return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  // Capitalize
  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
};
