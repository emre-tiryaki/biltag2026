// Turns a failed POST /api/register into the wizard step that holds the problem and a message
// that says how to fix it, so the parent lands on that step instead of reading a generic error
// on the last one. Step ids are the ones Register.tsx gives its steps.

export type RegisterErrorContext = {
  family: boolean;
  partnerNoun: string;
  // the parent whose birth date is out of range, as the client rules see it
  badParent: 'parent' | 'partner';
  // first child whose birth date breaks the client rules, if any
  badChildBirth?: { index: number; message: string };
  parentDateMessage?: string;
  // first child whose disability detail does not fit the disability
  detailChild?: number;
};

export type RegisterErrorTarget = { step: string; message: string };

const CHECK = 'Bu bilgiyi kontrol eder misin?';
const NAME = 'İsimde sadece harf kullanabilirsin.';
const EMAIL = 'Geçerli bir e-posta yazar mısın?';

// Fastify schema errors look like `body/children/0/name must match pattern …`.
function schemaTarget(message: string, ctx: RegisterErrorContext): RegisterErrorTarget | undefined {
  const path = message.match(/^body\/(\S+)/)?.[1];
  if (!path) return undefined;
  const [first, second, third] = path.split('/');
  if (first === 'email') return { step: 'account', message: EMAIL };
  if (first === 'password') return { step: 'account', message: 'Şifre 8 ile 72 karakter arasında olmalı.' };
  if (first === 'firstName' || first === 'lastName') return { step: 'parent-name', message: NAME };
  if (first === 'role') return { step: 'parent-name', message: 'Anne mi baba mı, seçer misin?' };
  if (first === 'birthDate') return { step: 'parent-birth', message: CHECK };
  if (first === 'interests') return { step: 'interests', message: 'En az bir ilgi alanı seçer misin?' };
  if (first === 'materials') return { step: 'materials', message: 'Malzeme seçimini kontrol eder misin?' };
  if (first === 'consent' || first === 'termsAccepted' || first === 'consentVersion') return { step: 'consent', message: 'İki onayı da işaretler misin?' };
  if (first === 'partner') {
    if (second === 'email') return { step: 'partner-email', message: EMAIL };
    if (second === 'birthDate') return { step: 'partner-birth', message: CHECK };
    if (second === 'interests') return { step: 'partner-interests', message: 'En az bir ilgi alanı seçer misin?' };
    return { step: 'partner-name', message: NAME };
  }
  if (first === 'children' && second !== undefined && /^\d+$/.test(second)) {
    const child = (step: string, text: string) => ({ step: `child-${second}-${step}`, message: text });
    if (third === 'name') return child('name', NAME);
    if (third === 'gender') return child('name', 'Kız mı erkek mi, seçer misin?');
    if (third === 'birthDate') return child('birth', CHECK);
    if (third === 'interests') return child('interests', 'En az bir ilgi alanı seçer misin?');
    if (third === 'school') return child('school', CHECK);
    if (third === 'disability') return child('disability', CHECK);
    if (third === 'disabilityDetail') return child('detail', CHECK);
    if (third === 'developmentAnswers' || third === 'developmentGoals') return child('goals', 'Gelişim testini kontrol eder misin?');
    return child('name', CHECK);
  }
  if (first === 'children') return { step: 'child-count', message: CHECK };
  return undefined;
}

// undefined: no step to point at; the caller shows its general message where the parent is.
export function registerErrorTarget(status: number, error: string | undefined, message: string | undefined, ctx: RegisterErrorContext): RegisterErrorTarget | undefined {
  if (status === 409) return ctx.family
    ? { step: 'account', message: `Bu e-posta ya da ${ctx.partnerNoun.toLocaleLowerCase('tr')} e-postası zaten kayıtlı. Başka bir adres dener misin?` }
    : { step: 'account', message: 'Bu e-posta zaten kayıtlı. Başka bir adres dener misin?' };
  if (status !== 400) return undefined;
  switch (error) {
    case 'Password must be at most 72 bytes': return { step: 'account', message: 'Daha kısa bir şifre seç.' };
    case 'Partner email must differ': return { step: 'partner-email', message: `${ctx.partnerNoun} için farklı bir e-posta yazar mısın?` };
    case 'Parent age out of range': return {
      step: ctx.badParent === 'partner' ? 'partner-birth' : 'parent-birth',
      message: ctx.parentDateMessage ?? 'Ebeveyn 18 ile 100 yaş arasında olmalı.',
    };
    case 'Child age out of range':
    case 'Child too close in age to a parent': return {
      step: `child-${ctx.badChildBirth?.index ?? 0}-birth`,
      message: ctx.badChildBirth?.message ?? (error === 'Child age out of range'
        ? 'Çocuk en fazla 18 yaşında olabilir.' : 'Ebeveyn çocuktan en az 12 yaş büyük olmalı. Tarihleri kontrol eder misin?'),
    };
    case 'Disability detail does not match disability': return { step: `child-${ctx.detailChild ?? 0}-detail`, message: 'Bu engel durumuna uyan seçeneklerden birini seçer misin?' };
    case 'Unknown material': return { step: 'materials', message: 'Malzemelerden biri artık kullanılamıyor. Seçimini kontrol eder misin?' };
    case 'Unknown interest': return { step: 'interests', message: 'İlgi alanlarından biri artık kullanılamıyor. Seçimini kontrol eder misin?' };
    case 'Explicit consent and terms acceptance are required': return { step: 'consent', message: 'İki onayı da işaretler misin?' };
  }
  return message ? schemaTarget(message, ctx) : undefined;
}
