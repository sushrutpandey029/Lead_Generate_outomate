/**
 * Layer 1 – SEO Audit
 * Uses: axios + cheerio (free, no API key needed)
 * Optional: Google PageSpeed Insights API (free quota)
 */
import axios from 'axios';
import { load } from 'cheerio';

export const runSeoAudit = async (url) => {
  const result = {
    seoScore:         100,
    missingMetaTitle: false,
    missingMetaDesc:  false,
    missingH1:        false,
    missingAltTags:   0,
    sitemapPresent:   false,
    schemaPresent:    false,
    seoIssues:        []
  };

  try {
    const { data: html } = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': _randomUA() }
    });
    const $ = load(html);

    // Meta title
    const title = $('title').text().trim();
    if (!title) {
      result.missingMetaTitle = true;
      result.seoIssues.push('Missing <title> tag');
      result.seoScore -= 20;
    }

    // Meta description
    const metaDesc = $('meta[name="description"]').attr('content');
    if (!metaDesc) {
      result.missingMetaDesc = true;
      result.seoIssues.push('Missing meta description');
      result.seoScore -= 15;
    }

    // H1
    const h1Count = $('h1').length;
    if (h1Count === 0) {
      result.missingH1 = true;
      result.seoIssues.push('No <h1> tag found');
      result.seoScore -= 15;
    } else if (h1Count > 1) {
      result.seoIssues.push(`Multiple <h1> tags found (${h1Count})`);
      result.seoScore -= 5;
    }

    // Image alt tags
    let missingAlt = 0;
    $('img').each((_, el) => { if (!$(el).attr('alt')) missingAlt++; });
    result.missingAltTags = missingAlt;
    if (missingAlt > 0) {
      result.seoIssues.push(`${missingAlt} image(s) missing alt text`);
      result.seoScore -= Math.min(missingAlt * 2, 20);
    }

    // Schema markup
    if ($('script[type="application/ld+json"]').length > 0) {
      result.schemaPresent = true;
    } else {
      result.seoIssues.push('No structured data / JSON-LD schema found');
      result.seoScore -= 10;
    }

    // Sitemap check
    try {
      const base = new URL(url).origin;
      const sitemapRes = await axios.get(`${base}/sitemap.xml`, { timeout: 5000 });
      if (sitemapRes.status === 200) result.sitemapPresent = true;
    } catch (_) {
      result.seoIssues.push('sitemap.xml not found');
      result.seoScore -= 5;
    }

    result.seoScore = Math.max(0, result.seoScore);
  } catch (err) {
    result.seoIssues.push(`Crawl failed: ${err.message}`);
    result.seoScore = 0;
  }

  return result;
};

// ── helpers ─────────────────────────────────────────────────────────
const UA_LIST = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/121.0'
];
const _randomUA = () => { return UA_LIST[Math.floor(Math.random() * UA_LIST.length)]; };
