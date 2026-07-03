/**
 * Audit Orchestrator
 * Runs all 5 layers in parallel, merges results, saves to DB
 */
import { v4 as uuidv4 } from 'uuid';
import { Lead, AuditReport } from '../../models/index.js';
import { runSeoAudit } from './seoAudit.js';
import { runSpeedAudit } from './speedAudit.js';
import { runUxAudit } from './uxAudit.js';
import { runTechAudit } from './techAudit.js';
import { runSecurityAudit } from './securityAudit.js';

// Random delay helper (60–120s for scraping; 0 for audit calls)
const sleep = (ms) => { return new Promise(r => setTimeout(r, ms)); };

export const runFullAudit = async (leadId) => {
  const lead = await Lead.findByPk(leadId);
  if (!lead) throw new Error(`Lead ${leadId} not found`);

  // Create or reset audit record
  let audit = await AuditReport.findOne({ where: { leadId } });
  if (!audit) audit = await AuditReport.create({ leadId });

  await audit.update({ auditStatus: 'running', auditStartedAt: new Date() });
  await lead.update({ status: 'auditing' });

  const url = lead.companyUrl;

  try {
    console.log(`🔍 Starting 5-layer audit for: ${url}`);

    // Run all 5 layers in parallel
    const [seo, speed, ux, tech, security] = await Promise.all([
      runSeoAudit(url),
      runSpeedAudit(url),
      runUxAudit(url),
      runTechAudit(url),
      runSecurityAudit(url)
    ]);

    // Calculate overall score (weighted average)
    const overallScore = Math.round(
      (seo.seoScore         * 0.25) +
      (speed.performanceScore ?? 50) * 0.25 +
      (ux.accessibilityScore * 0.20) +
      (security.sslValid ? 80 : 40) * 0.30
    );

    await audit.update({
      // SEO
      seoScore:           seo.seoScore,
      missingMetaTitle:   seo.missingMetaTitle,
      missingMetaDesc:    seo.missingMetaDesc,
      missingH1:          seo.missingH1,
      missingAltTags:     seo.missingAltTags,
      sitemapPresent:     seo.sitemapPresent,
      schemaPresent:      seo.schemaPresent,
      seoIssues:          seo.seoIssues,
      // Speed
      performanceScore:   speed.performanceScore,
      lcp:                speed.lcp,
      cls:                speed.cls,
      inp:                speed.inp,
      fcp:                speed.fcp,
      ttfb:               speed.ttfb,
      speedIssues:        speed.speedIssues,
      // UX
      accessibilityScore: ux.accessibilityScore,
      mobileResponsive:   ux.mobileResponsive,
      contrastIssues:     ux.contrastIssues,
      brokenLinks:        ux.brokenLinks,
      uxIssues:           ux.uxIssues,
      // Tech
      cms:                tech.cms,
      framework:          tech.framework,
      server:             tech.server,
      analytics:          tech.analytics,
      outdatedLibraries:  tech.outdatedLibraries,
      techIssues:         tech.techIssues,
      // Security
      securityGrade:      security.securityGrade,
      sslValid:           security.sslValid,
      sslExpiresAt:       security.sslExpiresAt,
      missingHeaders:     security.missingHeaders,
      xssVulnerable:      security.xssVulnerable,
      openDirectories:    security.openDirectories,
      securityIssues:     security.securityIssues,
      // Meta
      overallScore,
      auditStatus:        'completed',
      auditCompletedAt:   new Date(),
      rawJson:            null  // clear heavy raw data immediately
    });

    await lead.update({ status: 'audited' });

    // Ensure tracking token exists
    if (!lead.trackingToken) {
      await lead.update({ trackingToken: uuidv4().replace(/-/g, '').slice(0, 32) });
    }

    console.log(`✅ Audit complete for ${url} — Score: ${overallScore}/100`);
    return await audit.reload();

  } catch (err) {
    await audit.update({ auditStatus: 'failed' });
    console.error(`❌ Audit failed for ${url}:`, err.message);
    throw err;
  }
};

