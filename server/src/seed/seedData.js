import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ensureSystemBootstrap } from '../services/bootstrapService.js';

export async function runSeed() {
  await connectDB();
  await ensureSystemBootstrap();
  console.log('System bootstrap complete (clean database with no demo business data).');
  console.log(`  Admin Login: ${process.env.ADMIN_EMAIL || 'admin@ledgersheet.in'} / ${process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : 'Admin@123'}`);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
