import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const OutreachLog = sequelize.define('OutreachLog', {
  id:        { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  leadId:    { type: DataTypes.INTEGER, allowNull: false },
  channel:   { type: DataTypes.ENUM('email','whatsapp','linkedin'), allowNull: false },
  status:    { type: DataTypes.ENUM('queued','sent','delivered','failed'), defaultValue: 'queued' },
  subject:   { type: DataTypes.STRING(500) },
  body:      { type: DataTypes.TEXT },
  sentAt:    { type: DataTypes.DATE },
  errorMsg:  { type: DataTypes.TEXT }
}, {
  tableName: 'outreach_logs',
  timestamps: true
});

