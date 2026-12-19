// Reads and checks the environment once at boot, so a missing variable fails fast
// instead of surfacing later as a confusing runtime error.
export function loadConfig(env = process.env) {
  const required = (key) => {
    if (!env[key]) throw new Error(`Missing required environment variable: ${key}`);
    return env[key];
  };
  return {
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    secureCookies: env.NODE_ENV === 'production' || env.SESSION_COOKIE_SECURE === 'true',
    port: Number(env.BACKEND_PORT) || 3000,
    trustedProxyIp: env.TRUSTED_PROXY_IP || false,
  };
}
