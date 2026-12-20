import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { apiRequest } from '../api';
import { LinkButton } from '../ui/Button';
import { Checkbox, Disclosure } from '../ui/Form';
import { ErrorText, Status, Txt } from '../ui/Text';

type Documents = { version: string; notice: string[]; terms: string; consent: string };

export function useConsent() {
  const [documents, setDocuments] = useState<Documents>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [consent, setConsent] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/consent', { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Consent documents unavailable');
      const data = await response.json();
      if (!controller.signal.aborted) setDocuments(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const reload = () => {
    setDocuments(undefined);
    setFailed(false);
    setConsent(false);
    setTermsAccepted(false);
    setAttempt((current) => current + 1);
  };
  const payload = documents && consent && termsAccepted
    ? { consent, termsAccepted, consentVersion: documents.version }
    : undefined;
  return { documents, failed, reload, consent, setConsent, termsAccepted, setTermsAccepted, payload };
}

export const documentsChanged = 'Metinler güncellendi. Yeni metinleri okuyup tekrar onaylar mısın?';

export default function ConsentFields({ form, disabled }: { form: ReturnType<typeof useConsent>; disabled?: boolean }) {
  const { documents, failed, reload, consent, setConsent, termsAccepted, setTermsAccepted } = form;
  if (failed) return (
    <>
      <ErrorText>Onay metinleri yüklenemedi.</ErrorText>
      <LinkButton title="Tekrar yükle" onPress={reload} />
    </>
  );
  if (!documents) return <Status>Onay metinleri yükleniyor…</Status>;

  return (
    <View>
      <Disclosure title="KVKK aydınlatma metni">
        {documents.notice.map((paragraph) => <Txt key={paragraph} variant="small">{paragraph}</Txt>)}
      </Disclosure>
      <Disclosure title="Kullanım koşulları">
        <Txt variant="small">{documents.terms}</Txt>
      </Disclosure>
      <Checkbox checked={termsAccepted} onChange={setTermsAccepted} disabled={disabled} label="Kullanım koşullarını kabul ediyorum." />
      <Checkbox checked={consent} onChange={setConsent} disabled={disabled} label={documents.consent} />
    </View>
  );
}
