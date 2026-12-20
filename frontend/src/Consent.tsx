import { useEffect, useState } from 'react';
import { apiRequest } from './api';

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

export default function ConsentFields({ form }: { form: ReturnType<typeof useConsent> }) {
  const { documents, failed, reload, consent, setConsent, termsAccepted, setTermsAccepted } = form;
  if (failed) return (
    <>
      <p className="duo-error" role="alert">Onay metinleri yüklenemedi.</p>
      <button type="button" className="duo-link" onClick={reload}>Tekrar yükle</button>
    </>
  );
  if (!documents) return <p role="status">Onay metinleri yükleniyor…</p>;

  return (
    <div className="ma-consent">
      <details>
        <summary>KVKK aydınlatma metni</summary>
        {documents.notice.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </details>
      <details>
        <summary>Kullanım koşulları</summary>
        <p>{documents.terms}</p>
      </details>
      <label>
        <input type="checkbox" required checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} />
        <span>Kullanım koşullarını kabul ediyorum.</span>
      </label>
      <label>
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>{documents.consent}</span>
      </label>
    </div>
  );
}
