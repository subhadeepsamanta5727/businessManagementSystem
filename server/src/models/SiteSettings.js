import mongoose from 'mongoose';
import { DEFAULT_SIDEBAR_ITEMS } from '../config/constants.js';

const sidebarItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    path: { type: String, required: true },
    icon: { type: String, default: 'Circle' },
    group: { type: String, default: 'General', trim: true, maxlength: 40 },
    permissionModule: { type: String, required: true },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    requiresMultiWarehouse: { type: Boolean, default: false },
    requiresTaxCenter: { type: Boolean, default: false },
  },
  { _id: false }
);

const siteSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    appName: { type: String, default: 'LedgerSheet ERP', trim: true, maxlength: 60 },
    appSubtitle: { type: String, default: 'Tally + GST + Stock Suite', trim: true, maxlength: 80 },
    logoDataUrl: { type: String, default: '' },
    faviconDataUrl: { type: String, default: '' },
    colorMode: { type: String, enum: ['system', 'light', 'dark'], default: 'light' },
    theme: {
      primaryColor: { type: String, default: '#2563eb' },
      secondaryColor: { type: String, default: '#0f172a' },
      accentColor: { type: String, default: '#10b981' },
      sidebarBg: { type: String, default: '#0f172a' },
      sidebarText: { type: String, default: '#e2e8f0' },
      headerBg: { type: String, default: '#ffffff' },
      surfaceBg: { type: String, default: '#f8fafc' },
      borderRadius: { type: String, enum: ['sharp', 'rounded', 'pill'], default: 'rounded' },
      tableDensity: { type: String, enum: ['compact', 'normal', 'comfortable'], default: 'compact' },
      fontFamily: { type: String, enum: ['Inter', 'Plus Jakarta Sans', 'Roboto', 'JetBrains Mono'], default: 'Inter' },
    },
    sidebarItems: {
      type: [sidebarItemSchema],
      default: DEFAULT_SIDEBAR_ITEMS,
    },
  },
  { timestamps: true }
);

export default mongoose.model('SiteSettings', siteSettingsSchema);
