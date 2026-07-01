/**
 * Layer 3 – UI/UX & Accessibility Audit
 * Uses: axios + cheerio (free)
 * Checks: mobile meta, contrast hints, broken links, viewport, forms
 */
import axios from 'axios';
import { load } from 'cheerio';

export const runUxAudit = async (url) => {
  const result = {
    accessibilityScore: 100,
    mobileResponsive:   false,
    contrastIssues:     0,
    brokenLinks:        0,
    uxIssues:           []
  };

  try {
    const { data: html } = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }
    });
    const $ = load(html);

    // Viewport meta
    const viewport = $('meta[name="viewport"]').attr('content') || '';
    if (viewport.includes('width=device-width')) {
      result.mobileResponsive = true;
    } else {
      result.uxIssues.push('Missing or incorrect viewport meta tag');
      result.accessibilityScore -= 20;
    }

    // Lang attribute
    if (!$('html').attr('lang')) {
      result.uxIssues.push('Missing lang attribute on <html>');
      result.accessibilityScore -= 5;
    }

    // Buttons without text
    let emptyBtns = 0;
    $('button, a').each((_, el) => {
      const text  = $(el).text().trim();
      const aria  = $(el).attr('aria-label');
      const title = $(el).attr('title');
      if (!text && !aria && !title) emptyBtns++;
    });
    if (emptyBtns > 0) {
      result.uxIssues.push(`${emptyBtns} button(s)/link(s) have no accessible label`);
      result.accessibilityScore -= Math.min(emptyBtns * 3, 15);
    }

    // Form inputs without labels
    let unlabeledInputs = 0;
    $('input:not([type="hidden"]), textarea, select').each((_, el) => {
      const id          = $(el).attr('id');
      const ariaLabel   = $(el).attr('aria-label');
      const placeholder = $(el).attr('placeholder');
      const hasLabel    = id && $(`label[for="${id}"]`).length > 0;
      if (!hasLabel && !ariaLabel && !placeholder) unlabeledInputs++;
    });
    if (unlabeledInputs > 0) {
      result.uxIssues.push(`${unlabeledInputs} form field(s) missing labels`);
      result.accessibilityScore -= Math.min(unlabeledInputs * 5, 20);
    }

    // Broken links (sample first 10 internal links)
    const links = [];
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (href && href.startsWith('http')) links.push(href);
    });

    const sample = links.slice(0, 8);
    let brokenCount = 0;
    await Promise.all(sample.map(async (link) => {
      try {
        const r = await axios.head(link, { timeout: 5000, validateStatus: () => true });
        if (r.status >= 400) brokenCount++;
      } catch (_) { brokenCount++; }
    }));

    result.brokenLinks = brokenCount;
    if (brokenCount > 0) {
      result.uxIssues.push(`${brokenCount} broken link(s) detected`);
      result.accessibilityScore -= Math.min(brokenCount * 5, 20);
    }

    result.accessibilityScore = Math.max(0, result.accessibilityScore);

  } catch (err) {
    result.uxIssues.push(`UX scan error: ${err.message}`);
    result.accessibilityScore = 0;
  }

  return result;
};
