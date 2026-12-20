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
  return {
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    secureCookies: production || env.SESSION_COOKIE_SECURE === 'true',
    consentController,
    port: Number(env.BACKEND_PORT) || 3000,
    trustedProxyIp: env.TRUSTED_PROXY_IP || false,
  };
}
