
import axios from 'axios';
// import cheerio from 'cheerio';
import { load } from 'cheerio';
import { v4 as uuidv4 } from 'uuid';
import { Lead } from '../../models/index.js';

const UA_LIST = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 13_1) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/121.0'
];

const randomUA    = () => UA_LIST[Math.floor(Math.random() * UA_LIST.length)];
const sleep       = (ms) => new Promise(r => setTimeout(r, ms));
const randomDelay = () => sleep(60000 + Math.random() * 60000); // 60-120s

/**
 * Main scrape entry point
 * @param {Object} filters - { industry, area, companySize, trafficLevel }
 * @returns {Array} - Array of saved Lead records
 */
export const scrapeLeads = async (filters = {}) => {
  const { industry = 'e-commerce', area = 'Mumbai', companySize = 'small' } = filters;
  const leads = [];

  try {
    console.log(`🔎 Scraping leads: ${industry} in ${area}`);

    // ── Source 1: Justdial (public listing) ──────────────────────────
    const jdLeads = await _scrapeJustdial(industry, area);
    leads.push(...jdLeads);

    // Wait between sources
    await sleep(5000 + Math.random() * 5000);

    // ── Source 2: IndiaMART (public pages) ───────────────────────────
    // const imLeads = await _scrapeIndiamart(industry, area);
    // leads.push(...imLeads);

    console.log(`✅ Found ${leads.length} raw leads`);

    // Save to DB (skip duplicates)
    const saved = [];
    for (const l of leads) {
      const exists = await Lead.findOne({ where: { companyUrl: l.companyUrl } });
      if (!exists) {
        const record = await Lead.create({
          ...l,
          companySize,
          trackingToken: uuidv4().replace(/-/g, '').slice(0, 32)
        });
        saved.push(record);
      }
      await randomDelay();  // 60-120s between scrapes
    }

    console.log(`💾 Saved ${saved.length} new leads to DB`);
    return saved;

  } catch (err) {
    console.error('Scrape error:', err.message);
    throw err;
  }
};

// ── Private scrapers ─────────────────────────────────────────────────

const _scrapeJustdial = async (industry, area) => {
  const results = [];
  const query   = encodeURIComponent(`${industry} in ${area}`);
  const url     = `https://www.justdial.com/${area}/${query}`;

  try {
    const { data } = await axios.get(url, {
      timeout: 20000,
      headers: {
        'User-Agent': randomUA(),
        'Accept-Language': 'en-IN,en;q=0.9',
        'Referer': 'https://www.google.com/'
      }
    });

    const $ = load(data);

    // Justdial listing cards
    $('.resultbox_info, .store-details, [class*="resultbox"]').each((_, el) => {
      const name = $(el).find('.resultbox_title_anchor, .jcn, h2 a').first().text().trim();
      const rawUrl = $(el).find('a[href*="http"]').first().attr('href') || '';
      const phone  = $(el).find('[class*="contact"], .callcontent').first().text().trim().replace(/\D/g, '').slice(0, 10);

      if (name && rawUrl && rawUrl.startsWith('http')) {
        try {
          const cleanUrl = new URL(rawUrl).origin;
          results.push({
            companyName: name,
            companyUrl:  cleanUrl,
            phone:       phone ? `+91${phone}` : null,
            industry,
            area,
            status:      'scraped'
          });
        } catch (_) {}
      }
    });

  } catch (err) {
    console.warn(`Justdial scrape warning: ${err.message}`);
  }

  return results;
};

/**
 * Manual lead addition (for leads added via dashboard UI)
 */
export const addManualLead = async (data) => {
  const exists = await Lead.findOne({ where: { companyUrl: data.companyUrl } });
  if (exists) throw new Error('This URL already exists in the system');

  return Lead.create({
    ...data,
    trackingToken: uuidv4().replace(/-/g, '').slice(0, 32),
    status: 'scraped'
  });
};
