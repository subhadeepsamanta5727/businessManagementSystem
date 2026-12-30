import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { ensureSystemBootstrap } from './services/bootstrapService.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  await connectDB();
  await ensureSystemBootstrap();
  app.listen(PORT, () => {
    console.log(`BMS API running on http://localhost:${PORT}`);
  });
}

start();
