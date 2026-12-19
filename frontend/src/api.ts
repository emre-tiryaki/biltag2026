export function apiRequest(url: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  headers.set('X-Biltag-Request', '1');
  return fetch(url, { ...options, headers, credentials: 'same-origin' });
}
