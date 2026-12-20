import { AppError, badRequest } from '../../shared/errors.js';

export function consentDocuments({ name, contact, version } = {}) {
  return {
    version: version ?? 'dev-1',
    notice: [
      `Veri sorumlusu: ${name ?? 'Yerel geliştirme ortamı'}. Başvuru adresi: ${contact ?? 'yerel ortam yöneticisi'}.`,
      'Hesap, aile profili ve etkinlik önerileri için ad, e-posta, doğum tarihi, ilgi alanları ve gelişim yanıtları kayıt ve profil formlarından elektronik olarak toplanır. Hesap ve hizmet için gerekli bilgiler sözleşmenin kurulması veya ifası kapsamında işlenir. Çocuğun engel durumu ve detayı, uygun etkinlikleri belirlemek için açık rızaya dayanılarak işlenir.',
      'Aileye bağlı ve onayını tamamlamış diğer ebeveyn, ortak çocuk profilini ve etkinlikleri görebilir. Gemini etkinse öneri üretmek üzere yaş, uygun gelişim alanları, hedefler, etkinlik geri bildirimleri ve varsa etkinlik öncesi yanıtlar Google Gemini ile paylaşılır. Çocuğun adı, doğum tarihi, engel durumu ve engel detayı gönderilmez.',
      'KVKK’nın 11. maddesi kapsamında verilerinin işlenip işlenmediğini öğrenebilir, bilgi isteyebilir, işleme amacını ve aktarım yapılan üçüncü kişileri öğrenebilir, düzeltme veya silme isteyebilir, bu işlemlerin alıcılara bildirilmesini isteyebilir, otomatik analiz sonucu aleyhine doğan sonuca itiraz edebilir ve kanuna aykırı işleme nedeniyle zararının giderilmesini talep edebilirsin. Bu haklar ve rızanı geri çekmek için veri sorumlusuna yukarıdaki adresten başvurabilirsin.',
    ],
    terms: 'MinikAdım, evde uygulanabilecek gelişim etkinlikleri önerir. Öneriler tıbbi değerlendirme, tanı veya tedavi yerine geçmez. Hesabını ve şifreni koru. Çocuk bilgilerini yalnızca bu bilgileri paylaşmaya yetkiliysen gir.',
    consent: 'Yasal temsilcisi olduğum çocuğun engel durumu ve engel detayı bilgilerinin MinikAdım’da uygun etkinlik önerileri sunulması amacıyla işlenmesine açık rıza veriyorum.',
  };
}

export const consentFields = {
  consent: { const: true },
  termsAccepted: { const: true },
  consentVersion: { type: 'string', minLength: 1, maxLength: 80 },
};

export function requireConsent(body, currentVersion) {
  if (body?.consent !== true || body?.termsAccepted !== true || typeof body?.consentVersion !== 'string') {
    throw badRequest('Explicit consent and terms acceptance are required');
  }
  if (body.consentVersion !== currentVersion) throw new AppError(412, 'Consent documents changed');
}
