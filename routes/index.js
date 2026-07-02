import express from 'express';
import * as dashboardCtrl from '../controllers/dashboardController.js';
import * as leadsCtrl from '../controllers/leadsController.js';
import * as reportCtrl from '../controllers/reportController.js';
import * as searchCtrl from '../controllers/searchController.js';

export const router = express.Router();

// ── Dashboard ────────────────────────────────────────────────────────
router.get('/',          dashboardCtrl.index);
router.get('/dashboard', dashboardCtrl.index);

// ── Search & Discover ────────────────────────────────────────────────
router.get( '/search',      searchCtrl.searchForm);
// router.post('/search',      searchCtrl.runSearch);
router.post('/search/discover', searchCtrl.discoverCompanies);
// router.post('/search/bulk', searchCtrl.bulkSearch);

// ── Leads ────────────────────────────────────────────────────────────
router.get(   '/leads',           leadsCtrl.index);
router.get(   '/leads/new',       leadsCtrl.newForm);
router.post(  '/leads',           leadsCtrl.create);
router.post(  '/leads/scrape',    leadsCtrl.bulkScrape);
router.get(   '/leads/:id',       leadsCtrl.show);
router.get(   '/leads/:id/edit',  leadsCtrl.editForm);
router.put(   '/leads/:id',       leadsCtrl.update);
router.delete('/leads/:id',       leadsCtrl.destroy);
router.post(  '/leads/:id/audit', leadsCtrl.triggerAudit);
router.post(  '/leads/:id/email', leadsCtrl.sendEmail);

// ── Reports (public — no auth needed) ───────────────────────────────
router.get('/report/:token', reportCtrl.show);
router.get('/audit/:id',     reportCtrl.detail);

