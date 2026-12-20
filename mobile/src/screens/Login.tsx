import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { apiRequest, jsonBody } from '../api';
import { Button, LinkButton } from '../ui/Button';
import { Input } from '../ui/Form';
import { LOGO, Screen } from '../ui/Screen';
import { ErrorText, Status, Txt } from '../ui/Text';

type Identity = { email: string; consentRequired?: boolean };

const errorText: Record<number, string> = {
  400: 'E-postanı ve en az 8 karakterlik şifreni kontrol et.',
  401: 'E-posta ya da şifre hatalı. Bir daha dene!',
  429: 'Çok fazla giriş denemesi yaptın. Bir dakika bekleyip tekrar dene.',
};
const fallbackError = 'Bir şeyler ters gitti. Birazdan tekrar dener misin?';

export default function Login({ passwordChanged, onSignedIn, onForgotPassword, onRegister }: {
  passwordChanged: boolean; onSignedIn: (identity: Identity) => void; onForgotPassword: () => void; onRegister: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit() {
    setError('');
    // the web form refuses these before sending; keep the same rule
    if (email.trim() === '' || password.length < 8) return setError(errorText[400]);
    setPending(true);
    try {
      const res = await apiRequest('/api/login', jsonBody('POST', { email: email.trim(), password }));
      if (!res.ok) return setError(errorText[res.status] ?? fallbackError);
      onSignedIn(await res.json());
    } catch {
      setError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <View style={styles.hero}><SvgXml xml={LOGO} width={120} height={72} /></View>
      <Txt variant="title" style={styles.title}>Tekrar hoş geldin!</Txt>
      {passwordChanged && <Status>Şifren değişti. Yeni şifrenle giriş yapabilirsin.</Status>}
      <Input value={email} onChangeText={setEmail} placeholder="E-posta" accessibilityLabel="E-posta" error={!!error}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
        returnKeyType="next" editable={!pending} />
      <Input value={password} onChangeText={setPassword} placeholder="Şifre" accessibilityLabel="Şifre" error={!!error}
        secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="go"
        onSubmitEditing={submit} editable={!pending} />
      {error !== '' && <ErrorText>{error}</ErrorText>}
      <Button title={pending ? 'Giriş yapılıyor…' : 'Giriş yap'} disabled={pending} onPress={submit} />
      <LinkButton title="Şifremi unuttum" onPress={onForgotPassword} />
      <LinkButton title="Hesabın yok mu? Kayıt ol" onPress={onRegister} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginBottom: 16 },
  title: { marginBottom: 24, textAlign: 'center' },
});
