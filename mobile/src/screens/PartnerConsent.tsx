import { useState } from 'react';
import { jsonBody, type Request } from '../api';
import { Button, LinkButton } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { ErrorText, Txt } from '../ui/Text';
import ConsentFields, { documentsChanged, useConsent } from './Consent';

// The invited parent accepts the documents once before seeing the family's children.
export default function PartnerConsent({ request, onAccepted, onLogout, logoutPending, logoutError }: {
  request: Request; onAccepted: () => void; onLogout: () => void; logoutPending: boolean; logoutError: string;
}) {
  const consent = useConsent();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const busy = pending || logoutPending;

  async function submit() {
    if (busy || !consent.payload) return;
    setPending(true);
    setError('');
    try {
      const response = await request('/api/consent', jsonBody('POST', consent.payload));
      if (response.ok) onAccepted();
      else if (response.status === 412) {
        consent.reload();
        setError(documentsChanged);
      } else setError('Onayın kaydedilemedi. Tekrar dener misin?');
    } catch {
      setError('Onayın kaydedilemedi. Tekrar dener misin?');
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <Txt variant="title" style={{ marginBottom: 24 }}>Aile hesabı onayı</Txt>
      <ConsentFields form={consent} disabled={busy} />
      {error !== '' && <ErrorText>{error}</ErrorText>}
      <Button title={pending ? 'Kaydediliyor…' : 'Onayla ve devam et'} disabled={!consent.payload || busy} onPress={submit} style={{ marginTop: 16 }} />
      <LinkButton title="Çıkış yap" onPress={onLogout} disabled={busy} />
      {logoutError !== '' && <ErrorText>{logoutError}</ErrorText>}
    </Screen>
  );
}
