/**
 * Layer 2 – Speed & Performance Audit
 * Uses: Google PageSpeed Insights API (FREE, just needs API key)
 * https://developers.google.com/speed/docs/insights/v5/get-started
 */
import axios from 'axios';

export const runSpeedAudit = async (url) => {
  const result = {
    performanceScore: null,
    lcp:  null,
    cls:  null,
    inp:  null,
    fcp:  null,
    ttfb: null,
    speedIssues: []
  };

  const apiKey = process.env.PAGESPEED_API_KEY;
  if (!apiKey) {
    result.speedIssues.push('PAGESPEED_API_KEY not set in .env');
    return result;
  }

  try {
    const endpoint = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed`;
    const { data } = await axios.get(endpoint, {
      params: { url, key: apiKey, strategy: 'mobile' },
      timeout: 60000
    });

    const cats  = data.lighthouseResult?.categories;
    const audit = data.lighthouseResult?.audits;

    result.performanceScore = Math.round((cats?.performance?.score || 0) * 100);

    // Core Web Vitals
    result.lcp  = _ms(audit?.['largest-contentful-paint']?.numericValue);
    result.fcp  = _ms(audit?.['first-contentful-paint']?.numericValue);
    result.cls  = audit?.['cumulative-layout-shift']?.numericValue ?? null;
    result.inp  = _ms(audit?.['interaction-to-next-paint']?.numericValue);
    result.ttfb = _ms(audit?.['server-response-time']?.numericValue);

    // Identify failed audits as issues
    const checks = [
      'render-blocking-resources',
      'unused-javascript',
      'unused-css-rules',
      'uses-optimized-images',
      'uses-text-compression',
      'uses-responsive-images'
    ];
    checks.forEach(key => {
      const a = audit?.[key];
      if (a && a.score !== null && a.score < 0.9) {
        result.speedIssues.push(a.title);
      }
    });

    if (result.performanceScore < 50)  result.speedIssues.unshift('⚠️ Critical performance score below 50');
    else if (result.performanceScore < 80) result.speedIssues.unshift('⚠️ Performance score needs improvement');

  } catch (err) {
    result.speedIssues.push(`PageSpeed API error: ${err.message}`);
  }

  return result;
};

const _ms = (val) => {
  if (val == null) return null;
  return parseFloat((val / 1000).toFixed(2));   // convert ms → seconds
};
