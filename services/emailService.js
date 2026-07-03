/**
 * Email Outreach Service
 * Uses: Nodemailer + Zoho SMTP (or AWS SES)
 * Features: personalized hooks from audit data, tracking token in URL
 */
import nodemailer from 'nodemailer';
import { OutreachLog } from '../models/index.js';

const transporter = nodemailer.createTransport({
  host:   process.env.MAIL_HOST,
  port:   parseInt(process.env.MAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
});

/**
 * Send audit notification email to a lead
 * @param {Object} lead       - Lead model instance
 * @param {Object} audit      - AuditReport model instance
 */
export const sendAuditEmail = async (lead, audit) => {
  const reportUrl = `${process.env.APP_URL}/report/${lead.trackingToken}`;
  const hook      = _buildHook(audit);
  const subject   = `We found ${_issueCount(audit)} issues on ${lead.companyUrl}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family:Arial,sans-serif;background:#f5f5f5;margin:0;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
    
    <div style="background:#1a1a2e;padding:24px;text-align:center;">
      <h1 style="color:#e94560;margin:0;font-size:22px;">Site Audit Report</h1>
      <p style="color:#a8a8b3;margin:8px 0 0;">${lead.companyUrl}</p>
    </div>

    <div style="padding:32px;">
      <p style="color:#333;font-size:16px;">Hi ${lead.decisionMaker || 'there'},</p>
      
      <p style="color:#555;line-height:1.6;">
        We ran a quick technical scan on <strong>${lead.companyUrl}</strong> and found something important you should know about.
      </p>

      <div style="background:#fff3cd;border-left:4px solid #ffc107;padding:16px;border-radius:4px;margin:20px 0;">
        <p style="margin:0;color:#856404;font-weight:bold;">⚠️ Critical Finding</p>
        <p style="margin:8px 0 0;color:#856404;">${hook}</p>
      </div>

      <div style="display:grid;gap:12px;margin:24px 0;">
        ${_scoreBlock('SEO',           audit.seoScore)}
        ${_scoreBlock('Performance',   audit.performanceScore)}
        ${_scoreBlock('Accessibility', audit.accessibilityScore)}
        ${_scoreBlock('Security',      audit.sslValid ? 80 : 20)}
      </div>

      <div style="text-align:center;margin:32px 0;">
        <a href="${reportUrl}" 
           style="background:#e94560;color:#fff;padding:14px 32px;border-radius:6px;text-decoration:none;font-size:16px;font-weight:bold;display:inline-block;">
          View Your Full Free Report →
        </a>
      </div>

      <p style="color:#888;font-size:13px;text-align:center;">
        This report was auto-generated and is completely free. No strings attached.
      </p>
    </div>

    <div style="background:#f5f5f5;padding:16px;text-align:center;">
      <p style="color:#aaa;font-size:12px;margin:0;">
        You're receiving this because your website is publicly accessible. 
        <a href="${process.env.APP_URL}/unsubscribe/${lead.trackingToken}" style="color:#aaa;">Unsubscribe</a>
      </p>
    </div>
  </div>
</body>
</html>`;

  const log = await OutreachLog.create({
    leadId:  lead.id,
    channel: 'email',
    status:  'queued',
    subject,
    body:    html
  });

  try {
    await transporter.sendMail({
      from:    process.env.MAIL_FROM,
      to:      lead.email,
      subject,
      html
    });

    await log.update({ status: 'sent', sentAt: new Date() });
    await lead.update({ status: 'emailed', emailSentAt: new Date() });

    console.log(`📧 Email sent to ${lead.email}`);
    return log;

  } catch (err) {
    await log.update({ status: 'failed', errorMsg: err.message });
    console.error(`❌ Email failed for ${lead.email}:`, err.message);
    throw err;
  }
};

// ── Helpers ─────────────────────────────────────────────────────────

const _buildHook = (audit) => {
  if (audit.sslValid === false)    return 'Your SSL certificate is missing or expired — visitors see a security warning before they reach your site.';
  if (audit.performanceScore < 50) return `Your site scores ${audit.performanceScore}/100 on speed — most visitors leave within 3 seconds of a slow load.`;
  if (audit.missingMetaTitle)      return 'Your site has no title tag — you are invisible to Google search results.';
  if (audit.mobileResponsive === false) return 'Your site is not mobile-friendly — 70%+ of Indian users browse on mobile.';
  return `We found ${_issueCount(audit)} technical issues that may be hurting your search rankings and conversions.`;
};

const _issueCount = (audit) => {
  return (
    (audit.seoIssues?.length      || 0) +
    (audit.speedIssues?.length    || 0) +
    (audit.uxIssues?.length       || 0) +
    (audit.securityIssues?.length || 0)
  );
};

const _scoreBlock = (label, score) => {
  if (score == null) return '';
  const color = score >= 80 ? '#28a745' : score >= 50 ? '#ffc107' : '#dc3545';
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #eee;">
      <span style="color:#555;">${label}</span>
      <span style="font-weight:bold;color:${color};">${score}/100</span>
    </div>`;
};
