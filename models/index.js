import { Lead } from './Lead.js';
import { AuditReport } from './AuditReport.js';
import { OutreachLog } from './OutreachLog.js';

// ── Associations ─────────────────────────────────────────────────────
Lead.hasOne(AuditReport,  { foreignKey: 'leadId', as: 'audit',    onDelete: 'CASCADE' });
Lead.hasMany(OutreachLog, { foreignKey: 'leadId', as: 'outreach', onDelete: 'CASCADE' });

AuditReport.belongsTo(Lead,  { foreignKey: 'leadId', as: 'lead' });
OutreachLog.belongsTo(Lead,  { foreignKey: 'leadId', as: 'lead' });

export { Lead, AuditReport, OutreachLog };
