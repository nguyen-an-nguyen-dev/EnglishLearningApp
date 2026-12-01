import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/auth-context';
import { useAppTheme } from '@/contexts/theme-context';

type AuthMode = 'login' | 'register';

function formatCountdown(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const auth = useAuth();
  const { theme } = useAppTheme();
  const colors = Colors[theme];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [action, setAction] = useState<'submit' | 'resend' | null>(null);
  const [challenge, setChallenge] = useState<(Awaited<ReturnType<typeof auth.startRegistration>> & {
    expiresAt: number;
    resendAt: number;
  }) | null>(null);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(Date.now);
  const busy = action !== null;
  const expiresIn = challenge ? Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000)) : 0;
  const resendIn = challenge ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000)) : 0;
  const inputColors = { backgroundColor: colors.cardBackground, borderColor: colors.border, color: colors.text };

  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);

  function setPending(pending: Awaited<ReturnType<typeof auth.startRegistration>>) {
    const receivedAt = Date.now();
    setNow(receivedAt);
    setChallenge({
      ...pending,
      expiresAt: receivedAt + pending.expires_in_seconds * 1000,
      resendAt: receivedAt + pending.resend_after_seconds * 1000,
    });
    setCode('');
  }

  async function submit(): Promise<void> {
    if (busy) return;
    setError('');
    setInfo('');
    if (challenge) {
      if (Date.now() >= challenge.expiresAt) return;
      if (!/^\d{6}$/.test(code)) {
        setError('Vui lòng nhập đủ 6 chữ số.');
        return;
      }
    } else if (isRegister) {
      const validationError = name.trim().length < 2 ? 'Họ và tên phải có ít nhất 2 ký tự.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Email không đúng định dạng.'
        : password.length < 6 ? 'Mật khẩu phải có ít nhất 6 ký tự.'
        : password !== confirmPassword ? 'Mật khẩu xác nhận không khớp.' : '';
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setAction('submit');
    try {
      if (challenge) await auth.verifyRegistration(challenge.email, code);
      else if (isRegister) {
        setPending(await auth.startRegistration(name.trim(), email.trim(), password));
        setPassword('');
        setConfirmPassword('');
        return;
      } else await auth.login(email.trim(), password);
      router.replace('/');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể xác thực. Hãy thử lại.');
    } finally {
      setAction(null);
    }
  }

  async function resend(): Promise<void> {
    if (!challenge || busy || Date.now() < challenge.resendAt) return;
    setAction('resend');
    setError('');
    setInfo('');
    try {
      setPending(await auth.resendRegistrationOtp(challenge.email));
      setInfo('Đã gửi mã mới.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không gửi lại được mã.');
    } finally {
      setAction(null);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>ENGORACE / ENGLISH</Text>

        {challenge ? (
          <View style={styles.fieldGroup}>
            <Text accessibilityRole="header" style={[styles.otpTitle, { color: colors.text }]}>Xác minh email</Text>
            <Text style={[styles.otpNote, { color: colors.textMuted }]}>
              {challenge.dev_code ? 'Xác minh bằng mã dành cho môi trường phát triển:' : 'Nhập mã đã gửi đến:'} {challenge.email}
            </Text>
            <Text style={[styles.label, { color: colors.text }]}>Mã xác minh</Text>
            <TextInput
              accessibilityLabel="Mã xác minh"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              editable={!busy && expiresIn > 0}
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={(value) => setCode(value.replace(/\D/g, ''))}
              onSubmitEditing={() => void submit()}
              placeholder="6 chữ số"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, inputColors]}
              value={code}
            />
            {__DEV__ && challenge.dev_code && (
              <Pressable accessibilityRole="button" disabled={busy || expiresIn === 0} style={styles.otpAction}
                onPress={() => setCode(challenge.dev_code ?? '')}>
                <Text style={{ color: colors.tint }}>Dùng mã kiểm thử: {challenge.dev_code}</Text>
              </Pressable>
            )}
            <Text style={[styles.otpNote, { color: colors.textMuted }]}>
              {expiresIn > 0 ? `Mã hết hạn sau ${formatCountdown(expiresIn)}` : 'Mã đã hết hạn. Hãy gửi lại mã.'}
            </Text>
          </View>
        ) : (
          <>
            {isRegister && (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Họ và tên</Text>
                <TextInput
                  accessibilityLabel="Họ và tên"
                  editable={!busy}
                  autoComplete="name"
                  autoCapitalize="words"
                  onChangeText={setName}
                  placeholder="Tên của bạn"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, inputColors]}
                  value={name}
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Email</Text>
              <TextInput
                accessibilityLabel="Email"
                editable={!busy}
                autoComplete="email"
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, inputColors]}
                textContentType="emailAddress"
                value={email}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Mật khẩu</Text>
              <TextInput
                accessibilityLabel="Mật khẩu"
                editable={!busy}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                onChangeText={setPassword}
                onSubmitEditing={isRegister ? undefined : () => void submit()}
                placeholder={isRegister ? 'Ít nhất 6 ký tự' : 'Nhập mật khẩu'}
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                style={[styles.input, inputColors]}
                textContentType={isRegister ? 'newPassword' : 'password'}
                value={password}
              />
            </View>
            {isRegister && (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Xác nhận mật khẩu</Text>
                <TextInput
                  accessibilityLabel="Xác nhận mật khẩu"
                  autoComplete="new-password"
                  editable={!busy}
                  onChangeText={setConfirmPassword}
                  onSubmitEditing={() => void submit()}
                  secureTextEntry
                  style={[styles.input, inputColors]}
                  value={confirmPassword}
                />
              </View>
            )}
          </>
        )}

        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!info && <Text accessibilityLiveRegion="polite" style={[styles.otpNote, { color: colors.text }]}>{info}</Text>}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: action === 'submit' }}
          disabled={busy || (challenge !== null && expiresIn === 0)}
          onPress={() => void submit()}
          style={({ pressed }) => [styles.submit, pressed && styles.pressed, (busy || (challenge !== null && expiresIn === 0)) && styles.disabled]}
        >
          {action === 'submit'
            ? <ActivityIndicator accessibilityLabel="Đang xử lý" color="#ffffff" />
            : <Text style={styles.submitText}>{challenge ? 'Xác minh mã' : isRegister ? 'Gửi mã xác minh' : 'Đăng nhập'}</Text>}
        </Pressable>

        <View style={styles.footer}>
          {challenge ? (
            <>
              <Pressable accessibilityRole="button" disabled={busy || resendIn > 0} style={styles.otpAction}
                onPress={() => void resend()}>
                <Text style={{ color: busy || resendIn > 0 ? colors.textMuted : colors.tint }}>
                  {action === 'resend' ? 'Đang gửi…' : resendIn > 0 ? `Gửi lại sau ${formatCountdown(resendIn)}` : 'Gửi lại mã'}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} style={styles.otpAction} onPress={() => {
                setChallenge(null);
                setCode('');
                setError('');
                setInfo('');
              }}>
                <Text style={{ color: colors.tint }}>Đổi email</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={[styles.footerText, { color: colors.textMuted }]}>{isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}</Text>
              <Pressable
                accessibilityRole="link"
                disabled={busy}
                style={styles.otpAction}
                onPress={() => router.replace(isRegister ? '/login' : '/register')}
              >
                <Text style={[styles.footerLink, { color: colors.tint }]}>{isRegister ? 'Đăng nhập' : 'Đăng ký'}</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.primarySoft },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 48, maxWidth: 520, width: '100%', alignSelf: 'center' },
  brandMark: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: Colors.primary, marginBottom: 24, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 4 },
  brandLetter: { color: '#ffffff', fontSize: 28, fontWeight: '800' },
  eyebrow: { color: Colors.primaryDark, fontSize: 20, fontWeight: '700', marginBottom: 12, letterSpacing: 0.8 },
  title: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  subtitle: { color: '#64748B', fontSize: 16, lineHeight: 23, marginTop: 10, marginBottom: 32 },
  fieldGroup: { marginBottom: 18 },
  otpTitle: { fontSize: 22, fontWeight: '800', marginBottom: 8 },
  otpNote: { fontSize: 14, lineHeight: 21, marginVertical: 8 },
  otpAction: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  label: { color: '#1E293B', fontWeight: '700', fontSize: 14, marginBottom: 8 },
  input: { borderColor: Colors.light.border, borderWidth: 1.5, borderRadius: 12, backgroundColor: '#ffffff', color: '#0F172A', paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 },
  error: { color: '#b91c1c', backgroundColor: '#fee2e2', borderRadius: 8, padding: 12, marginBottom: 16, lineHeight: 20 },
  submit: { minHeight: 52, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 3 },
  submitText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  pressed: { opacity: 0.9, backgroundColor: Colors.primaryDark },
  disabled: { opacity: 0.65 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  footerText: { color: '#64748B' },
  footerLink: { color: Colors.primaryDark, fontWeight: '700' },
});
