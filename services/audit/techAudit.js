/**
 * Layer 4 – Tech Stack Audit
 * Uses: axios + header/HTML fingerprinting (free, no API)
 * Detects: CMS, framework, analytics, server tech
 */
import axios from 'axios';
import { load } from 'cheerio';

// Fingerprint patterns
const FINGERPRINTS = {
  cms: [
    { name: 'WordPress',  pattern: /wp-content|wp-includes|wordpress/i },
    { name: 'Shopify',    pattern: /cdn\.shopify\.com|Shopify\.theme/i },
    { name: 'Wix',        pattern: /wix\.com|_wix_/i },
    { name: 'Squarespace',pattern: /squarespace\.com|static\.squarespace/i },
    { name: 'Webflow',    pattern: /webflow\.com|\.webflow\./i },
    { name: 'Joomla',     pattern: /\/components\/com_|joomla/i },
    { name: 'Drupal',     pattern: /drupal\.js|Drupal\.settings/i },
    { name: 'Magento',    pattern: /Mage\.Cookies|mage\/cookies/i },
  ],
  framework: [
    { name: 'Next.js',    pattern: /__NEXT_DATA__|_next\/static/i },
    { name: 'Nuxt.js',    pattern: /__NUXT__|_nuxt\//i },
    { name: 'React',      pattern: /react\.development|__react/i },
    { name: 'Vue.js',     pattern: /vue\.runtime|__vue__/i },
    { name: 'Angular',    pattern: /ng-version|angular\.min/i },
    { name: 'Laravel',    pattern: /laravel_session|Laravel/i },
    { name: 'Django',     pattern: /csrfmiddlewaretoken|django/i },
  ],
  analytics: [
    { name: 'Google Analytics 4', pattern: /gtag\(|G-[A-Z0-9]+/i },
    { name: 'Universal Analytics', pattern: /ga\.js|analytics\.js|UA-\d/i },
    { name: 'Facebook Pixel',     pattern: /fbq\(|connect\.facebook\.net/i },
    { name: 'Hotjar',             pattern: /hotjar\.com|hjid/i },
    { name: 'Clarity',            pattern: /clarity\.ms/i },
  ],
  server: [
    { name: 'Nginx',    header: 'server', pattern: /nginx/i },
    { name: 'Apache',   header: 'server', pattern: /apache/i },
    { name: 'Cloudflare', header: 'cf-ray', pattern: /./ },
    { name: 'Vercel',   header: 'x-vercel-id', pattern: /./ },
    { name: 'AWS',      header: 'x-amz-request-id', pattern: /./ },
  ]
};

export const runTechAudit = async (url) => {
  const result = {
    cms:               null,
    framework:         null,
    server:            null,
    analytics:         null,
    outdatedLibraries: [],
    techIssues:        []
  };

  try {
    const resp = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TechAuditBot/1.0)' }
    });
    const html    = resp.data;
    const headers = resp.headers;
    const $       = load(html);

    const fullText = html + JSON.stringify(headers);

    // CMS
    for (const fp of FINGERPRINTS.cms) {
      if (fp.pattern.test(fullText)) { result.cms = fp.name; break; }
    }

    // Framework
    for (const fp of FINGERPRINTS.framework) {
      if (fp.pattern.test(fullText)) { result.framework = fp.name; break; }
    }

    // Analytics
    const foundAnalytics = [];
    for (const fp of FINGERPRINTS.analytics) {
      if (fp.pattern.test(fullText)) foundAnalytics.push(fp.name);
    }
    result.analytics = foundAnalytics.join(', ') || null;

    // Server
    for (const fp of FINGERPRINTS.server) {
      const val = headers[fp.header] || '';
      if (fp.pattern.test(val)) { result.server = fp.name; break; }
    }

    // Outdated library check (jQuery versions)
    const jqMatch = html.match(/jquery[.-](\d+\.\d+\.\d+)/i);
    if (jqMatch) {
      const [major, minor] = jqMatch[1].split('.').map(Number);
      if (major < 3 || (major === 3 && minor < 6)) {
        result.outdatedLibraries.push(`jQuery ${jqMatch[1]} (outdated)`);
        result.techIssues.push(`Old jQuery version detected: ${jqMatch[1]}`);
      }
    }

    // WordPress version leak
    const wpMatch = html.match(/wp-content.*?ver=(\d+\.\d+\.?\d*)/i);
    if (wpMatch) {
      result.techIssues.push(`WordPress version exposed in source: ${wpMatch[1]}`);
    }

    // No analytics found
    if (!result.analytics) {
      result.techIssues.push('No analytics tracking detected');
    }

  } catch (err) {
    result.techIssues.push(`Tech scan error: ${err.message}`);
  }

  return result;
};
