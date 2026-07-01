# ⚡ Lead Acquisition & Audit Platform

Node.js + Express + MySQL2 + Sequelize + Handlebars (HBS)

---

## 🚀 Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Create MySQL database
```sql
CREATE DATABASE lead_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Configure .env
```
DB_HOST=localhost
DB_PORT=3306
DB_NAME=lead_platform
DB_USER=root
DB_PASS=your_password

PORT=3000
SESSION_SECRET=change_this_long_random_string
APP_URL=http://localhost:3000

MAIL_HOST=smtp.zoho.in
MAIL_PORT=587
MAIL_USER=outreach@yourdomain.com
MAIL_PASS=your_mail_password
MAIL_FROM="LeadAudit <outreach@yourdomain.com>"

PAGESPEED_API_KEY=your_google_api_key   # Free from console.cloud.google.com
```

### 4. Run
```bash
npm run dev     # development (nodemon)
npm start       # production
```

---

## 📁 Project Structure

```
lead-platform/
├── app.js                         ← Entry point
├── config/
│   ├── database.js                ← Sequelize setup
│   └── syncDb.js                  ← Manual DB sync script
├── models/
│   ├── Lead.js                    ← Lead model
│   ├── AuditReport.js             ← 5-layer audit results
│   ├── OutreachLog.js             ← Email / WhatsApp logs
│   └── index.js                   ← Associations
├── controllers/
│   ├── dashboardController.js
│   ├── leadsController.js
│   └── reportController.js
├── routes/
│   └── index.js
├── services/
│   ├── audit/
│   │   ├── seoAudit.js            ← Layer 1: SEO (cheerio)
│   │   ├── speedAudit.js          ← Layer 2: PageSpeed API
│   │   ├── uxAudit.js             ← Layer 3: UX / accessibility
│   │   ├── techAudit.js           ← Layer 4: Tech stack detect
│   │   ├── securityAudit.js       ← Layer 5: SSL + Mozilla Observatory
│   │   └── auditOrchestrator.js   ← Runs all 5 in parallel
│   ├── scraper/
│   │   └── leadScraper.js         ← Justdial scraper + manual add
│   └── emailService.js            ← Nodemailer outreach
├── views/
│   ├── layouts/
│   │   ├── main.hbs               ← Dashboard layout
│   │   └── report.hbs             ← Public report layout
│   ├── dashboard/index.hbs
│   ├── leads/{index,show,new}.hbs
│   └── reports/show.hbs           ← Public report page
├── public/
│   ├── css/style.css
│   └── js/app.js
└── utils/hbsHelpers.js            ← HBS custom helpers
```

---

## 🔑 API Keys Needed

| Service | Cost | Used For |
|---|---|---|
| Google PageSpeed Insights | FREE | Speed/Core Web Vitals audit |
| Mozilla Observatory | FREE | Security headers check |
| Zoho Mail | ₹145/mailbox | Outreach emails |
| AWS SES | ₹25/month | High-volume email sending |
| Meta WhatsApp Cloud API | ₹1,000/month | WhatsApp delivery |

---

## 🔄 Workflow

1. **Add leads** — Manual form or Bulk Scrape (Justdial)
2. **Run Audit** — Click "Run Audit" on any lead → 5 layers run in parallel
3. **View Report** — Internal detail page + public report URL (`/report/:token`)
4. **Send Email** — Personalized email with critical issue hook
5. **Track clicks** — Email click → lead status → `clicked`
