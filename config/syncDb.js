import dotenv from 'dotenv';
dotenv.config();
import { sequelize } from './database.js';
import '../models/index.js'; // load all models so associations register

(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ DB connection OK');
    await sequelize.sync({ alter: true });
    console.log('✅ All tables synced');
    process.exit(0);
  } catch (err) {
    console.error('❌ Sync failed:', err);
    process.exit(1);
  }
})();
