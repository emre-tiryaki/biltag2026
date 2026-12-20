import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiRequest, type Request } from './api';
import { parseAccountLink, type AccountLink } from './accountLink';
import AccountAccess from './screens/AccountAccess';
import Dashboard from './screens/Dashboard';
import Login from './screens/Login';
import PartnerConsent from './screens/PartnerConsent';
import Register from './screens/Register';
import { ThemeProvider, useTheme } from './theme';
import { Screen } from './ui/Screen';
import { Status } from './ui/Text';

type Identity = { email: string; consentRequired?: boolean };

export default function App() {
  const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {fontsLoaded ? <Root /> : <Splash />}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Splash() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.green} size="large" accessibilityLabel="Yükleniyor" />
    </View>
  );
}

// The invitation or reset link the app was opened with, until the parent leaves that screen.
function useAccountLink() {
  const url = Linking.useLinkingURL();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const link: AccountLink | null = url !== dismissed ? parseAccountLink(url) : null;
  return [link, () => setDismissed(url)] as const;
}

function Root() {
  const { name, colors } = useTheme();
  const [me, setMe] = useState<Identity | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [accountLink, dismissAccountLink] = useAccountLink();
  const [forgotPassword, setForgotPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => { /* cosmetic only */ });
  }, [colors.bg]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/me', { signal: controller.signal })
      .then(async (response) => {
        const user = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setMe(user);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSession(false);
      });
    return () => controller.abort();
  }, []);

  function signIn(identity: Identity) {
    setMe(identity);
    setRegistering(false);
    setPasswordChanged(false);
    setLogoutError('');
  }

  // An expired session anywhere sends the parent back to the login screen.
  const sessionRequest: Request = useCallback(async (url, options) => {
    const response = await apiRequest(url, options);
    if (response.status === 401 && !options?.signal?.aborted) {
      setMe((current) => current === me ? null : current);
    }
    return response;
  }, [me]);

  async function logout() {
    setLogoutPending(true);
    setLogoutError('');
    try {
      const response = await sessionRequest('/api/logout', { method: 'POST' });
      if (response.ok) setMe((current) => current === me ? null : current);
      else if (response.status !== 401) throw new Error('Logout failed');
    } catch {
      setLogoutError('Çıkış yapılamadı. Tekrar dener misin?');
    } finally {
      setLogoutPending(false);
    }
  }

  let screen;
  if (accountLink) screen = <AccountAccess key={`${accountLink.purpose}:${accountLink.token}`} link={accountLink} onClose={dismissAccountLink} />;
  else if (loadingSession) screen = <Screen><Status>Oturum kontrol ediliyor…</Status></Screen>;
  else if (forgotPassword) screen = <AccountAccess onClose={() => setForgotPassword(false)} />;
  else if (registering) screen = <Register onSignedIn={(email) => signIn({ email })} onClose={() => setRegistering(false)} />;
  else if (me?.consentRequired) screen = <PartnerConsent request={sessionRequest} onAccepted={() => signIn({ email: me.email })}
    onLogout={logout} logoutPending={logoutPending} logoutError={logoutError} />;
  else if (me) screen = <Dashboard request={sessionRequest} email={me.email} onLogout={logout}
    onPasswordChanged={() => { setMe(null); setPasswordChanged(true); }}
    logoutPending={logoutPending} logoutError={logoutError} />;
  else screen = <Login passwordChanged={passwordChanged} onSignedIn={signIn}
    onForgotPassword={() => setForgotPassword(true)} onRegister={() => setRegistering(true)} />;

  return (
    <>
      <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      {screen}
    </>
  );
}
