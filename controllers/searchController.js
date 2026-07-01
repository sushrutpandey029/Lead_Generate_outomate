/**
 * Search Controller
 * Google Search → Extract Contacts → Save Lead → Run Audit → Email
 */
import { discoverContacts } from '../services/scraper/contactExtractor.js';
import { runFullAudit } from '../services/audit/auditOrchestrator.js';
import { sendAuditEmail } from '../services/emailService.js';
import { Lead, AuditReport } from '../models/index.js';
import { v4 as uuidv4 } from 'uuid';

// GET /search  — Search form page
export const searchForm = (req, res) => {
  res.render('search/index', {
    title: 'Search & Discover Leads',
    flash: { success: req.flash('success'), error: req.flash('error') }
  });
};

// POST /search  — Run discovery
export const runSearch = async (req, res) => {
  const { companyName, city, industry, autoAudit, autoEmail } = req.body;

  if (!companyName) {
    req.flash('error', 'Company name is required');
    return res.redirect('/search');
  }

  try {
    // Discover contacts
    const discovered = await discoverContacts(companyName, city || '');

    if (discovered.error || !discovered.companyUrl) {
      req.flash('error', `Could not find website for "${companyName}". ${discovered.error || ''}`);
      return res.redirect('/search');
    }

    // Check duplicate
    let lead = await Lead.findOne({ where: { companyUrl: discovered.companyUrl } });

    if (!lead) {
      lead = await Lead.create({
        companyName:   companyName,
        companyUrl:    discovered.companyUrl,
        email:         discovered.email,
        phone:         discovered.phone,
        linkedinUrl:   discovered.linkedinUrl,
        decisionMaker: discovered.decisionMaker,
        decisionTitle: discovered.decisionTitle,
        industry:      industry || null,
        area:          city || null,
        trackingToken: uuidv4().replace(/-/g, '').slice(0, 32),
        status:        'scraped'
      });
    } else {
      // Update missing fields
      const updates = {};
      if (!lead.email        && discovered.email)         updates.email         = discovered.email;
      if (!lead.phone        && discovered.phone)         updates.phone         = discovered.phone;
      if (!lead.linkedinUrl  && discovered.linkedinUrl)   updates.linkedinUrl   = discovered.linkedinUrl;
      if (!lead.decisionMaker && discovered.decisionMaker) updates.decisionMaker = discovered.decisionMaker;
      if (!lead.decisionTitle && discovered.decisionTitle) updates.decisionTitle = discovered.decisionTitle;
      if (Object.keys(updates).length) await lead.update(updates);

      req.flash('success', `Lead already exists — updated with latest contact info.`);
    }

    // Auto-audit if requested
    if (autoAudit === 'on') {
      runFullAudit(lead.id)
        .then(async (audit) => {
          // Auto-email after audit if requested
          if (autoEmail === 'on' && lead.email) {
            try {
              await lead.reload();
              await sendAuditEmail(lead, audit);
            } catch (e) {
              console.error('Auto-email failed:', e.message);
            }
          }
        })
        .catch(e => console.error('Auto-audit failed:', e.message));

      req.flash('success', `✅ Lead saved! Audit started for ${discovered.companyUrl}`);
    } else {
      req.flash('success', `✅ Lead saved: ${companyName} → ${discovered.companyUrl}`);
    }

    res.redirect(`/leads/${lead.id}`);

  } catch (err) {
    console.error('Search error:', err);
    req.flash('error', err.message);
    res.redirect('/search');
  }
};

// POST /search/bulk  — Bulk search (list of companies)
export const bulkSearch = async (req, res) => {
  const { companies, city, industry, autoAudit } = req.body;

  if (!companies) {
    req.flash('error', 'Please enter at least one company name');
    return res.redirect('/search');
  }

  const list = companies.split('\n').map(s => s.trim()).filter(Boolean);

  if (list.length > 20) {
    req.flash('error', 'Max 20 companies at a time for bulk search');
    return res.redirect('/search');
  }

  // Fire and forget
  (async () => {
    for (const name of list) {
      try {
        const discovered = await discoverContacts(name, city || '');
        if (discovered.companyUrl) {
          const exists = await Lead.findOne({ where: { companyUrl: discovered.companyUrl } });
          if (!exists) {
            const lead = await Lead.create({
              companyName:   name,
              companyUrl:    discovered.companyUrl,
              email:         discovered.email,
              phone:         discovered.phone,
              linkedinUrl:   discovered.linkedinUrl,
              decisionMaker: discovered.decisionMaker,
              decisionTitle: discovered.decisionTitle,
              industry:      industry || null,
              area:          city || null,
              trackingToken: uuidv4().replace(/-/g, '').slice(0, 32),
              status:        'scraped'
            });
            if (autoAudit === 'on') {
              await runFullAudit(lead.id).catch(e => console.error(e.message));
            }
          }
        }
        // Delay between searches
        await new Promise(r => setTimeout(r, 3000 + Math.random() * 2000));
      } catch (e) {
        console.error(`Bulk search error for ${name}:`, e.message);
      }
    }
    console.log(`✅ Bulk search complete for ${list.length} companies`);
  })();

  req.flash('success', `🔍 Bulk search started for ${list.length} companies. Check back in a few minutes.`);
  res.redirect('/leads');
};
