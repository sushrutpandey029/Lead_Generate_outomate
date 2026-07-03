/**
 * Contact Extractor Service
 * 
 * Flow:
 *   1. Google Search → top company website URL
 *   2. Scrape website → emails, phones, LinkedIn URL
 *   3. LinkedIn company page → decision maker names/titles
 * 
 * Uses: axios + cheerio (free, no API key)
 * For Google: Google Custom Search API (optional) OR public search scrape
 */

import axios from 'axios';
import { load } from 'cheerio';

const UA_LIST = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 13_1) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/121.0'
];
const randomUA = () => UA_LIST[Math.floor(Math.random() * UA_LIST.length)];
const sleep    = ms => new Promise(r => setTimeout(r, ms));

// ── 1. Google Search → get company website URL ───────────────────────
export const searchCompanyUrl = async (companyName, city = '') => {
  const query = encodeURIComponent(`${companyName} ${city} official website`);

  // Try Google Custom Search API first (if key configured)
  if (process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_ID) {
    try {
      const { data } = await axios.get(
        `https://www.googleapis.com/customsearch/v1?key=${process.env.GOOGLE_CSE_KEY}&cx=${process.env.GOOGLE_CSE_ID}&q=${query}&num=3`,
        { timeout: 10000 }
      );
      const items = data.items || [];
      for (const item of items) {
        const link = item.link || '';
        if (link && !link.includes('justdial') && !link.includes('indiamart') && !link.includes('linkedin')) {
          return new URL(link).origin;
        }
      }
    } catch (_) {}
  }

  // Fallback: DuckDuckGo HTML (no API key needed)
  try {
    const { data } = await axios.get(
      `https://html.duckduckgo.com/html/?q=${query}`,
      {
        timeout: 12000,
        headers: {
          'User-Agent': randomUA(),
          'Accept-Language': 'en-IN,en;q=0.9'
        }
      }
    );
    const $ = load(data);
    const blacklist = ['justdial', 'indiamart', 'linkedin', 'facebook', 'instagram', 'twitter', 'wikipedia', 'youtube'];
    let found = null;
    $('.result__url, .result__a').each((_, el) => {
      if (found) return;
      let href = $(el).attr('href') || $(el).text().trim();
      if (!href.startsWith('http')) href = 'https://' + href;
      try {
        const u = new URL(href);
        if (!blacklist.some(b => u.hostname.includes(b))) {
          found = u.origin;
        }
      } catch (_) {}
    });
    if (found) return found;
  } catch (_) {}

  return null;
};

// ── 2. Extract contacts from website ────────────────────────────────
export const extractContactsFromWebsite = async (websiteUrl) => {
  const result = {
    emails:      [],
    phones:      [],
    linkedinUrl: null,
    address:     null,
    socialLinks: {}
  };

  const pagesToCheck = [
    websiteUrl,
    `${websiteUrl}/contact`,
    `${websiteUrl}/contact-us`,
    `${websiteUrl}/about`,
    `${websiteUrl}/about-us`
  ];

  for (const pageUrl of pagesToCheck) {
    try {
      const { data: html } = await axios.get(pageUrl, {
        timeout: 10000,
        headers: { 'User-Agent': randomUA() }
      });
      const $ = load(html);
      const text = $('body').text();

      // Extract emails
      const emailMatches = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g) || [];
      const validEmails = emailMatches.filter(e => {
        const lower = e.toLowerCase();
        return !lower.includes('example') &&
               !lower.includes('test@') &&
               !lower.includes('noreply') &&
               !lower.includes('sentry') &&
               !lower.includes('.png') &&
               !lower.includes('.jpg');
      });
      result.emails.push(...validEmails);

      // Extract Indian phone numbers
      const phoneMatches = text.match(/(?:\+91[\s\-]?)?[6-9]\d{9}/g) || [];
      result.phones.push(...phoneMatches.map(p => p.replace(/[\s\-]/g, '')));

      // LinkedIn URL
      if (!result.linkedinUrl) {
        $('a[href*="linkedin.com"]').each((_, el) => {
          const href = $(el).attr('href') || '';
          if (href.includes('linkedin.com/company') || href.includes('linkedin.com/in')) {
            result.linkedinUrl = href.split('?')[0];
          }
        });
      }

      // Social links
      $('a[href*="facebook.com"], a[href*="twitter.com"], a[href*="instagram.com"]').each((_, el) => {
        const href = $(el).attr('href') || '';
        if (href.includes('facebook.com')) result.socialLinks.facebook = href;
        if (href.includes('twitter.com'))  result.socialLinks.twitter  = href;
        if (href.includes('instagram.com'))result.socialLinks.instagram = href;
      });

      await sleep(1000);
    } catch (_) {
      // Page might not exist, continue
    }
  }

  // Deduplicate
  result.emails = [...new Set(result.emails)].slice(0, 5);
  result.phones = [...new Set(result.phones)].slice(0, 3);

  return result;
};

// ── 3. LinkedIn company page → decision makers ───────────────────────
// NOTE: LinkedIn blocks direct scraping. We use public Google search
// to find decision makers ("CEO of CompanyName" style queries).
export const findDecisionMakers = async (companyName, linkedinUrl) => {
  const result = {
    decisionMaker: null,
    decisionTitle: null,
    linkedinProfiles: []
  };

  try {
    const titlePriority = ['CEO', 'Founder', 'Co-Founder', 'MD', 'Director', 'CTO', 'CMO'];
    const query = encodeURIComponent(`"${companyName}" ${titlePriority.slice(0, 3).join(' OR ')} site:linkedin.com`);

    const { data } = await axios.get(
      `https://html.duckduckgo.com/html/?q=${query}`,
      {
        timeout: 10000,
        headers: { 'User-Agent': randomUA() }
      }
    );

    const $ = load(data);
    $('.result').each((_, el) => {
      const title = $(el).find('.result__title').text().trim();
      const snippet = $(el).find('.result__snippet').text().trim();
      const href = $(el).find('.result__a').attr('href') || '';

      if (href.includes('linkedin.com/in')) {
        // Extract name and title from search snippet
        for (const t of titlePriority) {
          if (snippet.toUpperCase().includes(t) || title.toUpperCase().includes(t)) {
            const nameParts = title.split(' - ')[0].split(' | ')[0].trim();
            if (!result.decisionMaker && nameParts.length > 2 && nameParts.length < 50) {
              result.decisionMaker = nameParts;
              result.decisionTitle = t;
              result.linkedinProfiles.push({ name: nameParts, title: t, url: href });
            }
            break;
          }
        }
      }
    });
  } catch (_) {}

  return result;
};

// ── Main Entry: Full contact discovery for a company ─────────────────
export const discoverContacts = async (companyName, city = '', existingUrl = null) => {
  try {
    // Step 1: Get website URL
    let websiteUrl = existingUrl;
    if (!websiteUrl) {
      console.log(`🔍 Searching for: ${companyName} ${city}`);
      websiteUrl = await searchCompanyUrl(companyName, city);
    }

    if (!websiteUrl) {
      return { error: 'Website URL not found', companyUrl: null };
    }

    console.log(`🌐 Found website: ${websiteUrl}`);

    // Step 2: Extract contacts from website
    const contacts = await extractContactsFromWebsite(websiteUrl);

    // Step 3: Find decision makers
    await sleep(2000);
    const dm = await findDecisionMakers(companyName, contacts.linkedinUrl);

    return {
      companyUrl:    websiteUrl,
      email:         contacts.emails[0] || null,
      allEmails:     contacts.emails,
      phone:         contacts.phones[0] || null,
      allPhones:     contacts.phones,
      linkedinUrl:   contacts.linkedinUrl,
      socialLinks:   contacts.socialLinks,
      decisionMaker: dm.decisionMaker,
      decisionTitle: dm.decisionTitle,
      linkedinProfiles: dm.linkedinProfiles
    };
  } catch (err) {
    console.error('Contact discovery error:', err.message);
    return { error: err.message };
  }
};
