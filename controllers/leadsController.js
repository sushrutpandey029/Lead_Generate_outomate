import { Lead, AuditReport } from '../models/index.js';
import { addManualLead, scrapeLeads } from '../services/scraper/leadScraper.js';
import { runFullAudit } from '../services/audit/auditOrchestrator.js';
import { sendAuditEmail } from '../services/emailService.js';

// GET /leads
export const index = async (req, res) => {
  try {
    const { status, industry, area, page = 1 } = req.query;
    const limit  = 20;
    const offset = (page - 1) * limit;
    const where  = {};

    if (status)   where.status   = status;
    if (industry) where.industry = industry;
    if (area)     where.area     = area;

    const { rows: leads, count } = await Lead.findAndCountAll({
      where,
      include: [{ model: AuditReport, as: 'audit', attributes: ['overallScore', 'auditStatus', 'seoScore', 'performanceScore'] }],
      order:   [['createdAt', 'DESC']],
      limit,
      offset
    });

    res.render('leads/index', {
      title:      'All Leads',
      leads:      leads.map(l => l.toJSON()),
      pagination: { page: +page, total: Math.ceil(count / limit), count },
      filters:    { status, industry, area },
      flash:      { success: req.flash('success'), error: req.flash('error') }
    });
  } catch (err) {
    console.error(err);
    res.render('error', { message: err.message });
  }
};

// GET /leads/new
export const newForm = (req, res) => {
  res.render('leads/new', {
    title: 'Add Lead Manually',
    flash: { success: req.flash('success'), error: req.flash('error') }
  });
};

// POST /leads
export const create = async (req, res) => {
  try {
    const lead = await addManualLead(req.body);
    req.flash('success', `Lead "${lead.companyName}" added successfully`);
    res.redirect(`/leads/${lead.id}`);
  } catch (err) {
    req.flash('error', err.message);
    res.redirect('/leads/new');
  }
};

// GET /leads/:id
export const show = async (req, res) => {
  try {
    const lead = await Lead.findByPk(req.params.id, {
      include: [{ model: AuditReport, as: 'audit' }]
    });
    if (!lead) return res.render('error', { message: 'Lead not found' });

    res.render('leads/show', {
      title: lead.companyName,
      lead:  lead.toJSON(),
      flash: { success: req.flash('success'), error: req.flash('error') }
    });
  } catch (err) {
    res.render('error', { message: err.message });
  }
};

// GET /leads/:id/edit
export const editForm = async (req, res) => {
  const lead = await Lead.findByPk(req.params.id);
  if (!lead) return res.render('error', { message: 'Not found' });
  res.render('leads/edit', { title: 'Edit Lead', lead: lead.toJSON() });
};

// PUT /leads/:id
export const update = async (req, res) => {
  try {
    const lead = await Lead.findByPk(req.params.id);
    if (!lead) return res.render('error', { message: 'Not found' });
    await lead.update(req.body);
    req.flash('success', 'Lead updated');
    res.redirect(`/leads/${lead.id}`);
  } catch (err) {
    req.flash('error', err.message);
    res.redirect(`/leads/${req.params.id}/edit`);
  }
};

// DELETE /leads/:id
export const destroy = async (req, res) => {
  try {
    const lead = await Lead.findByPk(req.params.id);
    if (lead) await lead.destroy();
    req.flash('success', 'Lead deleted');
    res.redirect('/leads');
  } catch (err) {
    req.flash('error', err.message);
    res.redirect('/leads');
  }
};

// POST /leads/:id/audit  — trigger audit for single lead
export const triggerAudit = async (req, res) => {
  try {
    const lead = await Lead.findByPk(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Not found' });

    // Run async (don't await — return 202 immediately)
    runFullAudit(lead.id)
      .then(() => console.log(`✅ Audit done: ${lead.companyUrl}`))
      .catch(e  => console.error(`❌ Audit error: ${e.message}`));

    req.flash('success', `Audit started for ${lead.companyUrl}`);
    res.redirect(`/leads/${lead.id}`);
  } catch (err) {
    req.flash('error', err.message);
    res.redirect(`/leads/${req.params.id}`);
  }
};

// POST /leads/:id/email  — send audit email
export const sendEmail = async (req, res) => {
  try {
    const lead = await Lead.findByPk(req.params.id, {
      include: [{ model: AuditReport, as: 'audit' }]
    });
    if (!lead || !lead.audit) {
      req.flash('error', 'Run an audit first before sending email');
      return res.redirect(`/leads/${req.params.id}`);
    }
    await sendAuditEmail(lead, lead.audit);
    req.flash('success', `Email sent to ${lead.email}`);
    res.redirect(`/leads/${req.params.id}`);
  } catch (err) {
    req.flash('error', err.message);
    res.redirect(`/leads/${req.params.id}`);
  }
};

// POST /leads/scrape  — trigger bulk scrape job
export const bulkScrape = async (req, res) => {
  try {
    const { industry, area, companySize } = req.body;
    // Fire and forget
    scrapeLeads({ industry, area, companySize })
      .then(leads => console.log(`Scraped ${leads.length} leads`))
      .catch(e    => console.error('Scrape error:', e.message));

    req.flash('success', `Scraping started for "${industry}" in "${area}". Check back in a few minutes.`);
    res.redirect('/leads');
  } catch (err) {
    req.flash('error', err.message);
    res.redirect('/leads');
  }
};
