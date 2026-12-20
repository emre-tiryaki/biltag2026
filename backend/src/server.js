import pg from 'pg';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { migrate } from './db/migrate.js';
import { createAccountMailer } from './modules/auth/mail.js';

const config = loadConfig();
const db = new pg.Pool({ connectionString: config.databaseUrl });
const app = buildApp({
  db,
  jwtSecret: config.jwtSecret,
  secureCookies: config.secureCookies,
  trustProxy: config.trustedProxyIp,
  consentController: config.consentController,
  sendAccountMail: config.accountMail ? createAccountMailer(config.accountMail) : null,
  logger: true,
});
app.addHook('onClose', () => db.end());

await migrate(db, app.log);

// finish in-flight requests and close the pool on `docker compose stop`
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    app.log.info({ signal }, 'shutting down');
    await app.close();
    process.exit(0);
  });
}

await app.listen({ host: '0.0.0.0', port: config.port });
