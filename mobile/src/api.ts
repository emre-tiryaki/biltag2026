import { API_ORIGIN } from './config';

// Same contract as the web client: the custom header guards writes, the session lives in an
// HttpOnly cookie that the native cookie store keeps between launches.
export function apiRequest(url: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  headers.set('X-Biltag-Request', '1');
  return fetch(`${API_ORIGIN}${url}`, { ...options, headers, credentials: 'include' });
}

export type Request = typeof apiRequest;

export const jsonBody = (method: string, body: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
