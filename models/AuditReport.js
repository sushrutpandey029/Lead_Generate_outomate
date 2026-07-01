import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const AuditReport = sequelize.define('AuditReport', {
  id:     { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  leadId: { type: DataTypes.INTEGER, allowNull: false },

  // ── Layer 1 : SEO ──────────────────────────────────────────────────
  seoScore:           { type: DataTypes.INTEGER },        // 0-100
  missingMetaTitle:   { type: DataTypes.BOOLEAN, defaultValue: false },
  missingMetaDesc:    { type: DataTypes.BOOLEAN, defaultValue: false },
  missingH1:          { type: DataTypes.BOOLEAN, defaultValue: false },
  missingAltTags:     { type: DataTypes.INTEGER, defaultValue: 0 },
  sitemapPresent:     { type: DataTypes.BOOLEAN, defaultValue: false },
  schemaPresent:      { type: DataTypes.BOOLEAN, defaultValue: false },
  seoIssues:          { type: DataTypes.JSON },

  // ── Layer 2 : Speed ────────────────────────────────────────────────
  performanceScore:   { type: DataTypes.INTEGER },
  lcp:                { type: DataTypes.FLOAT },          // seconds
  cls:                { type: DataTypes.FLOAT },
  inp:                { type: DataTypes.FLOAT },          // ms
  fcp:                { type: DataTypes.FLOAT },
  ttfb:               { type: DataTypes.FLOAT },
  speedIssues:        { type: DataTypes.JSON },

  // ── Layer 3 : UI/UX ────────────────────────────────────────────────
  accessibilityScore: { type: DataTypes.INTEGER },
  mobileResponsive:   { type: DataTypes.BOOLEAN, defaultValue: true },
  contrastIssues:     { type: DataTypes.INTEGER, defaultValue: 0 },
  brokenLinks:        { type: DataTypes.INTEGER, defaultValue: 0 },
  uxIssues:           { type: DataTypes.JSON },

  // ── Layer 4 : Tech Stack ───────────────────────────────────────────
  cms:                { type: DataTypes.STRING(100) },
  framework:          { type: DataTypes.STRING(100) },
  server:             { type: DataTypes.STRING(100) },
  analytics:          { type: DataTypes.STRING(200) },
  outdatedLibraries:  { type: DataTypes.JSON },
  techIssues:         { type: DataTypes.JSON },

  // ── Layer 5 : Security ─────────────────────────────────────────────
  securityGrade:      { type: DataTypes.STRING(5) },     // A+ → F
  sslValid:           { type: DataTypes.BOOLEAN, defaultValue: false },
  sslExpiresAt:       { type: DataTypes.DATE },
  missingHeaders:     { type: DataTypes.JSON },
  xssVulnerable:      { type: DataTypes.BOOLEAN, defaultValue: false },
  openDirectories:    { type: DataTypes.BOOLEAN, defaultValue: false },
  securityIssues:     { type: DataTypes.JSON },

  // ── Meta ───────────────────────────────────────────────────────────
  overallScore:       { type: DataTypes.INTEGER },
  auditStatus: {
    type: DataTypes.ENUM('pending','running','completed','failed'),
    defaultValue: 'pending'
  },
  auditStartedAt:     { type: DataTypes.DATE },
  auditCompletedAt:   { type: DataTypes.DATE },
  rawJson:            { type: DataTypes.JSON }            // temp storage, clear after extract
}, {
  tableName: 'audit_reports',
  timestamps: true
});

