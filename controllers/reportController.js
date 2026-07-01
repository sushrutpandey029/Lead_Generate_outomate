import { Lead, AuditReport } from '../models/index.js';

// GET /report/:token  — public report page (no login needed)
export const show = async (req, res) => {
  try {
    const lead = await Lead.findOne({
      where:   { trackingToken: req.params.token },
      include: [{ model: AuditReport, as: 'audit' }]
    });

    if (!lead) return res.render('error', { message: 'Report not found or link has expired.' });

    // Track click
    if (!lead.emailClickedAt) {
      await lead.update({ emailClickedAt: new Date(), status: 'clicked' });
    }

    res.render('reports/show', {
      title:  `Free Site Audit – ${lead.companyName}`,
      layout: 'report',   // separate minimal layout
      lead:   lead.toJSON(),
      audit:  lead.audit ? lead.audit.toJSON() : null
    });
  } catch (err) {
    res.render('error', { message: err.message });
  }
};

// GET /audit/:id  — internal detailed audit view (dashboard)
export const detail = async (req, res) => {
  try {
    const audit = await AuditReport.findByPk(req.params.id, {
      include: [{ model: Lead, as: 'lead' }]
    });
    if (!audit) return res.render('error', { message: 'Audit not found' });

    res.render('audit/detail', {
      title: `Audit – ${audit.lead.companyName}`,
      audit: audit.toJSON(),
      lead:  audit.lead.toJSON()
    });
  } catch (err) {
    res.render('error', { message: err.message });
  }
};
