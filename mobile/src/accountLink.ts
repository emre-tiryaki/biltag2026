export type AccountLink = { purpose: 'invite' | 'reset'; token: string };

// Invitation and reset e-mails link to `#account=invite&token=…`; the app opens the same
// fragment (or query) from a minikadim:// link.
export function parseAccountLink(url: string | null): AccountLink | null {
  if (!url) return null;
  const tail = url.includes('#') ? url.slice(url.indexOf('#') + 1) : url.split('?')[1] ?? '';
  const params = new URLSearchParams(tail);
  const purpose = params.get('account');
  return purpose === 'invite' || purpose === 'reset' ? { purpose, token: params.get('token') ?? '' } : null;
}
