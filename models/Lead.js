import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Lead = sequelize.define('Lead', {
  id:             { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  companyName:    { type: DataTypes.STRING(255), allowNull: false },
  companyUrl:     { type: DataTypes.STRING(500), allowNull: false },
  industry:       { type: DataTypes.STRING(100) },
  area:           { type: DataTypes.STRING(150) },
  companySize:    { type: DataTypes.ENUM('small','medium','large'), defaultValue: 'small' },
  trafficLevel:   { type: DataTypes.ENUM('low','medium','high'), defaultValue: 'medium' },
  decisionMaker:  { type: DataTypes.STRING(255) },    // "Rajesh Kumar, CEO"
  decisionTitle:  { type: DataTypes.STRING(100) },
  email:          { type: DataTypes.STRING(255) },
  phone:          { type: DataTypes.STRING(50) },
  linkedinUrl:    { type: DataTypes.STRING(500) },
  trackingToken:  { type: DataTypes.STRING(64), unique: true },
  status: {
    type: DataTypes.ENUM('scraped','auditing','audited','emailed','clicked','converted','dead'),
    defaultValue: 'scraped'
  },
  emailSentAt:    { type: DataTypes.DATE },
  emailClickedAt: { type: DataTypes.DATE }, 
  whatsappSentAt: { type: DataTypes.DATE },
  notes:          { type: DataTypes.TEXT }
}, {
  tableName: 'leads',
  timestamps: true
});

