// Reads and checks the environment once at boot, so a missing variable fails fast
// instead of surfacing later as a confusing runtime error.
export function loadConfig(env = process.env) {
  const required = (key) => {
    if (!env[key]?.trim()) throw new Error(`Missing required environment variable: ${key}`);
    return env[key];
  };
  const production = env.NODE_ENV === 'production';
  const consentSetting = (key) => (production ? required(key) : env[key])?.trim() || undefined;
  const consentController = {
    name: consentSetting('CONSENT_CONTROLLER_NAME'),
    contact: consentSetting('CONSENT_CONTROLLER_CONTACT'),
    version: consentSetting('CONSENT_DOCUMENT_VERSION'),
  };
  if (consentController.version?.length > 80) throw new Error('CONSENT_DOCUMENT_VERSION must be at most 80 characters');
  const smtpHost = (production ? required('SMTP_HOST') : env.SMTP_HOST)?.trim();
  let accountMail;
  if (smtpHost) {
    const appOrigin = new URL(required('APP_ORIGIN'));
    if ((appOrigin.protocol !== 'https:' && (production || appOrigin.protocol !== 'http:'))
      || appOrigin.pathname !== '/' || appOrigin.username || appOrigin.password || appOrigin.search || appOrigin.hash) {
      throw new Error('APP_ORIGIN must be the public application origin (HTTPS in production)');
    }
    const port = Number(env.SMTP_PORT || '587');
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid SMTP_PORT');
    const auth = env.SMTP_USER || env.SMTP_PASSWORD
      ? { user: required('SMTP_USER'), pass: required('SMTP_PASSWORD') }
      : undefined;
    accountMail = { appOrigin: appOrigin.origin, from: required('SMTP_FROM'), host: smtpHost, port, auth };
  }
  return {
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    secureCookies: production || env.SESSION_COOKIE_SECURE === 'true',
    consentController,
    accountMail,
    port: Number(env.BACKEND_PORT) || 3000,
    trustedProxyIp: env.TRUSTED_PROXY_IP || false,
  };
}
