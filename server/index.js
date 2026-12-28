import { loadConfig, validateConfig } from './config.js';
import { createDatabase } from './db.js';
import { createApp } from './app.js';

const config = loadConfig(process.env);
const issues = validateConfig(config);
if (issues.length > 0) {
  console.error('\n[config] Konfigurasi server tidak valid:');
  for (const issue of issues) console.error(`  - ${issue}`);
  console.error('Perbaiki environment variable lalu jalankan ulang server.\n');
  process.exit(1);
}

const store = createDatabase({ dbPath: config.dbPath, seed: true });
const app = createApp({ store, config });

const server = app.listen(config.port, () => {
  console.log('');
  console.log('  ██████╗ ██╗  ██╗███╗   ██╗███╗   ██╗');
  console.log('  ██╔══██╗██║  ██║████╗  ██║████╗  ██║');
  console.log('  ██║  ██║███████║██╔██╗ ██║██╔██╗ ██║');
  console.log('  ██║  ██║╚════██║██║╚██╗██║██║╚██╗██║');
  console.log('  ██████╔╝     ██║██║ ╚████║██║ ╚████║');
  console.log('  ╚═════╝      ╚═╝╚═╝  ╚═══╝╚═╝  ╚═══╝');
  console.log(`  D4NN portfolio server  →  http://localhost:${config.port}`);
  console.log(`  Admin panel            →  http://localhost:${config.port}/admin`);
  console.log(`  Site URL (SEO)         →  ${config.siteUrl}`);
  console.log(`  Database               →  ${store.dbPath}`);
  if (!config.isProduction && !process.env.ADMIN_KEY) {
    console.log('  Admin key (default)    →  d4nn-admin  (set ADMIN_KEY di production)');
  }
  console.log('');
});

function shutdown(signal) {
  console.log(`\n[server] ${signal} diterima, menutup server...`);
  server.close(() => {
    try {
      store.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
