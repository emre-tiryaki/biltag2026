import Constants from 'expo-constants';

// The app talks to the web frontend's /api proxy, like the browser does: the backend then sees the
// same trusted proxy for rate limits. In development the proxy runs on the machine serving Metro.
const DEV_PORT = 5173;

function devOrigin() {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:${DEV_PORT}` : `http://localhost:${DEV_PORT}`;
}

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL ?? devOrigin()).replace(/\/$/, '');
