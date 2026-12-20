import nodemailer from 'nodemailer';

export function createAccountMailer({ appOrigin, from, host, port, auth }) {
  const transport = nodemailer.createTransport({
    host, port, auth,
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });
  return async ({ email, purpose, token }) => {
    const link = new URL('/', appOrigin);
    link.hash = new URLSearchParams({ account: purpose, token }).toString();
    const invitation = purpose === 'invite';
    await transport.sendMail({
      from,
      to: { address: email, name: '' },
      subject: invitation ? 'MinikAdım aile hesabı daveti' : 'MinikAdım şifre sıfırlama',
      text: invitation
        ? `MinikAdım aile hesabına davet edildin. E-posta adresini doğrulamak ve şifreni belirlemek için 24 saat içinde bu bağlantıyı aç:\n\n${link}\n\nBu daveti beklemiyorsan e-postayı yok sayabilirsin.`
        : `MinikAdım şifreni sıfırlamak için 30 dakika içinde bu bağlantıyı aç:\n\n${link}\n\nBu isteği sen göndermediysen e-postayı yok sayabilirsin.`,
    });
  };
}
