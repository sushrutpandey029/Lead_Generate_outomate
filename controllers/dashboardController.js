import { Lead, AuditReport } from '../models/index.js';
import { Op, fn, col } from 'sequelize';

export const index = async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalLeads,
      audited,
      emailed,
      clicked,
      converted,
      todayLeads,
      pendingEmail,
      recentLeads,
      statusCounts
    ] = await Promise.all([
      Lead.count(),
      Lead.count({ where: { status: 'audited' } }),
      Lead.count({ where: { status: 'emailed' } }),
      Lead.count({ where: { status: 'clicked' } }),
      Lead.count({ where: { status: 'converted' } }),
      Lead.count({ where: { createdAt: { [Op.gte]: todayStart } } }),
      Lead.count({ where: { status: 'audited', email: { [Op.ne]: null } } }),
      Lead.findAll({
        order: [['createdAt', 'DESC']],
        limit: 10,
        include: [{ model: AuditReport, as: 'audit', attributes: ['overallScore', 'auditStatus'] }]
      }),
      Lead.findAll({
        attributes: ['status', [fn('COUNT', col('status')), 'count']],
        group: ['status'],
        raw: true
      })
    ]);

    res.render('dashboard/index', {
      title:       'Dashboard',
      isDashboard: true,
      stats:       { totalLeads, audited, emailed, clicked, converted, todayLeads, pendingEmail },
      recentLeads: recentLeads.map(_formatLead),
      statusCounts: JSON.stringify(statusCounts),
      flash: { success: req.flash('success'), error: req.flash('error') }
    });
  } catch (err) {
    console.error(err);
    res.render('error', { message: err.message });
  }
};

const _formatLead = (l) => {
  const obj = l.toJSON();
  return {
    ...obj,
    createdAtFormatted: new Date(obj.createdAt).toLocaleDateString('en-IN')
  };
};
