import dotenv from 'dotenv';

import express from 'express';
import { engine } from 'express-handlebars';
import session from 'express-session';
import flash from 'connect-flash';
import methodOverride from 'method-override';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { sequelize } from './config/database.js';
import { router } from './routes/index.js';
import { hbsHelpers } from './utils/hbsHelpers.js';

// Load models (registers associations)
import './models/index.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app = express();

// ── View Engine: Handlebars ──────────────────────────────────────────
app.engine('hbs', engine({
  extname:        'hbs',
  defaultLayout:  'main',
  layoutsDir:     path.join(__dirname, 'views/layouts'),
  partialsDir:    path.join(__dirname, 'views/partials'),
  helpers:        hbsHelpers,
  runtimeOptions: { allowProtoPropertiesByDefault: true, allowProtoMethodsByDefault: true }
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// ── Middleware ───────────────────────────────────────────────────────
app.use(morgan('dev'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));

app.use(session({
  secret:            process.env.SESSION_SECRET || 'devsecret',
  resave:            false,
  saveUninitialized: false,
  cookie:            { maxAge: 1000 * 60 * 60 * 24 }   // 24h
}));
app.use(flash());

// ── Routes ───────────────────────────────────────────────────────────
app.use('/', router);

// 404
app.use((req, res) => {
  res.status(404).render('error', { message: `Page not found: ${req.path}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { message: err.message });
});

// ── Boot ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected');

    // Auto-sync in dev (use migrations in prod)
    if (process.env.NODE_ENV !== 'production') {
      await sequelize.sync({ alter: true });
      console.log('✅ Tables synced');
    }

    app.listen(PORT, () => {
      console.log(`🚀 LeadAudit running → http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ Startup failed:', err);
    process.exit(1);
  }
})();
